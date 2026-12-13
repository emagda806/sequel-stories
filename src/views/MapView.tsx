import { PATHS } from '../content/paths';
import { pathComplete, pathProgressRatio, useProgress } from '../state/progress';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';

/** Pozycje węzłów na planszy (w %), układ „wężyka”. */
const NODES: [number, number][] = [
  [9, 24], [29, 14], [50, 24], [71, 14], [91, 26],
  [90, 74], [70, 84], [50, 72], [30, 84], [10, 74],
];

const DECOR: { sprite: 'crate' | 'truck' | 'coin' | 'receipt'; x: number; y: number; size: number }[] = [
  { sprite: 'crate', x: 19, y: 48, size: 28 },
  { sprite: 'truck', x: 60, y: 46, size: 40 },
  { sprite: 'coin', x: 40, y: 50, size: 20 },
  { sprite: 'crate', x: 80, y: 50, size: 24 },
  { sprite: 'receipt', x: 3, y: 48, size: 22 },
];

export function MapView() {
  const progress = useProgress();
  const firstOpen = PATHS.findIndex((p) => p.lessons.length > 0 && !pathComplete(p, progress));

  return (
    <div className="map-view">
      <div className="map-intro">
        <h1 className="pixel-title">Mapa ścieżek</h1>
        <p>
          Sieć sklepów <strong>Koszyk</strong> potrzebuje analityczki. Każda ścieżka to jeden dział wiedzy: najpierw karta składni, potem quiz,
          a po jego zdaniu — zadania na prawdziwej bazie. Na końcu ścieżki czeka boss.
        </p>
      </div>

      <div className="map-board" role="list">
        <svg className="map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline points={NODES.map(([x, y]) => `${x},${y}`).join(' ')} />
        </svg>
        {DECOR.map((d, i) => (
          <div key={i} className="map-decor" style={{ left: `${d.x}%`, top: `${d.y}%` }} aria-hidden>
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
                <Sprite name={available ? p.sprite : 'lock'} size={36} dim={!available} />
                {done && <span className="node-star"><Sprite name="star" size={20} /></span>}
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
