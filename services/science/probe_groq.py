from pathlib import Path
import os,httpx
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parents[2]/'.env.science')
try:
    r=httpx.get('https://api.groq.com/openai/v1/models',headers={'Authorization':'Bearer '+os.getenv('GROQ_API_KEY','')},timeout=20)
    print('Groq status:',r.status_code)
    if r.status_code==200: print('Model available:',any(m['id']=='openai/gpt-oss-120b' for m in r.json()['data']))
except Exception as e: print('Groq transport:',type(e).__name__)
