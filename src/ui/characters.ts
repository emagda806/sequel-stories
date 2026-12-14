/**
 * Postacie rekrutacji (piętro 3) i winda. Same siatki, bez Reacta; znaki z PALETTE (sprites.ts).
 * Rysowane kształtami (elipsy, prostokąty), obrys `k` dokładany automatycznie wokół wypełnienia.
 */
import { SPRITES } from './sprites';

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
  // gęste, ciemne wąsy z podkręconymi końcami
  rect(c, 10, 14, 6, 1, 'k'); rect(c, 8, 15, 10, 2, 'k');
  set(c, 7, 15, 'k'); set(c, 6, 14, 'k'); set(c, 18, 15, 'k'); set(c, 19, 14, 'k');
  set(c, 10, 15, 'n'); set(c, 15, 15, 'n');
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

// ---------------------------------------------------------- wystrój gabinetu prezesa

/** Gruszka do portretu. 16×16 */
function pear(): string[] {
  const c = canvas(16, 16);
  ellipse(c, 8, 11, 5.2, 4.2, 'g');
  ellipse(c, 8, 6.5, 3, 3.2, 'g');
  ellipse(c, 9.6, 12, 3, 2.6, 'G');
  ellipse(c, 8, 11, 4.4, 3.6, 'g');
  set(c, 6, 9, 'w'); set(c, 6, 10, 'w');
  rect(c, 8, 1, 1, 3, 'B'); set(c, 9, 2, 'M'); set(c, 10, 2, 'M');
  set(c, 6, 11, 'k'); set(c, 10, 11, 'k'); set(c, 8, 12, 'k');
  set(c, 5, 12, 'h'); set(c, 11, 12, 'h');
  return outline(c);
}

/** Dwie wisienki na ogonkach. 16×16 */
function cherries(): string[] {
  const c = canvas(16, 16);
  for (const [x0, y0, x1, y1] of [[5, 10, 9, 2], [11, 10, 9, 2]]) {
    const n = 8;
    for (let i = 0; i <= n; i++) set(c, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 'G');
  }
  ellipse(c, 11, 3, 2.4, 1.2, 'M');
  ellipse(c, 5, 11.5, 3.4, 3.2, 'r');
  ellipse(c, 11, 11.5, 3.4, 3.2, 'R');
  set(c, 3, 10, 'w'); set(c, 9, 10, 'w');
  set(c, 4, 12, 'k'); set(c, 6, 12, 'k'); set(c, 10, 12, 'k'); set(c, 12, 12, 'k');
  return outline(c);
}

/** Obraz w złotej ramie: postać 16×16 na kremowym tle. 22×22 */
function framed(art: string[], bg = 'c'): string[] {
  const c = canvas(22, 22);
  rect(c, 0, 0, 22, 22, 'k');
  rect(c, 1, 1, 20, 20, 'Y');
  rect(c, 2, 2, 18, 18, 'y');
  rect(c, 3, 3, 16, 16, bg);
  art.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') set(c, x + 3, y + 3, ch); }));
  set(c, 1, 1, 'w'); set(c, 2, 1, 'w'); set(c, 1, 2, 'w');
  return c.map((r) => r.join(''));
}

/** Złota figurka pomidorka na cokole z tabliczką. 16×20 */
function goldenTomato(): string[] {
  const c = canvas(16, 20);
  ellipse(c, 8, 8.5, 6.2, 5.4, 'Y');
  ellipse(c, 8, 8, 5.6, 4.8, 'y');
  set(c, 4, 6, 'w'); set(c, 5, 5, 'w'); set(c, 4, 7, 'w');
  ellipse(c, 5.5, 3.6, 2.2, 0.9, 'Y'); ellipse(c, 10.5, 3.6, 2.2, 0.9, 'Y');
  rect(c, 7, 1, 2, 3, 'Y');
  set(c, 6, 8, 'k'); set(c, 10, 8, 'k'); rect(c, 7, 10, 3, 1, 'Y');
  rect(c, 3, 14, 10, 5, 'B');
  rect(c, 3, 14, 10, 1, 'b');
  rect(c, 5, 16, 6, 2, 'y');
  return outline(c);
}

/** Gablotka: szklane półki z pucharem, medalem i złotymi gwiazdkami. 24×32 */
function cabinet(): string[] {
  const c = canvas(24, 32);
  rect(c, 1, 1, 22, 27, 'B');
  rect(c, 3, 3, 18, 23, 'u');
  for (const y of [10, 18]) rect(c, 3, y, 18, 1, 'B');
  rect(c, 4, 4, 1, 22, 'w'); rect(c, 6, 4, 1, 6, 'w');
  // puchar
  rect(c, 9, 4, 6, 3, 'y'); rect(c, 8, 4, 1, 2, 'Y'); rect(c, 15, 4, 1, 2, 'Y');
  rect(c, 11, 7, 2, 1, 'Y'); rect(c, 10, 8, 4, 2, 'Y');
  // medal na wstążce
  set(c, 7, 12, 'r'); set(c, 8, 13, 'r'); set(c, 10, 12, 'U'); set(c, 9, 13, 'U');
  rect(c, 7, 14, 4, 3, 'y'); set(c, 8, 15, 'Y'); set(c, 9, 15, 'Y');
  // segregator i dyplom
  rect(c, 14, 12, 2, 6, 'r'); rect(c, 16, 13, 2, 5, 'l'); rect(c, 18, 11, 2, 7, 'g');
  // dolna półka: złote gwiazdki i mała skrzyneczka
  for (const x of [6, 11]) { set(c, x + 1, 20, 'y'); rect(c, x, 21, 3, 1, 'y'); set(c, x + 1, 22, 'Y'); set(c, x, 23, 'Y'); set(c, x + 2, 23, 'Y'); }
  rect(c, 15, 21, 5, 4, 'b'); rect(c, 15, 21, 5, 1, 'B'); set(c, 17, 23, 'Y');
  // nóżki
  rect(c, 2, 28, 2, 3, 'B'); rect(c, 20, 28, 2, 3, 'B');
  return outline(c);
}

export const APPLE_FRAME_GRID = framed(SPRITES.apple, 'u');
export const LEMON_FRAME_GRID = framed(SPRITES.lemon, 'l');
export const PEAR_FRAME_GRID = framed(pear(), 'p');
export const CHERRY_FRAME_GRID = framed(cherries(), 'm');
export const GOLD_TOMATO_GRID = goldenTomato();
export const CABINET_GRID = cabinet();
