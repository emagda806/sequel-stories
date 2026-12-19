import { useSyncExternalStore } from 'react';
import { PATHS } from '../content/paths';
import type { Answer, Lesson, Path, Problem } from '../content/types';
import type { Story } from '../content/extras/story';
import { REVIEWS } from '../content/review';
import { isoDay, syncRecords, type PathRecord } from '../engine/mastery';
import { applyGrade, buildSession, syncReview, type ReviewGrade, type ReviewState } from '../engine/review';

export interface ProblemProgress {
  solved: boolean;
  attempts: number; // nieudane sprawdzenia
  revealed: boolean; // czy rozwiązanie zostało odsłonięte przed rozwiązaniem
  sql?: string;
  solvedAt?: string;
  /** Ile podpowiedzi odsłonięto przed rozwiązaniem (brak = 0). */
  hintsUsed?: number;
}
export interface QuizProgress {
  best: number; // najlepszy wynik 0..1
  passed: boolean;
  attempts: number;
  /** Wynik pierwszego podejścia 0..1 (brak przy starych zapisach — wtedy liczy się `best`). */
  first?: number;
}
export interface Progress {
  version: 1;
  quizzes: Record<string, QuizProgress>;
  problems: Record<string, ProblemProgress>;
  cardsRead: Record<string, boolean>;
  /** Najlepszy wynik opanowania każdej ukończonej ścieżki (klucz = id ścieżki). */
  pathRecords?: Record<string, PathRecord>;
  /** Powtórki: odstępy, terminy, historia odpowiedzi, dzisiejsza sesja. */
  review?: ReviewState;
  /** Dodatki-opowieści: ostatnia odpowiedź na każde pytanie (klucz = id pytania). */
  story?: Record<string, StoryAnswer>;
}

export interface StoryAnswer {
  ok: boolean;
  answer: Answer;
  attempts: number;
  /** Czy pierwsza odpowiedź była poprawna. */
  firstOk: boolean;
}

const KEY = 'sequel-stories:progress:v1';
export const emptyProgress = (): Progress => ({ version: 1, quizzes: {}, problems: {}, cardsRead: {}, pathRecords: {} });

// ------------------------------------------------------------------ XP (czyste funkcje)
export const XP = {
  card: 10,
  quiz: 50,
  problem: { 1: 20, 2: 35, 3: 50 } as Record<1 | 2 | 3, number>,
  boss: 150,
  /** Za każde pytanie dodatku z poprawną (ostatnią) odpowiedzią. */
  storyQuestion: 10,
  /** Gdy rozwiązanie odsłonięto przed własnym rozwiązaniem. */
  revealedFactor: 0.25,
};

export function problemXp(p: Problem, pp: ProblemProgress | undefined): number {
  if (!pp?.solved) return 0;
  const base = p.boss ? XP.boss : XP.problem[p.difficulty];
  return Math.round(pp.revealed ? base * XP.revealedFactor : base);
}

/** XP z bieżącego przejścia ścieżki. */
export function pathXp(path: Path, pr: Progress): number {
  let xp = 0;
  for (const l of path.lessons) {
    if (pr.cardsRead[l.id]) xp += XP.card;
    if (pr.quizzes[l.id]?.passed) xp += XP.quiz;
    for (const p of l.problems) xp += problemXp(p, pr.problems[p.id]);
  }
  if (path.boss) xp += problemXp(path.boss, pr.problems[path.boss.id]);
  return xp;
}

/** Łączne XP: przy powtórce ścieżki liczy się lepsze z bieżącego przejścia i rekordu. */
export function totalXp(paths: Path[], pr: Progress): number {
  let xp = 0;
  for (const path of paths) xp += Math.max(pathXp(path, pr), pr.pathRecords?.[String(path.id)]?.xp ?? 0);
  return xp + storyXp(pr);
}

/** Postęp dodatku: poprawne (ostatnia odpowiedź), z odpowiedzią, poprawne za pierwszym razem, wszystkie pytania. */
export function storyProgress(story: Story, pr: Progress) {
  const qs = story.chapters.flatMap((c) => c.quiz);
  const got = qs.map((q) => pr.story?.[q.id]).filter((a) => !!a);
  return { ok: got.filter((a) => a!.ok).length, answered: got.length, firstOk: got.filter((a) => a!.firstOk).length, total: qs.length };
}

