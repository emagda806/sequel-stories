/**
 * Generuje src/assets/bg-shops-{a..e}.svg — pięć wąskich kolumny z mini sklepikami i truskaweczkami
 * do bocznych marginesów strony (poza kolumną z treścią, żeby nigdy nie wchodziły pod tekst).
 * Kolumny mają różne wysokości, więc w CSS rozstawione na szerokości marginesu rozjeżdżają się
 * względem siebie i nie układają w regularny wzór.
 * Użycie: node scripts/build-bg-shops.ts
 */
import { writeFileSync } from 'node:fs';
import { PALETTE } from '../src/ui/sprites.ts';

/** Mini sklepik 16×16; A = kolor markizy, R = kolor dachu. */
const MINI_SHOP = [
  '................',
  '................',
  '....kkkkkkkk....',
  '...kRRRRRRRRk...',
  '..kRRRRRRRRRRk..',
  '.kkkkkkkkkkkkkk.',
  '.kAwAwAwAwAwAwk.',
  '.kAwAwAwAwAwAwk.',
  '.kkAkkAkkAkkAkk.',
  '..kcccccccccck..',
  '..kckkkcckkkck..',
  '..kckuwcckbbck..',
  '..kckuucckbbck..',
  '..kckkkcckbyck..',
  '..kcccccckbbck..',
  '..kkkkkkkkkkkk..',
];

/** Truskaweczka 16×16 z buźką. */
const STRAWBERRY = [
  '................',
  '.......kk.......',
  '......kMMk......',
  '...kkkMMMMkkk...',
  '..kMMMMMMMMMMk..',
  '..krrkMMMMkrrk..',
  '.krrrrkkkkrrrrk.',
  '.krwrryrrrryrrk.',
  '.krwrrrrrrrrrrk.',
  '.krrkrrrrrrkrrk.',
  '..krpprkkrpprk..',
  '..kryrrrrrryrk..',
  '...krrrrrrrrk...',
  '....krrrrrrk....',
  '.....krrrrk.....',
  '......kkkk......',
];

const VARIANTS: [string, string][] = [['p', 'P'], ['m', 'g'], ['l', 'L'], ['y', 'Y'], ['u', 'U']];
for (const r of [...MINI_SHOP, ...STRAWBERRY]) if (r.length !== 16) throw new Error(`zła długość wiersza: ${r}`);

function draw(grid: string[], x: number, y: number, [awning, roof]: [string, string], scale = 2) {
  let s = `<g transform="translate(${x} ${y}) scale(${scale})">`;
  grid.forEach((row, ry) => {
    let cx = 0;
    while (cx < 16) {
      let ch = row[cx];
      let w = 1;
      while (cx + w < 16 && row[cx + w] === row[cx]) w++;
      if (ch === 'A') ch = awning;
      if (ch === 'R') ch = roof;
      if (ch !== '.') s += `<rect x="${cx}" y="${ry}" width="${w}" height="1" fill="${PALETTE[ch]}"/>`;
      cx += w;
    }
  });
  return s + '</g>';
}

// jedna wielkość (32 px); kolumny: [wysokość, [y, obrazek, wariant markizy]...]
const SCALE = 2;
const COL_W = 36;
type Item = [number, 'shop' | 'berry', number];
const COLUMNS: Record<string, [number, Item[]]> = {
  a: [830, [[30, 'shop', 0], [520, 'berry', 0]]],
  b: [1010, [[300, 'berry', 0]]],
  c: [940, [[120, 'shop', 1], [690, 'shop', 3]]],
  d: [1130, [[560, 'shop', 2]]],
  e: [890, [[200, 'berry', 0], [760, 'shop', 4]]],
};
for (const [name, [height, items]] of Object.entries(COLUMNS)) {
  const body = items.map(([y, kind, v]) => draw(kind === 'shop' ? MINI_SHOP : STRAWBERRY, 2, y, VARIANTS[v], SCALE)).join('');
  // przygaszone, żeby nie konkurowały z treścią
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${COL_W}" height="${height}" shape-rendering="crispEdges"><g opacity="0.45">${body}</g></svg>`;
  writeFileSync(new URL(`../src/assets/bg-shops-${name}.svg`, import.meta.url), svg);
  console.log(`zapisano src/assets/bg-shops-${name}.svg`, `${(svg.length / 1024).toFixed(1)} kB`);
}
