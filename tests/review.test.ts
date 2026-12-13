import { describe, expect, it } from 'vitest';
import { REVIEW_CONFIG, type ReviewConfig } from '../src/config/review';
import { PATHS } from '../src/content/paths';
import { REVIEWS } from '../src/content/review';
import {
  addDays,
  applyGrade,
  buildSession,
  gradeItem,
  isConsolidated,
  isRetained,
  newItem,
  pathReviewStats,
  reviewCatalog,
  sessionSummary,
  syncReview,
  todayCount,
  type ReviewItem,
  type ReviewState,
} from '../src/engine/review';
import { emptyProgress, type Progress } from '../src/state/progress';

const TODAY = '2026-12-13';
const cfg: ReviewConfig = REVIEW_CONFIG;

/** Element na danym odstępie z terminem na dziś. */
const at = (id: string, step: number, due = TODAY, history: ReviewItem['history'] = []): ReviewItem => ({ id, step, due, history });
const state = (items: ReviewItem[], extra: Partial<ReviewState> = {}): ReviewState => ({ items: Object.fromEntries(items.map((i) => [i.id, i])), migrated: true, ...extra });

describe('daty', () => {
  it('addDays przechodzi przez koniec miesiąca i roku', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });
});

describe('odstępy', () => {
  it('nowy element: pierwszy odstęp (1 dzień)', () => {
    expect(newItem('card:f1.1.1', TODAY)).toMatchObject({ step: 0, due: '2026-12-14' });
  });

  it('dobrze: kolejno 1 → 3 → 7 → 14 → 30 dni', () => {
    let it = newItem('x', TODAY);
    const gaps: number[] = [];
    let day = TODAY;
    for (let i = 0; i < 4; i++) {
      day = it.due;
      it = gradeItem(it, 'good', day);
      gaps.push((Date.parse(it.due) - Date.parse(day)) / 86400000);
    }
    expect(gaps).toEqual([3, 7, 14, 30]);
  });

  it('prawie: ten sam odstęp jeszcze raz', () => {
    const it = gradeItem(at('x', 2), 'almost', TODAY); // odstęp 7 dni
    expect(it.step).toBe(2);
    expect(it.due).toBe(addDays(TODAY, 7));
  });

  it('źle: powrót do 1 dnia z każdego odstępu, także z utrwalonego', () => {
    for (const step of [0, 3, 4, cfg.intervals.length]) {
      const it = gradeItem(at('x', step), 'bad', TODAY);
      expect(it.step).toBe(0);
      expect(it.due).toBe(addDays(TODAY, 1));
    }
  });

  it('zaliczenie odstępu 30 dni = utrwalony, potem wraca co 60 dni', () => {
    let it = gradeItem(at('x', 4), 'good', TODAY);
    expect(isRetained(it)).toBe(true);
    expect(it.due).toBe(addDays(TODAY, 60));
    it = gradeItem(it, 'good', it.due);
    expect(isRetained(it)).toBe(true);
    expect(it.due).toBe(addDays(TODAY, 120));
    expect(gradeItem(it, 'almost', it.due).due).toBe(addDays(it.due, 60));
  });

  it('historia odpowiedzi rośnie', () => {
    const it = gradeItem(gradeItem(newItem('x', TODAY), 'bad', TODAY), 'good', TODAY);
    expect(it.history.map((h) => h.grade)).toEqual(['bad', 'good']);
  });

  it('„utrwalone” w eksporcie: odstęp 14 dni lub dalej', () => {
    expect([0, 1, 2, 3, 4, 5].map((s) => isConsolidated(at('x', s)))).toEqual([false, false, false, true, true, true]);
  });

  it('odstępy z konfiguracji', () => {
    const custom = { ...cfg, intervals: [2, 5], retainedEvery: 90 };
    let it = gradeItem(newItem('x', TODAY, 0, custom), 'good', TODAY, custom);
    expect(it.due).toBe(addDays(TODAY, 5));
    it = gradeItem(it, 'good', TODAY, custom);
    expect(isRetained(it, custom)).toBe(true);
    expect(it.due).toBe(addDays(TODAY, 90));
  });
});

