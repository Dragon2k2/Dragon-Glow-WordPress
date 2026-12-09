import json
from pathlib import Path
root=Path(__file__).resolve().parent
pairs={}
for target in sorted(root.glob('de-*.json')):
    source=root/('strings-data--'+target.stem[8:]+'.json') if target.stem.startswith('de-data-') else root/('strings-template-parts--'+target.stem[3:]+'.json')
    if not source.exists(): continue
    a=json.loads(source.read_text(encoding='utf-8'));b=json.loads(target.read_text(encoding='utf-8'))
    if isinstance(b,dict):
        pairs.update(b)
        continue
    if len(a)!=len(b): raise ValueError(f'{target.name}: {len(a)} sources != {len(b)} translations')
    pairs.update(zip(a,b))
for name in ['de-extra.json','de-commerce.json','de-account.json','de-misc.json','de-final-additions.json','de-support.json','de-accessibility-extra.json']:
    extra=root/name
    if extra.exists(): pairs.update(json.loads(extra.read_text(encoding='utf-8')))
def quote(s): return "'"+s.replace('\\','\\\\').replace("'","\\'")+"'"
output=root.parent/'wp-content/themes/dragon-glow/languages/de-DE-pages.php'
output.write_text("<?php\n/**\n * German translations for storefront pages and interactions.\n *\n * @package Dragon_Glow\n */\n\ndefined( 'ABSPATH' ) || exit;\n\nreturn array(\n"+''.join('\t'+quote(k)+' => '+quote(v)+',\n' for k,v in pairs.items())+');\n',encoding='utf-8')
print(f'Merged {len(pairs)} page translations')
