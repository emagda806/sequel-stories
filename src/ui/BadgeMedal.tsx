import type { Path } from '../content/types';
import { gridRects, Sprite } from './Sprite';

const TAIL = (c: string) => ['kkkkk', `k${c}${c}${c}k`, `k${c}${c}${c}k`, `k${c}${c}${c}k`, `k${c}${c}${c}k`, `k${c}k${c}k`, 'kk.kk'];
const ribbon = (a: string, b: string) => TAIL(a).map((r, i) => r + '..' + TAIL(b)[i]);

/** Kolor ramki odznaki: owocowe stopnie zamiast brązu i srebra, na końcu złota (finał). */
export type BadgeTier = 'strawberry' | 'mint' | 'blueberry' | 'plum' | 'peach' | 'gold';

export const TIER_LABEL: Record<BadgeTier, string> = {
  strawberry: 'truskawkowa',
  mint: 'miętowa',
  blueberry: 'jagodowa',
  plum: 'śliwkowa',
  peach: 'brzoskwiniowa',
  gold: 'złota',
};

/** Wstążka w kolorach stopnia: ciemniejszy i jaśniejszy odcień. */
const TIER_RIBBON: Record<BadgeTier, [string, string]> = {
  strawberry: ['r', 'p'],
  mint: ['G', 'm'],
  blueberry: ['U', 'u'],
  plum: ['L', 'l'],
  peach: ['O', 'o'],
  gold: ['Y', 'y'],
};

/** Ścieżki 1–3 truskawkowa, 4–7 miętowa, 8–10 jagodowa, 11–14 śliwkowa, 15–17 brzoskwiniowa, 18 (finał) złota. */
export function badgeTier(pathId: number): BadgeTier {
  if (pathId <= 3) return 'strawberry';
  if (pathId <= 7) return 'mint';
  if (pathId <= 10) return 'blueberry';
  if (pathId <= 14) return 'plum';
  if (pathId <= 17) return 'peach';
  return 'gold';
}

/** Rozeta z produktem ścieżki; złota dostaje błysk. */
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
          {gridRects(earned ? ribbon(...TIER_RIBBON[tier]) : ribbon('s', 's'))}
        </svg>
      )}
      {!earned && big && <span className="medal-lock"><Sprite name="lock" size={20} /></span>}
      {earned && tier === 'gold' && <span className="medal-shine twinkle"><Sprite name="sparkle" size={big ? 20 : 12} /></span>}
    </span>
  );
}
