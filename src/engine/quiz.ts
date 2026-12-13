import { QUIZ_PASS_RATIO, type Answer, type Question } from '../content/types';

const sameSet = (a: number[], b: number[]) => a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);
const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase();

export function correctChoiceIndexes(q: Question): number[] {
  return q.kind === 'choice' ? q.options.flatMap((o, i) => (o.correct ? [i] : [])) : [];
}

export function checkAnswer(q: Question, a: Answer): boolean {
  switch (q.kind) {
    case 'choice':
      return a.kind === 'choice' && sameSet(a.selected, correctChoiceIndexes(q));
    case 'gap':
      return a.kind === 'gap' && q.gaps.length === a.values.length && q.gaps.every((g, i) => norm(g.answer) === norm(a.values[i] ?? ''));
    case 'order':
      // poprawna kolejność to 0..n-1; identyczne fragmenty traktujemy jako wymienne
      return a.kind === 'order' && a.order.length === q.items.length && a.order.every((idx, pos) => q.items[idx] === q.items[pos]);
    case 'bug':
      return a.kind === 'bug' && a.index === q.bugIndex;
  }
}

export function quizScore(results: boolean[]): { correct: number; total: number; passed: boolean } {
  const correct = results.filter(Boolean).length;
  const total = results.length;
  return { correct, total, passed: total > 0 && correct / total >= QUIZ_PASS_RATIO - 1e-9 };
}

/** Deterministyczne tasowanie (zależne od ziarna), żeby kolejność nie zmieniała się przy każdym renderze. */
export function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  // nie pokazujemy od razu poprawnej kolejności
  if (out.length > 1 && out.every((v, i) => v === items[i])) out.push(out.shift() as T);
  return out;
}

/** Tasowanie dla powtórek: inna kolejność niż w lekcji (`avoidSeed` = ziarno z lekcji). */
export function shuffleUnlike<T>(items: readonly T[], seedText: string, avoidSeed: string): T[] {
  const a = seededShuffle(items, seedText);
  const b = seededShuffle(items, avoidSeed);
  if (a.length > 1 && a.every((v, i) => v === b[i])) a.push(a.shift() as T);
  return a;
}