describe('sesja dzienna', () => {
  const many = (n: number, due = TODAY, prefix = 'card:f1.1.') => Array.from({ length: n }, (_, i) => at(`${prefix}${i}`, 1, due));

  it('najwyżej 15 elementów', () => {
    expect(buildSession(state(many(40)), TODAY).ids).toHaveLength(15);
    expect(todayCount(state(many(40)), TODAY)).toBe(15);
    expect(todayCount(state(many(4)), TODAY)).toBe(4);
  });

  it('nie bierze elementów z przyszłym terminem', () => {
    expect(buildSession(state(many(5, addDays(TODAY, 1))), TODAY).ids).toEqual([]);
  });

  it('najpierw zaległe i te, które nie wyszły', () => {
    const items = [
      ...many(14, TODAY, 'card:f1.1.'),
      at('quiz:q2.1.1', 1, addDays(TODAY, -3)), // zaległy
      at('problem:p3.1.1', 0, TODAY, [{ date: addDays(TODAY, -1), grade: 'bad' }]), // nie wyszedł
    ];
    const ids = buildSession(state(items), TODAY).ids;
    expect(ids.slice(0, 2).sort()).toEqual(['problem:p3.1.1', 'quiz:q2.1.1']);
  });

  it('miesza typy i ścieżki', () => {
    const items = [...many(4, TODAY, 'card:f1.1.'), ...many(4, TODAY, 'quiz:q2.1.'), ...many(4, TODAY, 'problem:p3.1.')];
    const ids = buildSession(state(items), TODAY).ids;
    for (let i = 1; i < ids.length; i++) expect(ids[i].split(':')[0]).not.toBe(ids[i - 1].split(':')[0]);
  });

  it('zapisana sesja na dziś się nie zmienia', () => {
    const st = state(many(3));
    const s = { date: TODAY, ids: ['card:f1.1.0'], done: {} };
    expect(buildSession({ ...st, session: s }, TODAY)).toBe(s);
    // sesja z wczoraj jest budowana od nowa
    expect(buildSession({ ...st, session: { ...s, date: addDays(TODAY, -1) } }, TODAY).ids).toHaveLength(3);
  });

  it('ocena w sesji przesuwa termin i zmniejsza licznik na dziś', () => {
    let st = state(many(3));
    st = { ...st, session: buildSession(st, TODAY) };
    st = applyGrade(st, 'card:f1.1.0', 'good', TODAY);
    st = applyGrade(st, 'card:f1.1.1', 'almost', TODAY);
    st = applyGrade(st, 'card:f1.1.2', 'bad', TODAY);
    expect(todayCount(st, TODAY)).toBe(0);
    expect(st.items['card:f1.1.0']).toMatchObject({ step: 2, due: addDays(TODAY, 7) });
    expect(st.items['card:f1.1.1']).toMatchObject({ step: 1, due: addDays(TODAY, 3) });
    expect(st.items['card:f1.1.2']).toMatchObject({ step: 0, due: addDays(TODAY, 1) });
    expect(sessionSummary(st.session!)).toEqual({ good: 1, almost: 1, bad: 1, moved: 1, total: 3 });
    // druga ocena tego samego elementu tego dnia nic nie zmienia
    expect(applyGrade(st, 'card:f1.1.0', 'bad', TODAY)).toBe(st);
  });

  it('po przerwie zaległości rozkładają się po 15 dziennie', () => {
    // 40 elementów, które czekały od tygodnia
    let st = state(many(40, addDays(TODAY, -7)));
    const perDay: number[] = [];
    let day = TODAY;
    for (let d = 0; d < 4; d++) {
      const session = buildSession(st, day);
      perDay.push(session.ids.length);
      st = { ...st, session };
      for (const id of session.ids) st = applyGrade(st, id, 'good', day);
      day = addDays(day, 1);
    }
    expect(perDay).toEqual([15, 15, 10, 0]);
  });
});

