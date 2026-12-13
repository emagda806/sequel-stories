/**
 * Ustawienia powtórek (spaced repetition) — JEDYNE miejsce, w którym je zmieniasz.
 *
 * Element zaczyna na pierwszym odstępie. Za każdą odpowiedź:
 *  - dobrze / „Umiałam”   → następny odstęp,
 *  - „Prawie”             → ten sam odstęp jeszcze raz,
 *  - źle / „Nie umiałam”  → z powrotem na pierwszy odstęp.
 * Po zaliczeniu ostatniego odstępu element jest utrwalony i wraca co `retainedEvery` dni.
 */
export const REVIEW_CONFIG = {
  /** Kolejne odstępy w dniach. */
  intervals: [1, 3, 7, 14, 30],
  /** Co ile dni wraca element utrwalony. */
  retainedEvery: 60,
  /** Od jakiego odstępu (w dniach) element liczy się jako „Utrwalony” w eksporcie i na mapie. */
  consolidatedFromDays: 14,
  /** Najwięcej elementów w jednej dziennej sesji; reszta czeka na kolejne dni. */
  dailyLimit: 15,
};

export type ReviewConfig = typeof REVIEW_CONFIG;
