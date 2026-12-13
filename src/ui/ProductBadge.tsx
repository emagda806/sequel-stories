import { memo, type ReactElement } from 'react';
import type { MasteryLevel } from '../engine/mastery';
import { LEVEL_FRAME } from '../engine/mastery';

/**
 * Odznaki ścieżek: produkty spożywcze rysowane na siatce 16×16 i oprawione w ramkę 24×24.
 * Ramka: brąz = ćwiczone, srebro = opanowane, złoto = mistrzowskie; zablokowana = szara sylwetka.
 * Każdy znak siatki to jeden piksel ('.' = przezroczysty).
 */
const COLORS: Record<string, string> = {
  k: '#3b2a33', // obrys
  r: '#e04a5a', R: '#a8323f', h: '#ffd6d6',
  g: '#5bb85d', G: '#3a7d3e',
  B: '#6e4528',
  y: '#f7d84a', Y: '#d4a52a',
  c: '#e0a95a', C: '#b97a35',
  w: '#ffffff', W: '#c9d4de',
  p: '#8e5bb5', P: '#5d3a80', l: '#c9a6e8',
  o: '#f08a3a', O: '#c2621f',
  m: '#6aa7e0', M: '#3d6fa8',
  e: '#fbe9c8', E: '#e3c08f',
  j: '#c2304a', J: '#861f33',
  x: '#c79b6a', X: '#9a7148',
  f: '#6b3f26', n: '#e8c7a0',
};

