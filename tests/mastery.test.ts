import { describe, expect, it } from 'vitest';
import { MASTERY_CONFIG } from '../src/config/mastery';
import { PATHS } from '../src/content/paths';
import { evaluatePath, skillsMarkdown, syncRecords } from '../src/engine/mastery';
import { clearPathProgress, emptyProgress, pathXp, totalXp, type Progress } from '../src/state/progress';

const path = PATHS[0];
const problems = path.lessons.flatMap((l) => l.problems);

/** Ukończona ścieżka 1: wszystkie quizy z wynikiem `quiz`, pierwsze `hinted` zadań z podpowiedzią. */
function completed(quiz: number, hinted = 0, opts: { revealedBoss?: boolean } = {}): Progress {
  const p = emptyProgress();
  for (const l of path.lessons) p.quizzes[l.id] = { best: Math.max(quiz, 0.8), first: quiz, passed: true, attempts: 1 };
  problems.forEach((pr, i) => (p.problems[pr.id] = { solved: true, attempts: 0, revealed: false, hintsUsed: i < hinted ? 1 : 0 }));
  p.problems[path.boss!.id] = { solved: true, attempts: 0, revealed: !!opts.revealedBoss };
  return p;
}

describe('poziom opanowania', () => {
  it('nieukończona ścieżka nie ma poziomu', () => {
    const p = completed(1);
    delete p.problems[path.boss!.id];
    expect(evaluatePath(path, p).level).toBeNull();
  });
  it('mistrzowskie: quiz 100% i wszystkie zadania bez podpowiedzi', () => {
    const e = evaluatePath(path, completed(1));
    expect(e).toMatchObject({ level: 'mistrzowskie', quiz: 1, noHint: 1, boss: true, nextGaps: [] });
  });
  it('jedna podpowiedź spycha z mistrzowskiego do opanowanego', () => {
    const e = evaluatePath(path, completed(1, 1));
    expect(e.level).toBe('opanowane');
    expect(e.hintedCount).toBe(1);
    expect(e.nextGaps.join()).toMatch(/bez podpowiedzi/);
  });
  it('próg 70% bez podpowiedzi decyduje o opanowanym', () => {
    const allowed = Math.floor(problems.length * (1 - MASTERY_CONFIG.opanowane.minNoHint) + 1e-9);
    expect(evaluatePath(path, completed(0.9, allowed)).level).toBe('opanowane');
    expect(evaluatePath(path, completed(0.9, allowed + 1)).level).toBe('cwiczone');
  });
  it('quiz poniżej 80% w pierwszym podejściu daje ćwiczone', () => {
    expect(evaluatePath(path, completed(0.75)).level).toBe('cwiczone');
  });
  it('quizBasis=best liczy najlepsze podejście', () => {
    expect(evaluatePath(path, completed(0.75), { ...MASTERY_CONFIG, quizBasis: 'best' }).level).toBe('opanowane');
  });
  it('boss z odsłoniętym rozwiązaniem nie jest zaliczony', () => {
    const e = evaluatePath(path, completed(1, 0, { revealedBoss: true }));
    expect(e).toMatchObject({ boss: false, level: 'cwiczone' });
  });
  it('odsłonięte rozwiązanie zadania liczy się jak podpowiedź', () => {
    const p = completed(1);
    p.problems[problems[0].id].revealed = true;
    expect(evaluatePath(path, p)).toMatchObject({ level: 'opanowane', revealedCount: 1 });
  });
  it('stare zapisy bez `first` używają `best`', () => {
    const p = completed(1);
    for (const l of path.lessons) delete p.quizzes[l.id].first;
    expect(evaluatePath(path, p).quiz).toBe(1);
  });
});

describe('rekordy i powtórka', () => {
  const day1 = new Date(2026, 11, 1), day2 = new Date(2026, 11, 5);
  it('zapisuje najlepszy wynik z datą, gorszy go nie nadpisuje', () => {
    let p = syncRecords(PATHS, completed(0.7, 3), day1);
    expect(p.pathRecords!['1']).toMatchObject({ level: 'cwiczone', date: '2026-12-01' });
    p = syncRecords(PATHS, { ...completed(1), pathRecords: p.pathRecords }, day2);
    expect(p.pathRecords!['1']).toMatchObject({ level: 'mistrzowskie', date: '2026-12-05' });
    const worse = syncRecords(PATHS, { ...completed(0.7, 3), pathRecords: p.pathRecords }, new Date(2026, 11, 9));
    expect(worse.pathRecords!['1']).toMatchObject({ level: 'mistrzowskie', date: '2026-12-05' });
  });
  it('bez zmian zwraca ten sam obiekt', () => {
    const p = syncRecords(PATHS, completed(1), day1);
    expect(syncRecords(PATHS, p, day2)).toBe(p);
  });
  it('powtórka czyści ścieżkę, ale nie zabiera XP ani rekordu', () => {
    const done = syncRecords(PATHS, completed(1), day1);
    const xpBefore = totalXp(PATHS, done);
    const again = syncRecords(PATHS, clearPathProgress(path, done), day2);
    expect(pathXp(path, again)).toBe(0);
    expect(totalXp(PATHS, again)).toBe(xpBefore);
    expect(again.pathRecords!['1'].date).toBe('2026-12-01');
    expect(evaluatePath(path, again).level).toBeNull();
  });
  it('powtórzenie nie pozwala nabijać XP', () => {
    const done = syncRecords(PATHS, completed(1), day1);
    const twice = syncRecords(PATHS, { ...completed(1), pathRecords: done.pathRecords }, day2);
    expect(totalXp(PATHS, twice)).toBe(totalXp(PATHS, done));
  });
});

describe('eksport skills.md', () => {
  it('tabela z jedną linią na ukończoną ścieżkę, data DD.MM.RRRR, bez emoji', () => {
    const p = syncRecords(PATHS, completed(0.9, 1), new Date(2026, 0, 7));
    const md = skillsMarkdown(PATHS, p);
    const lines = md.trim().split('\n');
    expect(lines[0]).toBe('| Umiejętność | Poziom | Quiz | Bez podpowiedzi | Boss | Data | Utrwalone | Do powtórki |');
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe(`| ${path.title} | opanowane | 90% | ${Math.floor(((problems.length - 1) / problems.length) * 100)}% (${problems.length - 1}/${problems.length}) | zaliczony | 07.01.2026 | 0% | 0 |`);
    expect(md).not.toMatch(/\p{Extended_Pictographic}/u);
  });
  it('bez ukończonych ścieżek zostaje sam nagłówek', () => {
    expect(skillsMarkdown(PATHS, emptyProgress()).trim().split('\n')).toHaveLength(2);
  });
});
