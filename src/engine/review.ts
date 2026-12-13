/**
 * Powtórki (spaced repetition) — czyste funkcje. Datę „dzisiaj” zawsze podajemy z zewnątrz
 * (RRRR-MM-DD, czas lokalny), żeby dało się to testować bez czekania.
 */
import { REVIEW_CONFIG, type ReviewConfig } from '../config/review';
import type { Flashcard, Lesson, Path, PathReview, Problem, Question } from '../content/types';
import type { Progress } from '../state/progress';

export type ReviewGrade = 'good' | 'almost' | 'bad';
export type ReviewKind = 'card' | 'quiz' | 'problem';

export const GRADE_LABEL: Record<ReviewGrade, string> = { good: 'dobrze', almost: 'prawie', bad: 'źle' };
export const KIND_LABEL: Record<ReviewKind, string> = { card: 'Fiszka', quiz: 'Pytanie z quizu', problem: 'Zadanie' };

export interface ReviewItem {
  /** 'card:f1.2.1' | 'quiz:q1.2.3' | 'problem:p1.2.1' */
  id: string;
  /** Indeks w `intervals`; `intervals.length` = utrwalony (wraca co `retainedEvery` dni). */
  step: number;
  /** Data następnej powtórki, RRRR-MM-DD. */
  due: string;
  history: { date: string; grade: ReviewGrade }[];
}

export interface ReviewSession {
  date: string;
  ids: string[];
  done: Record<string, ReviewGrade>;
}

export interface ReviewState {
  items: Record<string, ReviewItem>;
  /** Jednorazowa migracja lekcji ukończonych przed wdrożeniem powtórek już się odbyła. */
  migrated?: boolean;
  session?: ReviewSession;
}

// ------------------------------------------------------------------ daty
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

// ------------------------------------------------------------------ odstępy
export const intervalFor = (step: number, cfg: ReviewConfig = REVIEW_CONFIG) =>
  step >= cfg.intervals.length ? cfg.retainedEvery : cfg.intervals[Math.max(0, step)];

export const isRetained = (it: ReviewItem, cfg: ReviewConfig = REVIEW_CONFIG) => it.step >= cfg.intervals.length;

/** Element na odstępie `consolidatedFromDays` lub dalej (np. 14 dni). */
export const isConsolidated = (it: ReviewItem, cfg: ReviewConfig = REVIEW_CONFIG) => intervalFor(it.step, cfg) >= cfg.consolidatedFromDays;

export function newItem(id: string, today: string, step = 0, cfg: ReviewConfig = REVIEW_CONFIG): ReviewItem {
  return { id, step, due: addDays(today, intervalFor(step, cfg)), history: [] };
}

/** Ocena elementu: dobrze → następny odstęp, prawie → ten sam, źle → pierwszy. */
export function gradeItem(it: ReviewItem, grade: ReviewGrade, today: string, cfg: ReviewConfig = REVIEW_CONFIG): ReviewItem {
  const last = cfg.intervals.length;
  const step = grade === 'good' ? Math.min(it.step + 1, last) : grade === 'bad' ? 0 : it.step;
  return { ...it, step, due: addDays(today, intervalFor(step, cfg)), history: [...it.history, { date: today, grade }] };
}

// ------------------------------------------------------------------ katalog elementów
export type CatalogEntry =
  | { id: string; kind: 'card'; pathId: number; lessonId: string; card: Flashcard }
  | { id: string; kind: 'quiz'; pathId: number; lessonId: string; question: Question }
  | { id: string; kind: 'problem'; pathId: number; lessonId?: string; problem: Problem };

/** Wszystkie elementy, które mogą trafić do powtórek, w kolejności ścieżek i lekcji. */
export function reviewCatalog(paths: Path[], reviews: PathReview[]): CatalogEntry[] {
  const out: CatalogEntry[] = [];
  for (const path of paths) {
    const rv = reviews.find((r) => r.pathId === path.id);
    for (const l of path.lessons) {
      for (const card of rv?.flashcards.filter((c) => c.lessonId === l.id) ?? []) out.push({ id: `card:${card.id}`, kind: 'card', pathId: path.id, lessonId: l.id, card });
      for (const q of l.quiz) if (rv?.quiz.includes(q.id)) out.push({ id: `quiz:${q.id}`, kind: 'quiz', pathId: path.id, lessonId: l.id, question: q });
      for (const p of l.problems) out.push({ id: `problem:${p.id}`, kind: 'problem', pathId: path.id, lessonId: l.id, problem: p });
    }
    if (path.boss) out.push({ id: `problem:${path.boss.id}`, kind: 'problem', pathId: path.id, problem: path.boss });
  }
  return out;
}

