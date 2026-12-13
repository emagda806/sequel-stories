import { PATHS } from '../content/paths';
import { pathComplete, pathProgressRatio, useProgress } from '../state/progress';
import { Mascot } from '../ui/Mascot';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';

/** Pozycje węzłów na planszy (w %), układ „wężyka”. */
const NODES: [number, number][] = [
  [9, 24], [29, 14], [50, 24], [71, 14], [91, 26],
  [90, 74], [70, 84], [50, 72], [30, 84], [10, 74],
];

const DECOR: { sprite: 'flower' | 'heart' | 'sparkle' | 'crate'; x: number; y: number; size: number; twinkle?: boolean }[] = [
  { sprite: 'flower', x: 19, y: 48, size: 28 },
  { sprite: 'crate', x: 60, y: 47, size: 36 },
  { sprite: 'heart', x: 40, y: 50, size: 18 },
  { sprite: 'flower', x: 81, y: 50, size: 24 },
  { sprite: 'sparkle', x: 4, y: 50, size: 18, twinkle: true },
  { sprite: 'sparkle', x: 97, y: 50, size: 14, twinkle: true },
  { sprite: 'heart', x: 39, y: 7, size: 14 },
  { sprite: 'flower', x: 61, y: 94, size: 20 },
];

export function MapView() {
  const progress = useProgress();
  const firstOpen = PATHS.findIndex((p) => p.lessons.length > 0 && !pathComplete(p, progress));

  return (
    <div className="map-view">
      <div className="map-hello">
        <h1 className="pixel-title">Mapa ścieżek</h1>
        <Mascot mood="happy">
          <p>
            Cześć! Jestem <strong>Tosia</strong> i prowadzę zmianę w sieci sklepów <strong>Koszyk</strong>. Szukamy analityczki — pomożesz?
          </p>
          <p>
            Każda ścieżka to jeden dział wiedzy: najpierw karta składni, potem quiz, a po jego zdaniu zadania na prawdziwej bazie sklepu.
            Na końcu ścieżki czeka boss.
          </p>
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
              <span className="node-num">{p.id}</span>
              <span className="node-title">{p.title}</span>
              {available ? (
                <span className="node-bar" aria-label={`Postęp ${Math.round(ratio * 100)}%`}><span style={{ width: `${ratio * 100}%` }} /></span>
              ) : (
                <span className="node-soon">wkrótce</span>
              )}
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
