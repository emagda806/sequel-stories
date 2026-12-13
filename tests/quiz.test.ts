import { describe, expect, it } from 'vitest';
import { checkAnswer, quizScore, seededShuffle } from '../src/engine/quiz';
import type { BugQuestion, ChoiceQuestion, GapQuestion, OrderQuestion } from '../src/content/types';

const choice: ChoiceQuestion = {
  id: 'c', kind: 'choice', prompt: '', explanation: '', multiple: true,
  options: [{ text: 'a', correct: true, why: '' }, { text: 'b', why: '' }, { text: 'c', correct: true, why: '' }],
};
const gap: GapQuestion = { id: 'g', kind: 'gap', prompt: '', explanation: '', template: '{{0}} {{1}}', gaps: [{ options: ['IS', '='], answer: 'IS' }, { options: ['NULL', '0'], answer: 'NULL' }] };
const order: OrderQuestion = { id: 'o', kind: 'order', prompt: '', explanation: '', items: ['SELECT', 'FROM', 'WHERE'] };
const bug: BugQuestion = { id: 'b', kind: 'bug', prompt: '', explanation: '', fragments: ['a', 'b'], bugIndex: 1, fixedSql: '' };

describe('checkAnswer', () => {
  it('wielokrotny wybór wymaga dokładnie poprawnego zbioru', () => {
    expect(checkAnswer(choice, { kind: 'choice', selected: [2, 0] })).toBe(true);
    expect(checkAnswer(choice, { kind: 'choice', selected: [0] })).toBe(false);
    expect(checkAnswer(choice, { kind: 'choice', selected: [0, 1, 2] })).toBe(false);
  });
  it('luki porównywane bez względu na wielkość liter i spacje', () => {
    expect(checkAnswer(gap, { kind: 'gap', values: [' is', 'null '] })).toBe(true);
    expect(checkAnswer(gap, { kind: 'gap', values: ['=', 'NULL'] })).toBe(false);
    expect(checkAnswer(gap, { kind: 'gap', values: ['IS'] })).toBe(false);
  });
  it('kolejność: tylko 0..n-1 jest poprawna', () => {
    expect(checkAnswer(order, { kind: 'order', order: [0, 1, 2] })).toBe(true);
    expect(checkAnswer(order, { kind: 'order', order: [1, 0, 2] })).toBe(false);
    expect(checkAnswer(order, { kind: 'order', order: [0, 1] })).toBe(false);
  });
  it('kolejność: identyczne fragmenty są wymienne', () => {
    const dup: OrderQuestion = { ...order, items: ['A', 'x', 'x'] };
    expect(checkAnswer(dup, { kind: 'order', order: [0, 2, 1] })).toBe(true);
  });
  it('znajdź błąd: trzeba wskazać błędny fragment', () => {
    expect(checkAnswer(bug, { kind: 'bug', index: 1 })).toBe(true);
    expect(checkAnswer(bug, { kind: 'bug', index: 0 })).toBe(false);
  });
  it('odpowiedź innego typu nigdy nie jest poprawna', () => {
    expect(checkAnswer(bug, { kind: 'choice', selected: [1] })).toBe(false);
  });
});

describe('quizScore', () => {
  it('próg zaliczenia 80%', () => {
    expect(quizScore([true, true, true, true, false]).passed).toBe(true); // 80%
    expect(quizScore([true, true, true, false, false]).passed).toBe(false);
    expect(quizScore([]).passed).toBe(false);
  });
});

describe('seededShuffle', () => {
  it('jest deterministyczne i nie zwraca kolejności wyjściowej', () => {
    const a = seededShuffle([0, 1, 2, 3], 'q1');
    expect(seededShuffle([0, 1, 2, 3], 'q1')).toEqual(a);
    expect(a).not.toEqual([0, 1, 2, 3]);
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
  });
});

import { PATHS } from '../src/content/paths';

describe('kolejność opcji w quizach', () => {
  it('po tasowaniu poprawna odpowiedź nie stoi zbyt często na pierwszym miejscu', () => {
    const single = PATHS.flatMap((p) => p.lessons.flatMap((l) => l.quiz)).filter((q) => q.kind === 'choice' && !q.multiple);
    const firstCorrect = single.filter((q) => {
      if (q.kind !== 'choice') return false;
      const order = seededShuffle(q.options.map((_, i) => i), q.id + ':opts');
      return q.options[order[0]].correct;
    }).length;
    expect(firstCorrect / single.length).toBeLessThan(0.5);
  });
});
