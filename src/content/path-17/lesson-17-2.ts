import type { Lesson } from '../types';
import { TEST_USERS } from './lesson-17-1';

const PRIMARY = `WITH ${TEST_USERS},
p AS (
  SELECT t.ab_group,
         EXISTS (SELECT 1 FROM leaflet_views AS v
                 WHERE v.customer_id = t.customer_id
                   AND v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01') AS opened
  FROM t
)
SELECT ab_group,
       COUNT(*) AS users,
       COUNT(*) FILTER (WHERE opened) AS opened_leaflet,
       ROUND(100.0 * COUNT(*) FILTER (WHERE opened) / COUNT(*), 1) AS leaflet_pct
FROM p
GROUP BY ab_group
ORDER BY ab_group;`;

const RATIOS = `WITH ${TEST_USERS},
v AS (
  SELECT v.customer_id,
         v.view_id,
         (SELECT COUNT(*) FROM leaflet_clicks AS c WHERE c.view_id = v.view_id) AS clicks
  FROM leaflet_views AS v
  WHERE v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01'
)
SELECT t.ab_group,
       COUNT(DISTINCT t.customer_id) AS users,
       COUNT(v.view_id) AS views,
       COALESCE(SUM(v.clicks), 0) AS clicks,
       ROUND(1.0 * COALESCE(SUM(v.clicks), 0) / COUNT(DISTINCT t.customer_id), 2) AS clicks_per_user,
       ROUND(1.0 * SUM(v.clicks) / COUNT(v.view_id), 3) AS clicks_per_view
FROM t
LEFT JOIN v ON v.customer_id = t.customer_id
GROUP BY t.ab_group
ORDER BY t.ab_group;`;

const READOUT = `WITH ${TEST_USERS},
per_user AS (
  SELECT t.ab_group,
         EXISTS (SELECT 1 FROM leaflet_views AS v
                 WHERE v.customer_id = t.customer_id
                   AND v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01') AS opened,
         (SELECT COUNT(*) FROM leaflet_clicks AS c
          JOIN leaflet_views AS v ON v.view_id = c.view_id
          WHERE v.customer_id = t.customer_id
            AND c.clicked_at >= '2026-05-04' AND c.clicked_at < '2026-06-01') AS clicks,
         (SELECT COUNT(DISTINCT s.started_at) FROM app_sessions AS s
          WHERE s.customer_id = t.customer_id
            AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01') AS sessions,
         EXISTS (SELECT 1 FROM coupon_activations AS a
                 WHERE a.customer_id = t.customer_id
                   AND a.redeemed_receipt_id IS NOT NULL
                   AND a.activated_at >= '2026-05-04' AND a.activated_at < '2026-06-01') AS redeemed
  FROM t
),
g AS (
  SELECT ab_group,
         100.0 * AVG(opened::int) AS leaflet_pct,
         AVG(clicks) AS clicks_per_user,
         AVG(sessions) AS sessions_per_user,
         100.0 * AVG(redeemed::int) AS coupon_pct
  FROM per_user
  GROUP BY ab_group
),
a AS (SELECT * FROM g WHERE ab_group = 'A'),
b AS (SELECT * FROM g WHERE ab_group = 'B')
SELECT m.metric,
       m.role,
       ROUND(m.a, 2) AS value_a,
       ROUND(m.b, 2) AS value_b,
       ROUND(100 * (m.b - m.a) / m.a, 1) AS lift_pct
FROM a
CROSS JOIN b
CROSS JOIN LATERAL (VALUES
  (1, 'leaflet_pct', 'główna', a.leaflet_pct, b.leaflet_pct),
  (2, 'clicks_per_user', 'dodatkowa', a.clicks_per_user, b.clicks_per_user),
  (3, 'sessions_per_user', 'strażnicza', a.sessions_per_user, b.sessions_per_user),
  (4, 'coupon_pct', 'strażnicza', a.coupon_pct, b.coupon_pct)
) AS m(ord, metric, role, a, b)
ORDER BY m.ord;`;