/** XP z dodatków-opowieści. */
export const storyXp = (pr: Progress) => Object.values(pr.story ?? {}).filter((a) => a.ok).length * XP.storyQuestion;

/**
 * Poziomy rozłożone na cały kurs (ok. 1100 XP na ścieżkę, ok. 11 000 XP łącznie).
 * Próg poziomu n+1 = 50·n·(n+9): 500, 1100, 1800, 2600, 3500, 4500, 5600, 6800, 8100, 9500.
 * Mniej więcej jeden poziom na ścieżkę; najwyższy tytuł dopiero pod koniec kursu.
 */
const levelThreshold = (n: number) => 50 * n * (n + 9);
export const LEVEL_TITLES = [
  'Nowa na zmianie',
  'Kasa nr 1',
  'Układaczka półek',
  'Opiekunka alejki',
  'Kierowniczka zmiany',
  'Kierowniczka sklepu',
  'Analityczka zaopatrzenia',
  'Analityczka sieci',
  'Mistrzyni raportów',
  'Strażniczka danych',
  'Arcymistrzyni SQL',
];

export function levelInfo(xp: number): { level: number; current: number; needed: number; title: string } {
  let level = 1;
  while (xp >= levelThreshold(level)) level++;
  const prev = level > 1 ? levelThreshold(level - 1) : 0;
  const next = levelThreshold(level);
  return { level, current: xp - prev, needed: next - prev, title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)] };
}

// ------------------------------------------------------------------ odblokowywanie
/** Quiz otwiera się po przeczytaniu karty (stare zapisy z podejściem do quizu zostają otwarte). */
export const quizUnlocked = (l: Lesson, pr: Progress) => !!pr.cardsRead[l.id] || !!pr.quizzes[l.id];

export const problemsUnlocked = (l: Lesson, pr: Progress) => !!pr.quizzes[l.id]?.passed;

export function lessonUnlocked(path: Path, index: number, pr: Progress): boolean {
  if (index === 0) return true;
  return !!pr.quizzes[path.lessons[index - 1].id]?.passed;
}

export const lessonComplete = (l: Lesson, pr: Progress) =>
  !!pr.quizzes[l.id]?.passed && l.problems.every((p) => pr.problems[p.id]?.solved);

export const bossUnlocked = (path: Path, pr: Progress) => path.lessons.length > 0 && path.lessons.every((l) => pr.quizzes[l.id]?.passed);

export const pathComplete = (path: Path, pr: Progress) =>
  path.lessons.length > 0 && path.lessons.every((l) => lessonComplete(l, pr)) && (!path.boss || !!pr.problems[path.boss.id]?.solved);

export function pathProgressRatio(path: Path, pr: Progress): number {
  const units = path.lessons.flatMap((l) => [pr.quizzes[l.id]?.passed ?? false, ...l.problems.map((p) => pr.problems[p.id]?.solved ?? false)]);
  if (path.boss) units.push(pr.problems[path.boss.id]?.solved ?? false);
  return units.length ? units.filter(Boolean).length / units.length : 0;
}

// ------------------------------------------------------------------ magazyn w localStorage
function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Progress;
    return { ...emptyProgress(), ...parsed };
  } catch {
    return emptyProgress();
  }
}

export const today = () => isoDay(new Date());
const sync = (p: Progress) => syncReview(PATHS, REVIEWS, syncRecords(PATHS, p), today());

function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* brak miejsca / tryb prywatny — trudno */
  }
}

// rekordy i powtórki liczymy też przy starcie — dla ścieżek ukończonych wcześniej (jednorazowa migracja)
let current: Progress = emptyProgress();
if (typeof localStorage !== 'undefined') {
  const loaded = load();
  current = sync(loaded);
  // wynik migracji zapisujemy od razu, żeby terminy nie przeliczały się przy każdym starcie
  if (current !== loaded) save(current);
}
const listeners = new Set<() => void>();

export function updateProgress(fn: (p: Progress) => Progress): void {
  current = sync(fn(current));
  save(current);
  listeners.forEach((l) => l());
}

export function resetProgress(): void {
  updateProgress(() => emptyProgress());
}

export const getProgress = (): Progress => current;

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}