export const BADGE_ART: Record<number, { product: string; grid: string[] }> = {
  1: { product: "jabłko", grid: [
    '........kk......',
    '........kBk.kk..',
    '........kBkkggk.',
    '.........kBgGk..',
    '..kkkkk.kBkkk...',
    '.krrrrrkkrrrrk..',
    'krhhrrrrrrrrrrk.',
    'krhrrrrrrrrrrrk.',
    'krrrrrrrrrrrrRk.',
    'krrrrrrrrrrrrRk.',
    'krrrrrrrrrrrRRk.',
    '.krrrrrrrrrRRk..',
    '.krrrrrrrrRRRk..',
    '..krrRRkRRRRk...',
    '...kkkk.kkkk....',
    '................',
  ] },
  2: { product: "cytryna", grid: [
    '................',
    '................',
    '..........kk....',
    '.........kggk...',
    '......kkkkkGk...',
    '....kkyyyyykk...',
    '...kyhhyyyyyyk..',
    '..kyhyyyyyyyyYk.',
    'kkyyyyyyyyyyyYkk',
    '..kyyyyyyyyyYYk.',
    '...kyyyyyyYYYk..',
    '....kkYYYYYkk...',
    '......kkkkk.....',
    '................',
    '................',
    '................',
  ] },
  3: { product: "bochenek chleba", grid: [
    '................',
    '................',
    '................',
    '....kkkkkkkk....',
    '..kkchhccccckk..',
    '.kchhccccccccck.',
    '.kchcCccCccCcck.',
    'kcccCccCccCccCck',
    'kccCccCccCccCcCk',
    'kcccccccccccccCk',
    'kCcccccccccccCCk',
    'kCCcccccccccCCCk',
    '.kCCCCCCCCCCCCk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ] },
  4: { product: "bagietka z serem", grid: [
    '............kkk.',
    '...........kcchk',
    '..........kcchck',
    '.........kcCcck.',
    '........kcchcCk.',
    '.......kcCcck...',
    '......kcchcCk...',
    '.....kcCcck.....',
    '....kcchcCk.....',
    '...kcCcck..kk...',
    '..kcchcCk.kyyk..',
    '.kcccck..kyYyyk.',
    '.kCcck..kyyyyYyk',
    '..kkk..kkkkkkkkk',
    '.......kyYyyYyyk',
    '.......kkkkkkkkk',
  ] },
  5: { product: "słoik dżemu", grid: [
    '................',
    '...kkkkkkkkkk...',
    '..kwrwrwrwrwrk..',
    '.krwrwrwrwrwrwk.',
    '..kkkkkkkkkkkk..',
    '...kWkkkkkkWk...',
    '..kWjjjjjjjjWk..',
    '..kWjwwwwwwjjk..',
    '..khjwJJJJwjjk..',
    '..khjwJwwJwjjk..',
    '..kWjwwwwwwjJk..',
    '..kWjjjjjjjjJk..',
    '..kWjjjjjjjJJk..',
    '...kJJJJJJJJk...',
    '....kkkkkkkk....',
    '................',
  ] },
  6: { product: "karton mleka", grid: [
    '......kkkk......',
    '......kWWk......',
    '.....kwwwWk.....',
    '....kwwwwwWk....',
    '...kwwwwwwwWk...',
    '..kkkkkkkkkkkk..',
    '..kwwwwwwwwwWk..',
    '..kmmmmmmmmmMk..',
    '..kmmmmwmmmmMk..',
    '..kmmmwwwmmmMk..',
    '..kmmwwwwwmmMk..',
    '..kmmwwwwwmmMk..',
    '..kmmmwwwmmmMk..',
    '..kwwwwwwwwwWk..',
    '..kkkkkkkkkkkk..',
    '................',
  ] },
  7: { product: "kiść winogron", grid: [
    '........kk......',
    '.......kBk.kkk..',
    '......kkBkkgggk.',
    '....kkpkBkkgGk..',
    '...kplpkkpkkk...',
    '...kpppkplpk....',
    '..kkkpkkpppkk...',
    '.kplpkplpkplpk..',
    '.kpppkpppkpppk..',
    '..kPkkkPkkkPk...',
    '...kplpkplpk....',
    '...kpppkpppk....',
    '....kPkkkPk.....',
    '.....kplpk......',
    '.....kPPPk......',
    '......kkk.......',
  ] },
  8: { product: "jajka w wytłaczance", grid: [
    '................',
    '................',
    '................',
    '...kkk..kkk.....',
    '..kehek.kehek...',
    '.keheeEkeheeEk..',
    '.keeeeEkeeeeEk..',
    'kkkkkkkkkkkkkkk.',
    'kxxxxxxxxxxxxxk.',
    'kxXxxXxxXxxXxXk.',
    'kxxxxxxxxxxxxXk.',
    '.kxXxxXxxXxxXk..',
    '.kXXXXXXXXXXXk..',
    '..kkkkkkkkkkk...',
    '................',
    '................',
  ] },
  9: { product: "marchewka", grid: [
    '..........k.kk..',
    '.........kgkggk.',
    '......kk.kgGgk..',
    '.....kggkkgGk...',
    '......kGGgGkkk..',
    '......kkooGggGk.',
    '.....kooooOkkk..',
    '....khoooOOk....',
    '...khoooOOk.....',
    '...koooOOOk.....',
    '..koOooOOk......',
    '..kooOOOk.......',
    '.koOOOkk........',
    '.kOOkk..........',
    'kkk.............',
    '................',
  ] },
  10: { product: "kubek kawy", grid: [
    '......k..k......',
    '.....k..k.......',
    '......k..k......',
    '.....k..k.......',
    '................',
    '..kkkkkkkkkk....',
    '..kffnnfnfffkk..',
    '..kwwwwwwwwWkWk.',
    '..kwwwwwwwwWk.k.',
    '..kwwwwwwwwWkWk.',
    '..kwwwwwwwWWkk..',
    '...kwwwwwWWk....',
    '.kkkkkkkkkkkkk..',
    'kWWWWWWWWWWWWWk.',
    '.kkkkkkkkkkkkk..',
    '................',
  ] },
};

type Frame = 'bronze' | 'silver' | 'gold' | 'locked';
const FRAME: Record<Frame, { light: string; base: string; dark: string; bg: string }> = {
  bronze: { light: '#e8ab6c', base: '#c07a3a', dark: '#7e4a1e', bg: '#fbefe2' },
  silver: { light: '#f4f8fb', base: '#b8c2cc', dark: '#6f7c89', bg: '#f1f4f7' },
  gold: { light: '#fff3a3', base: '#f2c230', dark: '#a87a06', bg: '#fff9dc' },
  locked: { light: '#d4d4d4', base: '#b0b0b0', dark: '#8a8a8a', bg: '#ececec' },
};
const SILHOUETTE = '#9c9c9c';
const SIZE = 24, CUT = 3;

function inside(x: number, y: number, inset: number): boolean {
  const lo = inset, hi = SIZE - 1 - inset;
  if (x < lo || x > hi || y < lo || y > hi) return false;
  return Math.min(x - lo, hi - x) + Math.min(y - lo, hi - y) >= CUT - Math.min(inset, CUT);
}

/** Ramka i tło jako siatka kolorów (null = przezroczysty). */
function frameGrid(f: Frame): (string | null)[][] {
  const c = FRAME[f];
  return Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => {
      if (!inside(x, y, 0)) return null;
      if (!inside(x, y, 1)) return COLORS.k;
      if (!inside(x, y, 2)) return x + y < SIZE - 1 ? c.light : c.dark;
      if (!inside(x, y, 3)) return c.base;
      return c.bg;
    }),
  );
}

function rowsToRects(cells: (string | null)[][], keyPrefix: string): ReactElement[] {
  const rects: ReactElement[] = [];
  cells.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const col = row[x];
      let w = 1;
      while (x + w < row.length && row[x + w] === col) w++;
      if (col) rects.push(<rect key={`${keyPrefix}${x}-${y}`} x={x} y={y} width={w} height={1} fill={col} />);
      x += w;
    }
  });
  return rects;
}

interface ProductBadgeProps {
  pathId: number;
  /** null = odznaka jeszcze niezdobyta (szara sylwetka). */
  level: MasteryLevel | null;
  /** Rozmiar w px; najlepiej wielokrotność 24, wtedy piksele są równe. */
  size?: number;
  title?: string;
}

export const ProductBadge = memo(function ProductBadge({ pathId, level, size = 72, title }: ProductBadgeProps) {
  const art = BADGE_ART[pathId] ?? BADGE_ART[1];
  const frame: Frame = level ? LEVEL_FRAME[level] : 'locked';
  const product = art.grid.map((row) => [...row].map((ch) => (ch === '.' ? null : level ? COLORS[ch] ?? null : SILHOUETTE)));
  return (
    <svg
      className={`product-badge product-badge-${frame}`}
      width={size}
      height={size}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rowsToRects(frameGrid(frame), 'f')}
      <g transform="translate(4 4)">{rowsToRects(product, 'p')}</g>
    </svg>
  );
});
