import type { Lesson } from '../types';

const TOP_QUERIES = `SELECT LOWER(TRIM(query)) AS query,
       COUNT(*) AS searches,
       COUNT(DISTINCT customer_id) AS users
FROM search_events
WHERE searched_at >= '2026-04-01'
  AND searched_at < '2026-07-01'
GROUP BY LOWER(TRIM(query))
ORDER BY searches DESC, query
LIMIT 10;`;

const QUALITY = `SELECT DATE_TRUNC('month', searched_at)::date AS month,
       COUNT(*) AS searches,
       ROUND(100.0 * COUNT(*) FILTER (WHERE results_count = 0) / COUNT(*), 1) AS zero_pct,
       ROUND(100.0 * COUNT(clicked_product_id) / COUNT(*) FILTER (WHERE results_count > 0), 1) AS ctr_pct,
       ROUND(AVG(click_position), 2) AS avg_position
FROM search_events
WHERE searched_at >= '2026-01-01'
GROUP BY 1
ORDER BY month;`;

const BAYES = `WITH latest AS (
  SELECT product_id,
         customer_id,
         rating,
         ROW_NUMBER() OVER (PARTITION BY product_id, customer_id ORDER BY reviewed_at DESC, review_id DESC) AS rn
  FROM product_reviews
),
r AS (
  SELECT product_id, rating
  FROM latest
  WHERE rn = 1
),
overall AS (
  SELECT AVG(rating) AS c
  FROM r
),
per_product AS (
  SELECT product_id,
         COUNT(*) AS reviews,
         AVG(rating) AS avg_rating
  FROM r
  GROUP BY product_id
)
SELECT p.name,
       pp.reviews,
       ROUND(pp.avg_rating, 2) AS avg_rating,
       ROUND((pp.reviews * pp.avg_rating + 5 * o.c) / (pp.reviews + 5), 2) AS score
FROM per_product AS pp
JOIN products AS p ON p.product_id = pp.product_id
CROSS JOIN overall AS o
ORDER BY score DESC, p.name
LIMIT 10;`;

