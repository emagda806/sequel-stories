/**
 * Postacie rekrutacji (piętro 3) i winda. Same siatki, bez Reacta; znaki z PALETTE (sprites.ts).
 * Rysowane kształtami (elipsy, prostokąty), obrys `k` dokładany automatycznie wokół wypełnienia.
 */

type Canvas = string[][];
const canvas = (w: number, h: number): Canvas => Array.from({ length: h }, () => Array(w).fill('.'));
const set = (c: Canvas, x: number, y: number, ch: string) => {
  if (y >= 0 && y < c.length && x >= 0 && x < c[0].length) c[y][x] = ch;
};
const rect = (c: Canvas, x: number, y: number, w: number, h: number, ch: string) => {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(c, xx, yy, ch);
};
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const ellipse = (c: Canvas, cx: number, cy: number, rx: number, ry: number, ch: string) => {
  for (let y = 0; y < c.length; y++) for (let x = 0; x < c[0].length; x++) if (inEllipse(x, y, cx, cy, rx, ry)) c[y][x] = ch;
};
/** Obrys: każdy pusty piksel przylegający bokiem do wypełnienia dostaje `k`. */
const outline = (c: Canvas): string[] => {
  const out = c.map((r) => [...r]);
  for (let y = 0; y < c.length; y++) {
    for (let x = 0; x < c[0].length; x++) {
      if (c[y][x] !== '.') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const v = c[y + dy]?.[x + dx];
        return v !== undefined && v !== '.' && v !== 'k';
      });
      if (near) out[y][x] = 'k';
    }
  }
  return out.map((r) => r.join(''));
};

/** Prezes Pomidor: pomidor w granatowym garniturze ze złotym krawatem, krzaczaste brwi i wąsik. 26×26 */
function pomidor(): string[] {
  const c = canvas(26, 26);
  ellipse(c, 13, 14.5, 11, 9.5, 'D');
  ellipse(c, 13, 13.9, 10.4, 8.8, 'T');
  set(c, 5, 10, 'w'); set(c, 6, 9, 'w'); set(c, 5, 11, 'w'); set(c, 7, 8, 'w');
  // szypułka z liśćmi
  ellipse(c, 8.5, 5.4, 3.6, 1.3, 'M');
  ellipse(c, 17.5, 5.4, 3.6, 1.3, 'M');
  ellipse(c, 13, 5, 2.2, 1.6, 'M');
  rect(c, 12, 1, 2, 3, 'G');
  // garnitur: dolna część pomidora
  for (let y = 18; y < 26; y++) for (let x = 0; x < 26; x++) if (c[y][x] === 'T' || c[y][x] === 'D') c[y][x] = 'n';
  rect(c, 10, 18, 6, 1, 'w'); rect(c, 11, 19, 4, 1, 'w'); rect(c, 12, 20, 2, 1, 'w');
  set(c, 12, 19, 'Y'); set(c, 13, 19, 'Y');
  rect(c, 12, 20, 2, 3, 'y'); set(c, 12, 23, 'Y'); set(c, 13, 23, 'Y');
  set(c, 9, 18, 'k'); set(c, 10, 19, 'k'); set(c, 16, 18, 'k'); set(c, 15, 19, 'k');
  // buzia
  rect(c, 7, 10, 3, 1, 'k'); rect(c, 16, 10, 3, 1, 'k');
  set(c, 8, 12, 'k'); set(c, 9, 12, 'k'); set(c, 8, 13, 'k'); set(c, 9, 13, 'w');
  set(c, 16, 12, 'k'); set(c, 17, 12, 'k'); set(c, 16, 13, 'k'); set(c, 17, 13, 'w');
  rect(c, 11, 14, 4, 1, 'B'); rect(c, 9, 15, 8, 1, 'B'); set(c, 9, 16, 'B'); set(c, 16, 16, 'B');
  rect(c, 4, 14, 2, 1, 'h'); rect(c, 20, 14, 2, 1, 'h');
  return outline(c);
}