export const lesson172: Lesson = {
  id: '17.2',
  title: 'Odczyt wyniku',
  summary: 'Metryka na użytkownika, wskaźniki „na otwarcie” i ich pułapki, metryka główna i strażnicze, wzrost względny.',
  sprite: 'scroll',
  card: {
    intro:
      'Grupy przeszły kontrolę proporcji, więc czas na wynik. Każdą metrykę liczysz **najpierw na użytkownika** (jeden wiersz na osobę), a dopiero potem średnią w grupie. Tak liczysz w tej samej jednostce, którą losowano.\n\nWynik to cała tabela, a nie jedna liczba. **Metryka główna** mówi, czy zmiana zrobiła to, co miała. **Metryki strażnicze** mówią, czy przy okazji czegoś nie zepsuła.',
    blocks: [
      { kind: 'syntax', code: "-- 1. jeden wiersz na uczestnika testu\nSELECT t.ab_group,\n       EXISTS (...) AS opened,          -- flaga 0/1\n       (SELECT COUNT(*) ...) AS clicks   -- liczba\nFROM t\n\n-- 2. średnia w grupie\n100.0 * AVG(opened::int) AS leaflet_pct\nAVG(clicks) AS clicks_per_user\n\n-- 3. wzrost względny B wobec A\n100 * (b - a) / a AS lift_pct" },
      {
        kind: 'table',
        headers: ['Metryka', 'Rola', 'A', 'B', 'Zmiana'],
        rows: [
          ['otworzyli gazetkę', 'główna', '78,9%', '95,0%', '+20,4%'],
          ['kliknięcia na użytkownika', 'dodatkowa', '1,20', '2,64', '+119,4%'],
          ['sesje na użytkownika', 'strażnicza', '9,61', '9,08', '−5,5%'],
          ['zrealizowali kupon', 'strażnicza', '7,0%', '6,6%', '−5,8%'],
        ],
      },
      {
        kind: 'example',
        title: 'Jeden wiersz na uczestnika',
        sql: "WITH t AS (\n  SELECT u.customer_id, u.ab_group\n  FROM app_users AS u\n  WHERE u.ab_group IS NOT NULL\n    AND EXISTS (SELECT 1 FROM app_sessions AS s\n                WHERE s.customer_id = u.customer_id\n                  AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01')\n)\nSELECT t.customer_id,\n       t.ab_group,\n       (SELECT COUNT(*) FROM leaflet_views AS v\n        WHERE v.customer_id = t.customer_id\n          AND v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01') AS views\nFROM t\nORDER BY t.customer_id\nLIMIT 8;",
        note: 'Osoba bez otwarć ma 0, a nie znika. Średnia w grupie liczy wszystkich uczestników.',
      },
      {
        kind: 'why',
        title: 'Dlaczego wskaźnik „na otwarcie” bywa mylący',
        text: 'Kliknięcia na otwarcie gazetki to iloraz dwóch rzeczy, które test zmienia jednocześnie. Gdy nowy ekran ściąga do gazetki osoby, które rzadko klikają, wskaźnik na otwarcie może spaść, choć kliknięć jest więcej. Dlatego decyzję opierasz na metryce na użytkownika, a wskaźnik na otwarcie traktujesz jako wyjaśnienie.',
      },
      {
        kind: 'pitfall',
        text: 'Osoby bez żadnego zdarzenia muszą zostać w mianowniku z wartością 0. `JOIN` z tabelą zdarzeń zamiast `LEFT JOIN` (albo podzapytania) usunie je i średnia „na użytkownika” wzrośnie.',
      },
      {
        kind: 'pitfall',
        text: 'Spadek metryki strażniczej o 5% nie musi być prawdziwy. To mogą być przypadek albo różnica sprzed testu. Ile z tego jest szumem, zobaczysz w lekcji 17.3.',
      },
    ],
  },
  quiz: [
    {
      id: 'q17.2.1',
      kind: 'choice',
      prompt: 'Odsetek osób, które otworzyły gazetkę: A 78,9%, B 95,0%. Ile wynosi wzrost względny i ile w punktach procentowych?',
      options: [
        { text: '+20,4% względnie, +16,1 punktu procentowego', correct: true, why: '(95,0 − 78,9) / 78,9 = 0,204; 95,0 − 78,9 = 16,1.' },
        { text: '+16,1% względnie, +20,4 punktu', why: 'Pomylone jednostki.' },
        { text: '+16,1% w obu ujęciach', why: 'Różnica odsetków to punkty procentowe, a nie procent.' },
      ],
      explanation: 'Przy metrykach procentowych zawsze mów, czy to procent względny, czy punkty procentowe.',
    },
    {
      id: 'q17.2.2',
      kind: 'gap',
      prompt: 'Uzupełnij odsetek użytkowników z flagą `opened` w grupie.',
      template: 'SELECT ab_group,\n       {{0}} AS leaflet_pct\nFROM per_user\nGROUP BY ab_group;',
      gaps: [
        { options: ['100.0 * AVG(opened::int)', '100 * COUNT(opened)', 'SUM(opened)'], answer: '100.0 * AVG(opened::int)', why: { '100 * COUNT(opened)': 'COUNT liczy też wartości false — wynik to liczba wszystkich użytkowników razy 100.', 'SUM(opened)': 'SUM nie działa na typie boolean.' } },
      ],
      explanation: 'Średnia z flagi 0/1 to odsetek. To samo daje `COUNT(*) FILTER (WHERE opened) / COUNT(*)`.',
    },
    {
      id: 'q17.2.3',
      kind: 'bug',
      prompt: 'Kliknięcia na użytkownika wychodzą 1,52 w A, choć powinno być 1,20. Który fragment jest błędny?',
      fragments: [
        'SELECT t.ab_group,\n       1.0 * COUNT(c.click_id) / COUNT(DISTINCT t.customer_id) AS clicks_per_user\n',
        'FROM t\nJOIN leaflet_views AS v ON v.customer_id = t.customer_id\n',
        'LEFT JOIN leaflet_clicks AS c ON c.view_id = v.view_id\nGROUP BY t.ab_group;',
      ],
      bugIndex: 1,
      fixedSql: 'FROM t\nLEFT JOIN leaflet_views AS v ON v.customer_id = t.customer_id',
      fragmentWhy: { 0: 'Kliknięcia przez liczbę różnych osób to dobry wzór.', 2: 'LEFT JOIN do kliknięć jest dobry.' },
      explanation: 'Zwykły JOIN z otwarciami usuwa 24 osoby z grupy A, które nie otworzyły gazetki. Mianownik spada ze 114 do 90.',
    },
    {
      id: 'q17.2.4',
      kind: 'choice',
      prompt: 'Co to jest metryka strażnicza?',
      options: [
        { text: 'Metryka, która nie jest celem zmiany, ale nie może się pogorszyć. Na przykład sesje albo realizacja kuponów przy zmianie ekranu.', correct: true, why: 'Chroni przed wygraniem metryki głównej kosztem czegoś ważniejszego.' },
        { text: 'Druga metryka główna na wypadek, gdyby pierwsza nie wyszła.', why: 'To szukanie wyniku po fakcie.' },
        { text: 'Metryka, która sprawdza proporcje grup.', why: 'To kontrola SRM, a nie metryka strażnicza.' },
      ],
      explanation: 'Przed testem ustal metrykę główną i strażnicze oraz to, jaki spadek strażniczej zablokuje wdrożenie.',
    },
    {
      id: 'q17.2.5',
      kind: 'choice',
      prompt: 'Kliknięcia na otwarcie gazetki: A 0,576, B 0,676. Kliknięcia na użytkownika: A 1,20, B 2,64. Która metryka lepiej mówi o efekcie ekranu?',
      options: [
        { text: 'Na użytkownika: liczy wszystkich uczestników, także tych, których ekran skłonił do otwarcia gazetki.', correct: true, why: 'Mianownik jest stały (losowani ludzie), więc zmiana licznika to efekt ekranu.' },
        { text: 'Na otwarcie, bo jest bardziej precyzyjna.', why: 'Mianownik (otwarcia) zmienił się przez test, więc porównanie miesza dwa efekty.' },
        { text: 'Obie mówią to samo.', why: 'Tu obie rosną, ale mogą się rozjechać, gdy test ściąga mniej zaangażowane osoby.' },
      ],
      explanation: 'Na rozmowach pytanie „na użytkownika czy na zdarzenie?” pada bardzo często. Bezpieczna odpowiedź: na jednostkę losowania.',
    },
    {
      id: 'q17.2.6',
      kind: 'choice',
      prompt: 'Po teście ktoś proponuje: „Sprawdźmy 20 innych metryk, może któraś wyjdzie lepiej w B”. Co odpowiesz?',
      options: [
        { text: 'Przy 20 metrykach jedna wyjdzie „istotnie” przypadkiem. Decyzję opieramy na metryce głównej ustalonej przed testem, a resztę traktujemy jako pomysły na kolejne testy.', correct: true, why: 'Przy poziomie 5% co dwudziesta metryka bez efektu wyjdzie „istotna”.' },
        { text: 'Dobry pomysł, im więcej metryk, tym pewniejszy wynik.', why: 'Każda dodatkowa metryka zwiększa szansę na fałszywy alarm.' },
        { text: 'Trzeba wybrać tę, która wypadła najlepiej.', why: 'To dopasowanie wniosku do wyniku.' },
      ],
      explanation: 'To problem wielu porównań. Metrykę główną zapisuje się przed testem.',
    },
  ],
  problems: [
    {
      id: 'p17.2.1',
      title: 'Metryka główna',
      difficulty: 1,
      story: 'Celem nowego ekranu było, żeby więcej osób zaglądało do gazetki. Zespół zaczyna od metryki głównej.',
      task: 'Dla uczestników testu (przydzieleni, z sesją od 4 do 31 maja 2026) zwróć według grupy: `ab_group`, `users`, `opened_leaflet` (ile osób otworzyło gazetkę w tym samym oknie) i `leaflet_pct` (1 miejsce). Sortuj po `ab_group`.',
      hints: ['Uczestników weź z CTE jak w lekcji 17.1.', 'Flaga na osobę: `EXISTS` otwarcia gazetki w oknie testu.'],
      solution: PRIMARY,
      ordered: true,
      wrongSolutions: [
        PRIMARY.replace("                   AND v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01') AS opened", ') AS opened'),
        PRIMARY.replace('ROUND(100.0 * COUNT(*) FILTER (WHERE opened) / COUNT(*), 1)', 'ROUND(100.0 * COUNT(*) FILTER (WHERE opened) / 235, 1)'),
      ],
    },
    {
      id: 'p17.2.2',
      title: 'Na użytkownika czy na otwarcie',
      difficulty: 2,
      story: 'Zespół gazetki chce wiedzieć, czy nowy ekran zmienił klikanie w produkty. Pokazuje dwie wersje wskaźnika.',
      task: 'Dla uczestników testu zwróć według grupy: `ab_group`, `users`, `views` (otwarcia gazetki w oknie testu), `clicks` (kliknięcia w tych otwarciach), `clicks_per_user` (2 miejsca) i `clicks_per_view` (3 miejsca). Osoby bez otwarć zostają w `users`. Sortuj po `ab_group`.',
      hints: [
        'Otwarcia z liczbą kliknięć w CTE: `(SELECT COUNT(*) FROM leaflet_clicks AS c WHERE c.view_id = v.view_id)`.',
        '`LEFT JOIN` uczestników z otwarciami, a użytkowników licz przez `COUNT(DISTINCT t.customer_id)`.',
      ],
      solution: RATIOS,
      ordered: true,
      wrongSolutions: [
        RATIOS.replace('FROM t\nLEFT JOIN v ON', 'FROM t\nJOIN v ON'),
        RATIOS.replace('COUNT(DISTINCT t.customer_id) AS users', 'COUNT(*) AS users').replace('/ COUNT(DISTINCT t.customer_id), 2)', '/ COUNT(*), 2)'),
      ],
      insight: {
        id: 'p17.2.2.insight',
        kind: 'choice',
        prompt: 'B ma prawie dwa razy więcej otwarć (472 wobec 238) i 2,3 razy więcej kliknięć (319 wobec 137). Kliknięcia na otwarcie wzrosły z 0,576 do 0,676. Co z tego wynika?',
        options: [
          { text: 'Nowy ekran ściąga do gazetki więcej osób, a te osoby klikają nie gorzej niż dotąd. Kliknięć na użytkownika jest ponad dwa razy więcej.', correct: true, why: 'Oba wskaźniki rosną, więc dodatkowe otwarcia nie są „puste”.' },
          { text: 'Wzrost wynika tylko z tego, że gazetka jest wyżej, więc nic nie znaczy.', why: 'Tego właśnie dotyczył test. Przesunięcie gazetki to zmiana, którą mierzymy.' },
          { text: 'Liczy się tylko wzrost na otwarcie, czyli +17%.', why: 'Decyzję opiera się na metryce na użytkownika.' },
        ],
        explanation: 'Gdyby kliknięcia na otwarcie spadły, a na użytkownika wzrosły, wniosek byłby podobny, ale z zastrzeżeniem: nowe otwarcia są mniej wartościowe.',
      },
    },
    {
      id: 'p17.2.3',
      title: 'Tabela wyniku',
      difficulty: 3,
      story: 'Zespół przygotowuje tabelę wyniku dla szefowej produktu: jedna linia na metrykę, obie grupy i zmiana.',
      task: 'Dla uczestników testu policz na użytkownika (w oknie testu): czy otworzył gazetkę, liczbę kliknięć w gazetce, liczbę sesji (różne `started_at`, bo w danych są zdublowane sesje) i czy zrealizował kupon aktywowany w tym oknie. Zwróć 4 wiersze w kolejności: `leaflet_pct` (główna), `clicks_per_user` (dodatkowa), `sessions_per_user` (strażnicza), `coupon_pct` (strażnicza). Kolumny: `metric`, `role`, `value_a`, `value_b` (2 miejsca), `lift_pct` (zmiana względna B wobec A w %, 1 miejsce).',
      hints: [
        'CTE `per_user`: flagi i liczby na osobę. CTE `g`: średnie na grupę (`100.0 * AVG(flaga::int)` dla odsetków).',
        'Grupy obok siebie: CTE `a` i `b` z `WHERE ab_group = …`, potem `CROSS JOIN`.',
        'Zamiana kolumn na wiersze: `CROSS JOIN LATERAL (VALUES (1, \'leaflet_pct\', \'główna\', a.leaflet_pct, b.leaflet_pct), …) AS m(ord, metric, role, a, b)`.',
        'Zaokrąglaj dopiero w końcowym SELECT, a `lift_pct` licz z niezaokrąglonych wartości.',
      ],
      solution: READOUT,
      ordered: true,
      wrongSolutions: [
        READOUT.replace('(SELECT COUNT(DISTINCT s.started_at) FROM app_sessions AS s', '(SELECT COUNT(*) FROM app_sessions AS s'),
        READOUT.replace('ROUND(100 * (m.b - m.a) / m.a, 1) AS lift_pct', 'ROUND(m.b - m.a, 1) AS lift_pct'),
        READOUT.replace("                   AND a.redeemed_receipt_id IS NOT NULL\n", ''),
      ],
      insight: {
        id: 'p17.2.3.insight',
        kind: 'choice',
        prompt: 'Metryka główna +20,4%, kliknięcia +119,4%. Strażnicze: sesje −5,5%, kupony −5,8%. Co powiesz szefowej produktu?',
        options: [
          { text: 'Cel osiągnięty z dużym zapasem. Strażnicze spadły nieznacznie, a sesje były w B wyższe jeszcze przed testem. Zanim zdecydujemy, sprawdzę, czy te spadki nie są przypadkiem.', correct: true, why: 'Oddzielasz wyraźny efekt od małych zmian, które wymagają sprawdzenia niepewności.' },
          { text: 'Nowy ekran zmniejsza liczbę sesji i realizację kuponów — nie wdrażamy.', why: 'Spadki o ok. 5% przy ok. 120 osobach mogą być przypadkiem.' },
          { text: 'Wdrażamy, strażnicze nie mają znaczenia.', why: 'Strażnicze ustala się po to, żeby je sprawdzić.' },
        ],
        explanation: 'Tabela wyniku zawsze pokazuje też metryki, które się pogorszyły. Ile jest w tym szumu, policzysz w lekcji 17.3.',
      },
    },
  ],
};
