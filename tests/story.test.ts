import { describe, expect, it } from 'vitest';
import { STORIES } from '../src/content/extras/lokalizacja';
import { PATHS } from '../src/content/paths';
import { checkAnswer } from '../src/engine/quiz';
import { emptyProgress, storyProgress, storyXp, XP } from '../src/state/progress';
import { href, parseHash } from '../src/ui/router';
import { describeAnswer, describeCorrect } from '../src/views/StoryView';
import type { Answer, Question } from '../src/content/types';

const questions = STORIES.flatMap((s) => s.chapters.flatMap((c) => c.quiz));

/** Poprawna odpowiedź zbudowana z treści pytania. */
const correctAnswer = (q: Question): Answer => {
  switch (q.kind) {
    case 'choice': return { kind: 'choice', selected: q.options.flatMap((o, i) => (o.correct ? [i] : [])) };
    case 'gap': return { kind: 'gap', values: q.gaps.map((g) => g.answer) };
    case 'order': return { kind: 'order', order: q.items.map((_, i) => i) };
    case 'bug': return { kind: 'bug', index: q.bugIndex };
  }
};

describe('dodatki-opowieści: treść', () => {
  it('id pytań są unikalne i nie kolidują z lekcjami', () => {
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const lessonIds = new Set(PATHS.flatMap((p) => p.lessons.flatMap((l) => l.quiz.map((q) => q.id))));
    for (const id of ids) expect(lessonIds.has(id), id).toBe(false);
  });

  it('każdy rozdział ma sceny i co najmniej 3 pytania', () => {
    for (const s of STORIES) {
      expect(s.chapters.length).toBeGreaterThan(0);
      for (const c of s.chapters) {
        expect(c.scenes.length, c.id).toBeGreaterThanOrEqual(2);
        expect(c.quiz.length, c.id).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it.each(questions.map((q) => [q.id, q] as const))('pytanie %s jest kompletne', (_, q) => {
    expect(q.explanation.trim()).not.toBe('');
    switch (q.kind) {
      case 'choice': {
        const correct = q.options.filter((o) => o.correct).length;
        if (q.multiple) expect(correct).toBeGreaterThanOrEqual(1);
        else expect(correct).toBe(1);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        for (const o of q.options) expect(o.why.trim()).not.toBe('');
        break;
      }
      case 'gap': {
        const holes = [...q.template.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
        expect(holes.sort()).toEqual(q.gaps.map((_, i) => i));
        for (const g of q.gaps) {
          expect(g.options).toContain(g.answer);
          for (const o of g.options.filter((o) => o !== g.answer)) expect(g.why?.[o], `brak wyjaśnienia dla „${o}”`).toBeTruthy();
        }
        break;
      }
      case 'order':
        expect(q.items.length).toBeGreaterThanOrEqual(3);
        break;
      case 'bug':
        expect(q.bugIndex).toBeGreaterThanOrEqual(0);
        expect(q.bugIndex).toBeLessThan(q.fragments.length);
        expect(q.fixedSql.trim()).not.toBe('');
        break;
    }
    expect(checkAnswer(q, correctAnswer(q))).toBe(true);
  });

  it('bez emoji', () => {
    expect(JSON.stringify(STORIES)).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe('dodatki-opowieści: podsumowanie, XP i adresy', () => {
  it('opisuje odpowiedź i poprawną odpowiedź każdego pytania', () => {
    for (const q of questions) {
      const a = describeAnswer(q, correctAnswer(q));
      const c = describeCorrect(q);
      expect(a.items?.length || a.code, q.id).toBeTruthy();
      expect(c.items?.length || c.code, q.id).toBeTruthy();
    }
  });

  it('XP tylko za pytania z poprawną ostatnią odpowiedzią', () => {
    const pr = emptyProgress();
    expect(storyXp(pr)).toBe(0);
    pr.story = {
      'geo1.1': { ok: true, answer: { kind: 'choice', selected: [0] }, attempts: 1, firstOk: true },
      'geo1.2': { ok: false, answer: { kind: 'choice', selected: [1] }, attempts: 2, firstOk: false },
    };
    expect(storyXp(pr)).toBe(XP.storyQuestion);
  });

  it('postęp dodatku: poprawne, z odpowiedzią i za pierwszym razem', () => {
    const pr = emptyProgress();
    pr.story = {
      'geo1.1': { ok: true, answer: { kind: 'choice', selected: [0] }, attempts: 1, firstOk: true },
      'geo1.2': { ok: true, answer: { kind: 'choice', selected: [0] }, attempts: 2, firstOk: false },
      'geo1.3': { ok: false, answer: { kind: 'gap', values: ['POLYGON'] }, attempts: 1, firstOk: false },
    };
    expect(storyProgress(STORIES[0], pr)).toEqual({ ok: 2, answered: 3, firstOk: 1, total: questions.length });
  });

  it('adresy wstępu, rozdziału i podsumowania', () => {
    expect(parseHash('#/dodatek/lokalizacja')).toEqual({ name: 'story', storyId: 'lokalizacja', chapter: undefined });
    expect(parseHash('#/dodatek/lokalizacja/2')).toEqual({ name: 'story', storyId: 'lokalizacja', chapter: 2 });
    expect(parseHash('#/dodatek/lokalizacja/podsumowanie')).toEqual({ name: 'story', storyId: 'lokalizacja', recap: true });
    expect(href({ name: 'story', storyId: 'lokalizacja', chapter: 3 })).toBe('#/dodatek/lokalizacja/3');
    expect(href({ name: 'story', storyId: 'lokalizacja', recap: true })).toBe('#/dodatek/lokalizacja/podsumowanie');
  });
});
