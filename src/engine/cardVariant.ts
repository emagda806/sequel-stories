import type { Flashcard } from '../content/types';

/** Podstawia `{klucz}` wartościami wariantu. */
const fill = (text: string, v: Record<string, string>) => text.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? v[k] : m));

/** Rozrzut startu, żeby fiszki z tej samej lekcji nie zaczynały od tego samego zestawu. */
function offset(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * Wariant fiszki na n-tą powtórkę: kolejne zestawy parametrów po kolei (od miejsca zależnego od id),
 * więc każda powtórka ma inne liczby i warunki. Fiszka bez wariantów wraca bez zmian.
 */
export function cardVariant(card: Flashcard, n: number): Flashcard {
  const vs = card.variants;
  if (!vs?.length) return card;
  const v = vs[(offset(card.id) + n) % vs.length];
  return { ...card, front: fill(card.front, v), answer: fill(card.answer, v), why: fill(card.why, v) };
}

/** Wszystkie warianty fiszki (do testów). */
export const allCardVariants = (card: Flashcard): Flashcard[] =>
  card.variants?.length ? card.variants.map((_, i) => cardVariant(card, i)) : [card];
