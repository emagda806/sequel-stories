# Sequel Stories — nauka SQL w sklepie „Truskaweczka”

Pikselowa aplikacja webowa do nauki SQL przed rozmową na stanowisko analityczki danych (Junior/Mid).
Każda lekcja to karta składni, quiz i zadania. Zadania rozwiązuje się na prawdziwym Postgresie
(PGlite), który działa w przeglądarce. Treści są po polsku, słowa kluczowe SQL po angielsku.
Aplikacja nie używa emoji.

```bash
npm install
npm run dev      # serwer deweloperski Vite (domyślnie http://localhost:5173)
npm test         # Vitest: sprawdzanie, treści, rozwiązania wzorcowe i pułapki na bazie seed
npm run seed     # regeneruje src/db/seed.sql (deterministycznie)
npm run build    # tsc -b + vite build (ścieżki względne, działa też w podkatalogu)
```

Wdrożenie: każdy push na `main` buduje stronę i publikuje ją na GitHub Pages
(`.github/workflows/pages.yml`).

## Co jest w aplikacji

**Mapa (trzy piętra)**

| Piętro | Ścieżki | Temat |
|---|---|---|
| 1. Mapa ścieżek | 1–10 | składnia: SELECT, funkcje, agregacje, JOIN, CTE, funkcje okna, zbiory, jakość danych, DDL/DML, wydajność |
| 2. Analityczka w akcji | 11–17 | analizy biznesowe: sprzedaż, klienci, koszyk, operacje, SQL pod Power BI, analityka aplikacji, testy A/B |
| 3. Rekrutacja | 18 | rozmowa rekrutacyjna: HR, screen techniczny na czas, rundy firmowe, finał u prezesa |

Na wyższe piętra prowadzą schody ruchome i winda. Wybrane piętro zapisuje się w localStorage.

**Lekcja:** karta składni z uruchamialnymi przykładami, quiz (zaliczenie od 80%) i zadania.
Przy zadaniach są podpowiedzi i podgląd rozwiązania. W niektórych zadaniach najpierw odpowiada się
na pytanie o definicję wskaźnika, a po rozwiązaniu na pytanie „Co z tego wynika?”.
W ścieżce 15 po rozwiązaniu widać też odpowiednik w DAX. Każda ścieżka kończy się bossem.

**Pozostałe widoki** (router na hashu, `src/ui/router.ts`):

| Adres | Widok |
|---|---|
| `#/` | mapa |
| `#/sciezka/N`, `#/lekcja/…`, `#/boss/N` | ścieżka, lekcja, boss |
| `#/powtorki` | powtórki (spaced repetition) |
| `#/odznaki` | odznaki za ścieżki |
| `#/gablota` | poziomy opanowania, rekordy rund na czas, eksport `skills.md` i postępu (JSON) |
| `#/podsumowanie/N` | podsumowanie ukończonej ścieżki |
| `#/konsola` | wolna konsola SQL |

**Powtórki:** do powtórek trafiają fiszki, wybrane pytania z quizów (około 2 na lekcję) oraz
wszystkie zadania i bossy. Fiszki z pełnym zapytaniem sprawdzają się automatycznie, tak jak zadania.
Wiele fiszek ma warianty (`variants`), więc przy każdej powtórce dostaje się inny sklep, miesiąc
albo próg. Odstępy i dzienny limit ustawia się w `src/config/review.ts`.

**Odznaki:** jest sześć stopni z kolorowymi wstążkami:

| Ścieżki | Stopień |
|---|---|
| 1–3 | truskawkowa |
| 4–7 | miętowa |
| 8–10 | jagodowa |
| 11–14 | śliwkowa |
| 15–17 | brzoskwiniowa |
| 18 | złota |

**Poziomy opanowania:** po ukończeniu ścieżki dostaje się poziom „ćwiczone”, „opanowane” albo
„mistrzowskie”. Zależy on od wyniku quizów, zadań bez podpowiedzi i bossa. Progi ustawia się
w `src/config/mastery.ts`.

## Baza danych

- `src/db/schema.sql`: 29 tabel sieci sklepów i aplikacji mobilnej (paragony, produkty, kategorie,
  klienci, karty lojalnościowe, dostawy, zapasy, zdarzenia aplikacji, testy A/B…).
- `scripts/generate-seed.ts` → `src/db/seed.sql`: generator ze stałym ziarnem.
  - Dane obejmują okres 2025-01-01 – 2026-06-30. Aplikacja mobilna działa od 2025-09-01.
  - „Dzisiaj” w świecie danych to 2026-06-30.
- `src/db/schemaInfo.ts`: opis schematu dla panelu bocznego. Test pilnuje, że zgadza się z bazą.

