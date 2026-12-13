import { Sprite } from './Sprite';

/** Kilka błysków i serduszek rozlatujących się z rogu elementu — przy sukcesie. */
const PIECES: { s: 'sparkle' | 'heart'; x: number; y: number; d: number; size: number }[] = [
  { s: 'sparkle', x: -34, y: -30, d: 0, size: 18 },
  { s: 'heart', x: 30, y: -36, d: 60, size: 16 },
  { s: 'sparkle', x: 44, y: 6, d: 120, size: 14 },
  { s: 'heart', x: -42, y: 8, d: 90, size: 12 },
  { s: 'sparkle', x: 4, y: -48, d: 150, size: 12 },
];

export function Burst() {
  return (
    <span className="burst" aria-hidden>
      {PIECES.map((p, i) => (
        <span key={i} className="burst-piece" style={{ ['--bx' as string]: `${p.x}px`, ['--by' as string]: `${p.y}px`, animationDelay: `${p.d}ms` }}>
          <Sprite name={p.s} size={p.size} />
        </span>
      ))}
    </span>
  );
}