describe('wejście do powtórek i migracja', () => {
  const path = PATHS[0];
  const catalog = reviewCatalog(PATHS, REVIEWS);

  function lessonDone(p: Progress, lessonIdx: number, opts: { quizFirst?: number; troubled?: boolean } = {}) {
    const l = path.lessons[lessonIdx];
    p.cardsRead[l.id] = true;
    p.quizzes[l.id] = { best: 1, first: opts.quizFirst ?? 1, passed: true, attempts: 1 };
    l.problems.forEach((pr, i) => (p.problems[pr.id] = { solved: true, attempts: opts.troubled && i === 0 ? 2 : 0, revealed: false }));
    return p;
  }
  const idsOf = (lessonId: string) => catalog.filter((e) => e.lessonId === lessonId).map((e) => e.id);

  it('nieukończona lekcja nie trafia do powtórek', () => {
    const p = emptyProgress();
    p.quizzes['1.1'] = { best: 1, first: 1, passed: true, attempts: 1 };
    const out = syncReview(PATHS, REVIEWS, p, TODAY);
    expect(Object.keys(out.review!.items)).toEqual([]);
    expect(out.review!.migrated).toBe(true);
  });

  it('migracja: kłopotliwe od 1 dnia, pozostałe od 3 dni', () => {
    const p = lessonDone(lessonDone(emptyProgress(), 0), 1, { quizFirst: 0.875, troubled: true });
    const items = syncReview(PATHS, REVIEWS, p, TODAY).review!.items;
    const l1 = path.lessons[1];
    expect(items[`problem:${l1.problems[0].id}`]).toMatchObject({ step: 0, due: addDays(TODAY, 1) });
    expect(items[`problem:${l1.problems[1].id}`].step).toBe(1);
    expect(items[`problem:${path.lessons[0].problems[0].id}`].step).toBe(1);
    for (const e of catalog.filter((x) => x.kind === 'quiz' && x.lessonId === l1.id)) expect(items[e.id].step).toBe(0);
    for (const e of catalog.filter((x) => x.kind === 'card' && x.lessonId === l1.id)) expect(items[e.id].step).toBe(0);
    expect(Object.keys(items).sort()).toEqual([...idsOf(path.lessons[0].id), ...idsOf(l1.id)].sort());
  });

  it('migracja rozkłada terminy po najwyżej 15 dziennie', () => {
    let p = emptyProgress();
    for (const path2 of PATHS.filter((x) => x.lessons.length)) {
      for (const l of path2.lessons) {
        p.quizzes[l.id] = { best: 1, first: 0.5, passed: true, attempts: 2 };
        for (const pr of l.problems) p.problems[pr.id] = { solved: true, attempts: 1, revealed: false };
      }
      if (path2.boss) p.problems[path2.boss.id] = { solved: true, attempts: 0, revealed: false };
    }
    p = syncReview(PATHS, REVIEWS, p, TODAY);
    const counts = new Map<string, number>();
    for (const it of Object.values(p.review!.items)) counts.set(it.due, (counts.get(it.due) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(cfg.dailyLimit);
    expect([...counts.keys()].every((d) => d > TODAY)).toBe(true);
  });

  it('po migracji nowa lekcja: wszystko od 1 dnia, bez nadpisywania istniejących', () => {
    let p = syncReview(PATHS, REVIEWS, lessonDone(emptyProgress(), 0), TODAY);
    const before = p.review!.items;
    p = syncReview(PATHS, REVIEWS, lessonDone(p, 1), addDays(TODAY, 2));
    for (const id of idsOf(path.lessons[1].id)) expect(p.review!.items[id]).toMatchObject({ step: 0, due: addDays(TODAY, 3) });
    for (const id of Object.keys(before)) expect(p.review!.items[id]).toBe(before[id]);
  });

  it('bez zmian zwraca ten sam obiekt', () => {
    const p = syncReview(PATHS, REVIEWS, lessonDone(emptyProgress(), 0), TODAY);
    expect(syncReview(PATHS, REVIEWS, p, TODAY)).toBe(p);
  });

  it('boss trafia do powtórek po rozwiązaniu', () => {
    const p = emptyProgress();
    p.problems[path.boss!.id] = { solved: true, attempts: 0, revealed: false };
    expect(syncReview(PATHS, REVIEWS, p, TODAY).review!.items[`problem:${path.boss!.id}`]).toBeDefined();
  });

  it('statystyki ścieżki: utrwalone / wszystkie i na dziś', () => {
    const ids = catalog.filter((e) => e.pathId === 1).map((e) => e.id);
    const st = state([at(ids[0], 3), at(ids[1], 1, addDays(TODAY, 2)), at(ids[2], 0)]);
    expect(pathReviewStats(catalog, st, 1, TODAY)).toEqual({ total: ids.length, active: 3, consolidated: 1, dueToday: 2 });
  });
});

describe('eksport i import postępu', async () => {
  const { exportProgressJson, parseProgressJson } = await import('../src/state/progress');
  it('eksport wczytuje się z powrotem razem z powtórkami', () => {
    const p: Progress = { ...emptyProgress(), review: state([at('card:f1.1.1', 2)]) };
    p.problems['p1.1.1'] = { solved: true, attempts: 0, revealed: false };
    const back = parseProgressJson(exportProgressJson(p));
    expect(back.ok && back.progress.review?.items['card:f1.1.1'].step).toBe(2);
    expect(back.ok && back.progress.problems['p1.1.1'].solved).toBe(true);
  });
  it('odrzuca obce i uszkodzone pliki', () => {
    expect(parseProgressJson('nie json').ok).toBe(false);
    expect(parseProgressJson('{"foo":1}').ok).toBe(false);
    expect(parseProgressJson(JSON.stringify({ progress: { ...emptyProgress(), review: { items: 5 } } })).ok).toBe(false);
  });
});
