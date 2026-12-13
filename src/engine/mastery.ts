import { MASTERY_CONFIG } from '../config/mastery';
import { REVIEWS } from '../content/review';
import type { Path, PathReview } from '../content/types';
import { pathReviewStats, reviewCatalog } from './review';
import type { Progress } from '../state/progress';
import { pathComplete, pathXp } from '../state/progress';

export type MasteryLevel = 'cwiczone' | 'opanowane' | 'mistrzowskie';

export const LEVEL_LABEL: Record<MasteryLevel, string> = {
  cwiczone: 'ćwiczone',
  opanowane: 'opanowane',
  mistrzowskie: 'mistrzowskie',
};
/** Ramka odznaki dla poziomu. */
export const LEVEL_FRAME: Record<MasteryLevel, 'bronze' | 'silver' | 'gold'> = {
  cwiczone: 'bronze',
  opanowane: 'silver',
  mistrzowskie: 'gold',
};
export const LEVEL_FRAME_LABEL: Record<MasteryLevel, string> = {
  cwiczone: 'brązowa',
  opanowane: 'srebrna',
  mistrzowskie: 'złota',
};
const RANK: Record<MasteryLevel, number> = { cwiczone: 1, opanowane: 2, mistrzowskie: 3 };

export type MasteryConfig = typeof MASTERY_CONFIG;

export interface PathEvaluation {
  complete: boolean;
  /** Wynik quizów ścieżki 0..1 (średnia z lekcji, wg `quizBasis`). */
  quiz: number;
  /** Zadania z lekcji (bez bossa). */
  problemCount: number;
  /** Rozwiązane bez podpowiedzi i bez podglądu rozwiązania. */
  noHintCount: number;
  noHint: number;
  hintedCount: number;
  revealedCount: number;
  bossSolved: boolean;
  /** Boss zaliczony wg configu (np. bez odsłaniania rozwiązania). */
  boss: boolean;
  level: MasteryLevel | null;
  /** Co brakuje do kolejnego poziomu (puste przy mistrzowskim). */
  nextGaps: string[];
  next: MasteryLevel | null;
}

/** Procent bez zaokrąglania w górę, żeby 69,5% nie wyglądało jak spełnione 70%. */
export const pct = (x: number) => `${Math.floor(x * 100 + 1e-9)}%`;

function gapsFor(e: Pick<PathEvaluation, 'quiz' | 'noHint' | 'boss'>, t: MasteryConfig['opanowane']): string[] {
  const gaps: string[] = [];
  if (e.quiz < t.minQuiz) gaps.push(`quiz co najmniej ${pct(t.minQuiz)} (masz ${pct(e.quiz)})`);
  if (e.noHint < t.minNoHint) gaps.push(`co najmniej ${pct(t.minNoHint)} zadań bez podpowiedzi (masz ${pct(e.noHint)})`);
  if (t.requireBoss && !e.boss) gaps.push('boss bez podglądu rozwiązania');
  return gaps;
}

export function evaluatePath(path: Path, pr: Progress, cfg: MasteryConfig = MASTERY_CONFIG): PathEvaluation {
  const lessons = path.lessons;
  const quizScores = lessons.map((l) => {
    const q = pr.quizzes[l.id];
    if (!q) return 0;
    return cfg.quizBasis === 'first' ? (q.first ?? q.best) : q.best;
  });
  const quiz = quizScores.length ? quizScores.reduce((a, b) => a + b, 0) / quizScores.length : 0;

  const problems = lessons.flatMap((l) => l.problems);
  let noHintCount = 0, hintedCount = 0, revealedCount = 0;
  for (const p of problems) {
    const pp = pr.problems[p.id];
    if (!pp?.solved) continue;
    if (pp.revealed) revealedCount++;
    else if ((pp.hintsUsed ?? 0) > 0) hintedCount++;
    else noHintCount++;
  }
  const problemCount = problems.length;
  const noHint = problemCount ? noHintCount / problemCount : 0;

  const bp = path.boss ? pr.problems[path.boss.id] : undefined;
  const bossSolved = !path.boss || !!bp?.solved;
  const boss = bossSolved && (!path.boss || !cfg.bossRequiresNoReveal || !bp?.revealed);

  const complete = pathComplete(path, pr);
  const meets = (t: MasteryConfig['opanowane']) => gapsFor({ quiz, noHint, boss }, t).length === 0;
  const level: MasteryLevel | null = !complete ? null : meets(cfg.mistrzowskie) ? 'mistrzowskie' : meets(cfg.opanowane) ? 'opanowane' : 'cwiczone';
  const next: MasteryLevel | null = level === 'mistrzowskie' ? null : level === 'opanowane' ? 'mistrzowskie' : 'opanowane';
  const nextGaps = next ? gapsFor({ quiz, noHint, boss }, cfg[next]) : [];

  return { complete, quiz, problemCount, noHintCount, noHint, hintedCount, revealedCount, bossSolved, boss, level, next, nextGaps };
}

