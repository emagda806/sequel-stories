import { useEffect, useState } from 'react';
import '../styles/elevator.css';
import {
  APPLE_FRAME_GRID, BANAN_GRID, CABINET_GRID, CHERRY_FRAME_GRID, ELEVATOR_GRID, GOLD_TOMATO_GRID,
  LEMON_FRAME_GRID, MALINKI_GRID, PEAR_FRAME_GRID, POMIDOR_GRID,
} from './characters';
import { tosiaGrid } from './Escalator';
import { SKYLINE_WINDOW_GRID } from './skyline';
import { gridRects } from './Sprite';
import type { MascotMood } from './sprites';

/**
 * Winda na piętro 3 (rekrutacja).
 * W górę: scena — Tosia wsiada na piętrze 2, winda jedzie, drzwi otwierają się w gabinecie,
 * gdzie czekają Malinki z HR, Banan z IT i prezes Pomidor. W dół: samo kliknięcie.
 */

/** Siatka pikseli jako SVG; `size` to szerokość w px, wysokość wynika z proporcji siatki. */
export function PixelFigure({ grid, size, className }: { grid: string[]; size: number; className?: string }) {
  const w = grid[0].length;
  const h = grid.length;
  return (
    <svg className={className} width={size} height={(size * h) / w} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      {gridRects(grid)}
    </svg>
  );
}

function Tosia({ mood = 'happy', size }: { mood?: MascotMood; size: number }) {
  return <PixelFigure grid={tosiaGrid('suit-glasses', mood)} size={size} />;
}

export type Speaker = 'malinki' | 'banan' | 'pomidor';

/** Gabinet: Malinki z lewej, prezes Pomidor za biurkiem, Banan z prawej. `scale` — piksele na punkt siatki. */
export function InterviewPanel({ scale, speaker, say }: { scale: number; speaker?: Speaker | null; say?: string }) {
  const who = (id: Speaker, grid: string[], label: string) => (
    <div className={`interview-person interview-${id} ${speaker === id ? 'speaking' : ''}`}>
      {speaker === id && say && <p key={say} className="interview-bubble">{say}</p>}
      <PixelFigure grid={grid} size={grid[0].length * scale} />
      <span className="interview-name">{label}</span>
    </div>
  );
  return (
    <div className="interview-panel" style={{ ['--px' as string]: `${scale}px` }}>
      {who('malinki', MALINKI_GRID, 'Malinki, HR')}
      <div className="interview-boss">
        {who('pomidor', POMIDOR_GRID, 'Pomidor, prezes')}
        <div className="interview-desk" aria-hidden>
          <span className="interview-plate">PREZES</span>
          <span className="interview-statuette"><PixelFigure grid={GOLD_TOMATO_GRID} size={16 * scale * 0.6} /></span>
        </div>
      </div>
      {who('banan', BANAN_GRID, 'Banan, IT')}
    </div>
  );
}

/** Wystrój gabinetu: obrazy z owocami w złotych ramach i gablotka z trofeami. Pozycje w % rodzica. */
export const OFFICE_DECOR: { id: string; grid: string[]; x: number; y: number; zoom?: number; floor?: boolean }[] = [
  { id: 'window', grid: SKYLINE_WINDOW_GRID, x: 20, y: 28, zoom: 1.15 },
  { id: 'lemon', grid: LEMON_FRAME_GRID, x: 35, y: 24 },
  { id: 'cherry', grid: CHERRY_FRAME_GRID, x: 48, y: 21 },
  { id: 'pear', grid: PEAR_FRAME_GRID, x: 62, y: 24 },
  { id: 'apple', grid: APPLE_FRAME_GRID, x: 90, y: 26 },
  // meble stoją na podłodze przy ścianie: y to dolna krawędź (klasa office-decor-floor)
  { id: 'cabinet', grid: CABINET_GRID, x: 75, y: 59, zoom: 1.4, floor: true },
];

export function OfficeDecor({ scale, items = OFFICE_DECOR }: { scale: number; items?: typeof OFFICE_DECOR }) {
  return (
    <>
      {items.map((d) => (
        <div key={d.id} className={`map-decor office-decor office-decor-${d.id} ${d.floor ? 'office-decor-floor' : ''}`} style={{ left: `${d.x}%`, top: `${d.y}%` }} aria-hidden>
          <PixelFigure grid={d.grid} size={d.grid[0].length * scale * (d.zoom ?? 1)} />
        </div>
      ))}
    </>
  );
}

/** Scena: obrazy po bokach gabinetu (pośrodku stoją postacie). */
const SCENE_DECOR: typeof OFFICE_DECOR = [
  { id: 'lemon', grid: LEMON_FRAME_GRID, x: 8, y: 30 },
  { id: 'cherry', grid: CHERRY_FRAME_GRID, x: 92, y: 30 },
];

