import type { Lesson } from '../types';

const COUPON_TIMING = `SELECT CASE
         WHEN a.redeemed_receipt_id IS NULL THEN 'niezrealizowany'
         WHEN r.issued_at::date = a.activated_at::date THEN 'ten sam dzień'
         WHEN r.issued_at::date = a.activated_at::date + 1 THEN 'następny dzień'
         ELSE 'później'
       END AS timing,
       COUNT(*) AS activations,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM coupon_activations AS a
LEFT JOIN receipts AS r ON r.receipt_id = a.redeemed_receipt_id
GROUP BY 1
ORDER BY activations DESC;`;

const SHORT = `WITH s AS (
  SELECT DISTINCT customer_id, started_at, duration_sec
  FROM app_sessions
  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
)
SELECT u.platform,
       COUNT(*) AS sessions,
       ROUND(100.0 * COUNT(*) FILTER (WHERE s.duration_sec < 60) / COUNT(*), 1) AS short_pct
FROM s
JOIN app_users AS u USING (customer_id)
GROUP BY u.platform
ORDER BY u.platform;`;

const TIME_SPENT = `WITH s AS (
  SELECT DISTINCT customer_id, started_at, duration_sec
  FROM app_sessions
  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
),
d AS (
  SELECT customer_id, started_at::date AS day, SUM(duration_sec) AS sec
  FROM s
  GROUP BY customer_id, started_at::date
)
SELECT u.platform,
       COUNT(*) AS user_days,
       ROUND(AVG(d.sec) / 60.0, 1) AS minutes_per_day
FROM d
JOIN app_users AS u USING (customer_id)
GROUP BY u.platform
ORDER BY minutes_per_day DESC;`;

const L_CURVE = `WITH d AS (
  SELECT customer_id, COUNT(DISTINCT started_at::date) AS active_days
  FROM app_sessions
  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
  GROUP BY customer_id
)
SELECT CASE
         WHEN active_days = 1 THEN '1'
         WHEN active_days <= 3 THEN '2–3'
         WHEN active_days <= 7 THEN '4–7'
         WHEN active_days <= 14 THEN '8–14'
         WHEN active_days <= 21 THEN '15–21'
         ELSE '22–30'
       END AS days_bucket,
       COUNT(*) AS users,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM d
GROUP BY 1
ORDER BY MIN(active_days);`;

const REACH = `WITH a AS (
  SELECT l.leaflet_id, COUNT(DISTINCT s.customer_id) AS active_users
  FROM leaflets AS l
  JOIN app_sessions AS s ON s.started_at::date BETWEEN l.valid_from AND l.valid_to
  WHERE l.valid_from >= '2026-06-01'
  GROUP BY l.leaflet_id
),
r AS (
  SELECT leaflet_id, COUNT(DISTINCT customer_id) AS readers
  FROM leaflet_views
  GROUP BY leaflet_id
)
SELECT l.leaflet_id, l.title, a.active_users, r.readers,
       ROUND(100.0 * r.readers / a.active_users, 1) AS reach_pct
FROM a
JOIN leaflets AS l USING (leaflet_id)
JOIN r USING (leaflet_id)
ORDER BY l.leaflet_id;`;

const TO_STORE = `WITH act AS (
  SELECT DISTINCT customer_id
  FROM app_sessions
  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
),
f AS (
  SELECT u.platform,
         EXISTS (
           SELECT 1
           FROM loyalty_cards AS c
           JOIN receipts AS r ON r.card_id = c.card_id
           WHERE c.customer_id = a.customer_id
             AND r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01'
         ) AS bought
  FROM act AS a
  JOIN app_users AS u USING (customer_id)
)
SELECT platform,
       COUNT(*) AS users,
       COUNT(*) FILTER (WHERE bought) AS buyers,
       ROUND(100.0 * COUNT(*) FILTER (WHERE bought) / COUNT(*), 1) AS buyer_pct
FROM f
GROUP BY platform
ORDER BY platform;`;

const AHA = `WITH u AS (
  SELECT customer_id, installed_at::date AS d0
  FROM app_users
  WHERE installed_at >= '2026-04-01' AND installed_at < '2026-06-17'
    AND platform <> 'web'
),
f AS (
  SELECT u.customer_id,
         EXISTS (SELECT 1 FROM shake_plays AS p
                 WHERE p.customer_id = u.customer_id
                   AND p.played_at::date BETWEEN u.d0 AND u.d0 + 2) AS early_player,
         EXISTS (SELECT 1 FROM app_sessions AS s
                 WHERE s.customer_id = u.customer_id
                   AND s.started_at::date BETWEEN u.d0 + 7 AND u.d0 + 13) AS week2_active
  FROM u
)
SELECT CASE WHEN early_player THEN 'zagrał w 3 dni' ELSE 'nie zagrał' END AS segment,
       COUNT(*) AS users,
       ROUND(100.0 * COUNT(*) FILTER (WHERE week2_active) / COUNT(*), 1) AS week2_pct
FROM f
GROUP BY 1
ORDER BY 1;`;

