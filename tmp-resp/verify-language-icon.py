"""Inspect generated font ligatures used by the language switch."""
import base64
import io
import re
from pathlib import Path
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
css = (root / 'wp-content/themes/dragon-glow/assets/css/material-symbols.css').read_text(encoding='utf-8')
font = TTFont(io.BytesIO(base64.b64decode(re.search(r'base64,([^\']+)', css).group(1))))
reverse = {glyph: chr(code) for code, glyph in font.getBestCmap().items() if code < 128}
names = set()
for lookup in font['GSUB'].table.LookupList.Lookup:
    for table in lookup.SubTable:
        table = getattr(table, 'ExtSubTable', table)
        for first, ligatures in getattr(table, 'ligatures', {}).items():
            for ligature in ligatures:
                names.add(''.join(reverse.get(g, '?') for g in [first] + ligature.Component))
for name in ('translate', 'person', 'favorite', 'shopping_bag', 'menu'):
    print(f'{name}: {name in names}')
assert 'translate' in names, 'Language icon missing from self-hosted font'
assert 'save' in names, 'Billing save icon missing from self-hosted font'
print('PASS: language icon present')
