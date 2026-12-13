import { PATHS } from '../content/paths';
import { pathComplete, pathProgressRatio, useProgress } from '../state/progress';
import { MapCart } from '../ui/MapCart';
import { MapProps } from '../ui/MapProps';
import { Mascot } from '../ui/Mascot';
import { PathReviewMeter, ReviewNote } from '../ui/ReviewWidgets';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';

/** Pozycje węzłów na planszy (w %): pętla po alejkach sklepu. */
const NODES: [number, number][] = [
  [9, 25], [29, 17], [50, 25], [71, 17], [91, 27],
  [90, 76], [70, 86], [50, 76], [30, 86], [10, 76],
];

type DecorSprite = 'cart' | 'crate' | 'receipt' | 'coin' | 'sparkle';
const DECOR: { sprite: DecorSprite; x: number; y: number; size: number; twinkle?: boolean }[] = [
  { sprite: 'crate', x: 95, y: 49, size: 34 },
  { sprite: 'crate', x: 95, y: 56, size: 28 },
  { sprite: 'receipt', x: 40, y: 96, size: 20 },
  { sprite: 'coin', x: 61, y: 6, size: 18 },
  { sprite: 'sparkle', x: 19, y: 6, size: 14, twinkle: true },
  { sprite: 'sparkle', x: 82, y: 95, size: 14, twinkle: true },
];

export function MapView() {
  const progress = useProgress();
  const firstOpen = PATHS.findIndex((p) => p.lessons.length > 0 && !pathComplete(p, progress));
  // wózek stoi przy alejce, którą teraz przerabiasz (gdy wszystko ukończone — przy ostatniej dostępnej)
  const cartIndex = firstOpen >= 0 ? firstOpen : Math.max(0, PATHS.map((p) => p.lessons.length > 0).lastIndexOf(true));

  return (
    <div className="map-view">
      <h1 className="pixel-title">Mapa ścieżek</h1>
      <div className="map-hello">
        <span className="map-hello-shop" aria-hidden><Sprite name="shop" size={128} /></span>
        <Mascot mood="happy">
          <p>
            Cześć! Jestem <strong>Tosia</strong> i prowadzę zmianę w sieci sklepów <strong>Truskaweczka</strong>. Szukamy analityczki — pomożesz?
          </p>
          <p>
            Każda ścieżka to jeden dział wiedzy: najpierw karta składni, potem quiz, a po jego zdaniu zadania na prawdziwej bazie sklepu.
            Na końcu ścieżki czeka boss.
          </p>
          <ReviewNote />
        </Mascot>
      </div>

      <div className="map-board" role="list">
        <svg className="map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline className="road-edge" points={NODES.map(([x, y]) => `${x},${y}`).join(' ')} />
          <polyline className="road" points={NODES.map(([x, y]) => `${x},${y}`).join(' ')} />
        </svg>
        {DECOR.map((d, i) => (
          <div key={i} className={`map-decor ${d.twinkle ? 'twinkle' : ''}`} style={{ left: `${d.x}%`, top: `${d.y}%`, animationDelay: `${i * 300}ms` }} aria-hidden>
            <Sprite name={d.sprite} size={d.size} />
          </div>
        ))}
        <MapProps />
        <MapCart nodes={NODES} index={cartIndex} />
        {PATHS.map((p, i) => {
          const [x, y] = NODES[i];
          const available = p.lessons.length > 0;
          const done = pathComplete(p, progress);
          const ratio = pathProgressRatio(p, progress);
          const state = done ? 'done' : !available ? 'locked' : i === firstOpen ? 'current' : 'open';
          const content = (
            <>
              <span className="node-tile">
                <Sprite name={p.sprite} size={44} dim={!available} />
                {!available && <span className="node-lock"><Sprite name="lock" size={22} /></span>}
                {done && <span className="node-star"><Sprite name="heart" size={22} /></span>}
                {state === 'current' && <span className="node-sparkle twinkle"><Sprite name="sparkle" size={18} /></span>}
              </span>
              <span className="node-num aisle-sign">Alejka {p.id}</span>
              <span className="node-title">{p.title}</span>
              {available ? (
                <span className="node-bar" aria-label={`Postęp ${Math.round(ratio * 100)}%`}><span style={{ width: `${ratio * 100}%` }} /></span>
              ) : (
                <span className="node-soon">wkrótce</span>
              )}
              {available && <PathReviewMeter pathId={p.id} />}
            </>
          );
          return (
            <div key={p.id} role="listitem" className={`map-node node-${state}`} style={{ left: `${x}%`, top: `${y}%` }}>
              {available ? (
                <a href={href({ name: 'path', pathId: p.id })} title={p.subtitle}>{content}</a>
              ) : (
                <div title={`${p.subtitle} — w przygotowaniu`}>{content}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
