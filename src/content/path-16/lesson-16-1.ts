import type { Lesson } from '../types';

const WEEK = `SELECT started_at::date AS day,
       COUNT(*) AS sessions,
       COUNT(DISTINCT customer_id) AS dau
FROM app_sessions
WHERE started_at >= '2026-06-22'
  AND started_at < '2026-06-29'
GROUP BY started_at::date
ORDER BY day;`;

const CLEAN = `WITH s AS (
  SELECT customer_id,
         started_at,
         ROW_NUMBER() OVER (PARTITION BY customer_id, started_at ORDER BY session_id) AS rn
  FROM app_sessions
)
SELECT u.platform,
       COUNT(DISTINCT s.customer_id) AS users,
       COUNT(*) AS raw_sessions,
       COUNT(*) FILTER (WHERE s.rn = 1) AS clean_sessions,
       ROUND(1.0 * COUNT(*) FILTER (WHERE s.rn = 1) / COUNT(DISTINCT s.customer_id), 1) AS sessions_per_user
FROM s
JOIN app_users AS u ON u.customer_id = s.customer_id
GROUP BY u.platform
ORDER BY u.platform;`;

const STICKINESS = `WITH d AS (
  SELECT DISTINCT customer_id,
         started_at::date AS day
  FROM app_sessions
),
daily AS (
  SELECT DATE_TRUNC('month', day)::date AS month,
         day,
         COUNT(*) AS dau
  FROM d
  GROUP BY 1, 2
),
monthly AS (
  SELECT DATE_TRUNC('month', day)::date AS month,
         COUNT(DISTINCT customer_id) AS mau
  FROM d
  GROUP BY 1
)
SELECT m.month,
       m.mau,
       ROUND(AVG(dl.dau), 1) AS avg_dau,
       ROUND(100.0 * AVG(dl.dau) / m.mau, 1) AS stickiness_pct
FROM monthly AS m
JOIN daily AS dl ON dl.month = m.month
GROUP BY m.month, m.mau
ORDER BY m.month;`;

