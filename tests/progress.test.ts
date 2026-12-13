import { describe, expect, it } from 'vitest';
import { PATHS } from '../src/content/paths';
import { bossUnlocked, emptyProgress, levelInfo, lessonUnlocked, pathComplete, totalXp, XP } from '../src/state/progress';

const path = PATHS[0];

describe('XP i odblokowywanie', () => {
  it('XP wyliczane z postępu; odsłonięte rozwiązanie daje mniej', () => {
    const p = emptyProgress();
    p.quizzes['1.1'] = { best: 1, passed: true, attempts: 1 };
    p.problems['p1.1.1'] = { solved: true, attempts: 0, revealed: false };
    p.problems['p1.1.3'] = { solved: true, attempts: 3, revealed: true };
    expect(totalXp(PATHS, p)).toBe(XP.quiz + XP.problem[1] + Math.round(XP.problem[2] * XP.revealedFactor));
  });
  it('kolejna lekcja odblokowuje się po zdaniu quizu poprzedniej', () => {
    const p = emptyProgress();
    expect(lessonUnlocked(path, 0, p)).toBe(true);
    expect(lessonUnlocked(path, 1, p)).toBe(false);
    p.quizzes['1.1'] = { best: 0.8, passed: true, attempts: 1 };
    expect(lessonUnlocked(path, 1, p)).toBe(true);
  });
  it('boss wymaga wszystkich quizów; ścieżka ukończona po wszystkim + boss', () => {
    const p = emptyProgress();
    for (const l of path.lessons) p.quizzes[l.id] = { best: 1, passed: true, attempts: 1 };
    expect(bossUnlocked(path, p)).toBe(true);
    for (const l of path.lessons) for (const pr of l.problems) p.problems[pr.id] = { solved: true, attempts: 0, revealed: false };
    expect(pathComplete(path, p)).toBe(false);
    p.problems[path.boss!.id] = { solved: true, attempts: 0, revealed: false };
    expect(pathComplete(path, p)).toBe(true);
  });
  it('poziomy', () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(499).level).toBe(1);
    expect(levelInfo(500)).toMatchObject({ level: 2, current: 0, needed: 600, title: 'Kasa nr 1' });
    expect(levelInfo(1100).level).toBe(3);
    // jedna ścieżka (~1100 XP) to najwyżej jeden–dwa poziomy; najwyższy tytuł dopiero przy ~9500 XP
    expect(levelInfo(1015).title).toBe('Kasa nr 1');
    expect(levelInfo(9499).level).toBe(10);
    expect(levelInfo(9500).title).toBe('Arcymistrzyni SQL');
  });
});

describe('quiz po karcie', () => {
  it('quiz zamknięty do przeczytania karty; stare zapisy z podejściem zostają otwarte', async () => {
    const { quizUnlocked } = await import('../src/state/progress');
    const l = path.lessons[0];
    const p = emptyProgress();
    expect(quizUnlocked(l, p)).toBe(false);
    p.cardsRead[l.id] = true;
    expect(quizUnlocked(l, p)).toBe(true);
    const legacy = emptyProgress();
    legacy.quizzes[l.id] = { best: 0.5, passed: false, attempts: 1 };
    expect(quizUnlocked(l, legacy)).toBe(true);
  });
});