export const lesson165: Lesson = {
  id: '16.5',
  title: 'Wyszukiwarka i oceny',
  summary: 'Normalizacja tekstu, puste wyniki, CTR i pozycja kliknięcia, ostatnia ocena klienta i ranking, który nie ufa jednej piątce.',
  sprite: 'magnifier',
  card: {
    intro:
      'Wyszukiwarka i oceny to dwa źródła danych, które klienci wpisują sami. Dlatego są w nich literówki, wielkie litery, spacje i zmiany zdania.\n\nW wyszukiwarce liczymy, jak często klient **nic nie znajduje** (puste wyniki), jak często **klika** wynik (CTR) i **na której pozycji**. W ocenach liczymy średnią, ale tylko z **ostatniej** oceny każdego klienta, a produktom z jedną oceną nie wierzymy na słowo.',
    blocks: [
      { kind: 'syntax', code: "-- normalizacja tekstu przed grupowaniem\nLOWER(TRIM(query))\n\n-- CTR: kliknięcia / wyszukania, w których było co kliknąć\n100.0 * COUNT(clicked_product_id) / COUNT(*) FILTER (WHERE results_count > 0)\n\n-- ranking ocen z „poduszką”: m wirtualnych ocen równych średniej sklepu C\n(n * avg_rating + m * C) / (n + m)" },
      {
        kind: 'example',
        title: 'Jak klienci naprawdę wpisują',
        sql: "SELECT query,\n       COUNT(*) AS searches\nFROM search_events\nWHERE LOWER(TRIM(query)) = 'mleko'\nGROUP BY query\nORDER BY searches DESC;",
        note: 'To samo słowo w kilku wersjach. Bez `LOWER(TRIM(…))` każda wersja jest osobnym wierszem.',
      },
      {
        kind: 'table',
        headers: ['Pozycja kliknięcia', 'Kliknięcia'],
        rows: [['1', '1068'], ['2', '457'], ['3', '209'], ['4', '85'], ['5–8', '142']],
      },
      {
        kind: 'why',
        title: 'Dlaczego ranking z „poduszką”',
        text: 'Produkt z jedną oceną 5 ma średnią 5,0 i wyprzedza chleb z jedenastoma ocenami o średniej 4,73. Dodajemy każdemu produktowi m = 5 wirtualnych ocen równych średniej całego sklepu (3,86). Przy kilku ocenach wynik jest blisko 3,86, a przy wielu zbliża się do prawdziwej średniej. Na rozmowach ten wzór nazywa się średnią bayesowską.',
      },
      {
        kind: 'pitfall',
        text: 'Klient może zmienić ocenę: w `product_reviews` 24 wiersze to ponowna ocena tego samego produktu przez tę samą osobę. Liczysz ostatnią: `ROW_NUMBER() OVER (PARTITION BY product_id, customer_id ORDER BY reviewed_at DESC, review_id DESC) = 1`. Dwie oceny mogą mieć tę samą datę, więc `review_id` rozstrzyga remis.',
      },
      {
        kind: 'pitfall',
        text: 'Wyszukanie z zerem wyników nie mogło dać kliknięcia. Gdy wliczysz je do mianownika CTR, wynik spadnie, choć klienci klikają tak samo. Puste wyniki to osobna metryka.',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.5.1',
      kind: 'gap',
      prompt: 'Uzupełnij CTR wyszukiwarki: kliknięcia w wyszukaniach, które miały wyniki.',
      template: 'ROUND(100.0 * {{0}} / COUNT(*) FILTER (WHERE {{1}}), 1) AS ctr_pct',
      gaps: [
        { options: ['COUNT(clicked_product_id)', 'COUNT(*)', 'SUM(click_position)'], answer: 'COUNT(clicked_product_id)', why: { 'COUNT(*)': 'Liczy wszystkie wyszukania, także bez kliknięcia.', 'SUM(click_position)': 'Suma pozycji to nie liczba kliknięć.' } },
        { options: ['results_count > 0', 'results_count = 0', 'clicked_product_id IS NOT NULL'], answer: 'results_count > 0', why: { 'results_count = 0': 'To wyszukania, w których nie było czego kliknąć.', 'clicked_product_id IS NOT NULL': 'Wtedy mianownik to same kliknięcia i CTR wyjdzie 100%.' } },
      ],
      explanation: '`COUNT(kolumna)` pomija NULL-e, więc liczy tylko wyszukania zakończone kliknięciem.',
    },
    {
      id: 'q16.5.2',
      kind: 'choice',
      prompt: 'Co zwróci `SELECT LOWER(TRIM(\'  Mleko \'))`?',
      options: [
        { text: "'mleko'", correct: true, why: 'TRIM usuwa spacje z obu stron, LOWER zmienia na małe litery.' },
        { text: "'  mleko '", why: 'TRIM usuwa spacje z początku i końca.' },
        { text: "'Mleko'", why: 'LOWER zmienia też pierwszą literę.' },
      ],
      explanation: 'Normalizacja nie poprawia literówek („mlek”), ale łączy wersje różniące się wielkością liter i spacjami.',
    },
    {
      id: 'q16.5.3',
      kind: 'choice',
      prompt: 'Ponad połowa kliknięć to pierwsza pozycja (1068 z 1961). Co to znaczy?',
      options: [
        { text: 'Klienci najczęściej klikają to, co widzą najpierw. Kolejność wyników mocno wpływa na to, co kupią.', correct: true, why: 'To efekt pozycji: pierwsze miejsce dostaje kliknięcia także dlatego, że jest pierwsze.' },
        { text: 'Pierwszy wynik zawsze jest najlepszy.', why: 'Nie wiadomo, bo klienci rzadko sprawdzają dalsze wyniki.' },
        { text: 'Na dalszych pozycjach nie trzeba niczego pokazywać.', why: 'Dalsze pozycje dostają 46% kliknięć.' },
      ],
      explanation: 'Efekt pozycji sprawia, że kliknięcia nie są czystą oceną trafności. Zmianę kolejności wyników ocenia się testem A/B.',
    },
    {
      id: 'q16.5.4',
      kind: 'bug',
      prompt: 'Średnia ocen produktu liczy klienta, który zmienił ocenę z 1 na 4, dwa razy. Który fragment trzeba poprawić?',
      fragments: [
        'WITH latest AS (\n  SELECT product_id, customer_id, rating,\n         ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY reviewed_at DESC) AS rn\n  FROM product_reviews\n)\n',
        'SELECT product_id, AVG(rating) AS avg_rating\nFROM latest\nWHERE rn = 1\nGROUP BY product_id;',
      ],
      bugIndex: 0,
      fixedSql: 'ROW_NUMBER() OVER (PARTITION BY product_id, customer_id ORDER BY reviewed_at DESC, review_id DESC) AS rn',
      fragmentWhy: { 1: 'Filtr `rn = 1` i średnia są dobre, jeśli numeracja jest w parach produkt–klient.' },
      explanation: 'Z samym `product_id` w PARTITION BY zostaje jedna ocena na produkt, a nie jedna na klienta. Średnia byłaby oceną jednej osoby.',
    },
    {
      id: 'q16.5.5',
      kind: 'choice',
      prompt: 'Średnia sklepu C = 3,86, m = 5. Produkt ma jedną ocenę 5. Ile wynosi jego wynik z „poduszką”?',
      options: [
        { text: 'Około 4,05', correct: true, why: '(1 · 5 + 5 · 3,86) / (1 + 5) = 24,3 / 6 ≈ 4,05.' },
        { text: '5,00', why: 'To zwykła średnia, bez poduszki.' },
        { text: '4,43', why: 'To zwykła średnia z 5 i 3,86 — z wagą 1 zamiast 5 dla średniej sklepu.' },
      ],
      explanation: 'Jedna ocena przesuwa wynik niewiele od średniej sklepu. Żeby wejść na szczyt rankingu, potrzeba wielu dobrych ocen.',
    },
    {
      id: 'q16.5.6',
      kind: 'choice',
      prompt: 'Najczęstsze zapytania w II kwartale to „makaron”, „ser”, „chleb”. Żadne nie ma pustych wyników. Gdzie szukać problemów wyszukiwarki?',
      options: [
        { text: 'W rzadkich zapytaniach z zerem wyników. Tam są literówki i produkty, których nie mamy.', correct: true, why: 'Popularne słowa działają. Problemy są w długim ogonie.' },
        { text: 'W najczęstszych zapytaniach, bo dotyczą największej liczby osób.', why: 'Te zapytania nie mają pustych wyników.' },
        { text: 'Nigdzie — skoro top 10 działa, wyszukiwarka działa.', why: 'W 2026 od 3% do 7% wyszukań kończy się zerem wyników.' },
      ],
      explanation: 'Listę najczęstszych zapytań warto mieć, ale braki wyszukiwarki widać w rzadkich zapytaniach z pustym wynikiem.',
    },
  ],
  problems: [
    {
      id: 'p16.5.1',
      title: 'Czego szukają klienci',
      difficulty: 1,
      story: 'Zespół wyszukiwarki chce poznać najczęstsze zapytania z II kwartału, żeby sprawdzić ich wyniki ręcznie.',
      task: 'Dla wyszukań z kwietnia–czerwca 2026 zwróć 10 najczęstszych zapytań po normalizacji (`LOWER(TRIM(query))`) jako `query`, z kolumnami `searches` i `users` (różni klienci). Sortuj malejąco po `searches`, przy remisie po `query`.',
      hints: ['Grupuj po `LOWER(TRIM(query))`, nie po surowym `query`.', '`LIMIT 10` po sortowaniu.'],
      solution: TOP_QUERIES,
      ordered: true,
      wrongSolutions: [
        TOP_QUERIES.replace('SELECT LOWER(TRIM(query)) AS query', 'SELECT query').replace('GROUP BY LOWER(TRIM(query))', 'GROUP BY query'),
        TOP_QUERIES.replace('COUNT(DISTINCT customer_id) AS users', 'COUNT(customer_id) AS users'),
      ],
    },
    {
      id: 'p16.5.2',
      title: 'Jakość wyszukiwarki',
      difficulty: 2,
      story: 'Zespół wyszukiwarki ustala trzy wskaźniki do co miesięcznego raportu: odsetek pustych wyników, CTR i średnią pozycję kliknięcia.',
      task: 'Dla miesięcy 2026 zwróć `month` (typ date), `searches`, `zero_pct` (odsetek wyszukań z `results_count = 0`, 1 miejsce), `ctr_pct` (kliknięcia / wyszukania z wynikami, 1 miejsce) i `avg_position` (średnia pozycja kliknięcia, 2 miejsca). Sortuj po `month`.',
      hints: [
        'Kliknięcia: `COUNT(clicked_product_id)` — NULL-e się nie liczą.',
        'Mianownik CTR: `COUNT(*) FILTER (WHERE results_count > 0)`.',
        '`AVG(click_position)` pomija wyszukania bez kliknięcia.',
      ],
      solution: QUALITY,
      ordered: true,
      wrongSolutions: [
        QUALITY.replace('COUNT(clicked_product_id) / COUNT(*) FILTER (WHERE results_count > 0)', 'COUNT(clicked_product_id) / COUNT(*)'),
        QUALITY.replace('ROUND(AVG(click_position), 2)', 'ROUND(AVG(COALESCE(click_position, 0)), 2)'),
      ],
      insight: {
        id: 'p16.5.2.insight',
        kind: 'choice',
        prompt: 'Puste wyniki: 3,3% w styczniu, 6,9% w marcu, 5,0% w czerwcu. CTR: 57–63%. W marcu przyszło 59 nowych użytkowników z kampanii. Co powiesz?',
        options: [
          { text: 'Wzrost pustych wyników w marcu zbiega się z napływem nowych użytkowników, którzy mogą szukać inaczej. Warto sprawdzić puste zapytania z marca i dodać synonimy oraz poprawianie literówek.', correct: true, why: 'Łączysz zmianę z możliwą przyczyną i proponujesz konkretną poprawkę.' },
          { text: 'Wyszukiwarka zepsuła się w marcu.', why: 'CTR się nie zmienił, więc wyszukiwarka działała. Zmieniło się to, co ludzie wpisują.' },
          { text: 'CTR 60% to słaby wynik, trzeba przebudować wyszukiwarkę.', why: 'Nie masz punktu odniesienia. CTR jest stabilny, a to dobry znak.' },
        ],
        explanation: 'Metryka może się zmienić, bo zmienili się użytkownicy, a nie produkt. Gdy w danym okresie przyszło dużo nowych osób, sprawdź, czy to one zmieniły wynik.',
      },
    },
    {
      id: 'p16.5.3',
      title: 'Ranking, który nie ufa jednej piątce',
      difficulty: 3,
      story: 'Aplikacja ma dostać sekcję „Najlepiej oceniane”. Zwykła średnia wypycha na szczyt produkty z jedną oceną 5, więc zespół wybiera ranking z „poduszką”.',
      task: 'Weź tylko ostatnią ocenę każdego klienta dla każdego produktu (najpóźniejsza `reviewed_at`, przy remisie najwyższy `review_id`). Niech C to średnia tych ocen w całym sklepie, a m = 5. Zwróć 10 produktów z najwyższym `score = (reviews · avg_rating + 5 · C) / (reviews + 5)`: `name`, `reviews`, `avg_rating` (2 miejsca), `score` (2 miejsca). Sortuj malejąco po `score`, przy remisie po `name`.',
      hints: [
        '`ROW_NUMBER() OVER (PARTITION BY product_id, customer_id ORDER BY reviewed_at DESC, review_id DESC)` i `rn = 1`.',
        'C liczysz z tych samych ostatnich ocen, w osobnym CTE z jednym wierszem, a potem `CROSS JOIN`.',
        'Zaokrąglaj dopiero w końcowym SELECT.',
      ],
      solution: BAYES,
      ordered: true,
      wrongSolutions: [
        BAYES.replace('PARTITION BY product_id, customer_id ORDER BY', 'PARTITION BY product_id ORDER BY'),
        BAYES.replace('ORDER BY score DESC, p.name', 'ORDER BY avg_rating DESC, p.name'),
        BAYES.replace("  FROM latest\n  WHERE rn = 1\n", '  FROM latest\n'),
      ],
      insight: {
        id: 'p16.5.3.insight',
        kind: 'choice',
        prompt: 'Na szczycie jest chleb tostowy (11 ocen, 4,73). Za nim makaron i cola z 4 ocenami po 5,0. Produkty z jedną oceną 5 nie weszły do dziesiątki. Co powiesz zespołowi?',
        options: [
          { text: 'Ranking działa: nagradza produkty z wieloma dobrymi ocenami. m = 5 to umowa i można ją zmienić, ale wtedy trzeba ustalić ją na stałe i opisać w aplikacji.', correct: true, why: 'Wyjaśniasz działanie i zwracasz uwagę, że parametr to decyzja produktowa.' },
          { text: 'Ranking jest niesprawiedliwy dla produktów z jedną piątką.', why: 'Jedna ocena to za mało, żeby postawić produkt wyżej niż chleb z 11 ocenami.' },
          { text: 'Lepiej pokazywać produkty z najwyższą zwykłą średnią.', why: 'Wtedy szczyt zajmują produkty z jedną oceną, które mogą być przypadkiem.' },
        ],
        explanation: 'Ranking z „poduszką” to kompromis między średnią a liczbą ocen. Ten sam pomysł działa przy CTR produktów i każdej metryce z małych prób.',
      },
    },
  ],
};
