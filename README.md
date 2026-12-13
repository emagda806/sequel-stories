# Sequel Stories — nauka SQL w sklepie „Truskaweczka”

Aplikacja webowa do nauki SQL: karta składni → quiz → zadania na prawdziwym Postgresie (PGlite) w przeglądarce.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest: logika sprawdzania, treści, rozwiązania wzorcowe na bazie seed
npm run seed     # regeneruje src/db/seed.sql (deterministycznie)
npm run build
```

## Struktura

| Ścieżka | Co tam jest |
|---|---|
| `src/db/schema.sql` | DDL bazy (25 tabel) |
| `scripts/generate-seed.ts` → `src/db/seed.sql` | generator danych (stałe ziarno; „dzisiaj” = 2026-06-30) |
| `src/db/schemaInfo.ts` | opis schematu dla panelu (test pilnuje zgodności z bazą) |
| `src/db/runner.ts`, `db.worker.ts`, `client.ts` | wykonywanie zapytań (READ ONLY + ROLLBACK, limit czasu 10 s) |
| `src/engine/compare.ts` | porównywanie wyników (multizbiór, opcjonalnie kolejność, diff) |
| `src/engine/quiz.ts` | sprawdzanie odpowiedzi w quizach |
| `src/content/` | **treści lekcji** — tylko dane, bez komponentów |
| `src/state/progress.ts` | postęp w localStorage, XP liczone z postępu |

## Jak dopisać ścieżkę

1. Utwórz `src/content/path-02/lesson-2-1.ts` itd. według typów z `src/content/types.ts`
   (wzór: `src/content/path-01/`).
2. Zbierz lekcje i bossa w `src/content/path-02/index.ts`.
3. W `src/content/paths.ts` zamień `planned(2, …)` na zaimportowaną ścieżkę.
4. `npm test` — sprawdzi kompletność pytań, wykona każde rozwiązanie wzorcowe na bazie
   (niepusty, deterministyczny wynik) oraz upewni się, że każde zapytanie z `wrongSolutions`
   zostaje odrzucone (czyli zadanie naprawdę łapie daną pułapkę).

Zasady sprawdzania: liczba i kolejność kolumn muszą się zgadzać (nazwy nie), liczby porównywane
z dokładnością do 2 miejsc, wiersze jako multizbiór; kolejność tylko przy `ordered: true` —
wtedy w treści zadania podaj jednoznaczne sortowanie (z rozstrzyganiem remisów).
