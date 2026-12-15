"""Limit Archivo's width axis to the widths the site uses (100% to 118%, kept up to the 125% master), keeping every weight.
Outlines inside that range are unchanged; the file drops from 90 KB to about 62 KB.
usage: pip install fonttools brotli && python3 scripts/trim-archivo.py src/fonts/archivo.woff2
Keep @font-face font-stretch in src/style.css in step with WIDTHS."""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
WIDTHS = (100, 100, 125)  # min, default, max: 125 is a master, so the 118% brand is drawn exactly as before
path = sys.argv[1]
font = TTFont(path)
axes = {a.axisTag: (a.minValue, a.maxValue) for a in font['fvar'].axes}
if axes.get('wdth') == WIDTHS[::2]:
    sys.exit('already trimmed')
out = instancer.instantiateVariableFont(font, {'wdth': instancer.AxisTriple(*WIDTHS)}, updateFontNames=False)
out.flavor = 'woff2'
out.save(path)
print(path, 'trimmed')