/** Jedna malinka: pestkowa skórka, listki na czubku i buzia. */
function raspberry(c: Canvas, cx: number, cy: number, rx: number, ry: number, cheer: boolean) {
  ellipse(c, cx, cy, rx, ry, 'R');
  for (let y = 0; y < c.length; y++) {
    for (let x = 0; x < c[0].length; x++) {
      if (c[y][x] === 'R' && inEllipse(x, y, cx, cy, rx, ry) && (x + 2 * (y % 2)) % 3 === 0) c[y][x] = 'P';
    }
  }
  const top = Math.round(cy - ry);
  const mx = Math.floor(cx);
  rect(c, mx - 3, top, 7, 1, 'M');
  set(c, mx - 1, top - 1, 'M'); set(c, mx + 1, top - 1, 'M');
  set(c, mx, top - 2, 'G'); set(c, mx, top - 1, 'G');
  // gładkie pole na buzię
  const fy = Math.round(cy);
  rect(c, mx - 4, fy - 1, 9, 4, 'R');
  for (const ex of [mx - 3, mx + 2]) {
    set(c, ex, fy - 1, 'k'); set(c, ex + 1, fy - 1, 'k'); set(c, ex, fy, 'k'); set(c, ex + 1, fy, 'w');
  }
  if (cheer) { set(c, mx - 1, fy + 1, 'k'); set(c, mx, fy + 2, 'k'); set(c, mx + 1, fy + 1, 'k'); }
  else { set(c, mx, fy + 1, 'k'); set(c, mx + 1, fy + 1, 'k'); }
  set(c, mx - 4, fy + 1, 'p'); set(c, mx + 4, fy + 1, 'p');
}

/** Malinki z HR: dwie malinki, większa trzyma podkładkę z kartką. 30×24 */
function malinki(): string[] {
  const c = canvas(30, 24);
  raspberry(c, 9, 13, 7, 8.5, true);
  raspberry(c, 22, 15, 6.2, 7.2, false);
  // podkładka z kartką
  rect(c, 13, 15, 6, 7, 'B');
  rect(c, 14, 16, 4, 5, 'w');
  rect(c, 15, 14, 2, 2, 'S');
  rect(c, 14, 17, 3, 1, 'L'); rect(c, 14, 19, 4, 1, 'L');
  return outline(c);
}

/** Banan z IT: wygięty banan w okularach, z identyfikatorem na smyczy. 24×28 */
function banan(): string[] {
  const c = canvas(24, 28);
  const top = 3, bottom = 25;
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / (bottom - top);
    const s = Math.sin(Math.PI * t);
    const mid = 9 + 4.5 * s;
    const half = 0.8 + 5.6 * Math.pow(s, 0.55);
    for (let x = 0; x < 24; x++) {
      if (Math.abs(x + 0.5 - mid) <= half) c[y][x] = x + 0.5 > mid + half - 1.6 ? 'Y' : 'y';
    }
  }
  rect(c, 8, 1, 2, 3, 'B'); set(c, 8, 1, 'n'); set(c, 9, 1, 'n');
  set(c, 9, 25, 'B'); set(c, 8, 25, 'B');
  // okulary
  const lens = (x0: number) => {
    rect(c, x0, 10, 5, 4, 'k');
    rect(c, x0 + 1, 11, 3, 2, 'u');
    set(c, x0 + 2, 12, 'k'); set(c, x0 + 1, 11, 'w');
  };
  lens(6); lens(13);
  set(c, 11, 11, 'k'); set(c, 12, 11, 'k');
  // uśmiech i rumieńce
  set(c, 10, 15, 'k'); set(c, 11, 16, 'k'); set(c, 12, 16, 'k'); set(c, 13, 15, 'k');
  set(c, 6, 15, 'O'); set(c, 16, 15, 'O');
  // smycz z identyfikatorem
  set(c, 9, 17, 'U'); set(c, 10, 18, 'U'); set(c, 14, 17, 'U'); set(c, 13, 18, 'U');
  rect(c, 10, 19, 4, 3, 'w'); rect(c, 11, 20, 2, 1, 'U');
  return outline(c);
}

/** Winda na planszy mapy: rama, wyświetlacz ze strzałką, rozsuwane drzwi. 24×30 */
function elevator(): string[] {
  const c = canvas(24, 30);
  rect(c, 1, 5, 22, 24, 'S');
  rect(c, 3, 7, 18, 21, 's');
  rect(c, 3, 8, 8, 20, 'u'); rect(c, 13, 8, 8, 20, 'u');
  rect(c, 11, 8, 2, 20, 'U');
  rect(c, 4, 9, 1, 16, 'w'); rect(c, 14, 9, 1, 16, 'w');
  rect(c, 9, 8, 1, 20, 'U'); rect(c, 19, 8, 1, 20, 'U');
  // wyświetlacz
  rect(c, 7, 1, 10, 4, 'n');
  set(c, 11, 2, 'y'); set(c, 12, 2, 'y'); rect(c, 10, 3, 4, 1, 'y');
  // przycisk
  rect(c, 21, 15, 1, 2, 'y');
  rect(c, 1, 28, 22, 1, 'Y');
  return outline(c);
}

export const POMIDOR_GRID = pomidor();
export const MALINKI_GRID = malinki();
export const BANAN_GRID = banan();
export const ELEVATOR_GRID = elevator();