// wygodne mutacje
export function recordQuiz(lessonId: string, ratio: number, passed: boolean) {
  updateProgress((p) => {
    const prev = p.quizzes[lessonId];
    return {
      ...p,
      quizzes: {
        ...p.quizzes,
        [lessonId]: {
          best: Math.max(prev?.best ?? 0, ratio),
          passed: (prev?.passed ?? false) || passed,
          attempts: (prev?.attempts ?? 0) + 1,
          first: prev ? prev.first : ratio,
        },
      },
    };
  });
}

export function recordStoryAnswer(questionId: string, answer: Answer, ok: boolean) {
  updateProgress((p) => {
    const prev = p.story?.[questionId];
    return {
      ...p,
      story: { ...p.story, [questionId]: { ok, answer, attempts: (prev?.attempts ?? 0) + 1, firstOk: prev ? prev.firstOk : ok } },
    };
  });
}

export function patchProblem(problemId: string, patch: Partial<ProblemProgress>) {
  updateProgress((p) => {
    const prev: ProblemProgress = p.problems[problemId] ?? { solved: false, attempts: 0, revealed: false };
    return { ...p, problems: { ...p.problems, [problemId]: { ...prev, ...patch } } };
  });
}

export function markCardRead(lessonId: string) {
  updateProgress((p) => (p.cardsRead[lessonId] ? p : { ...p, cardsRead: { ...p.cardsRead, [lessonId]: true } }));
}

/** Odnotowuje odsłonięcie podpowiedzi — liczy się tylko, póki zadanie nie jest rozwiązane. */
export function recordHint(problemId: string, shown: number) {
  updateProgress((p) => {
    const prev: ProblemProgress = p.problems[problemId] ?? { solved: false, attempts: 0, revealed: false };
    if (prev.solved || (prev.hintsUsed ?? 0) >= shown) return p;
    return { ...p, problems: { ...p.problems, [problemId]: { ...prev, hintsUsed: shown } } };
  });
}

/** Czyści quizy i zadania ścieżki, żeby przejść ją od nowa. Rekord (poziom, data, XP) zostaje. */
export function clearPathProgress(path: Path, pr: Progress): Progress {
  const quizzes = { ...pr.quizzes };
  const problems = { ...pr.problems };
  for (const l of path.lessons) {
    delete quizzes[l.id];
    for (const p of l.problems) delete problems[p.id];
  }
  if (path.boss) delete problems[path.boss.id];
  return { ...pr, quizzes, problems };
}

export function repeatPath(path: Path) {
  updateProgress((p) => clearPathProgress(path, p));
}

// ------------------------------------------------------------------ powtórki
/** Zapisuje dzisiejszą sesję (żeby odświeżenie strony jej nie zmieniało). */
export function ensureReviewSession() {
  updateProgress((p) => {
    const st = p.review ?? { items: {} };
    const session = buildSession(st, today());
    return st.session === session ? p : { ...p, review: { ...st, session } };
  });
}

export function gradeReview(id: string, grade: ReviewGrade) {
  updateProgress((p) => (p.review ? { ...p, review: applyGrade(p.review, id, grade, today()) } : p));
}

// ------------------------------------------------------------------ eksport / import
export function exportProgressJson(pr: Progress = current): string {
  return JSON.stringify({ app: 'sequel-stories', exportedAt: new Date().toISOString(), progress: pr }, null, 2);
}

/** Sprawdza plik eksportu i zwraca postęp albo komunikat błędu. */
export function parseProgressJson(text: string): { ok: true; progress: Progress } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'To nie jest poprawny plik JSON.' };
  }
  const raw = (data && typeof data === 'object' && 'progress' in data ? (data as { progress: unknown }).progress : data) as Partial<Progress> | null;
  const isObj = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!isObj(raw) || raw!.version !== 1 || !isObj(raw!.quizzes) || !isObj(raw!.problems) || !isObj(raw!.cardsRead)) {
    return { ok: false, error: 'Plik nie wygląda na eksport postępu z Sequel Stories.' };
  }
  if (raw!.review !== undefined && !isObj(raw!.review?.items)) return { ok: false, error: 'Uszkodzona część z powtórkami.' };
  return { ok: true, progress: { ...emptyProgress(), ...(raw as Progress) } };
}

export function importProgress(pr: Progress) {
  updateProgress(() => pr);
}
