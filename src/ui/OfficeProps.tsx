import { memo } from 'react';
import { gridRects } from './Sprite';

/**
 * Rekwizyty biura analityków (piętro 2 mapy), w różowej palecie sklepu.
 * Siatki rysowane prostymi kształtami; znaki z PALETTE (src/ui/sprites.ts).
 */

type Canvas = { w: number; h: number; g: string[][] };
const canvas = (w: number, h: number): Canvas => ({ w, h, g: Array.from({ length: h }, () => Array(w).fill('.')) });
const rect = (c: Canvas, x: number, y: number, w: number, h: number, ch: string) => {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (yy >= 0 && yy < c.h && xx >= 0 && xx < c.w) c.g[yy][xx] = ch;
};
/** Prostokąt z obrysem `k`. */
const box = (c: Canvas, x: number, y: number, w: number, h: number, fill: string) => {
  rect(c, x, y, w, h, 'k');
  rect(c, x + 1, y + 1, w - 2, h - 2, fill);
};
const px = (c: Canvas, x: number, y: number, ch: string) => rect(c, x, y, 1, 1, ch);
const done = (c: Canvas) => c.g.map((r) => r.join(''));

/** Biurko z monitorem, klawiaturą i krzesłem (widok z przodu). 22×20 */
function desk(): string[] {
  const c = canvas(22, 20);
  // monitor
  box(c, 5, 0, 12, 8, 'n');
  rect(c, 7, 2, 5, 1, 'g'); rect(c, 7, 4, 7, 1, 'M'); rect(c, 7, 6, 3, 1, 'g'); px(c, 12, 6, 'P');
  rect(c, 10, 8, 2, 2, 'k');
  // blat
  box(c, 0, 10, 22, 4, 'p');
  rect(c, 1, 12, 20, 1, 'P');
  rect(c, 7, 10, 8, 2, 's'); rect(c, 7, 10, 8, 1, 'k'); px(c, 7, 11, 'k'); px(c, 14, 11, 'k'); // klawiatura
  px(c, 18, 10, 'k'); px(c, 18, 11, 'r'); px(c, 19, 11, 'r'); // kubek
  // nogi
  rect(c, 1, 14, 2, 6, 'R'); rect(c, 19, 14, 2, 6, 'R');
  rect(c, 1, 14, 1, 6, 'k'); rect(c, 20, 14, 1, 6, 'k');
  // krzesło (oparcie przed biurkiem)
  box(c, 7, 13, 8, 6, 'L');
  rect(c, 8, 14, 6, 1, 'l');
  rect(c, 10, 19, 2, 1, 'k');
  return done(c);
}

/** Regał z segregatorami. 14×22 */
function shelf(): string[] {
  const c = canvas(14, 22);
  box(c, 0, 0, 14, 22, 'P');
  for (const y of [1, 8, 15]) {
    rect(c, 1, y, 12, 6, 'p');
    rect(c, 1, y + 6, 12, 1, 'k');
  }
  const books = ['r', 'u', 'g', 'y', 'l', 'R', 'U', 'M', 'O'];
  [1, 8].forEach((y, row) => {
    for (let i = 0; i < 5; i++) {
      const x = 2 + i * 2;
      const tall = (i + row) % 3 === 0 ? 0 : 1;
      rect(c, x, y + tall, 2, 6 - tall, books[(i + row * 4) % books.length]);
      px(c, x, y + tall, 'k');
    }
  });
  // dolna półka: szafka z drzwiczkami
  rect(c, 1, 15, 12, 6, 'p'); rect(c, 7, 15, 1, 6, 'k'); px(c, 5, 18, 'k'); px(c, 9, 18, 'k');
  return done(c);
}

/** Tablica z wykresem słupkowym i linią trendu. 22×14 */
function whiteboard(): string[] {
  const c = canvas(22, 14);
  box(c, 0, 0, 22, 12, 'w');
  rect(c, 1, 11, 20, 1, 'k');
  rect(c, 3, 9, 16, 1, 'S'); // oś
  const bars = [3, 5, 4, 6, 7];
  bars.forEach((h, i) => rect(c, 4 + i * 3, 9 - h, 2, h, i === 4 ? 'r' : 'P'));
  // linia trendu
  [[4, 4], [7, 3], [10, 3], [13, 2], [16, 1]].forEach(([x, y]) => px(c, x, y, 'M'));
  rect(c, 2, 12, 2, 2, 'k'); rect(c, 18, 12, 2, 2, 'k'); // nóżki/półka na pisaki
  px(c, 8, 11, 'r'); px(c, 10, 11, 'u');
  return done(c);
}

/** Zegar ścienny. 10×10 */
function clock(): string[] {
  const c = canvas(10, 10);
  rect(c, 2, 0, 6, 10, 'k'); rect(c, 0, 2, 10, 6, 'k'); rect(c, 1, 1, 8, 8, 'k');
  rect(c, 2, 1, 6, 8, 'w'); rect(c, 1, 2, 8, 6, 'w');
  rect(c, 4, 2, 1, 3, 'k'); rect(c, 5, 4, 2, 1, 'R'); px(c, 4, 4, 'k');
  return done(c);
}

