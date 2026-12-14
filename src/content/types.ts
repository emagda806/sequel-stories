/**
 * Typy treści lekcji. Treść trzymamy w plikach danych (src/content/path-XX/*.ts),
 * komponenty tylko ją renderują.
 *
 * RichText: zwykły tekst, w którym `kod` i **pogrubienie** są formatowane.
 */
export type RichText = string;

// ------------------------------------------------------------------ karta składni
export type CardBlock =
  | { kind: 'text'; text: RichText }
  /** Szablon składni — nieuruchamialny. */
  | { kind: 'syntax'; code: string }
  /** Przykład na danych sklepu — z przyciskiem „Uruchom”. */
  | { kind: 'example'; title?: string; sql: string; note?: RichText }
  /** „Dlaczego tak działa”. */
  | { kind: 'why'; title?: string; text: RichText }
  /** Pułapka / częsty błąd. */
  | { kind: 'pitfall'; text: RichText }
  | { kind: 'table'; headers: string[]; rows: string[][] };

export interface SyntaxCard {
  intro: RichText;
  blocks: CardBlock[];
}

// ------------------------------------------------------------------ quiz
interface QuestionBase {
  id: string;
  prompt: RichText;
  /** Opcjonalne zapytanie pokazane przy pytaniu. */
  sql?: string;
  /** Wyjaśnienie pokazywane po odpowiedzi (zawsze). */
  explanation: RichText;
}

export interface ChoiceOption {
  text: RichText;
  /** Opcja może być małą tabelką wyniku („co zwróci to zapytanie?”). */
  table?: { headers: string[]; rows: string[][] };
  correct?: boolean;
  /** Dlaczego ta opcja jest dobra / zła. */
  why: RichText;
}

/** Jednokrotny lub wielokrotny wybór, także „co zwróci to zapytanie?”. */
export interface ChoiceQuestion extends QuestionBase {
  kind: 'choice';
  multiple?: boolean;
  options: ChoiceOption[];
}

/** Uzupełnianie luk: w `template` luki to {{0}}, {{1}}, … */
export interface GapQuestion extends QuestionBase {
  kind: 'gap';
  template: string;
  gaps: { options: string[]; answer: string; why?: Record<string, RichText> }[];
}

/** Ułożenie fragmentów we właściwej kolejności. `items` podajemy w kolejności poprawnej. */
export interface OrderQuestion extends QuestionBase {
  kind: 'order';
  items: string[];
}

/** „Znajdź błąd”: kliknij błędny fragment zapytania. */
export interface BugQuestion extends QuestionBase {
  kind: 'bug';
  fragments: string[];
  bugIndex: number;
  /** Wyjaśnienia, gdy kliknie się poprawny fragment (opcjonalne). */
  fragmentWhy?: Record<number, RichText>;
  fixedSql: string;
}

export type Question = ChoiceQuestion | GapQuestion | OrderQuestion | BugQuestion;

export type Answer =
  | { kind: 'choice'; selected: number[] }
  | { kind: 'gap'; values: string[] }
  | { kind: 'order'; order: number[] }
  | { kind: 'bug'; index: number };

// ------------------------------------------------------------------ zadania
export interface Problem {
  id: string;
  title: string;
  difficulty: 1 | 2 | 3;
  /** Kontekst biznesowy („Kierowniczka sklepu prosi…”). */
  story: RichText;
  /** Precyzyjne polecenie: co zwrócić, w jakiej kolejności kolumn i wierszy. */
  task: RichText;
  hints: RichText[];
  solution: string;
  /** Czy kolejność wierszy ma znaczenie przy sprawdzaniu. */
  ordered: boolean;
  /** Komentarz do rozwiązania wzorcowego. */
  solutionNote?: RichText;
  starter?: string;
  /**
   * Zapytanie sprawdzające stan bazy po skrypcie (zadania DDL/DML). Uruchamiane w tej samej,
   * wycofywanej transakcji po rozwiązaniu użytkownika i po rozwiązaniu wzorcowym — porównujemy jego wyniki.
   */
  check?: string;
  /**
   * „Najpierw definicja”: pytanie o definicję wskaźnika, na które odpowiada się przed pisaniem SQL.
   * Edytor pojawia się po udzieleniu odpowiedzi; poprawna definicja to ta, której używa zadanie.
   */
  definition?: ChoiceQuestion;
  /** „Co z tego wynika?”: pytanie o interpretację wyniku, pokazywane po rozwiązaniu zadania. */
  insight?: ChoiceQuestion;
  /** Tabele pokazywane przy zadaniu; domyślnie wyczytane z rozwiązania wzorcowego. */
  tables?: string[];
  boss?: boolean;
  /**
   * Typowe błędne zapytania (pułapki). Test automatyczny sprawdza, że każde z nich
   * NIE przechodzi sprawdzenia — czyli zadanie rzeczywiście wychwytuje ten błąd.
   */
  wrongSolutions?: string[];
}

// ------------------------------------------------------------------ lekcje i ścieżki
/** Nazwy sprite'ów (siatki w src/ui/sprites.ts). */
export type { SpriteId as SpriteName } from '../ui/sprites';
import type { SpriteId as SpriteName } from '../ui/sprites';

export interface Lesson {
  id: string; // np. '1.2'
  title: string;
  summary: string;
  sprite: SpriteName;
  card: SyntaxCard;
  quiz: Question[];
  problems: Problem[];
  /** Limit czasu na zadania (minuty) — zegar jak w teście online; nie blokuje rozwiązywania. */
  timeLimitMin?: number;
}

export interface Path {
  id: number;
  title: string;
  subtitle: string;
  sprite: SpriteName;
  badge: { name: string; description: string };
  /** Pusta lista = ścieżka zapowiedziana, jeszcze bez treści. */
  lessons: Lesson[];
  boss?: Problem;
  plannedLessons: string[];
  /** Piętro mapy: 1 — ścieżki składni (1–10), 2 — analizy biznesowe, 3 — finał (rozmowa rekrutacyjna). Domyślnie 1. */
  floor?: 1 | 2 | 3;
}

export const QUIZ_PASS_RATIO = 0.8;

// ------------------------------------------------------------------ powtórki
/** Fiszka składniowa: przód = zadanie na danych sklepu, tył = składnia + jedno zdanie. */
export interface Flashcard {
  id: string; // np. 'f1.2.1'
  lessonId: string;
  front: RichText;
  /** Wzorcowa składnia — pełne zapytanie albo jego fragment. */
  answer: string;
  /** Jednozdaniowe wyjaśnienie. */
  why: RichText;
  /** `answer` to pełne zapytanie — test sprawdza, że wykonuje się na bazie sklepu. */
  runnable?: boolean;
  /**
   * Zestawy parametrów: `{klucz}` w `front`, `answer` i `why` dostaje wartości kolejnego zestawu
   * przy każdej powtórce (inny sklep, miesiąc, próg…). Test sprawdza, że każdy wariant daje niepusty wynik.
   */
  variants?: Record<string, string>[];
}

/** Elementy ścieżki w powtórkach: wszystkie fiszki, wybrane pytania quizu (ok. 2 na lekcję). Zadania lekcji i boss — wszystkie. */
export interface PathReview {
  pathId: number;
  flashcards: Flashcard[];
  /** Id pytań quizu, które trafiają do powtórek. */
  quiz: string[];
}