const lessonDone = (l: Lesson, pr: Progress) => !!pr.quizzes[l.id]?.passed && l.problems.every((p) => pr.problems[p.id]?.solved);

/** Czy element już „wszedł” do powtórek: jego lekcja ukończona (boss — rozwiązany). */
function entryUnlocked(e: CatalogEntry, paths: Path[], pr: Progress): boolean {
  if (!e.lessonId) return e.kind === 'problem' && !!pr.problems[e.problem.id]?.solved;
  const lesson = paths.find((p) => p.id === e.pathId)?.lessons.find((l) => l.id === e.lessonId);
  return !!lesson && lessonDone(lesson, pr);
}

/** Czy przy przejściu lekcji (przed powtórkami) były kłopoty: błąd, podpowiedź, podgląd rozwiązania. */
function hadTrouble(e: CatalogEntry, pr: Progress): boolean {
  switch (e.kind) {
    case 'card':
      return true; // fiszek jeszcze nie było — zaczynają od początku
    case 'quiz': {
      // wyników pojedynczych pytań nie zapisywaliśmy: pierwsze podejście do quizu poniżej 100% = kłopot
      const q = pr.quizzes[e.lessonId];
      return (q?.first ?? q?.best ?? 0) < 1;
    }
    case 'problem': {
      const p = pr.problems[e.problem.id];
      return !p || p.attempts > 0 || (p.hintsUsed ?? 0) > 0 || p.revealed;
    }
  }
}

/** Najbliższy dzień od `from`, w którym termin ma mniej niż `limit` elementów. */
function spreadDay(counts: Map<string, number>, from: string, limit: number): string {
  let d = from;
  while ((counts.get(d) ?? 0) >= limit) d = addDays(d, 1);
  counts.set(d, (counts.get(d) ?? 0) + 1);
  return d;
}

/**
 * Dodaje do powtórek elementy z ukończonych lekcji. Pierwsze wywołanie to jednorazowa migracja:
 * elementy z kłopotami startują od 1 dnia, pozostałe od drugiego odstępu (3 dni), a terminy
 * rozkładamy po `dailyLimit` dziennie. Zwraca ten sam obiekt, gdy nic się nie zmienia.
 */
export function syncReview(paths: Path[], reviews: PathReview[], pr: Progress, today: string, cfg: ReviewConfig = REVIEW_CONFIG): Progress {
  const st: ReviewState = pr.review ?? { items: {} };
  const fresh = reviewCatalog(paths, reviews).filter((e) => !st.items[e.id] && entryUnlocked(e, paths, pr));
  if (!fresh.length && st.migrated) return pr;

  const items = { ...st.items };
  if (!st.migrated) {
    const counts = new Map<string, number>();
    for (const it of Object.values(items)) counts.set(it.due, (counts.get(it.due) ?? 0) + 1);
    const withTrouble = fresh.map((e) => ({ e, trouble: hadTrouble(e, pr) }));
    // najpierw kłopotliwe, żeby dostały najbliższe terminy
    withTrouble.sort((a, b) => Number(b.trouble) - Number(a.trouble));
    for (const { e, trouble } of withTrouble) {
      const step = trouble ? 0 : Math.min(1, cfg.intervals.length - 1);
      const it = newItem(e.id, today, step, cfg);
      items[e.id] = { ...it, due: spreadDay(counts, it.due, cfg.dailyLimit) };
    }
  } else {
    for (const e of fresh) items[e.id] = newItem(e.id, today, 0, cfg);
  }
  return { ...pr, review: { ...st, items, migrated: true } };
}

// ------------------------------------------------------------------ sesja dzienna
/** Zaległe (termin przed dzisiaj) i te, które ostatnio nie wyszły, idą pierwsze. */
function priority(it: ReviewItem, today: string): number {
  const last = it.history[it.history.length - 1];
  return it.due < today || last?.grade === 'bad' ? 0 : 1;
}

/**
 * Miesza typy i ścieżki: kolejny element ma inny typ niż poprzedni (a jeśli się da, także inną
 * ścieżkę). Spośród pasujących bierze typ, którego zostało najwięcej — wtedy na końcu nie zostaje
 * kilka elementów jednego typu pod rząd.
 */
