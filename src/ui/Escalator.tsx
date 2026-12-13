import { useEffect, useState } from 'react';
import '../styles/escalator.css';
import { gridRects } from './Sprite';
import { mascotGrid, type MascotMood } from './sprites';

/**
 * Ruchome schody między piętrami mapy.
 * W górę: krótka scena — Tosia wjeżdża, zakłada garnitur i okulary (analityczka w akcji).
 * W dół: samo kliknięcie, bez animacji. Schody stoją na planszy jak każdy inny element mapy.
 */

type Look = 'apron' | 'suit' | 'suit-glasses';

/** Tosia w wybranym stroju: garnitur zastępuje fartuszek, okulary nakładane na oczy. */
export function tosiaGrid(look: Look, mood: MascotMood = 'happy'): string[] {
  const rows = mascotGrid(mood).map((r) => r.split(''));
  if (look !== 'apron') {
    // fartuszek (wiersze 16–21) → granatowo-szary garnitur z białą koszulą i krawatem
    for (let y = 16; y <= 21; y++) {
      for (let x = 0; x < 24; x++) {
        if ('mwpuU'.includes(rows[y][x])) rows[y][x] = 'n';
      }
    }
    for (const [x, y] of [[10, 16], [11, 16], [12, 16], [13, 16], [11, 17], [12, 17]]) rows[y][x] = 'w';
    for (const [x, y] of [[11, 17], [12, 17], [11, 18], [12, 18], [11, 19], [12, 19], [11, 20], [12, 20]]) rows[y][x] = 'R';
    rows[17][11] = 'R';
    rows[17][10] = 'w';
    rows[17][13] = 'w';
    // klapy marynarki
    for (const [x, y] of [[9, 16], [14, 16], [9, 17], [14, 17], [10, 18], [13, 18]]) rows[y][x] = 'k';
  }
  if (look === 'suit-glasses') {
    // oprawki: dwa prostokąty wokół oczu i mostek
    const frame = (x0: number) => {
      for (let x = x0; x <= x0 + 3; x++) { rows[9][x] = 'k'; rows[12][x] = 'k'; }
      for (let y = 9; y <= 12; y++) { rows[y][x0] = 'k'; rows[y][x0 + 3] = 'k'; }
      for (let y = 10; y <= 11; y++) for (let x = x0 + 1; x <= x0 + 2; x++) if (rows[y][x] === 'r' || rows[y][x] === 'y') rows[y][x] = 'u';
    };
    frame(5);
    frame(15);
    for (let x = 9; x <= 14; x++) rows[10][x] = 'k';
  }
  return rows.map((r) => r.join(''));
}

function TosiaFigure({ look, mood, size }: { look: Look; mood?: MascotMood; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden>
      {gridRects(tosiaGrid(look, mood))}
    </svg>
  );
}

/**
 * Schody ruchome w widoku z przodu: stopnie oddalają się ku górze, po bokach szklane balustrady
 * z zaokrąglonymi wejściami. 32×28; barwy z PALETTE.
 */
export const ESCALATOR_GRID: string[] = [
  '.............kkkkkk.............',
  '.........kkk.LLLLLL.kkk.........',
  '........kuuULOssssOLUuuk........',
  '........kuuULOssssOLUuuk........',
  '........kuuULSSSSSSLUuuk........',
  '........kuwULOssssOLUwuk........',
  '.......kuwULOssssssOLUwuk.......',
  '.......kuwULSSSSSSSSLUwuk.......',
  '.......kuwULOssssssOLUwuk.......',
  '.......kuuULOssssssOLUuuk.......',
  '.......kuuULSSSSSSSSLUuuk.......',
  '.......kuuULOssssssOLUuuk.......',
  '.......kuuULOssssssOLUuuk.......',
  '......kuuULSSSSSSSSSSLUuuk......',
  '......kuuULOssssssssOLUuuk......',
  '......kuuULOssssssssOLUuuk......',
  '......kuuULSSSSSSSSSSLUuuk......',
  '......kuuULOssssssssOLUuuk......',
  '.....kuuwULOssssssssOLUwuuk.....',
  '...kuuuwULSSSSSSSSSSSSLUwuuuk...',
  '...kuuwuULOssssssssssOLUuwuuk...',
  '..kuuuwuULOssssssssssOLUuwuuuk..',
  '..kuuwuuULSSSSSSSSSSSSLUuuwuuk..',
  '..kuuwuuULOssssssssssOLUuuwuuk..',
  '...kuuuuULOssssssssssOLUuuuuk...',
  '....kuuuULSSSSSSSSSSSSLUuuuk....',
  '.........YYYYYYYYYYYYYY.........',
  '.........kkkkkkkkkkkkkk.........',
];

export function EscalatorArt({ size, className }: { size: number; className?: string }) {
  return (
    <svg className={`escalator-art ${className ?? ''}`} width={size} height={(size * ESCALATOR_GRID.length) / 32} viewBox={`0 0 32 ${ESCALATOR_GRID.length}`} shapeRendering="crispEdges" aria-hidden>
      {gridRects(ESCALATOR_GRID)}
    </svg>
  );
}

/** Schody jako element planszy mapy: (x, y) to środek w % planszy. */
export function MapEscalator({ direction, x, y, onClick }: { direction: 'up' | 'down'; x: number; y: number; onClick: () => void }) {
  const label = direction === 'up' ? 'Schody ruchome na piętro 2: Analityczka w akcji' : 'Schody ruchome na parter: ścieżki 1–10';
  return (
    <div className={`map-escalator map-escalator-${direction}`} style={{ left: `${x}%`, top: `${y}%` }} role="listitem">
      <button onClick={onClick} aria-label={label} title={label}>
        <span className="map-escalator-art"><EscalatorArt size={84} /></span>
        <span className="node-num aisle-sign">{direction === 'up' ? 'Piętro 2 ▲' : 'Parter ▼'}</span>
      </button>
    </div>
  );
}

const PHASES: { at: number; look: Look; mood: MascotMood; text: string }[] = [
  { at: 0, look: 'apron', mood: 'happy', text: 'Jedziemy na górę…' },
  { at: 1100, look: 'suit', mood: 'think', text: 'Tu przyda się marynarka.' },
  { at: 2000, look: 'suit-glasses', mood: 'cheer', text: 'Analityczka w akcji!' },
];
const SCENE_MS = 3300;

/** Scena wjazdu na piętro 2. Wywołuje `onDone` po animacji (od razu przy ograniczonym ruchu). */
export function EscalatorScene({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { onDone(); return; }
    const timers = PHASES.slice(1).map((p, i) => window.setTimeout(() => setPhase(i + 1), p.at));
    timers.push(window.setTimeout(onDone, SCENE_MS));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(); };
    window.addEventListener('keydown', onKey);
    return () => { timers.forEach(clearTimeout); window.removeEventListener('keydown', onKey); };
  }, [onDone]);
  const p = PHASES[phase];
  return (
    <div className="escalator-scene" role="dialog" aria-label="Wjazd na piętro 2">
      <div className="escalator-stage">
        <EscalatorArt size={320} className="escalator-scene-art" />
        <div className="escalator-rider">
          {phase > 0 && <span key={phase} className="escalator-puff" aria-hidden />}
          <TosiaFigure look={p.look} mood={p.mood} size={88} />
        </div>
        <p key={phase} className="escalator-caption" role="status">{p.text}</p>
      </div>
      <button className="btn btn-small escalator-skip" onClick={onDone}>Pomiń</button>
    </div>
  );
}