// ------------------------------------------------------------------ najlepsze wyniki
export interface PathRecord {
  level: MasteryLevel;
  quiz: number;
  noHint: number;
  noHintCount: number;
  problemCount: number;
  boss: boolean;
  /** Dzień uzyskania tego wyniku, RRRR-MM-DD (czas lokalny). */
  date: string;
  /** Najwięcej XP zdobytego na tej ścieżce — powtórka nie obniża XP. */
  xp: number;
}

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Czy wynik `a` jest lepszy od `b` (poziom, potem suma quiz + bez podpowiedzi, potem boss). */
export function betterRecord(a: Omit<PathRecord, 'date' | 'xp'>, b: Omit<PathRecord, 'date' | 'xp'> | undefined): boolean {
  if (!b) return true;
  if (RANK[a.level] !== RANK[b.level]) return RANK[a.level] > RANK[b.level];
  const sa = a.quiz + a.noHint, sb = b.quiz + b.noHint;
  if (Math.abs(sa - sb) > 1e-9) return sa > sb;
  return a.boss && !b.boss;
}

/** Aktualizuje najlepsze wyniki ukończonych ścieżek; zwraca ten sam obiekt, gdy nic się nie zmienia. */
export function syncRecords(paths: Path[], pr: Progress, now: Date = new Date()): Progress {
  let records = pr.pathRecords ?? {};
  let changed = false;
  for (const path of paths) {
    const key = String(path.id);
    const old = records[key];
    const e = evaluatePath(path, pr);
    const xp = pathXp(path, pr);
    if (e.level) {
      const cand = { level: e.level, quiz: e.quiz, noHint: e.noHint, noHintCount: e.noHintCount, problemCount: e.problemCount, boss: e.boss };
      if (betterRecord(cand, old)) {
        records = { ...records, [key]: { ...cand, date: isoDay(now), xp: Math.max(xp, old?.xp ?? 0) } };
        changed = true;
        continue;
      }
    }
    if (old && xp > old.xp) {
      records = { ...records, [key]: { ...old, xp } };
      changed = true;
    }
  }
  return changed ? { ...pr, pathRecords: records } : pr;
}

// ------------------------------------------------------------------ eksport do skills.md
export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
};

const cell = (s: string) => s.replace(/\|/g, '\\|');

export function skillsMarkdown(paths: Path[], pr: Progress, today: string = isoDay(new Date()), reviews: PathReview[] = REVIEWS): string {
  const lines = [
    '| Umiejętność | Poziom | Quiz | Bez podpowiedzi | Boss | Data | Utrwalone | Do powtórki |',
    '|---|---|---|---|---|---|---|---|',
  ];
  const catalog = reviewCatalog(paths, reviews);
  for (const path of paths) {
    const r = pr.pathRecords?.[String(path.id)];
    if (!r) continue;
    const st = pathReviewStats(catalog, pr.review, path.id, today);
    const consolidated = st.total ? pct(st.consolidated / st.total) : '–';
    lines.push(`| ${cell(path.title)} | ${LEVEL_LABEL[r.level]} | ${pct(r.quiz)} | ${pct(r.noHint)} (${r.noHintCount}/${r.problemCount}) | ${r.boss ? 'zaliczony' : 'z podglądem rozwiązania'} | ${formatDate(r.date)} | ${consolidated} | ${st.dueToday} |`);
  }
  return lines.join('\n') + '\n';
}
