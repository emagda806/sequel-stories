import type { Path } from '../content/types';
import { gridRects, Sprite } from './Sprite';

const TAIL = (c: string) => ['kkkkk', `k${c}${c}${c}k`, `k${c}${c}${c}k`, `k${c}${c}${c}k`, `k${c}${c}${c}k`, `k${c}k${c}k`, 'kk.kk'];
const ribbon = (a: string, b: string) => TAIL(a).map((r, i) => r + '..' + TAIL(b)[i]);

/** Kolor ramki odznaki: zamiast brązu, srebra i złota mamy brzoskwinię, lawendę i masłowy żółty. */
export type BadgeTier = 'peach' | 'lavender' | 'butter';

export const TIER_LABEL: Record<BadgeTier, string> = {
  peach: 'brzoskwiniowa',
  lavender: 'lawendowa',
  butter: 'masłowa',
};

/** Ścieżki 1–3 → brzoskwinia, 4–7 → lawenda, 8–10 → masłowy żółty. */
export function badgeTier(pathId: number): BadgeTier {
  return pathId <= 3 ? 'peach' : pathId <= 7 ? 'lavender' : 'butter';
}

/** Rozeta z produktem ścieżki; masłowa dostaje błysk. */
export function BadgeMedal({ path, earned, size = 'big' }: { path: Path; earned: boolean; size?: 'big' | 'small' }) {
  const tier = badgeTier(path.id);
  const big = size === 'big';
  return (
    <span className={`medal medal-${tier} medal-${size} ${earned ? 'medal-earned' : 'medal-locked'}`} aria-hidden>
      <span className="medal-face">
        <Sprite name={path.sprite} size={big ? 44 : 22} dim={!earned} />
      </span>
      {big && (
        <svg className="medal-ribbon" width={48} height={28} viewBox="0 0 12 7" shapeRendering="crispEdges">
          {gridRects(earned ? ribbon('p', 'm') : ribbon('s', 's'))}
        </svg>
      )}
      {!earned && big && <span className="medal-lock"><Sprite name="lock" size={20} /></span>}
      {earned && tier === 'butter' && <span className="medal-shine twinkle"><Sprite name="sparkle" size={big ? 20 : 12} /></span>}
    </span>
  );
}
