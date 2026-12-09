import numpy as np
from datetime import datetime, timezone
from alphagenome.data import genome
from alphagenome.models.v2 import dna_client

def bin_pair(ref, alt, bins=512):
    if ref.shape != alt.shape or ref.ndim != 1 or not len(ref) or not np.isfinite(ref).all() or not np.isfinite(alt).all():
        raise ValueError('Invalid tracks')
    count = min(bins, len(ref))
    return ([float(x.mean()) for x in np.array_split(ref, count)], [float(x.mean()) for x in np.array_split(alt, count)])

CONFIGURATION = 'rna-gene-exons-strand-v3'


def select_channel(metadata, strand):
    wanted = '+' if strand == 1 else '-'
    selected = [
        i for i in range(len(metadata))
        if str(metadata.iloc[i].get('strand')) == wanted
        and metadata.iloc[i].get('imputation_mode') == 'observed'
    ]
    if not selected:
        raise ValueError('No observed RNA-seq channel for target strand')
    return selected[0]


def exon_mask(start, resolution, count, exons):
    # Ensembl exons are 1-based inclusive; track coordinates are zero-based.
    left = start + np.arange(count) * resolution
    right = left + resolution
    mask = np.zeros(count, dtype=bool)
    for exon in exons:
        mask |= (left >= exon['start'] - 1) & (right <= exon['end'])
    if not mask.any():
        raise ValueError('No complete exon bins in model window')
    return mask


def predict(model, variant, conditions, target=None):
    length = dna_client.SEQUENCE_LENGTH_100KB
    pos = variant['position_1based']
    # Input variant is 1-based; genomic intervals are zero-based half-open.
    start = max(0, pos - 1 - length // 2)
    interval = genome.Interval(chromosome=variant['chromosome'], start=start, end=start+length)
    change = genome.Variant(chromosome=variant['chromosome'], position=pos, reference_bases=variant['ref'], alternate_bases=variant['alt'])
    results=[]
    for condition in conditions:
        output=model.predict_variant(interval=interval, variant=change, condition=condition['condition'], requested_outputs=[dna_client.OutputType.RNA_SEQ])
        ref, alt=output.reference.rna_seq, output.alternate.rna_seq
        if ref is None or alt is None or ref.resolution != alt.resolution or not ref.metadata.equals(alt.metadata): raise ValueError('No aligned RNA-seq tracks')
        if target:
            channel = select_channel(ref.metadata, target['strand'])
        else:
            observed = [
                i for i in range(len(ref.metadata))
                if ref.metadata.iloc[i].get('imputation_mode') == 'observed'
            ]
            channel = observed[0] if observed else 0
        values_ref,values_alt=ref.values[:,channel],alt.values[:,channel]
        reference,alternate=bin_pair(values_ref,values_alt)
        metadata=ref.metadata.iloc[channel].to_dict()
        gene_metrics = None
        if target:
            mask = exon_mask(start, ref.resolution, len(values_ref), target['exons'])
            delta = values_alt[mask] - values_ref[mask]
            exon_ref = float(np.sum(values_ref[mask]))
            exon_alt = float(np.sum(values_alt[mask]))
            relative = 100 * (exon_alt - exon_ref) / exon_ref if exon_ref > 0 else None
            gene_metrics = {
                'max_abs_delta': float(np.max(np.abs(delta))),
                'mean_delta': float(np.mean(delta)),
                'relative_change_percent': relative,
                'reference_sum': exon_ref, 'alternate_sum': exon_alt,
                'covered_bases': int(np.sum(mask) * ref.resolution),
            }
        results.append({'gene_metrics': gene_metrics, 'condition':condition['condition'],'name':condition['biosample_name'],'mode':str(metadata.get('imputation_mode','unknown')), 'metadata':{str(k):str(v) for k,v in metadata.items()},'reference':reference,'alternate':alternate,'max_abs_delta':float(np.max(np.abs(values_alt-values_ref))), 'mean_delta':float(np.mean(values_alt-values_ref)),'native_resolution':ref.resolution})
    return {'model':'AlphaGenome 2','model_version':'ALL_FOLDS','configuration':CONFIGURATION,'target':target,'created_at':datetime.now(timezone.utc).isoformat(),'sdk':'2.0.0','output':'RNA_SEQ','assembly':'GRCh38','start_0based':start,'end_0based':start+length,'position_1based':pos,'aggregation':'mean within genomic bins, first observed metadata channel (fallback: first available)','conditions':results}