/** Drzwi z okienkiem. 14×24 */
function door(): string[] {
  const c = canvas(14, 24);
  box(c, 0, 0, 14, 24, 'B');
  rect(c, 1, 1, 12, 23, 'b');
  box(c, 3, 3, 8, 6, 'u'); px(c, 4, 4, 'w'); px(c, 5, 4, 'w');
  rect(c, 3, 12, 8, 1, 'B'); rect(c, 3, 17, 8, 1, 'B');
  px(c, 11, 13, 'Y'); px(c, 11, 14, 'k');
  return done(c);
}

/** Dystrybutor wody. 10×20 */
function cooler(): string[] {
  const c = canvas(10, 20);
  box(c, 1, 0, 8, 7, 'u'); rect(c, 3, 1, 1, 4, 'w'); rect(c, 2, 5, 6, 1, 'U');
  box(c, 0, 6, 10, 14, 's');
  rect(c, 1, 9, 8, 3, 'S'); px(c, 3, 10, 'r'); px(c, 6, 10, 'u');
  rect(c, 2, 14, 6, 1, 'S');
  return done(c);
}

/** Roślina w doniczce. 14×18 */
function plant(): string[] {
  const c = canvas(14, 18);
  const leaves: [number, number, number][] = [[6, 0, 2], [3, 2, 3], [8, 2, 3], [1, 5, 4], [9, 5, 4], [4, 4, 6], [2, 8, 4], [8, 8, 4], [5, 7, 4]];
  leaves.forEach(([x, y, w]) => { rect(c, x, y, w, 2, 'M'); rect(c, x, y, w, 1, 'g'); });
  rect(c, 6, 4, 2, 7, 'G');
  box(c, 3, 10, 8, 8, 'O'); rect(c, 3, 10, 8, 2, 'k'); rect(c, 4, 11, 6, 1, 'o');
  return done(c);
}

/** Kosz na papiery. 8×8 */
function bin(): string[] {
  const c = canvas(8, 8);
  box(c, 0, 2, 8, 6, 'l'); rect(c, 2, 3, 1, 4, 'L'); rect(c, 5, 3, 1, 4, 'L');
  rect(c, 2, 0, 3, 2, 'w'); px(c, 2, 0, 'k'); px(c, 5, 1, 'w');
  return done(c);
}

export const OFFICE_PROPS = {
  desk: desk(),
  shelf: shelf(),
  whiteboard: whiteboard(),
  clock: clock(),
  door: door(),
  cooler: cooler(),
  plant: plant(),
  bin: bin(),
};
export type OfficePropId = keyof typeof OFFICE_PROPS;

/** Rozstawienie biura: (x, y) w % planszy, `scale` = rozmiar piksela. */
export const OFFICE_LAYOUT: { id: OfficePropId; x: number; y: number; scale: number; floor?: boolean }[] = [
  // na ścianie: tablica i zegar
  { id: 'whiteboard', x: 33, y: 5.5, scale: 3 },
  { id: 'clock', x: 52, y: 5, scale: 3 },
  // przy ścianie, na podłodze (y = dolna krawędź, tuż pod listwą)
  { id: 'shelf', x: 8, y: 15, scale: 3, floor: true },
  { id: 'door', x: 71, y: 13.5, scale: 3, floor: true },
  { id: 'shelf', x: 92, y: 15, scale: 3, floor: true },
  { id: 'cooler', x: 97, y: 15.5, scale: 3, floor: true },
  // rząd biurek pośrodku, między górnym i dolnym rzędem alejek; kosze przy biurkach
  { id: 'desk', x: 34, y: 56, scale: 3 },
  { id: 'desk', x: 49, y: 56, scale: 3 },
  { id: 'desk', x: 64, y: 56, scale: 3 },
  { id: 'bin', x: 27.5, y: 60, scale: 3 },
  { id: 'bin', x: 71, y: 60, scale: 3 },
  { id: 'plant', x: 96, y: 92, scale: 3, floor: true },
  { id: 'plant', x: 4, y: 92, scale: 3, floor: true },
];

export const OfficeProp = memo(function OfficeProp({ id, scale }: { id: OfficePropId; scale: number }) {
  const grid = OFFICE_PROPS[id];
  const w = grid[0].length, h = grid.length;
  return (
    <svg width={w * scale} height={h * scale} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      {gridRects(grid)}
    </svg>
  );
});

/** Wszystkie rekwizyty biura na planszy piętra 2. */
export function OfficeProps() {
  return (
    <>
      {OFFICE_LAYOUT.map((p, i) => (
        <div key={i} className={`map-decor office-prop office-${p.id} ${p.floor ? 'office-floor' : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-hidden>
          <OfficeProp id={p.id} scale={p.scale} />
        </div>
      ))}
    </>
  );
}