export const lesson161: Lesson = {
  id: '16.1',
  title: 'Zdarzenia i aktywni użytkownicy',
  summary: 'Dane z aplikacji, DAU, WAU i MAU, lepkość aplikacji i zdublowane zdarzenia.',
  sprite: 'sparkle',
  card: {
    intro:
      'Od 1 września 2025 Truskaweczka ma **aplikację mobilną**. Paragon zapisuje się raz na zakup. Aplikacja zapisuje **zdarzenie** przy każdym ruchu klienta: otwarciu, kliknięciu, wyszukaniu. Takich danych jest dużo, są w nich powtórzenia i błędy, a pytania o nie padają na prawie każdej rozmowie o pracę w analityce produktu.\n\nNajprostsze pytanie brzmi: **ilu ludzi używa aplikacji?** Odpowiedź zależy od okna czasu: dzień (**DAU**), tydzień (**WAU**) albo miesiąc (**MAU**).',
    blocks: [
      {
        kind: 'table',
        headers: ['Tabela', 'Jeden wiersz to'],
        rows: [
          ['app_users', 'instalacja: klient, data, platforma, kanał, kto polecił, grupa testu A/B'],
          ['app_sessions', 'otwarcie aplikacji: kto, kiedy, ile sekund'],
          ['leaflets, leaflet_views, leaflet_clicks', 'gazetka, jej otwarcie i kliknięcie w produkt'],
          ['coupon_offers, coupon_activations', 'kupon w aplikacji i jego aktywacja (i realizacja na paragonie)'],
          ['shake_plays', 'jedna gra „Potrząśnij truskawką” (od kwietnia 2026)'],
          ['search_events', 'jedno wyszukanie: tekst, liczba wyników, kliknięty produkt'],
          ['product_reviews', 'ocena produktu 1–5'],
          ['vouchers', 'bon za punkty z karty'],
        ],
      },
      { kind: 'syntax', code: "-- DAU: różni użytkownicy danego dnia\nSELECT started_at::date AS day, COUNT(DISTINCT customer_id) AS dau\nFROM app_sessions\nGROUP BY started_at::date;\n\n-- MAU: różni użytkownicy w miesiącu (nie suma DAU!)\nCOUNT(DISTINCT customer_id) ... GROUP BY DATE_TRUNC('month', started_at)\n\n-- lepkość (stickiness): średnie DAU / MAU\n100.0 * AVG(dau) / mau" },
      {
        kind: 'example',
        title: 'Sesje i aktywni w jeden dzień',
        sql: "SELECT COUNT(*) AS sessions,\n       COUNT(DISTINCT customer_id) AS dau\nFROM app_sessions\nWHERE started_at >= '2026-06-23'\n  AND started_at < '2026-06-24';",
        note: '99 sesji, ale 90 osób: część klientów otworzyła aplikację dwa razy.',
      },
      {
        kind: 'why',
        title: 'Dlaczego MAU to nie suma DAU',
        text: 'Ta sama osoba jest aktywna wiele dni w miesiącu. Suma DAU z czerwca daje 2340 „osobodni”, a różnych osób było tylko 260. Każde okno liczysz osobno przez `COUNT(DISTINCT …)`.',
      },
      {
        kind: 'why',
        title: 'Lepkość: jak często wracają',
        text: 'DAU / MAU mówi, jaką część miesiąca przeciętny użytkownik spędza z aplikacją. 30% to około 9 dni w miesiącu, 10% to około 3 dni. Komunikatory mają ponad 50%, aplikacje sklepów zwykle 10–20%.',
      },
      {
        kind: 'pitfall',
        text: '`started_at` to data **z godziną**. Warunek `started_at <= \'2026-06-28\'` kończy się o północy na początku 28 czerwca i gubi cały ten dzień. Bezpiecznie jest pisać `< \'2026-06-29\'`.',
      },
      {
        kind: 'pitfall',
        text: 'Aplikacja czasem wysyła to samo zdarzenie dwa razy (słaby zasięg, ponowienie wysyłki). W `app_sessions` 124 sesje mają bliźniaka: ten sam klient i ta sama sekunda startu. Przed liczeniem sesji je usuń, na przykład `ROW_NUMBER() OVER (PARTITION BY customer_id, started_at ORDER BY session_id) = 1`.',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.1.1',
      kind: 'gap',
      prompt: 'Uzupełnij DAU: liczbę różnych aktywnych użytkowników każdego dnia.',
      template: 'SELECT started_at::date AS day,\n       {{0}} AS dau\nFROM app_sessions\nGROUP BY {{1}};',
      gaps: [
        { options: ['COUNT(DISTINCT customer_id)', 'COUNT(*)', 'COUNT(customer_id)'], answer: 'COUNT(DISTINCT customer_id)', why: { 'COUNT(*)': 'To liczba sesji, nie osób.', 'COUNT(customer_id)': 'Też liczy sesje: każda ma niepusty `customer_id`.' } },
        { options: ['started_at::date', 'started_at', 'customer_id'], answer: 'started_at::date', why: { started_at: 'Grupowanie po dokładnym czasie daje osobną grupę na każdą sekundę.', customer_id: 'Dostałabyś jeden wiersz na osobę, nie na dzień.' } },
      ],
      explanation: 'DAU to osoby, nie otwarcia. Grupujesz po dniu, a liczysz różnych użytkowników.',
    },
    {
      id: 'q16.1.2',
      kind: 'choice',
      prompt: 'W czerwcu 2026 suma DAU ze wszystkich dni wynosi 2340. Ile wynosi MAU za czerwiec?',
      options: [
        { text: 'Nie da się tego wyliczyć z sumy DAU — trzeba policzyć różnych użytkowników w całym miesiącu.', correct: true, why: 'Suma DAU liczy tę samą osobę tyle razy, ile dni była aktywna.' },
        { text: '2340', why: 'To „osobodni”, nie osoby.' },
        { text: '78, czyli 2340 / 30', why: 'To średnie DAU, nie MAU.' },
      ],
      explanation: 'MAU = `COUNT(DISTINCT customer_id)` z całego miesiąca. W danych wychodzi 260.',
    },
    {
      id: 'q16.1.3',
      kind: 'choice',
      prompt: 'Średnie DAU w czerwcu to 78, a MAU to 260. Co znaczy lepkość 30%?',
      options: [
        { text: 'Przeciętny użytkownik z czerwca otwierał aplikację mniej więcej co trzeci dzień.', correct: true, why: '78 / 260 = 0,30, czyli około 9 dni z 30.' },
        { text: '30% użytkowników odinstalowało aplikację.', why: 'Lepkość nie mówi nic o odinstalowaniu.' },
        { text: '30% sesji trwa dłużej niż minutę.', why: 'Lepkość dotyczy dni aktywności, nie długości sesji.' },
      ],
      explanation: 'DAU / MAU to miara nawyku: jak często wracają ci, którzy w ogóle używają aplikacji.',
    },
    {
      id: 'q16.1.4',
      kind: 'bug',
      prompt: 'Raport za ostatni tydzień czerwca pokazuje tylko 6 dni. Który fragment jest błędny?',
      fragments: [
        'SELECT started_at::date AS day, COUNT(DISTINCT customer_id) AS dau\nFROM app_sessions\n',
        "WHERE started_at >= '2026-06-22'\n  AND started_at <= '2026-06-28'\n",
        'GROUP BY started_at::date\nORDER BY day;',
      ],
      bugIndex: 1,
      fixedSql: "WHERE started_at >= '2026-06-22'\n  AND started_at < '2026-06-29'",
      fragmentWhy: { 0: 'DAU liczone poprawnie.', 2: 'Grupowanie po dniu jest dobre.' },
      explanation: "`'2026-06-28'` porównane z datą z godziną oznacza 28 czerwca, 00:00:00. Sesje z dalszej części dnia odpadają.",
    },
    {
      id: 'q16.1.5',
      kind: 'choice',
      prompt: 'Liczysz średnie DAU w miesiącu przez `AVG(dau)` z tabeli dzień → dau. W jednym dniu nikt nie otworzył aplikacji. Co się stanie?',
      options: [
        { text: 'Ten dzień nie ma wiersza, więc średnia wyjdzie za wysoka. Dni bez aktywności trzeba dołożyć z `generate_series` i `COALESCE(dau, 0)`.', correct: true, why: 'AVG liczy tylko istniejące wiersze.' },
        { text: 'AVG potraktuje brakujący dzień jako zero.', why: 'Wiersza nie ma, więc AVG go nie widzi.' },
        { text: 'Zapytanie zwróci błąd.', why: 'Zapytanie zadziała, tylko wynik będzie zawyżony.' },
      ],
      explanation: 'W danych Truskaweczki każdy dzień ma aktywność, ale w małych aplikacjach albo w podziale na kraj czy platformę puste dni zdarzają się często.',
    },
    {
      id: 'q16.1.6',
      kind: 'choice',
      prompt: 'Dwa wiersze w `app_sessions` mają ten sam `customer_id` i ten sam `started_at` co do sekundy, ale różne `session_id`. Co z nimi zrobić?',
      options: [
        { text: 'Traktować jako duplikat wysyłki: zostawić jeden wiersz, a liczbę usuniętych podać w raporcie.', correct: true, why: 'Człowiek nie otworzy aplikacji dwa razy w tej samej sekundzie. Liczba usuniętych pokazuje skalę problemu.' },
        { text: 'Zostawić oba — mają różne `session_id`, więc to różne sesje.', why: '`session_id` nadaje serwer przy zapisie, więc duplikat dostaje nowy numer.' },
        { text: 'Usunąć oba, bo nie wiadomo, który jest prawdziwy.', why: 'Sesja się odbyła, więc trzeba zostawić jeden wiersz.' },
      ],
      explanation: 'Deduplikacja to zawsze decyzja: co uznajesz za to samo zdarzenie. Zapisz tę regułę przy wyniku.',
    },
    {
      id: 'q16.1.7',
      kind: 'choice',
      prompt: 'WAU liczysz jako `COUNT(DISTINCT customer_id)` po `DATE_TRUNC(\'week\', started_at)`. Ostatni tydzień danych ma 105 osób, poprzednie 165–194. Co się stało?',
      options: [
        { text: 'Ostatni tydzień jest niepełny: dane kończą się 30 czerwca, a tydzień zaczął się 29 czerwca.', correct: true, why: 'To dwa dni zamiast siedmiu.' },
        { text: 'Gwałtowny odpływ użytkowników.', why: 'Najpierw sprawdź, czy okno jest pełne.' },
        { text: 'Błąd: DATE_TRUNC z \'week\' zaczyna tydzień w niedzielę.', why: 'W PostgreSQL tydzień zaczyna się w poniedziałek; tu problemem jest koniec danych.' },
      ],
      explanation: 'Niepełny ostatni okres to najczęstszy fałszywy „spadek” na wykresach. Pomiń go albo oznacz.',
    },
  ],
  problems: [
    {
      id: 'p16.1.1',
      title: 'Tydzień w aplikacji',
      difficulty: 1,
      story: 'Zespół aplikacji podsumowuje ostatni pełny tydzień czerwca. Chce wiedzieć, ile było otwarć i ile osób.',
      task: 'Dla każdego dnia od 22 do 28 czerwca 2026 (włącznie) zwróć `day` (typ date), `sessions` (liczba wierszy w `app_sessions`) i `dau` (liczba różnych klientów). Sortuj po `day`.',
      hints: ['`started_at::date` zamienia datę z godziną na sam dzień.', 'Koniec zakresu zapisz jako `< \'2026-06-29\'`.'],
      solution: WEEK,
      ordered: true,
      wrongSolutions: [
        WEEK.replace('COUNT(DISTINCT customer_id) AS dau', 'COUNT(customer_id) AS dau'),
        WEEK.replace("started_at < '2026-06-29'", "started_at <= '2026-06-28'"),
      ],
    },
    {
      id: 'p16.1.2',
      title: 'Sesje bez duplikatów',
      difficulty: 2,
      story: 'Zespół aplikacji podejrzewa, że część sesji jest liczona podwójnie. Chce wiedzieć, ile ich jest i jak zmienia się wynik po czyszczeniu.',
      task: 'Duplikat to sesja z tym samym `customer_id` i `started_at` co inna; zostaje ta z najmniejszym `session_id`. Dla każdej platformy zwróć `platform`, `users` (różni klienci z sesjami), `raw_sessions` (wszystkie wiersze), `clean_sessions` (bez duplikatów) i `sessions_per_user` (czyste sesje na użytkownika, 1 miejsce). Sortuj po `platform`.',
      hints: [
        '`ROW_NUMBER() OVER (PARTITION BY customer_id, started_at ORDER BY session_id)` daje 1 pierwszej sesji w każdej grupie bliźniaków.',
        'Czyste sesje: `COUNT(*) FILTER (WHERE rn = 1)`.',
        'Platformę weź z `app_users`.',
      ],
      solution: CLEAN,
      ordered: true,
      wrongSolutions: [
        CLEAN.replace('PARTITION BY customer_id, started_at ORDER BY session_id', 'PARTITION BY session_id ORDER BY started_at'),
        CLEAN.replace('ROUND(1.0 * COUNT(*) FILTER (WHERE s.rn = 1) /', 'ROUND(1.0 * COUNT(*) /'),
        CLEAN.replace('PARTITION BY customer_id, started_at ORDER BY session_id', 'PARTITION BY customer_id ORDER BY session_id'),
      ],
      insight: {
        id: 'p16.1.2.insight',
        kind: 'choice',
        prompt: 'Duplikatów jest 124 na 9889 sesji (1,3%). Na iOS i Androidzie jest ich po około 60, w wersji przez przeglądarkę 6. Co z tego wynika?',
        options: [
          { text: 'Wyniki prawie się nie zmieniają, ale reguła czyszczenia powinna trafić do wspólnej definicji sesji, żeby wszystkie raporty liczyły tak samo.', correct: true, why: 'Mały problem dziś, ale bez wspólnej reguły dwa raporty pokażą dwie różne liczby.' },
          { text: 'Duplikaty można zignorować, bo to tylko 1,3%.', why: 'W liczbie sesji tak, ale przy metrykach typu „ile razy kliknął” albo w małych grupach testu A/B duplikaty potrafią przesądzić o wyniku.' },
          { text: 'Aplikację na iOS trzeba naprawić najpierw.', why: 'Platformy mają podobny odsetek duplikatów.' },
        ],
        explanation: 'Na rozmowie dobrze jest powiedzieć, jak duży jest problem z danymi i czy zmienia wniosek. Samo „wyczyściłam” to za mało.',
      },
    },
    {
      id: 'p16.1.3',
      title: 'Lepkość aplikacji',
      difficulty: 3,
      story: 'Dyrektor marketingu pyta, czy aplikacja „wciąga”. Zespół chce pokazać, jak zmieniała się lepkość od startu aplikacji.',
      task: 'Dla każdego miesiąca od września 2025 do czerwca 2026 zwróć `month` (pierwszy dzień miesiąca, typ date), `mau`, `avg_dau` (średnie DAU z dni tego miesiąca, 1 miejsce) i `stickiness_pct` (średnie DAU / MAU w procentach, 1 miejsce). Aktywny użytkownik to ten, kto otworzył aplikację. Sortuj po `month`.',
      hints: [
        'Zacznij od `SELECT DISTINCT customer_id, started_at::date AS day`: jeden wiersz na osobę i dzień.',
        'Z tego dwa CTE: DAU każdego dnia (z miesiącem) i MAU każdego miesiąca.',
        'Złącz je po miesiącu, a w wyniku `AVG(dau)` i `100.0 * AVG(dau) / mau`.',
      ],
      solution: STICKINESS,
      ordered: true,
      wrongSolutions: [
        STICKINESS.replace('SELECT DISTINCT customer_id,\n         started_at::date AS day', 'SELECT customer_id,\n         started_at::date AS day'),
        STICKINESS.replace('COUNT(DISTINCT customer_id) AS mau', 'COUNT(*) AS mau'),
        STICKINESS.replace('ROUND(100.0 * AVG(dl.dau) / m.mau, 1)', 'ROUND(100.0 * SUM(dl.dau) / m.mau / 31, 1)'),
      ],
      definition: {
        id: 'p16.1.3.definition',
        kind: 'choice',
        prompt: 'Jak zdefiniujesz lepkość aplikacji w miesiącu?',
        options: [
          { text: 'Średnie DAU z dni miesiąca podzielone przez MAU tego miesiąca.', correct: true, why: 'Standardowa definicja: jaka część miesięcznych użytkowników jest aktywna przeciętnego dnia.' },
          { text: 'Liczba sesji w miesiącu podzielona przez MAU.', why: 'To sesje na użytkownika — jedna osoba z 10 sesjami w jeden dzień zawyży wynik.' },
          { text: 'MAU tego miesiąca podzielone przez MAU poprzedniego.', why: 'To wzrost bazy, nie częstotliwość używania.' },
        ],
        explanation: 'Lepkość mierzy dni z aktywnością, nie liczbę sesji. Dlatego zaczynasz od jednej pary (osoba, dzień).',
      },
      insight: {
        id: 'p16.1.3.insight',
        kind: 'choice',
        prompt: 'Lepkość od września do marca: 9–12%. W kwietniu skok do 30,1% i tak już zostaje. W kwietniu ruszyła gra „Potrząśnij truskawką” (jedna gra dziennie, nagroda w punktach). Co powiesz dyrektorowi?',
        options: [
          { text: 'Gra potroiła lepkość, ale to codzienne potrząśnięcie telefonem. Zanim nazwiemy to sukcesem, sprawdźmy, czy gracze częściej otwierają gazetkę, aktywują kupony i kupują.', correct: true, why: 'Metryka urosła, bo mierzy otwarcia. Pytanie biznesowe dotyczy tego, co ludzie robią po otwarciu.' },
          { text: 'Aplikacja wciąga trzy razy bardziej niż przed kwietniem — sukces.', why: 'Gra mogła po prostu dać powód do codziennego, krótkiego otwarcia.' },
          { text: 'Dane z kwietnia są błędne, bo skok jest zbyt duży.', why: 'Skok ma prostą przyczynę w kalendarzu wdrożeń.' },
        ],
        explanation: 'Jeśli metryka jest celem, łatwo ją „podkręcić”. Codzienna gra podnosi DAU, nawet jeśli nikt nie kupuje więcej. Do tego wrócimy w ścieżce o testach A/B.',
      },
    },
  ],
};
