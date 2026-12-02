"""Print capabilities only. Never print keys or raw authentication errors."""
from pathlib import Path
import os
import importlib.metadata
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[2] / '.env.science')
print('SDK', importlib.metadata.version('alphagenome'), flush=True)
try:
    from alphagenome.models.v2 import dna_client
    print('v2 import: available', flush=True)
    model = dna_client.create(os.environ['ALPHA_GENOME_API_KEY'])
    conditions = model.supported_conditions()
    print('condition columns:', list(conditions.columns), flush=True)
    print(conditions.head(3).to_json(orient='records'), flush=True)
except Exception as error:
    print('Probe failed:', type(error).__name__, flush=True)
