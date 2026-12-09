"""Private PostgreSQL worker; credentials never enter job payloads or logs."""
import os, time, json
from pathlib import Path
from dotenv import load_dotenv
import psycopg
from psycopg.types.json import Jsonb
from alphagenome.models.v2 import dna_client
from prediction import predict, CONFIGURATION
from urllib.request import Request, urlopen
from urllib.parse import urlencode

ROOT=Path(__file__).resolve().parents[2]
load_dotenv(ROOT/'.env.science')


def resolve_target(vep):
    record = vep['record']
    transcripts = [
        t for t in record.get('transcript_consequences', [])
        if record['most_severe_consequence'] in t.get('consequence_terms', [])
    ]
    genes = {t['gene_id'] for t in transcripts}
    if len(genes) != 1:
        return None
    transcripts.sort(key=lambda t: (t.get('canonical') != 1, t['transcript_id']))
    t = transcripts[0]
    query = urlencode({'expand': 1, 'content-type': 'application/json'})
    request = Request(
        'https://rest.ensembl.org/lookup/id/' + t['transcript_id'] + '?' + query,
        headers={'Accept': 'application/json'},
    )
    with urlopen(request, timeout=30) as response:
        annotation = json.load(response)
    if (annotation.get('assembly_name') != 'GRCh38'
            or annotation.get('Parent') != t['gene_id']
            or annotation.get('strand') != t['strand']):
        raise ValueError('Transcript annotation mismatch')
    return {
        'gene_id': t['gene_id'], 'symbol': t.get('gene_symbol', t['gene_id']),
        'transcript_id': t['transcript_id'], 'strand': t['strand'],
        'exons': [{'start': e['start'], 'end': e['end']} for e in annotation['Exon']],
        'source': 'Ensembl GRCh38 transcript exons',
    }


def main():
    key=os.getenv('ALPHA_GENOME_API_KEY')
    if not key: raise SystemExit('ALPHA_GENOME_API_KEY is not configured')
    model=dna_client.create(key,model_version=dna_client.ModelVersion.ALL_FOLDS,timeout=30)
    catalogue=model.supported_conditions()
    ids=['CL:0000047','CL:0000115']
    conditions=catalogue[catalogue['condition'].isin(ids) & (catalogue['rna_seq']=='observed')].to_dict('records')
    if len(conditions)!=2: raise SystemExit('Configured reference conditions unavailable')
    print('AlphaGenome 2 worker ready; two observed RNA-seq conditions',flush=True)
    with psycopg.connect(os.getenv('DATABASE_URL','postgresql://genome@127.0.0.1:55432/postgres'),autocommit=True) as db:
        for _ in range(120):
            if db.execute("SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jobs' AND column_name='science_status') AND to_regclass('public.provider_usage') IS NOT NULL").fetchone()[0]: break
            time.sleep(2)
        else: raise SystemExit('Run Rust API migrations before science worker')
        while True:
            db.execute("UPDATE jobs SET science_status='pending' WHERE science_status='predicting' AND science_updated_at<now()-interval '30 minutes'")
            row=db.execute("UPDATE jobs SET science_status='predicting',science_updated_at=now() WHERE id=(SELECT j.id FROM jobs j JOIN uploads u ON j.upload_id=u.id WHERE j.status='completed' AND j.reference_checked AND j.science_status='pending' AND u.created_at>now()-interval '24 hours' ORDER BY j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1) RETURNING id,upload_id,variant_index").fetchone()
            if not row: time.sleep(2); continue
            job_id,upload_id,index=row
            variant=db.execute('SELECT variants -> %s FROM uploads WHERE id=%s',(index,upload_id)).fetchone()[0]
            print('Predicting job',job_id,flush=True)
            try:
                cached=db.execute("SELECT j.predictions FROM jobs j JOIN uploads u ON j.upload_id=u.id WHERE j.science_status='completed' AND u.created_at>now()-interval '24 hours' AND u.variants -> j.variant_index=%s AND j.predictions->>'configuration'=%s LIMIT 1",(Jsonb(variant), CONFIGURATION)).fetchone()
                if not cached:
                    reserved=db.execute("INSERT INTO provider_usage(provider,day,requests) VALUES ('alphagenome',(now() AT TIME ZONE 'UTC')::date,1) ON CONFLICT(provider,day) DO UPDATE SET requests=provider_usage.requests+1 WHERE provider_usage.requests<10 RETURNING requests").fetchone()
                    if reserved is None:
                        db.execute("UPDATE jobs SET science_status='failed',science_error='Дневной лимит новых предсказаний исчерпан. Повторите завтра (UTC).',science_updated_at=now() WHERE id=%s",(job_id,))
                        continue
                if cached:
                    result = cached[0]
                else:
                    vep = db.execute('SELECT vep FROM jobs WHERE id=%s', (job_id,)).fetchone()[0]
                    target = resolve_target(vep)
                    result = predict(model, variant, conditions, target)
                db.execute("UPDATE jobs SET science_status='completed',predictions=%s,science_error=NULL,science_updated_at=now() WHERE id=%s",(Jsonb(result),job_id))
                print('Predictions saved',job_id,flush=True)
            except Exception as error:
                # Provider exception text may contain request metadata. Persist only a safe classification.
                category=type(error).__name__
                db.execute("UPDATE jobs SET science_status='failed',science_error=%s,science_updated_at=now() WHERE id=%s",('AlphaGenome не выполнил запрос ('+category+'). Проверьте доступ и повторите.',job_id))
                print('Prediction failed',category,flush=True)

if __name__=='__main__': main()