**Tryby uruchamiania** (`src/db/runner.ts`, wybór w `src/engine/runPlan.ts`):

| Tryb | Kiedy | Jak działa |
|---|---|---|
| `readonly` | zwykłe zapytania | `BEGIN TRANSACTION READ ONLY` + `ROLLBACK` |
| `scratch` | zadania DDL/DML i SQL zmieniający dane | zwykła transakcja, zawsze wycofywana; opcjonalne zapytanie `check` sprawdza stan bazy po skrypcie |

Limit czasu zapytania wynosi 10 s. Polecenia sterujące transakcją są blokowane.

## Struktura kodu

| Ścieżka | Co tam jest |
|---|---|
| `src/content/path-XX/` | treści lekcji (tylko dane, bez komponentów): `lesson-X-Y.ts`, `index.ts` (ścieżka + boss), `review.ts` (fiszki) |
| `src/content/types.ts` | typy treści: karta, quiz, zadanie, lekcja, ścieżka, fiszka |
| `src/content/paths.ts`, `review.ts` | rejestr ścieżek i powtórek |
| `src/content/dax.ts`, `interview.ts` | notatki „To samo w DAX” i etykiety „Częste na rozmowach” |
| `src/config/` | progi opanowania i ustawienia powtórek (jedyne miejsce, gdzie się je zmienia) |
| `src/db/` | schemat, seed, worker PGlite, wykonywanie zapytań |
| `src/engine/compare.ts` | porównywanie wyników (multizbiór, opcjonalnie kolejność, diff) |
| `src/engine/quiz.ts` | sprawdzanie quizów i deterministyczne tasowanie |
| `src/engine/review.ts`, `cardVariant.ts` | harmonogram powtórek i wybór wariantu fiszki |
| `src/engine/mastery.ts` | poziomy opanowania, rekordy, eksport `skills.md` |
| `src/engine/errorHints.ts`, `problemTables.ts` | polskie podpowiedzi do błędów Postgresa i lista tabel przy zadaniu |
| `src/state/progress.ts` | postęp w localStorage (`sequel-stories:progress:v1`), XP liczone z postępu |
| `src/views/` | widoki: mapa, ścieżka, lekcja, quiz, zadanie, powtórki, gablota, odznaki |
| `src/ui/` | komponenty i grafika: sprite'y 16×16, postacie, rekwizyty pięter, winda, schody, edytor (CodeMirror 6) |
| `src/styles/` | CSS; osobne pliki dla pięter, windy, powtórek, zegara itd. |
| `tests/` | testy Vitest; `tests/helpers/db.ts` stawia bazę z seedem |

## Jak dopisać ścieżkę

1. Utwórz `src/content/path-NN/lesson-N-1.ts` itd. według typów z `src/content/types.ts`
   (wzór: `src/content/path-01/`). Ustaw `floor` w ścieżce (1, 2 albo 3).
2. Zbierz lekcje i bossa w `src/content/path-NN/index.ts`, a fiszki w `review.ts`.
3. Zarejestruj ścieżkę w `src/content/paths.ts` i powtórki w `src/content/review.ts`.
4. Uruchom `npm test`. Testy sprawdzają, że:
   - pytania są kompletne;
   - każde rozwiązanie wzorcowe działa na bazie i daje niepusty, deterministyczny wynik;
   - każde zapytanie z `wrongSolutions` zostaje odrzucone, czyli zadanie naprawdę łapie daną pułapkę;
   - każda uruchamialna fiszka i każdy jej wariant dają niepusty wynik, a różne warianty dają różne wyniki.

## Zasady sprawdzania

- Liczba i kolejność kolumn muszą się zgadzać. Nazwy kolumn nie mają znaczenia.
- Liczby są porównywane z dokładnością do 2 miejsc po przecinku.
- Wiersze są porównywane jako multizbiór. Kolejność liczy się tylko przy `ordered: true`.
  Wtedy treść zadania musi podawać jednoznaczne sortowanie, razem z rozstrzyganiem remisów.
- Polecenie zadania i fiszki ma podawać wszystko, czego wymaga wynik: kolumny w kolejności,
  formuły, zaokrąglenia, okres i rozstrzyganie remisów.

## Fiszki z wariantami

`front`, `answer` i `why` mogą zawierać `{klucz}`, a `variants` to lista zestawów wartości.
Przy kolejnych powtórkach wybierany jest kolejny zestaw:

```
(hash(id) + liczba wcześniejszych powtórek) % liczba wariantów
```

Każdy wariant musi używać tych samych kluczy, a fronty muszą być unikalne.
