import json
from pathlib import Path
root=Path(__file__).parent
missing=json.loads((root/'translation-audit.json').read_text(encoding='utf-8'))
groups={}
for text,files in missing.items():
    file=next((f for f in files if '/template-parts/' in f or '/page-templates/' in f),files[0])
    short=file.split('/dragon-glow/')[-1]
    parts=short.split('/')
    group='/'.join(parts[:2]) if len(parts)>1 else parts[0]
    groups.setdefault(group,[]).append(text)
for group,texts in groups.items():
    name=group.replace('/','--').replace('.php','')
    (root/('strings-'+name+'.json')).write_text(json.dumps(texts,ensure_ascii=False,indent=1),encoding='utf-8')
print('\n'.join(f'{g}: {len(t)}' for g,t in groups.items()))