/** Winda jako element planszy mapy: (x, y) to środek w % planszy. */
export function MapElevator({ direction, x, y, onClick }: { direction: 'up' | 'down'; x: number; y: number; onClick: () => void }) {
  const label = direction === 'up' ? 'Winda na piętro 3: Rekrutacja' : 'Winda na piętro 2: Analityczka w akcji';
  return (
    <div className={`map-escalator map-elevator map-elevator-${direction}`} style={{ left: `${x}%`, top: `${y}%` }} role="listitem">
      <button onClick={onClick} aria-label={label} title={label}>
        <span className="map-escalator-art"><PixelFigure grid={ELEVATOR_GRID} size={66} /></span>
        <span className="node-num aisle-sign">{direction === 'up' ? 'Piętro 3 ▲' : 'Piętro 2 ▼'}</span>
      </button>
    </div>
  );
}

type Step = { at: number; name: StepName; caption?: string; speaker?: Speaker; say?: string };
type StepName = 'hall' | 'open' | 'walk' | 'in' | 'close' | 'ride' | 'ding' | 'open3' | 'office';
const STEPS: Step[] = [
  { at: 0, name: 'hall', caption: 'Rekrutacja jest na ostatnim piętrze.' },
  { at: 700, name: 'open', caption: 'Rekrutacja jest na ostatnim piętrze.' },
  { at: 1300, name: 'walk', caption: 'Rekrutacja jest na ostatnim piętrze.' },
  { at: 2100, name: 'in', caption: 'Piętro 3, proszę.' },
  { at: 2500, name: 'close', caption: 'Piętro 3, proszę.' },
  { at: 3100, name: 'ride', caption: 'Jedziemy na górę…' },
  { at: 4800, name: 'ding', caption: 'Ding! Piętro 3.' },
  { at: 5300, name: 'open3', caption: 'Ding! Piętro 3.' },
  { at: 6000, name: 'office', speaker: 'malinki', say: 'Dzień dobry! Zapraszamy na rozmowę.' },
  { at: 7600, name: 'office', speaker: 'banan', say: 'Będą też zadania na czas.' },
  { at: 9200, name: 'office', speaker: 'pomidor', say: 'Usiądź. Zaczynamy.' },
];
const SCENE_MS = 10900;
const ORDER: StepName[] = ['hall', 'open', 'walk', 'in', 'close', 'ride', 'ding', 'open3', 'office'];

/** Scena jazdy windą na piętro 3. Wywołuje `onDone` po animacji (od razu przy ograniczonym ruchu). */
export function ElevatorScene({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { onDone(); return; }
    const timers = STEPS.slice(1).map((s, k) => window.setTimeout(() => setI(k + 1), s.at));
    timers.push(window.setTimeout(onDone, SCENE_MS));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(); };
    window.addEventListener('keydown', onKey);
    return () => { timers.forEach(clearTimeout); window.removeEventListener('keydown', onKey); };
  }, [onDone]);

  const step = STEPS[i];
  const at = (name: StepName) => ORDER.indexOf(step.name) >= ORDER.indexOf(name);
  const is = (...names: StepName[]) => names.includes(step.name);
  const doorsOpen = is('open', 'walk', 'in', 'open3', 'office');
  const cls = [
    'lift-stage',
    doorsOpen ? 'doors-open' : '',
    is('walk') ? 'walking' : '',
    at('ride') ? 'risen' : '',
    is('ride') ? 'riding' : '',
    is('ding') ? 'ding' : '',
    at('office') ? 'office-on' : '',
  ].join(' ');

  return (
    <div className="lift-scene" role="dialog" aria-label="Jazda windą na piętro 3">
      <div className={cls}>
        <div className="lift-building" aria-hidden>
          <div className="lift-floor lift-floor-3"><span className="lift-floor-sign">3 · Rekrutacja</span></div>
          <div className="lift-shaft" />
          <div className="lift-floor lift-floor-2"><span className="lift-floor-sign">2 · Analityczka w akcji</span></div>
        </div>
        <div className="lift-car" aria-hidden>
          <div className="lift-display">
            {is('ride') && <span className="lift-arrow">▲</span>}
            {at('ding') ? 3 : 2}
          </div>
          <div className="lift-doorway">
            <div className="lift-cabin">
              {at('in') && <span className="lift-tosia-in"><Tosia mood={at('ding') ? 'cheer' : 'happy'} size={84} /></span>}
            </div>
            <div className="lift-door lift-door-l" />
            <div className="lift-door lift-door-r" />
          </div>
        </div>
        {!at('in') && (
          <div className="lift-walker" aria-hidden><Tosia mood="happy" size={84} /></div>
        )}
        <div className="lift-office" aria-hidden={!at('office')}>
          <OfficeDecor scale={3} items={SCENE_DECOR} />
          <InterviewPanel scale={4} speaker={step.speaker} say={step.say} />
          <span className="lift-office-tosia"><Tosia mood="think" size={80} /></span>
        </div>
      </div>
      {step.caption && <p key={step.caption} className="lift-caption" role="status">{step.caption}</p>}
      {step.say && <p className="lift-sr" role="status">{step.say}</p>}
      <button className="btn btn-small escalator-skip" onClick={onDone}>Pomiń</button>
    </div>
  );
}