function interleave(ids: string[], meta: (id: string) => { kind: string; pathId: number }): string[] {
  const rest = [...ids];
  const out: string[] = [];
  const left = (kind: string) => rest.filter((id) => meta(id).kind === kind).length;
  while (rest.length) {
    const prev = out.length ? meta(out[out.length - 1]) : null;
    const tiers = [
      (id: string) => !prev || (meta(id).kind !== prev.kind && meta(id).pathId !== prev.pathId),
      (id: string) => !prev || meta(id).kind !== prev.kind,
      (id: string) => !prev || meta(id).pathId !== prev.pathId,
      () => true,
    ];
    let pick = -1;
    for (const ok of tiers) {
      let best = -1;
      rest.forEach((id, i) => {
        if (ok(id) && (best < 0 || left(meta(id).kind) > left(meta(rest[best]).kind))) best = i;
      });
      if (best >= 0) { pick = best; break; }
    }
    out.push(rest.splice(pick, 1)[0]);
  }
  return out;
}

const parseId = (id: string) => {
  const [kind, ref] = id.split(':');
  const m = ref?.match(/^[a-z]+(\d+)/i) ?? ref?.match(/(\d+)/);
  return { kind, pathId: m ? Number(m[1]) : 0 };
};

/** Elementy z terminem na dziś lub wcześniej. */
export const dueItems = (st: ReviewState | undefined, today: string) => Object.values(st?.items ?? {}).filter((it) => it.due <= today);

/**
 * Sesja na dziś: co najwyżej `dailyLimit` elementów. Zaległe i nieudane pierwsze, potem reszta;
 * w obrębie każdej grupy typy i ścieżki wymieszane. Nadmiar zostaje na kolejne dni.
 * Sesja zapisana na dziś jest zwracana bez zmian.
 */
export function buildSession(st: ReviewState | undefined, today: string, cfg: ReviewConfig = REVIEW_CONFIG, meta = parseId): ReviewSession {
  if (st?.session?.date === today) return st.session;
  const sorted = dueItems(st, today).sort((a, b) => priority(a, today) - priority(b, today) || a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
  const chosen = sorted.slice(0, cfg.dailyLimit);
  const first = chosen.filter((it) => priority(it, today) === 0).map((it) => it.id);
  const second = chosen.filter((it) => priority(it, today) === 1).map((it) => it.id);
  return { date: today, ids: [...interleave(first, meta), ...interleave(second, meta)], done: {} };
}

/** Ocena elementu w sesji: aktualizuje odstęp i zapisuje wynik w sesji dnia. */
export function applyGrade(st: ReviewState, id: string, grade: ReviewGrade, today: string, cfg: ReviewConfig = REVIEW_CONFIG): ReviewState {
  const it = st.items[id];
  if (!it) return st;
  const session = buildSession(st, today, cfg);
  if (session.done[id]) return st; // jedna ocena na element w sesji
  return {
    ...st,
    items: { ...st.items, [id]: gradeItem(it, grade, today, cfg) },
    session: { ...session, done: { ...session.done, [id]: grade } },
  };
}

/** Ile powtórek czeka dzisiaj (z dzisiejszej sesji, max `dailyLimit`). */
export function todayCount(st: ReviewState | undefined, today: string, cfg: ReviewConfig = REVIEW_CONFIG): number {
  const s = buildSession(st, today, cfg);
  return s.ids.filter((id) => !s.done[id]).length;
}

export interface SessionSummary { good: number; almost: number; bad: number; moved: number; total: number }

export function sessionSummary(s: ReviewSession): SessionSummary {
  const grades = Object.values(s.done);
  const good = grades.filter((g) => g === 'good').length;
  return { good, almost: grades.filter((g) => g === 'almost').length, bad: grades.filter((g) => g === 'bad').length, moved: good, total: s.ids.length };
}

/** Najbliższy termin po dzisiaj (do komunikatu „kolejna sesja”). */
export function nextDue(st: ReviewState | undefined, today: string): string | null {
  const dates = Object.values(st?.items ?? {}).map((it) => it.due).filter((d) => d > today).sort();
  return dates[0] ?? null;
}

// ------------------------------------------------------------------ statystyki ścieżki
export interface PathReviewStats { total: number; active: number; consolidated: number; dueToday: number }

export function pathReviewStats(catalog: CatalogEntry[], st: ReviewState | undefined, pathId: number, today: string, cfg: ReviewConfig = REVIEW_CONFIG): PathReviewStats {
  const ids = catalog.filter((e) => e.pathId === pathId).map((e) => e.id);
  const items = ids.map((id) => st?.items[id]).filter((x): x is ReviewItem => !!x);
  const doneToday = st?.session?.date === today ? st.session.done : {};
  return {
    total: ids.length,
    active: items.length,
    consolidated: items.filter((it) => isConsolidated(it, cfg)).length,
    dueToday: items.filter((it) => it.due <= today && !doneToday[it.id]).length,
  };
}
