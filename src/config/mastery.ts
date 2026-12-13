/**
 * Progi poziomów opanowania ścieżki — JEDYNE miejsce, w którym je ustawiasz.
 *
 * Liczby to ułamki 0..1 (0.8 = 80%). Poziom liczy się dopiero po ukończeniu
 * całej ścieżki (karty, quizy, zadania, boss). Sprawdzamy od najwyższego:
 * mistrzowskie → opanowane → ćwiczone (każda ukończona ścieżka ma co najmniej ćwiczone).
 */
export const MASTERY_CONFIG = {
  /**
   * Który wynik quizu się liczy:
   *  'first' — pierwsze podejście do każdego quizu (zalecane: najlepszy wynik i tak musi mieć ≥80%, żeby iść dalej),
   *  'best'  — najlepsze podejście.
   * Wynik quizu ścieżki = średnia z quizów jej lekcji.
   */
  quizBasis: 'first' as 'first' | 'best',

  /** Boss zaliczony = rozwiązany bez odsłaniania rozwiązania. Ustaw false, żeby wystarczyło samo rozwiązanie. */
  bossRequiresNoReveal: true,

  opanowane: {
    minQuiz: 0.8,
    /** Ułamek zadań (bez bossa) rozwiązanych bez podpowiedzi i bez podglądu rozwiązania. */
    minNoHint: 0.7,
    requireBoss: true,
  },

  mistrzowskie: {
    minQuiz: 1.0,
    minNoHint: 1.0,
    requireBoss: true,
  },
};