const GROWTH = `WITH m AS (
  SELECT DISTINCT customer_id, DATE_TRUNC('month', started_at)::date AS month
  FROM app_sessions
),
s AS (
  SELECT customer_id, month,
         LAG(month) OVER (PARTITION BY customer_id ORDER BY month) AS prev_month,
         LEAD(month) OVER (PARTITION BY customer_id ORDER BY month) AS next_month
  FROM m
),
active AS (
  SELECT month,
         COUNT(*) FILTER (WHERE prev_month IS NULL) AS new_users,
         COUNT(*) FILTER (WHERE prev_month = (month - INTERVAL '1 month')::date) AS retained,
         COUNT(*) FILTER (WHERE prev_month < (month - INTERVAL '1 month')::date) AS resurrected
  FROM s
  GROUP BY month
),
churn AS (
  SELECT (month + INTERVAL '1 month')::date AS month, COUNT(*) AS churned
  FROM s
  WHERE next_month IS NULL OR next_month > (month + INTERVAL '1 month')::date
  GROUP BY 1
)
SELECT a.month, a.new_users, a.retained, a.resurrected, c.churned
FROM active AS a
JOIN churn AS c USING (month)
WHERE a.month >= '2025-10-01'
ORDER BY a.month;`;

export const lesson185: Lesson = {
  id: '18.5',
  title: 'Runda w stylu Meta',
  summary: 'Banan i Malinki pytają o produkt: najpierw definicja wskaźnika, potem SQL, na końcu „co z tego wynika”. Kupony, czas w aplikacji, krzywa aktywności, zasięg gazetki, rozbicie MAU.',
  sprite: 'chart',
  card: {
    intro:
      'Malinki: „Ta runda jest jak w dużych firmach z aplikacjami społecznościowymi. Nie pytamy tylko o SQL. Pytamy, **jak zmierzysz** coś, o co prosi produkt, i **co zrobisz** z wynikiem.” Banan dodaje: „Najpierw mówisz definicję, dopiero potem piszesz zapytanie.”',
    blocks: [
      {
        kind: 'text',
        text: 'Każde zadanie ma trzy kroki. **Definicja**: kto jest w mianowniku, jaki okres, jaka jednostka (osoba, dzień, sesja). **SQL**: liczysz dokładnie to, co zdefiniowałaś, z czyszczeniem danych (zdublowane sesje!). **Wniosek**: jedno zdanie dla produktu i jedna rekomendacja albo pytanie, które trzeba jeszcze zadać.',
      },
      {
        kind: 'table',
        headers: ['Pojęcie', 'Znaczenie', 'Przykład u nas'],
        rows: [
          ['metryka główna', 'jedna liczba, którą chcesz poprawić', 'aktywni użytkownicy w tygodniu'],
          ['metryka strażnicza', 'ma się nie pogorszyć przy okazji', 'koszt rabatów, realizacja kuponów'],
          ['krzywa L', 'ile osób było aktywnych 1, 2, …, 30 dni w miesiącu', 'czy mamy stałych bywalców'],
          ['rozbicie MAU', 'nowi + powracający po przerwie − odchodzący', 'skąd wziął się wzrost'],
          ['moment „aha”', 'zachowanie na starcie, po którym ludzie zostają', 'gra w pierwszych 3 dniach'],
        ],
      },
      {
        kind: 'example',
        title: 'Rozbicie MAU w jednym wierszu na klienta',
        sql: "WITH m AS (\n  SELECT DISTINCT customer_id, DATE_TRUNC('month', started_at)::date AS month\n  FROM app_sessions\n)\nSELECT customer_id, month,\n       LAG(month) OVER (PARTITION BY customer_id ORDER BY month) AS prev_month\nFROM m\nORDER BY customer_id, month\nLIMIT 10;",
        note: 'Brak poprzedniego miesiąca to nowy użytkownik. Poprzedni miesiąc tuż przed to utrzymany. Starszy to powrót po przerwie.',
      },
      {
        kind: 'why',
        title: 'Dlaczego najpierw definicja',
        text: 'Ta sama prośba „ile czasu ludzie spędzają w aplikacji” daje trzy różne liczby: na sesję, na aktywny dzień, na użytkownika w miesiącu. Na rozmowie punktuje się powiedzenie na głos, którą wybierasz i dlaczego, zanim padnie pierwsze SELECT.',
      },
      {
        kind: 'pitfall',
        text: 'Wniosek „gracze zostają, więc gra zatrzymuje ludzi” to korelacja. Grają ci, którzy i tak są ciekawi aplikacji. Na rozmowie dobra odpowiedź kończy się propozycją testu, a nie decyzją.',
      },
    ],
  },
  quiz: [
    {
      id: 'q18.5.1',
      kind: 'choice',
      prompt: 'Produkt pyta: „Czy nowa aplikacja się podoba?”. Od czego zaczynasz?',
      options: [
        { text: 'Od doprecyzowania celu i definicji: np. odsetek nowych użytkowników aktywnych w drugim tygodniu, plus metryka strażnicza.', correct: true, why: '„Podoba się” trzeba zamienić na zachowanie, które da się policzyć.' },
        { text: 'Od zapytania z liczbą instalacji.', why: 'Instalacje mówią o pozyskaniu, a nie o tym, czy ludzie zostają.' },
        { text: 'Od średniej oceny aplikacji w sklepie z aplikacjami.', why: 'To opinia garstki osób, a nie zachowanie wszystkich.' },
      ],
      explanation: 'W rundzie produktowej pierwsze 2–3 minuty to pytania doprecyzowujące i definicja. SQL jest dopiero drugim krokiem.',
    },
    {
      id: 'q18.5.2',
      kind: 'choice',
      prompt: 'Gra zaczęła częściej dawać kupony i DAU wzrosło o 15%. Jaką metrykę strażniczą sprawdzisz?',
      options: [
        { text: 'Koszt rabatów na aktywnego użytkownika i marżę na paragonach z kuponem.', correct: true, why: 'Wzrost aktywności mógł zostać kupiony rabatami.' },
        { text: 'Liczbę instalacji.', why: 'Zmiana nie dotyczyła pozyskania.' },
        { text: 'Średni czas sesji.', why: 'To kolejna metryka zaangażowania, a nie koszt zmiany.' },
      ],
      explanation: 'Metryka strażnicza pilnuje, żeby poprawa jednej liczby nie zepsuła czegoś ważniejszego, tu: wyniku finansowego.',
    },
    {
      id: 'q18.5.3',
      kind: 'order',
      prompt: 'Ułóż kroki odpowiedzi w rundzie produktowej.',
      items: ['Doprecyzuj cel i pytanie biznesowe', 'Zdefiniuj metrykę: mianownik, okres, jednostka', 'Sprawdź dane: duplikaty, braki, okno obserwacji', 'Napisz zapytanie', 'Powiedz wniosek i rekomendację albo kolejny test'],
      explanation: 'Kolejność pokazuje sposób myślenia. Czyszczenie danych przed SQL-em oznacza, że wiesz, na co uważać, zanim napiszesz zapytanie.',
    },
    {
      id: 'q18.5.4',
      kind: 'gap',
      prompt: 'Uzupełnij tożsamość rozbicia MAU.',
      template: 'MAU(m) = MAU(m − 1) + {{0}} + {{1}} − {{2}}',
      gaps: [
        { options: ['nowi', 'utrzymani'], answer: 'nowi', why: { utrzymani: 'Utrzymani są już w MAU(m − 1), nie dodaje się ich drugi raz.' } },
        { options: ['powracający po przerwie', 'odchodzący'], answer: 'powracający po przerwie', why: { odchodzący: 'Odchodzący zmniejszają MAU, więc stoją po minusie.' } },
        { options: ['odchodzący', 'nowi'], answer: 'odchodzący', why: { nowi: 'Nowi zwiększają MAU.' } },
      ],
      explanation: 'Na naszych danych: czerwiec 260 = maj 238 + 25 nowych + 17 powracających − 20 odchodzących.',
    },
    {
      id: 'q18.5.5',
      kind: 'bug',
      prompt: 'Zapytanie miało dać średni czas w aplikacji **na aktywny dzień użytkownika**. Daje czas na sesję. Gdzie błąd?',
      fragments: [
        "WITH s AS (\n  SELECT DISTINCT customer_id, started_at, duration_sec\n  FROM app_sessions\n  WHERE started_at >= '2026-06-01'\n)",
        '\nSELECT u.platform,\n       ROUND(AVG(s.duration_sec) / 60.0, 1) AS minutes_per_day',
        '\nFROM s\nJOIN app_users AS u USING (customer_id)',
        '\nGROUP BY u.platform;',
      ],
      bugIndex: 1,
      fixedSql:
        "WITH s AS (\n  SELECT DISTINCT customer_id, started_at, duration_sec\n  FROM app_sessions\n  WHERE started_at >= '2026-06-01'\n),\nd AS (\n  SELECT customer_id, started_at::date AS day, SUM(duration_sec) AS sec\n  FROM s\n  GROUP BY customer_id, started_at::date\n)\nSELECT u.platform, ROUND(AVG(d.sec) / 60.0, 1) AS minutes_per_day\nFROM d\nJOIN app_users AS u USING (customer_id)\nGROUP BY u.platform;",
      fragmentWhy: { 0: 'Usunięcie duplikatów jest potrzebne i poprawne.', 2: 'Złączenie z platformą jest poprawne.', 3: 'Grupowanie po platformie jest poprawne.' },
      explanation: 'Najpierw zsumuj sekundy w dniu użytkownika, dopiero potem uśrednij. Jednostka w mianowniku musi zgadzać się z nazwą metryki.',
    },
    {
      id: 'q18.5.6',
      kind: 'choice',
      prompt: 'Krzywa L za czerwiec: 18% użytkowników było aktywnych tylko 1 dzień, a 24% — 15–21 dni. Co to mówi?',
      options: [
        { text: 'Aplikacja ma dwie grupy: przypadkowych gości i stałych bywalców. Warto osobno badać, co robią jedni i drudzy.', correct: true, why: 'Kształt rozkładu mówi więcej niż średnia liczba dni.' },
        { text: 'Że średnio użytkownik jest aktywny 10 dni i to wystarczy.', why: 'Średnia ukrywa, że prawie nikt nie jest „średni”.' },
        { text: 'Że dane są błędne.', why: 'Rozkład z dwoma garbami jest typowy dla aplikacji z codziennym nawykiem.' },
      ],
      explanation: 'Krzywa L to histogram dni aktywności. Duży prawy koniec oznacza nawyk, a w naszej aplikacji ten nawyk buduje codzienna gra.',
    },
    {
      id: 'q18.5.7',
      kind: 'choice',
      prompt: 'Nowi, którzy zagrali w pierwsze 3 dni, wracają w drugim tygodniu w 100%, pozostali w 85%. Co rekomendujesz?',
      options: [
        { text: 'Test A/B: części nowych pokazać grę od razu po instalacji i porównać powroty. Grupy są małe i same się wybrały.', correct: true, why: 'Tylko losowy przydział odróżni przyczynę od korelacji.' },
        { text: 'Wymusić grę na starcie u wszystkich.', why: 'Na podstawie korelacji i 10 osób to decyzja w ciemno.' },
        { text: 'Nic, różnica jest za mała.', why: '15 punktów procentowych to dużo, tylko niepewnie zmierzone.' },
      ],
      explanation: 'Moment „aha” z danych obserwacyjnych to hipoteza. Sprawdza się ją eksperymentem.',
    },
    {
      id: 'q18.5.8',
      kind: 'choice',
      prompt: 'Czas w aplikacji spadł o 10%, a liczba zrealizowanych kuponów wzrosła. Dobrze czy źle?',
      options: [
        { text: 'Raczej dobrze: aplikacja sklepu ma pomagać w zakupach, więc szybsze znalezienie kuponu to sukces. Trzeba sprawdzić, czy aktywni użytkownicy nie spadli.', correct: true, why: 'Cel produktu decyduje, czy dłużej znaczy lepiej.' },
        { text: 'Źle, bo czas w aplikacji zawsze ma rosnąć.', why: 'To prawda dla aplikacji rozrywkowych, a nie dla narzędzia zakupowego.' },
        { text: 'Nie da się nic powiedzieć.', why: 'Da się, jeśli zna się cel produktu.' },
      ],
      explanation: 'Na rozmowie dobra odpowiedź zaczyna się od celu produktu, a kończy na metryce, która jeszcze to potwierdzi.',
    },
  ],
  problems: [
    {
      id: 'p18.5.1',
      title: 'Co się dzieje z kuponem',
      difficulty: 1,
      story: 'Malinki: „Ludzie aktywują kupony w aplikacji. Ile z nich trafia na paragon i kiedy?”',
      task: "Dla każdej aktywacji kuponu nadaj `timing`: `niezrealizowany` (brak paragonu), `ten sam dzień`, `następny dzień` albo `później` (data paragonu względem daty aktywacji). Zwróć `timing`, `activations` i `share_pct` (udział w %, 1 miejsce). Sortuj malejąco po liczbie.",
      hints: ['LEFT JOIN `receipts` po `redeemed_receipt_id`.', 'Porównuj daty: `r.issued_at::date = a.activated_at::date`.', '`SUM(COUNT(*)) OVER ()` jako mianownik.'],
      solution: COUPON_TIMING,
      ordered: true,
      wrongSolutions: [
        COUPON_TIMING.replace('LEFT JOIN receipts', 'JOIN receipts'),
        COUPON_TIMING.replace("         WHEN r.issued_at::date = a.activated_at::date THEN 'ten sam dzień'\n", ''),
      ],
      insight: {
        id: 'p18.5.1.insight',
        kind: 'choice',
        prompt: 'Zrealizowano tylko ok. 19% aktywacji, a ok. 4 na 5 zrealizowanych trafiło na paragon tego samego dnia, najwcześniej ok. 50 minut po aktywacji. Co z tego wynika?',
        options: [
          { text: 'Ludzie aktywują kupon tuż przed zakupami. Aktywacja „na zapas” rzadko kończy się zakupem, więc warto przypominać o kuponie w dniu ważności.', correct: true, why: 'Wynik pokazuje dwa zachowania: plan na dziś albo zapomniany kupon.' },
          { text: 'Kupony działają świetnie, 100% realizacji tego samego dnia.', why: 'Ponad 80% aktywacji nie trafiło na żaden paragon.' },
          { text: 'Kasy źle skanują kupony.', why: 'Nic w danych na to nie wskazuje.' },
        ],
        explanation: 'Przy lejku zawsze patrz na dwa poziomy: ile przechodzi dalej i jak szybko.',
      },
    },
    {
      id: 'p18.5.2',
      title: 'Krótkie sesje',
      difficulty: 1,
      story: 'Banan: „Produkt chce obniżyć odsetek krótkich sesji, bo „ludzie od razu wychodzą”. Policz go najpierw porządnie.”',
      task: 'Dla sesji z czerwca 2026, **bez zdublowanych zdarzeń** (ten sam klient, ten sam `started_at` i czas trwania to jedna sesja), zwróć według platformy: `sessions` i `short_pct` — odsetek sesji krótszych niż 60 sekund (1 miejsce). Sortuj po platformie.',
      hints: ['CTE z `SELECT DISTINCT customer_id, started_at, duration_sec`.', '`COUNT(*) FILTER (WHERE s.duration_sec < 60)`'],
      solution: SHORT,
      ordered: true,
      wrongSolutions: [
        SHORT.replace('  SELECT DISTINCT customer_id, started_at, duration_sec', '  SELECT customer_id, started_at, duration_sec'),
        SHORT.replace('ROUND(100.0 * COUNT(*) FILTER', 'ROUND(100 * COUNT(*) FILTER'),
      ],
      insight: {
        id: 'p18.5.2.insight',
        kind: 'choice',
        prompt: 'W aplikacji na telefon ok. 28% sesji trwa poniżej minuty. Czy to problem?',
        options: [
          { text: 'Niekoniecznie: pokazanie kuponu przy kasie albo zagranie w grę zajmuje chwilę. Trzeba sprawdzić, co ludzie robią w krótkiej sesji, zanim uznamy ją za porażkę.', correct: true, why: 'Krótka sesja z wykonanym zadaniem to sukces.' },
          { text: 'Tak, to 28% straconych użytkowników.', why: 'To sesje, a nie użytkownicy, i nie wiemy, czy coś stracono.' },
          { text: 'Nie, bo w wersji przeglądarkowej jest mniej.', why: 'Wersja przeglądarkowa ma 41 sesji, to za mało na porównanie.' },
        ],
        explanation: 'Metryka „krótkie sesje” ma sens tylko razem z tym, co użytkownik w nich zrobił.',
      },
    },
    {
      id: 'p18.5.3',
      title: 'Czas na aktywny dzień',
      difficulty: 2,
      story: 'Malinki: „Zarząd pyta, ile czasu dziennie ludzie spędzają w aplikacji. Policz to tak, żeby nie było sporu o definicję.”',
      task: 'Dla czerwca 2026, bez zdublowanych sesji, policz według platformy: `user_days` (liczba par użytkownik i dzień z co najmniej jedną sesją) i `minutes_per_day` — średnią łączną liczbę minut w takim dniu (1 miejsce). Sortuj malejąco po `minutes_per_day`.',
      hints: ['Najpierw sesje bez duplikatów, potem suma sekund na `(customer_id, dzień)`.', 'Na końcu `AVG(sec) / 60.0` według platformy.'],
      solution: TIME_SPENT,
      ordered: true,
      wrongSolutions: [
        TIME_SPENT.replace("  SELECT DISTINCT customer_id, started_at, duration_sec\n  FROM app_sessions", '  SELECT customer_id, started_at, duration_sec\n  FROM app_sessions'),
        TIME_SPENT.replace('SUM(duration_sec) AS sec', 'AVG(duration_sec) AS sec'),
      ],
      definition: {
        id: 'p18.5.3.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Co jest mianownikiem „czasu dziennie”?',
        options: [
          { text: 'Dzień użytkownika, w którym miał co najmniej jedną sesję.', correct: true, why: 'Pytanie brzmi „ile dziennie”, a liczymy tylko dni, w których ktoś był.' },
          { text: 'Sesja.', why: 'To czas jednej wizyty, a ludzie otwierają aplikację kilka razy dziennie.' },
          { text: 'Wszyscy użytkownicy aplikacji razy 30 dni.', why: 'Wtedy wliczasz dni nieobecności i wynik mówi o czymś innym.' },
        ],
        explanation: 'Powiedz to na głos: „liczę średnią na aktywny dzień użytkownika, bez duplikatów sesji”.',
      },
      insight: {
        id: 'p18.5.3.insight',
        kind: 'choice',
        prompt: 'Wersja przeglądarkowa: 9,6 minuty dziennie, telefony: ok. 2,8. Co powiesz zarządowi?',
        options: [
          { text: 'W przeglądarce jest tylko 33 dni użytkownika, a ludzie przeglądają tam głównie gazetkę na dużym ekranie. To inny sposób używania, a nie „lepsza” wersja.', correct: true, why: 'Mała próba i inny cel wizyty.' },
          { text: 'Przenieść wszystkich do przeglądarki.', why: 'Telefon daje kupony i grę, których w przeglądarce nie ma.' },
          { text: 'Aplikacje na telefon są nudne.', why: 'Krótko nie znaczy nudno, zwłaszcza w aplikacji zakupowej.' },
        ],
        explanation: 'Zanim porównasz segmenty, sprawdź ich liczebność i to, czy robią w produkcie to samo.',
      },
    },
    {
      id: 'p18.5.4',
      title: 'Krzywa L czerwca',
      difficulty: 2,
      story: 'Banan: „Średnia liczba aktywnych dni nic mi nie mówi. Pokaż rozkład.”',
      task: 'Dla każdego użytkownika aktywnego w czerwcu 2026 policz liczbę dni z sesją. Pogrupuj w przedziały `1`, `2–3`, `4–7`, `8–14`, `15–21`, `22–30` (z półpauzą) i zwróć `days_bucket`, `users` oraz `share_pct` (1 miejsce). Sortuj od najmniejszej liczby dni.',
      hints: ['Dni: `COUNT(DISTINCT started_at::date)`.', 'Sortowanie po tekście przedziału pomiesza kolejność. Użyj `ORDER BY MIN(active_days)`.'],
      solution: L_CURVE,
      ordered: true,
      wrongSolutions: [
        L_CURVE.replace('COUNT(DISTINCT started_at::date) AS active_days', 'COUNT(*) AS active_days'),
        L_CURVE.replace('ORDER BY MIN(active_days);', 'ORDER BY days_bucket;'),
      ],
      insight: {
        id: 'p18.5.4.insight',
        kind: 'choice',
        prompt: 'Najwięcej osób jest w przedziałach 15–21 dni (62) i 8–14 dni (54), ale aż 48 osób było tylko 1 dzień. Co sprawdzisz dalej?',
        options: [
          { text: 'Kim są osoby z 1 dniem: czy to nowe instalacje z końca miesiąca, czy starzy użytkownicy, którzy odchodzą.', correct: true, why: 'Ta sama liczba może znaczyć dobre (nowi) albo złe (odchodzący).' },
          { text: 'Usunę je jako szum.', why: 'To realni użytkownicy i ważny sygnał.' },
          { text: 'Nic, wynik jest jasny.', why: 'Rozkład pokazuje grupy, ale nie wyjaśnia, skąd się wzięły.' },
        ],
        explanation: 'Dobry analityk po wykresie od razu proponuje kolejny podział, który wyjaśni najciekawszy słupek.',
      },
    },
    {
      id: 'p18.5.5',
      title: 'Zasięg gazetki',
      difficulty: 2,
      story: 'Malinki: „Dział gazetek chce wiedzieć, jaki procent aktywnych użytkowników aplikacji czyta każdą czerwcową gazetkę.”',
      task: 'Dla gazetek, których `valid_from` przypada w czerwcu 2026, zwróć: `leaflet_id`, `title`, `active_users` (różni użytkownicy z sesją w dniach ważności gazetki), `readers` (różni użytkownicy, którzy ją otworzyli) i `reach_pct` (1 miejsce). Sortuj po `leaflet_id`.',
      hints: ['Mianownik: złącz `leaflets` z `app_sessions` warunkiem `started_at::date BETWEEN valid_from AND valid_to`.', 'Czytelnicy: `COUNT(DISTINCT customer_id)` z `leaflet_views`. Jedna osoba może otworzyć gazetkę kilka razy.'],
      solution: REACH,
      ordered: true,
      wrongSolutions: [
        REACH.replace('  SELECT leaflet_id, COUNT(DISTINCT customer_id) AS readers', '  SELECT leaflet_id, COUNT(*) AS readers'),
        REACH.replace('  SELECT l.leaflet_id, COUNT(DISTINCT s.customer_id) AS active_users', '  SELECT l.leaflet_id, COUNT(*) AS active_users'),
      ],
      definition: {
        id: 'p18.5.5.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Kto jest w mianowniku zasięgu gazetki?',
        options: [
          { text: 'Różni użytkownicy aktywni w aplikacji w czasie ważności tej gazetki.', correct: true, why: 'Tylko oni mieli szansę ją zobaczyć.' },
          { text: 'Wszyscy, którzy kiedykolwiek zainstalowali aplikację.', why: 'Osoby nieaktywne od miesięcy zaniżyłyby zasięg.' },
          { text: 'Liczba otwarć gazetki.', why: 'Otwarcia to licznik, a nie mianownik. Jedna osoba może otworzyć kilka razy.' },
        ],
        explanation: 'Mianownik to „kto mógł”, licznik to „kto zrobił”. Oba w tym samym oknie czasu.',
      },
      insight: {
        id: 'p18.5.5.insight',
        kind: 'choice',
        prompt: 'Zasięg: 52,7%, 54,5%, 58,9%, 56,3%. Gazetki grillowe mają 52,7% i 58,9%. Czy grillowe są lepsze od tygodniowych?',
        options: [
          { text: 'Nie da się tego stwierdzić: różnica między dwiema grillowymi jest większa niż między typami. Przy ok. 170–185 osobach to mieści się w losowych wahaniach.', correct: true, why: 'Zmienność wewnątrz grupy jest większa niż między grupami.' },
          { text: 'Tak, ostatnia grillowa ma najwyższy zasięg.', why: 'Jeden tydzień to za mało, a pierwsza grillowa ma najniższy.' },
          { text: 'Nie, tygodniowe mają więcej stron.', why: 'Liczba stron nie wpływa na to, czy ktoś gazetkę otworzył.' },
        ],
        explanation: 'Zanim porównasz typy, zobacz, jak bardzo różnią się wyniki w obrębie jednego typu.',
      },
    },
    {
      id: 'p18.5.6',
      title: 'Z aplikacji do sklepu',
      difficulty: 2,
      story: 'Banan: „Aplikacja ma sens, jeśli ludzie potem kupują. Ilu czerwcowych użytkowników zrobiło w czerwcu zakup na kartę?”',
      task: 'Weź użytkowników z co najmniej jedną sesją w czerwcu 2026. Kupujący to ktoś, kto ma w czerwcu paragon na **którąkolwiek** ze swoich kart lojalnościowych. Zwróć według platformy: `users`, `buyers` i `buyer_pct` (1 miejsce). Sortuj po platformie.',
      hints: ['Klient może mieć dwie karty: łącz po `loyalty_cards.customer_id`.', '`EXISTS (SELECT 1 FROM loyalty_cards c JOIN receipts r …)` nie mnoży wierszy, w przeciwieństwie do JOIN-a z paragonami.'],
      solution: TO_STORE,
      ordered: true,
      wrongSolutions: [
        `WITH act AS (
  SELECT DISTINCT customer_id
  FROM app_sessions
  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
)
SELECT u.platform,
       COUNT(*) AS users,
       COUNT(r.receipt_id) AS buyers,
       ROUND(100.0 * COUNT(r.receipt_id) / COUNT(*), 1) AS buyer_pct
FROM act AS a
JOIN app_users AS u USING (customer_id)
LEFT JOIN loyalty_cards AS c ON c.customer_id = a.customer_id
LEFT JOIN receipts AS r ON r.card_id = c.card_id
  AND r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01'
GROUP BY u.platform
ORDER BY u.platform;`,
        TO_STORE.replace("             AND r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01'\n", ''),
      ],
      insight: {
        id: 'p18.5.6.insight',
        kind: 'choice',
        prompt: 'Tylko ok. jedna trzecia aktywnych użytkowników aplikacji ma w czerwcu paragon na kartę. Jaka jest najlepsza następna hipoteza?',
        options: [
          { text: 'Część osób kupuje bez skanowania karty. Warto sprawdzić, czy aplikacja pokazuje kartę przy kasie i ilu użytkowników ma paragony bez karty w ogóle.', correct: true, why: 'Brak paragonu na kartę to nie to samo co brak zakupu.' },
          { text: 'Aplikacja nie wpływa na zakupy, można ją wyłączyć.', why: 'Wniosek z jednej liczby bez porównania i bez przyczyny.' },
          { text: 'Użytkownicy przeglądarki kupują najczęściej, więc trzeba promować przeglądarkę.', why: 'To 15 osób, za mało na taki wniosek.' },
        ],
        explanation: 'Gdy metryka łączy dwa systemy (aplikacja i kasa), najpierw sprawdź, czy połączenie danych w ogóle łapie wszystkie zdarzenia.',
      },
    },
    {
      id: 'p18.5.7',
      title: 'Moment „aha”',
      difficulty: 3,
      story: 'Malinki: „Zespół gry twierdzi, że kto zagra w pierwszych dniach, ten zostaje. Sprawdź to na nowych użytkownikach.”',
      task: "Weź użytkowników z instalacją od 1 kwietnia do 16 czerwca 2026 włącznie, bez wersji przeglądarkowej (tam nie ma gry). Dzień instalacji to d0. Podziel ich na `zagrał w 3 dni` (gra w dniach d0–d0+2) i `nie zagrał`. Dla każdej grupy zwróć `segment`, `users` i `week2_pct` — odsetek z sesją w dniach d0+7 do d0+13 (1 miejsce). Sortuj po segmencie.",
      hints: ['`installed_at::date AS d0` w CTE.', 'Dwie flagi z `EXISTS`: wczesna gra i aktywność w drugim tygodniu.', 'Instalacja do 16 czerwca daje każdemu pełny drugi tydzień przed 30 czerwca.'],
      solution: AHA,
      ordered: true,
      wrongSolutions: [AHA.replace("    AND platform <> 'web'\n", ''), AHA.replace('BETWEEN u.d0 + 7 AND u.d0 + 13', 'BETWEEN u.d0 AND u.d0 + 13')],
      definition: {
        id: 'p18.5.7.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Dlaczego powrót mierzymy w dniach 7–13, a nie 0–13?',
        options: [
          { text: 'Gra w dniach 0–2 sama jest sesją. Okno 0–13 liczyłoby grę jako powrót i grupa graczy miałaby 100% z definicji.', correct: true, why: 'Okna przyczyny i skutku nie mogą na siebie zachodzić.' },
          { text: 'Bo pierwszy tydzień jest nudny.', why: 'To nie jest powód metodologiczny.' },
          { text: 'Bo dane mają lukę w pierwszym tygodniu.', why: 'Danych nie brakuje.' },
        ],
        explanation: 'Gdy zachowanie na starcie ma przewidywać powrót, powrót mierzysz dopiero po zakończeniu okna startowego.',
      },
      insight: {
        id: 'p18.5.7.insight',
        kind: 'choice',
        prompt: 'Wczesnych graczy jest 10 i wszyscy wrócili, pozostałych 34 i wróciło 85,3%. Co powiesz?',
        options: [
          { text: 'Kierunek zgodny z hipotezą, ale to 10 osób i grupa, która sama wybrała grę. Proponuję test: części nowych pokazać grę w pierwszym dniu.', correct: true, why: 'Mała próba i selekcja: wynik to hipoteza, nie dowód.' },
          { text: 'Gra zatrzymuje 100% ludzi.', why: '10 osób, które same chciały grać, to nie dowód przyczyny.' },
          { text: 'Gra nie ma znaczenia.', why: 'Tego też nie wiemy. Brak dowodu to nie dowód braku.' },
        ],
        explanation: 'To ta sama ostrożność co w ścieżce 17: selekcja i mała próba, a rozstrzyga eksperyment.',
      },
    },
    {
      id: 'p18.5.8',
      title: 'Skąd się bierze wzrost MAU',
      difficulty: 3,
      story: 'Banan: „MAU rośnie co miesiąc. Prezes zapyta, czy to zasługa nowych, czy tego, że ludzie zostają. Rozbij to.”',
      task: 'Aktywny w miesiącu = co najmniej jedna sesja. Dla każdego miesiąca od października 2025 do czerwca 2026 zwróć: `month` (date), `new_users` (pierwszy aktywny miesiąc klienta), `retained` (aktywni także w poprzednim miesiącu), `resurrected` (aktywni wcześniej, ale nie w poprzednim miesiącu) i `churned` (aktywni w poprzednim miesiącu, a w tym już nie). Sortuj po miesiącu.',
      hints: [
        'CTE `m`: `DISTINCT customer_id, DATE_TRUNC(\'month\', started_at)::date`.',
        '`LAG(month)` i `LEAD(month)` po kliencie. Odchodzący: następny aktywny miesiąc nie jest kolejnym miesiącem (albo go nie ma). Policz ich przy miesiącu, w którym byli aktywni, i przesuń wynik o miesiąc.',
        'Sprawdzenie: MAU(m) = MAU(m − 1) + nowi + powracający − odchodzący.',
      ],
      solution: GROWTH,
      ordered: true,
      wrongSolutions: [
        GROWTH.replace("COUNT(*) FILTER (WHERE prev_month = (month - INTERVAL '1 month')::date) AS retained", 'COUNT(*) FILTER (WHERE prev_month IS NOT NULL) AS retained'),
        GROWTH.replace("  WHERE next_month IS NULL OR next_month > (month + INTERVAL '1 month')::date", "  WHERE next_month > (month + INTERVAL '1 month')::date"),
      ],
      insight: {
        id: 'p18.5.8.insight',
        kind: 'choice',
        prompt: 'Od kwietnia co miesiąc przychodzi ok. 15–25 nowych i odchodzi ok. 15–20, a utrzymanych jest ok. 180–220. Co napędza wzrost?',
        options: [
          { text: 'Głównie utrzymywanie: baza po marcowej kampanii została, a nowi i powracający tylko nieco przewyższają odchodzących. Wzrost zależy od tego, czy utrzymamy retencję.', correct: true, why: 'Bilans nowych i odchodzących jest bliski zera, dźwignią jest baza.' },
          { text: 'Nowi użytkownicy, bo MAU rośnie.', why: 'Nowych jest ok. 20 miesięcznie, a utrzymanych ok. 200.' },
          { text: 'Gra, bo zaczęła się w kwietniu.', why: 'Rozbicie MAU nie mówi o przyczynach, tylko o składnikach.' },
        ],
        explanation: 'Rozbicie MAU odpowiada na pytanie „skąd”, ale nie „dlaczego”. Przyczynę sprawdza się osobno.',
      },
    },
  ],
};
