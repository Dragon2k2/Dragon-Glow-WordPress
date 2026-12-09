import json,sys
sys.stdout.reconfigure(encoding='utf-8')
from pathlib import Path
p=Path(__file__).parent
d=json.loads((p/'translation-audit.json').read_text(encoding='utf-8'))
for k,v in d.items():
 if any('/inc/data/' in x for x in v): continue
 print(json.dumps(k,ensure_ascii=False)+': '+','.join(sorted(set(x.split('/dragon-glow/')[-1] for x in v))))
