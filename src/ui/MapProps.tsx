import { memo } from 'react';
import { gridRects } from './Sprite';
import '../styles/map-props.css';

/**
 * Drobne produkty sklepowe rozsypane po planszy mapy.
 * Siatki 16×16 w palecie z sprites.ts; '.' = przezroczysty.
 */
const ketchup = [
  '......kkkk......',
  '......kwwk......',
  '......kkkk......',
  '......krRk......',
  '.....krrRRk.....',
  '....krrrrRRk....',
  '....krrrrrRk....',
  '....kwwwwwwk....',
  '....kwyyyywk....',
  '....kwwwwwwk....',
  '....krrrrrRk....',
  '....krrrrrRk....',
  '....krrrrrRk....',
  '....kRRRRRRk....',
  '.....kkkkkk.....',
  '................',
];
/** Ta sama butelka w innych kolorach. */
const recolor = (grid: string[], map: Record<string, string>) => grid.map((row) => [...row].map((c) => map[c] ?? c).join(''));

export const PROP_GRIDS: Record<string, string[]> = {
  flour: [
    '................',
    '....kkkkkkkk....',
    '...kcbcbcbcbk...',
    '...kkkkkkkkkk...',
    '...kcccccccck...',
    '..kcccccccccck..',
    '..kcrrrrrrrrck..',
    '..kcrwwrwwwrck..',
    '..kcrrrrrrrrck..',
    '..kcccccccccck..',
    '..kcccccccccck..',
    '..kcccccccccck..',
    '..kcccccccccck..',
    '..kbbbbbbbbbbk..',
    '...kkkkkkkkkk...',
    '................',
  ],
  ketchup,
  juice: recolor(ketchup, { r: 'o', R: 'O', w: 'w' }).map((row, i) => (i === 1 ? row.replace(/w/g, 'M') : row)),
  pasta: [
    '................',
    '................',
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kgggggggggggGk.',
    '.kgyyyyyyyyyyGk.',
    '.kgyccccccccyGk.',
    '.kgyrrrrrrrcyGk.',
    '.kgyccccccccyGk.',
    '.kgyyyyyyyyyyGk.',
    '.kgggggggggggGk.',
    '.kGGGGGGGGGGGGk.',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................',
    '................',
  ],
  meal: [
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '..kuuuuuuuuuUk..',
    '..kuwwwwuuuuUk..',
    '..kuuuuuuuuuUk..',
    '..kwwwwwwwwwsk..',
    '..kwkkkkkkkwsk..',
    '..kwkyOyOykwsk..',
    '..kwkyyOyykwsk..',
    '..kwwkkkkkwwsk..',
    '..kwwwwwwwwwsk..',
    '..ksssssssssSk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  eggs: [
    '................',
    '................',
    '................',
    '...kkk.kkk.kkk..',
    '..kwwwkwwwkwwwk.',
    '..kwwckwwckwwck.',
    '.kkkkkkkkkkkkkkk',
    '.kbBbBbBbBbBbBk.',
    '.kBbBbBbBbBbBbk.',
    '..kbBbBbBbBbBk..',
    '..kBbBbBbBbBbk..',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
    '................',
  ],
  jam: [
    '................',
    '....kkkkkkkk....',
    '....kllllllk....',
    '....kLLLLLLk....',
    '...kkkkkkkkkk...',
    '...kwrrrrrrwk...',
    '...krrrrrrrRk...',
    '...kwwwwwwwwk...',
    '...kwphhhhpwk...',
    '...kwwwwwwwwk...',
    '...krrrrrrrRk...',
    '...kRRRRRRRRk...',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
  ],
  soda: [
    '................',
    '.....kkkkkk.....',
    '....ksssssSk....',
    '....kuuuuuUk....',
    '....kwwwwwUk....',
    '....kuuhuuUk....',
    '....kuhhhuUk....',
    '....kuuhuuUk....',
    '....kwwwwwUk....',
    '....kuuuuuUk....',
    '....kUUUUUUk....',
    '....ksssssSk....',
    '.....kkkkkk.....',
    '................',
    '................',
    '................',
  ],
};

export type PropId = keyof typeof PROP_GRIDS & string;

/** Półki na planszy (środek w %, w pasie między rzędami alejek) i produkty na każdej z nich. */
export const MAP_SHELVES: { x: number; y: number; items: PropId[] }[] = [
  { x: 24, y: 47, items: ['flour', 'ketchup', 'juice'] },
  { x: 50, y: 47, items: ['pasta', 'meal'] },
  { x: 76, y: 47, items: ['jam', 'soda', 'eggs'] },
];

/** Rozmiar jednego piksela sprite'a — wspólny dla wszystkich produktów. */
const PX = 3;

/** Obcina puste wiersze i kolumny dookoła, żeby produkt stał na desce i nie zajmował zbędnego miejsca. */
function trim(grid: string[]): string[] {
  const filled = (r: string) => /[^.]/.test(r);
  const rows = grid.slice(grid.findIndex(filled));
  while (rows.length > 1 && !filled(rows[rows.length - 1])) rows.pop();
  const cols = rows.map((r) => [r.search(/[^.]/), r.length - 1 - [...r].reverse().join('').search(/[^.]/)]).filter(([a]) => a >= 0);
  const left = Math.min(...cols.map(([a]) => a));
  const right = Math.max(...cols.map(([, b]) => b));
  return rows.map((r) => r.slice(left, right + 1));
}

const Prop = memo(function Prop({ id }: { id: PropId }) {
  const grid = trim(PROP_GRIDS[id]);
  const w = grid[0].length;
  return (
    <svg className="shelf-prop" width={w * PX} height={grid.length * PX} viewBox={`0 0 ${w} ${grid.length}`} shapeRendering="crispEdges" aria-hidden>
      {gridRects(grid)}
    </svg>
  );
});

/** Półki z produktami na planszy mapy — czysto dekoracyjne. */
export function MapProps() {
  return (
    <>
      {MAP_SHELVES.map((sh, i) => (
        <div key={i} className="map-decor map-shelf" style={{ left: `${sh.x}%`, top: `${sh.y}%` }} aria-hidden>
          <div className="map-shelf-items">
            {sh.items.map((id) => <Prop key={id} id={id} />)}
          </div>
          <div className="map-shelf-board" />
        </div>
      ))}
    </>
  );
}
