import { memo } from 'react';
import { STORIES } from '../content/extras/lokalizacja';
import { storyProgress, useProgress } from '../state/progress';
import { gridRects } from './Sprite';

/**
 * Ikona dodatku „Tosia szuka miejsca na sklep”: złożona mapka z Wisłą i czerwoną pinezką. 16×16, znaki z PALETTE.
 */
function mapPin(): string[] {
  const w = 16, h = 16;
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const rect = (x: number, y: number, rw: number, rh: number, ch: string) => {
    for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) if (yy >= 0 && yy < h && xx >= 0 && xx < w) g[yy][xx] = ch;
  };
  // mapka złożona w trzy pasy (środkowy ciemniejszy), z obrysem
  rect(0, 5, 16, 11, 'k');
  rect(1, 6, 4, 9, 'm'); rect(6, 6, 4, 9, 'g'); rect(11, 6, 4, 9, 'm');
  rect(5, 6, 1, 9, 'G'); rect(10, 6, 1, 9, 'G');
  // Wisła
  [[13, 6], [12, 7], [12, 8], [11, 9], [9, 10], [8, 11], [7, 12], [6, 13], [5, 14]].forEach(([x, y]) => rect(x, y, 2, 1, 'U'));
  // ulica
  rect(1, 12, 4, 1, 'w'); rect(11, 11, 4, 1, 'w');
  // pinezka: główka z błyskiem, szpilka i cień
  rect(4, 0, 6, 1, 'k'); rect(3, 1, 8, 5, 'k'); rect(4, 6, 6, 1, 'k'); rect(5, 7, 4, 1, 'k'); rect(6, 8, 2, 2, 'k');
  rect(4, 1, 6, 5, 'r'); rect(5, 6, 4, 1, 'R'); rect(6, 7, 2, 1, 'R'); rect(8, 2, 2, 4, 'R');
  rect(5, 2, 2, 2, 'w');
  rect(6, 10, 2, 1, 'k');
  return g.map((r) => r.join(''));
}

export const MAP_PIN_GRID = mapPin();

export const MapPinArt = memo(function MapPinArt({ size = 44, dim }: { size?: number; dim?: boolean }) {
  return (
    <svg className={`sprite ${dim ? 'sprite-dim' : ''}`} width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
      {gridRects(MAP_PIN_GRID)}
    </svg>
  );
});

/** Kafelek dodatku na planszy piętra 2, w stylu alejki. Pozycja w % planszy. */
export function MapStoryNode({ x, y }: { x: number; y: number }) {
  const pr = useProgress();
  const story = STORIES[0];
  const st = storyProgress(story, pr);
  const done = st.ok === st.total;
  return (
    <div role="listitem" className={`map-node map-story-node ${done ? 'node-done' : 'node-open'}`} style={{ left: `${x}%`, top: `${y}%` }}>
      <a href={`#/dodatek/${story.id}`} title={story.subtitle}>
        <span className="node-tile">
          <MapPinArt />
        </span>
        <span className="node-num aisle-sign story-sign">Dodatek</span>
        <span className="node-title">Nowy sklep</span>
        <span className="node-bar" aria-label={`Dobre odpowiedzi: ${st.ok} z ${st.total}`}><span style={{ width: `${(st.ok / st.total) * 100}%` }} /></span>
      </a>
    </div>
  );
}

/** Osiągnięcie dodatku w Gablocie: zdobyte, gdy ostatnie odpowiedzi na wszystkie pytania są poprawne; złote, gdy wszystkie za pierwszym razem. */
export function StoryShelf() {
  const pr = useProgress();
  return (
    <section className="story-shelf">
      <h2 className="pixel-title">Osiągnięcia z dodatków</h2>
      <div className="shelf">
        <div className="shelf-row">
          {STORIES.map((story) => {
            const st = storyProgress(story, pr);
            const earned = st.ok === st.total;
            const gold = earned && st.firstOk === st.total;
            return (
              <a key={story.id} className={`shelf-item story-achievement ${earned ? 'is-earned' : 'is-locked'} ${gold ? 'is-gold' : ''}`} href={`#/dodatek/${story.id}${earned || st.answered === 0 ? '' : '/podsumowanie'}`}>
                <span className="story-medal"><MapPinArt size={64} dim={!earned} /></span>
                <span className="shelf-name">Lokalizatorka</span>
                <span className="shelf-meta small">
                  {gold ? 'złota: wszystko za pierwszym razem' : earned ? 'zdobyte: wszystkie odpowiedzi dobre' : `dobrze ${st.ok}/${st.total}`}
                </span>
              </a>
            );
          })}
          <div className="shelf-board" aria-hidden />
        </div>
      </div>
    </section>
  );
}
