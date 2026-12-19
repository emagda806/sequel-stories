import type { Question, RichText } from '../types';

/**
 * Dodatki poza ścieżkami: opowieść podzielona na sceny zamiast karty składni,
 * po każdym rozdziale krótki quiz, na końcu podsumowanie złych odpowiedzi.
 * Kod w scenach jest tylko do czytania (bez danych i bez uruchamiania).
 */
export type StorySpeaker = 'tosia' | 'pomidor' | 'banan';

export interface StoryScene {
  speaker: StorySpeaker;
  text: RichText;
  /** Fragment kodu pokazany pod dymkiem (tylko do czytania). */
  code?: string;
  /** Dopisek pod kodem, np. „W PostGIS: …”. */
  note?: RichText;
}

export interface StoryChapter {
  id: string;
  title: string;
  scenes: StoryScene[];
  quiz: Question[];
}

export interface Story {
  id: string;
  title: string;
  subtitle: string;
  /** Dialekt SQL w kodzie scen. */
  dialect: string;
  intro: RichText;
  chapters: StoryChapter[];
}
