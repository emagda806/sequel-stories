import { memo, type ReactNode } from 'react';
import { gridRects } from './Sprite';
import { mascotGrid, type MascotMood } from './sprites';

export type { MascotMood };

/** Truskawka Tosia — sama postać. */
export const MascotSprite = memo(function MascotSprite({ mood = 'happy', size = 72 }: { mood?: MascotMood; size?: number }) {
  return (
    <svg className={`mascot-sprite mascot-${mood}`} width={size} height={size} viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden>
      {gridRects(mascotGrid(mood))}
    </svg>
  );
});

interface MascotProps {
  mood?: MascotMood;
  children: ReactNode;
  size?: number;
  /** Ogłaszanie zmian czytnikom ekranu (dla komentarzy do odpowiedzi). */
  live?: boolean;
  className?: string;
}

/** Tosia z dymkiem jak w komiksie. Klucz `key` na rodzicu odtwarza animację podskoku. */
export function Mascot({ mood = 'happy', children, size = 72, live, className }: MascotProps) {
  return (
    <div className={`mascot mascot-${mood} ${className ?? ''}`} role={live ? 'status' : undefined}>
      <div className="mascot-figure">
        <MascotSprite mood={mood} size={size} />
        <span className="mascot-name">Tosia</span>
      </div>
      <div className="bubble">
        <svg className="bubble-tail" width="18" height="18" viewBox="0 0 6 6" shapeRendering="crispEdges" aria-hidden>
          <rect x="3" y="0" width="3" height="1" className="t-ink" />
          <rect x="2" y="1" width="1" height="1" className="t-ink" />
          <rect x="3" y="1" width="3" height="1" className="t-fill" />
          <rect x="1" y="2" width="1" height="1" className="t-ink" />
          <rect x="2" y="2" width="4" height="1" className="t-fill" />
          <rect x="0" y="3" width="1" height="1" className="t-ink" />
          <rect x="1" y="3" width="5" height="1" className="t-fill" />
          <rect x="1" y="4" width="1" height="1" className="t-ink" />
          <rect x="2" y="4" width="4" height="1" className="t-fill" />
          <rect x="2" y="5" width="4" height="1" className="t-ink" />
        </svg>
        <span className="visually-hidden">Tosia mówi: </span>
        {children}
      </div>
    </div>
  );
}
