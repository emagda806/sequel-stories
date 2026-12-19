import { memo } from 'react';
import { gridRects } from './Sprite';

/**
 * Wejście do dodatku „Tosia szuka miejsca na sklep”: tablica korkowa z mapą miasta.
 * Wisła, ulice, dwie pinezki obecnych sklepów i złota pinezka kandydata. 28×16, znaki z PALETTE.
 */
function cityBoard(): string[] {
  const w = 28, h = 16;
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const rect = (x: number, y: number, rw: number, rh: number, ch: string) => {
    for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) if (yy >= 0 && yy < h && xx >= 0 && xx < w) g[yy][xx] = ch;
  };
  // rama i korek
  rect(0, 0, w, 16, 'k');
  rect(1, 1, w - 2, 14, 'B');
  rect(2, 2, w - 4, 12, 'b');
  // mapa przypięta do korka
  rect(4, 3, 20, 10, 'm');
  rect(5, 4, 5, 3, 'g'); rect(16, 9, 6, 3, 'g'); // parki
  rect(4, 7, 20, 1, 'w'); rect(12, 3, 1, 10, 'w'); rect(19, 3, 1, 5, 'w'); // ulice
  // Wisła: od góry po prawej do dołu w środku
  [[18, 3], [17, 4], [17, 5], [16, 6], [15, 7], [15, 8], [14, 9], [14, 10], [13, 11], [13, 12]].forEach(([x, y]) => rect(x, y, 2, 1, 'U'));
  // pinezki: dwa sklepy (różowe) i kandydat (złoty)
  rect(9, 8, 2, 2, 'R'); rect(9, 8, 1, 1, 'r');
  rect(20, 5, 2, 2, 'R'); rect(20, 5, 1, 1, 'r');
  rect(6, 10, 2, 2, 'Y'); rect(6, 10, 1, 1, 'y');
  // karteczka w rogu
  rect(22, 10, 4, 3, 'y'); rect(23, 11, 2, 1, 'Y');
  return g.map((r) => r.join(''));
}

const GRID = cityBoard();

export const StoryBoardArt = memo(function StoryBoardArt({ scale = 3 }: { scale?: number }) {
  const w = GRID[0].length, h = GRID.length;
  return (
    <svg className="map-story-art" width={w * scale} height={h * scale} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      {gridRects(GRID)}
    </svg>
  );
});

/** Tablica na ścianie biura (piętro 2), pozycja w % planszy. */
export function MapStoryEntry({ x, y }: { x: number; y: number }) {
  return (
    <div className="map-story" style={{ left: `${x}%`, top: `${y}%` }}>
      <a href="#/dodatek/lokalizacja" title="Dodatek: geografia w BigQuery">
        <StoryBoardArt />
        <span className="map-story-label">Dodatek: nowy sklep</span>
      </a>
    </div>
  );
}
