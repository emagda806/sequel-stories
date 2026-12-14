/**
 * Okno gabinetu prezesa (piętro 3) z widokiem na owocowe wieżowce. Siatka znaków z PALETTE (sprites.ts).
 */
type Canvas = string[][];
const canvas = (w: number, h: number): Canvas => Array.from({ length: h }, () => Array(w).fill('.'));
const rect = (c: Canvas, x: number, y: number, w: number, h: number, ch: string) => {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (c[yy]?.[xx] !== undefined) c[yy][xx] = ch;
};
const px = (c: Canvas, x: number, y: number, ch: string) => rect(c, x, y, 1, 1, ch);
/** Okna budynku: co drugi piksel w co drugim rzędzie. */
const lights = (c: Canvas, x: number, y: number, w: number, h: number, ch: string) => {
  for (let yy = y; yy < y + h; yy += 2) for (let xx = x + ((yy - y) / 2) % 2; xx < x + w; xx += 2) px(c, xx, yy, ch);
};

/** 44×30: rama z parapetem, niebo z chmurkami i sześć wieżowców-owoców. */
function skylineWindow(): string[] {
  const c = canvas(44, 30);
  // rama i szyba
  rect(c, 0, 0, 44, 28, 'k');
  rect(c, 1, 1, 42, 26, 'B');
  rect(c, 2, 2, 40, 24, 'u');
  rect(c, 2, 17, 40, 9, 'p'); // różowe niebo nad horyzontem
  // chmurki
  rect(c, 6, 4, 5, 1, 'w'); rect(c, 7, 3, 3, 1, 'w');
  rect(c, 27, 5, 6, 1, 'w'); rect(c, 28, 4, 3, 1, 'w');
  // truskawka: czerwona wieża z koroną liści
  rect(c, 4, 10, 6, 16, 'r'); rect(c, 4, 8, 6, 2, 'M'); px(c, 4, 7, 'M'); px(c, 7, 7, 'M'); px(c, 9, 7, 'M');
  lights(c, 5, 12, 4, 13, 'y');
  // gruszka: zielona, ze szypułką
  rect(c, 11, 14, 5, 12, 'g'); rect(c, 12, 13, 3, 1, 'g'); px(c, 13, 12, 'B'); px(c, 13, 11, 'B');
  lights(c, 12, 15, 3, 10, 'G');
  // banan: najwyższa, żółta, z brązową końcówką
  rect(c, 17, 5, 4, 21, 'y'); px(c, 18, 4, 'y'); px(c, 18, 3, 'n');
  lights(c, 18, 7, 2, 18, 'Y');
  // winogrono: lawendowa z zaokrąglonym dachem
  rect(c, 23, 12, 6, 14, 'l'); rect(c, 24, 10, 4, 2, 'l'); px(c, 26, 9, 'M');
  lights(c, 24, 13, 4, 12, 'L');
  // pomarańcza: niska z kopułą
  rect(c, 30, 16, 6, 10, 'O'); rect(c, 31, 14, 4, 2, 'O'); px(c, 33, 13, 'M');
  lights(c, 31, 17, 4, 8, 'o');
  // wisienki: wąska wieża z dwiema kulkami na szczycie
  rect(c, 37, 9, 3, 17, 'R'); rect(c, 36, 6, 2, 2, 'r'); rect(c, 39, 6, 2, 2, 'r'); px(c, 38, 5, 'M'); px(c, 37, 5, 'M');
  lights(c, 38, 11, 1, 14, 'p');
  // słupek okna i parapet
  rect(c, 21, 2, 1, 24, 'B');
  rect(c, 0, 27, 44, 3, 'k'); rect(c, 1, 27, 42, 2, 'b');
  return c.map((r) => r.join(''));
}

export const SKYLINE_WINDOW_GRID = skylineWindow();
