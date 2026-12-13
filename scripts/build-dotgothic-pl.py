"""
Generuje src/assets/fonts/DotGothic16-PL.woff2: DotGothic16 (podzbiór latin z @fontsource)
z dorysowanymi literami ą ć ę ł ń ś ź ż Ą Ć Ę Ł Ń Ś Ź Ż.

Oryginał nie ma glifów ą ę ż, a ć ń ś ź składa z luźnego akcentu. Litery czytamy jako bitmapy
na siatce kropek fontu (krok 62 j., kropka 73×73), dokładamy akcent / kropkę / ogonek
— wielkie litery skracamy o dwa wiersze, tak jak font robi to w Ó i Ñ — i zapisujemy
z powrotem jako kropki. Licencja: SIL OFL 1.1 (bez zastrzeżonej nazwy), zob. OFL.txt obok fontu.

Użycie: python3 scripts/build-dotgothic-pl.py   (wymaga: pip install fonttools brotli)
"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.pointInsidePen import PointInsidePen
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parent.parent
FS=str(ROOT / 'node_modules/@fontsource/dotgothic16/files') + '/'
X0, Y0, STEP = 28, -28, 62
def load(sub): return TTFont(FS+f'dotgothic16-{sub}-400-normal.woff2')
def raster(font, ch):
    gs=font.getGlyphSet(); name=font.getBestCmap().get(ord(ch))
    if name is None: return None
    px=set()
    for r in range(-3, 16):
        for c in range(-1, 9):
            pen=PointInsidePen(gs,(X0+STEP*c+36.5, Y0+STEP*r+36.5))
            gs[name].draw(pen)
            if pen.getResult(): px.add((c,r))
    return px
def show(px, label=''):
    rs=[r for _,r in px]; out=[label]
    for r in range(15, -3, -1):
        out.append(f'{r:>3} '+''.join('#' if (c,r) in px else '.' for c in range(-1,9)))
    return '\n'.join(out)


DOT = 73  # kropka oryginału: 73×73 jednostki, krok siatki 62
out = str(ROOT / 'src/assets/fonts/DotGothic16-PL.woff2')

f = load('latin')
R = lambda ch: raster(f, ch)
acute = {p for p in R('ó') if p[1] >= 10}                 # wiersze 11–13
idot = {p for p in R('i') if p[1] >= 10}                   # kropka nad i: kol. 3, wiersze 10–11

def squash(px, drop):
    """Skraca wielką literę jak w Ó/Ñ: usuwa wskazane wiersze, wyższe przesuwa w dół."""
    res = set()
    for c, r in px:
        if r in drop: continue
        res.add((c, r - sum(1 for d in drop if d < r)))
    return res

# ogonek: haczyk — w dół, potem w prawo (dwa wiersze pod linią bazową)
OG = {'a': {(5, -1), (5, -2), (6, -2)}, 'e': {(4, -1), (4, -2), (5, -2)}, 'A': {(5, -1), (5, -2), (6, -2)}, 'E': {(5, -1), (5, -2), (6, -2)}}

N_sq = {p for p in R('Ñ') if p[1] <= 10}
NEW = {
    'aogonek': ('ą', R('a') | OG['a']),
    'eogonek': ('ę', R('e') | OG['e']),
    'cacute': ('ć', R('c') | acute),
    'nacute': ('ń', R('n') | acute),
    'sacute': ('ś', R('s') | acute),
    'zacute': ('ź', R('z') | acute),
    'zdotaccent': ('ż', R('z') | idot),
    'lslash': ('ł', R('l') | {(2, 5), (4, 7)}),
    'Aogonek': ('Ą', R('A') | OG['A']),
    'Eogonek': ('Ę', R('E') | OG['E']),
    'Cacute': ('Ć', squash(R('C'), {6, 7}) | acute),
    'Nacute': ('Ń', N_sq | acute),
    'Sacute': ('Ś', squash(R('S'), {9, 2}) | acute),
    'Zacute': ('Ź', squash(R('Z'), {10, 3}) | acute),
    'Zdotaccent': ('Ż', squash(R('Z'), {10, 3}) | {(3, 12), (3, 13)}),
    'Lslash': ('Ł', R('L') | {(1, 6), (2, 7)}),
}

def glyph(px):
    pen = TTGlyphPen(None)
    for c, r in sorted(px):
        x, y = X0 + STEP * c, Y0 + STEP * r
        pen.moveTo((x, y)); pen.lineTo((x, y + DOT)); pen.lineTo((x + DOT, y + DOT)); pen.lineTo((x + DOT, y)); pen.closePath()
    g = pen.glyph()
    g.flags[0] |= 0x40  # OVERLAP_SIMPLE: kropki nachodzą na siebie jak w oryginale
    return g

for tag in ('glyf', 'hmtx', 'cmap', 'post', 'name', 'maxp'): f[tag]  # wczytaj tabele przed zmianą kolejności glifów
if 'vmtx' in f: f['vmtx']
order = f.getGlyphOrder() + [n for n in NEW if n not in f.getGlyphOrder()]
f.setGlyphOrder(order); f['glyf'].glyphOrder = order
for name, (ch, px) in NEW.items():
    f['glyf'][name] = glyph(px)
    g = f['glyf'][name]; g.recalcBounds(f['glyf'])
    f['hmtx'][name] = (500, g.xMin)
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[ord(ch)] = name
    if 'vmtx' in f: f['vmtx'][name] = f['vmtx'][f.getBestCmap()[ord('o')]]
f['maxp'].numGlyphs = len(order)
if f['post'].formatType == 2.0: f['post'].extraNames = []; f['post'].mapping = {}

for rec in f['name'].names:
    if rec.nameID in (1, 4, 16): rec.string = 'DotGothic16 PL'
    if rec.nameID == 6: rec.string = 'DotGothic16PL-Regular'
f.flavor = 'woff2'
f.save(out)

if '--show' in sys.argv:
    bl = [show(px, f'{ch} ({name})').split('\n') for name, (ch, px) in NEW.items()]
    for i in range(0, len(bl), 8):
        for row in zip(*bl[i:i+8]): print('   '.join(x.ljust(14) for x in row))
        print()
print('saved', out)
