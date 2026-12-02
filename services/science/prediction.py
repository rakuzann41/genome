import numpy as np
from datetime import datetime, timezone
from alphagenome.data import genome
from alphagenome.models.v2 import dna_client

def bin_pair(ref, alt, bins=512):
    if ref.shape != alt.shape or ref.ndim != 1 or not len(ref) or not np.isfinite(ref).all() or not np.isfinite(alt).all():
        raise ValueError('Invalid tracks')
    count = min(bins, len(ref))
    return ([float(x.mean()) for x in np.array_split(ref, count)], [float(x.mean()) for x in np.array_split(alt, count)])

def predict(model, variant, conditions):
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
        # Prefer an observed channel; use identical channel for REF and ALT.
        modes=ref.metadata.get('imputation_mode')
        observed=[i for i in range(len(ref.metadata)) if modes is not None and modes.iloc[i]=='observed']
        channel=observed[0] if observed else 0
        values_ref,values_alt=ref.values[:,channel],alt.values[:,channel]
        reference,alternate=bin_pair(values_ref,values_alt)
        metadata=ref.metadata.iloc[channel].to_dict()
        results.append({'condition':condition['condition'],'name':condition['biosample_name'],'mode':str(metadata.get('imputation_mode','unknown')), 'metadata':{str(k):str(v) for k,v in metadata.items()},'reference':reference,'alternate':alternate,'max_abs_delta':float(np.max(np.abs(values_alt-values_ref))), 'mean_delta':float(np.mean(values_alt-values_ref)),'native_resolution':ref.resolution})
    return {'model':'AlphaGenome 2','model_version':'ALL_FOLDS','configuration':'rna-131072-cl0000047-cl0000115-v2','created_at':datetime.now(timezone.utc).isoformat(),'sdk':'2.0.0','output':'RNA_SEQ','assembly':'GRCh38','start_0based':start,'end_0based':start+length,'position_1based':pos,'aggregation':'mean within genomic bins, first observed metadata channel (fallback: first available)','conditions':results}
