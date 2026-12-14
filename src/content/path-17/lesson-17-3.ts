import type { Lesson } from '../types';
import { TEST_USERS } from './lesson-17-1';

const SESSIONS_PER_USER = `p AS (
  SELECT t.ab_group,
         (SELECT COUNT(DISTINCT s.started_at) FROM app_sessions AS s
          WHERE s.customer_id = t.customer_id
            AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01') AS sessions
  FROM t
)`;

const HISTOGRAM = `WITH ${TEST_USERS},
${SESSIONS_PER_USER}
SELECT LEAST(sessions / 5, 4) * 5 AS bucket_from,
       COUNT(*) FILTER (WHERE ab_group = 'A') AS users_a,
       COUNT(*) FILTER (WHERE ab_group = 'B') AS users_b
FROM p
GROUP BY 1
ORDER BY bucket_from;`;

const CONFIDENCE = `WITH ${TEST_USERS},
${SESSIONS_PER_USER},
g AS (
  SELECT ab_group,
         COUNT(*) AS users,
         AVG(sessions) AS mean,
         STDDEV_SAMP(sessions) AS sd
  FROM p
  GROUP BY ab_group
)
SELECT ab_group,
       users,
       ROUND(mean, 2) AS mean_sessions,
       ROUND(sd, 2) AS sd,
       ROUND(sd / SQRT(users::numeric), 2) AS se,
       ROUND(mean - 1.96 * sd / SQRT(users::numeric), 2) AS ci_low,
       ROUND(mean + 1.96 * sd / SQRT(users::numeric), 2) AS ci_high
FROM g
ORDER BY ab_group;`;

const Z_TEST = `WITH ${TEST_USERS},
f AS (
  SELECT t.ab_group,
         EXISTS (SELECT 1 FROM leaflet_views AS v
                 WHERE v.customer_id = t.customer_id
                   AND v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01') AS opened
  FROM t
),
g AS (
  SELECT COUNT(*) FILTER (WHERE ab_group = 'A') AS n_a,
         COUNT(*) FILTER (WHERE ab_group = 'B') AS n_b,
         COUNT(*) FILTER (WHERE ab_group = 'A' AND opened) AS x_a,
         COUNT(*) FILTER (WHERE ab_group = 'B' AND opened) AS x_b
  FROM f
),
s AS (
  SELECT n_a,
         n_b,
         1.0 * x_a / n_a AS p_a,
         1.0 * x_b / n_b AS p_b,
         1.0 * (x_a + x_b) / (n_a + n_b) AS p_pool
  FROM g
)
SELECT ROUND(100 * p_a, 1) AS pct_a,
       ROUND(100 * p_b, 1) AS pct_b,
       ROUND(100 * (p_b - p_a), 1) AS diff_pp,
       ROUND((p_b - p_a) / SQRT(p_pool * (1 - p_pool) * (1.0 / n_a + 1.0 / n_b)), 2) AS z,
       ABS((p_b - p_a) / SQRT(p_pool * (1 - p_pool) * (1.0 / n_a + 1.0 / n_b))) > 1.96 AS significant
FROM s;`;

export const lesson173: Lesson = {
  id: '17.3',
  title: 'Czy to przypadek',
  summary: 'Rozkład zamiast średniej, histogram, odchylenie standardowe, błąd standardowy, przedział ufności i test dla dwóch proporcji w SQL.',
  sprite: 'magnifier',
  card: {
    intro:
      'Gdyby test powtórzyć z innym losowaniem, wynik byłby trochę inny. Pytanie brzmi: czy różnica między A i B jest **większa niż to, co daje samo losowanie**?\n\nNie potrzebujesz do tego programu statystycznego. Wystarczą średnia, odchylenie standardowe i liczba osób, a to wszystko policzysz w SQL. Zacznij jednak od **rozkładu**: średnia potrafi ukryć, że w grupie są dwa zupełnie różne typy ludzi.',
    blocks: [
      { kind: 'syntax', code: "-- histogram: przedziały po 5, ostatni otwarty (20+)\nLEAST(sessions / 5, 4) * 5 AS bucket_from      -- dzielenie całkowite\nWIDTH_BUCKET(sessions, 0, 20, 4)               -- numer przedziału 1..4, poza zakresem 0 lub 5\n\n-- niepewność średniej\nSTDDEV_SAMP(x)                  -- odchylenie standardowe w próbie\nsd / SQRT(n)                    -- błąd standardowy średniej (se)\nmean ± 1.96 * se                -- 95% przedział ufności\n\n-- test dla dwóch proporcji\np_pool = (x_a + x_b) / (n_a + n_b)\nz = (p_b - p_a) / SQRT(p_pool * (1 - p_pool) * (1/n_a + 1/n_b))   -- |z| > 1,96 → istotne na poziomie 5%" },
      {
        kind: 'table',
        headers: ['Sesje w teście', 'A', 'B'],
        rows: [['0–4', '38', '45'], ['5–9', '21', '22'], ['10–14', '26', '20'], ['15–19', '16', '27'], ['20+', '13', '7']],
      },
      {
        kind: 'why',
        title: 'Co mówi przedział ufności',
        text: 'Średnia sesji w A to 9,61, przedział 8,35–10,88. Przy tej liczbie osób i takim rozrzucie średnia z innego losowania łatwo wypadłaby gdziekolwiek w tym zakresie. Przedział B (7,84–10,32) prawie pokrywa się z A, więc różnica 0,53 sesji mieści się w szumie.',
      },
      {
        kind: 'example',
        title: 'Rozrzut sesji w teście',
        sql: `WITH ${TEST_USERS},\n${SESSIONS_PER_USER}\nSELECT ab_group,\n       MIN(sessions) AS min_s,\n       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY sessions) AS median_s,\n       ROUND(AVG(sessions), 2) AS mean_s,\n       MAX(sessions) AS max_s\nFROM p\nGROUP BY ab_group\nORDER BY ab_group;`,
        note: 'Od 1 do ponad 20 sesji: jedni grają codziennie w „Potrząśnij truskawką”, inni zaglądają raz w tygodniu. Średnia ok. 9 nie opisuje nikogo.',
      },
      {
        kind: 'pitfall',
        text: '„Nieistotne” nie znaczy „brak efektu”. Znaczy: przy tej liczbie osób nie da się odróżnić efektu od szumu. Mały test przeoczy mały efekt. Dlatego liczbę osób i czas trwania ustala się przed testem.',
      },
      {
        kind: 'pitfall',
        text: 'Nie sprawdzaj istotności codziennie, żeby zakończyć test, gdy tylko wyjdzie „istotny”. Wynik wahający się wokół progu w końcu go przekroczy przypadkiem. Test kończy się po zaplanowanym czasie.',
      },
    ],
  },
  quiz: [
    {
      id: 'q17.3.1',
      kind: 'choice',
      prompt: 'Co zwróci `LEAST(sessions / 5, 4) * 5` dla 23 sesji, jeśli `sessions` to liczba całkowita?',
      options: [
        { text: '20', correct: true, why: '23 / 5 = 4 (dzielenie całkowite), LEAST(4, 4) = 4, 4 · 5 = 20.' },
        { text: '23', why: 'Dzielenie liczb całkowitych obcina część ułamkową.' },
        { text: '25', why: 'LEAST obcina wszystko od 4 w górę do ostatniego, otwartego przedziału.' },
      ],
      explanation: 'Dzielenie całkowite to tu zaleta: od razu daje numer przedziału.',
    },
    {
      id: 'q17.3.2',
      kind: 'gap',
      prompt: 'Uzupełnij dolną granicę 95% przedziału ufności dla średniej.',
      template: 'ROUND(mean - {{0}} * sd / {{1}}, 2) AS ci_low',
      gaps: [
        { options: ['1.96', '1.0', '3.84'], answer: '1.96', why: { '1.0': 'Jeden błąd standardowy to ok. 68% pewności, nie 95%.', '3.84': 'To próg chi-kwadrat (1,96²), a nie mnożnik dla średniej.' } },
        { options: ['SQRT(users::numeric)', 'users', 'SQRT(sd)'], answer: 'SQRT(users::numeric)', why: { users: 'Błąd standardowy dzieli przez pierwiastek z liczby osób.', 'SQRT(sd)': 'Pierwiastek wyciąga się z liczności, a nie z odchylenia.' } },
      ],
      explanation: 'Błąd standardowy średniej = sd / √n. Czterokrotnie więcej osób daje dwa razy węższy przedział.',
    },
    {
      id: 'q17.3.3',
      kind: 'choice',
      prompt: 'Odchylenie standardowe sesji to ok. 7, a średnia ok. 9. Co to mówi o danych?',
      options: [
        { text: 'Rozrzut jest bardzo duży: ludzie mocno się różnią, więc do wykrycia małej różnicy średnich potrzeba wielu osób.', correct: true, why: 'Im większe sd, tym szerszy przedział przy tej samej liczbie osób.' },
        { text: 'Większość osób ma od 2 do 16 sesji.', why: 'Tak byłoby przy rozkładzie normalnym, a ten ma dwa skupiska.' },
        { text: 'Dane są błędne, bo sd nie może być bliskie średniej.', why: 'Przy liczbach nieujemnych i długim ogonie to częste.' },
      ],
      explanation: 'Metryki zaangażowania (sesje, kliknięcia, kwoty) mają zwykle duży rozrzut. Metryki 0/1, jak „otworzył gazetkę”, są pod tym względem łatwiejsze.',
    },
    {
      id: 'q17.3.4',
      kind: 'choice',
      prompt: 'Test dla odsetka otwierających gazetkę: z = 3,69. Test dla realizacji kuponów: z = −0,12. Jak to czytać?',
      options: [
        { text: 'Wzrost otwarć gazetki jest wyraźnie większy niż szum. Spadek kuponów jest w granicach przypadku.', correct: true, why: '|3,69| > 1,96, a |−0,12| jest daleko poniżej.' },
        { text: 'Kupony spadły istotnie, bo z jest ujemne.', why: 'Znak mówi o kierunku, a istotność zależy od wartości bezwzględnej.' },
        { text: 'Oba wyniki są nieistotne, bo próg to 3,84.', why: '3,84 to próg dla chi-kwadrat. Dla z próg to 1,96.' },
      ],
      explanation: 'Z mówi, ile błędów standardowych dzieli grupy. Powyżej ok. 2 różnica rzadko jest przypadkiem.',
    },
    {
      id: 'q17.3.5',
      kind: 'bug',
      prompt: 'Odsetki A i B wychodzą 0 i 0, a z dzieli przez zero. Który fragment jest błędny?',
      fragments: [
        'SELECT n_a, n_b,\n       x_a / n_a AS p_a,\n       x_b / n_b AS p_b,\n',
        '       1.0 * (x_a + x_b) / (n_a + n_b) AS p_pool\nFROM g',
      ],
      bugIndex: 0,
      fixedSql: 'SELECT n_a, n_b,\n       1.0 * x_a / n_a AS p_a,\n       1.0 * x_b / n_b AS p_b,',
      fragmentWhy: { 1: 'Tu jest `1.0 *`, więc dzielenie jest dziesiętne.' },
      explanation: 'Dzielenie dwóch liczb całkowitych w PostgreSQL obcina wynik: 90 / 114 = 0. To samo pytanie, co w ścieżce 2, tylko w poważniejszym miejscu.',
    },
    {
      id: 'q17.3.6',
      kind: 'choice',
      prompt: 'Szefowa pyta: „Skoro spadek sesji jest nieistotny, to znaczy, że nowy ekran na pewno nie zmniejsza sesji?”. Co odpowiesz?',
      options: [
        { text: 'Nie na pewno. Przy ok. 120 osobach w grupie nie wykryjemy spadku mniejszego niż ok. 25%. Jeśli to ważne, trzeba dłuższego testu albo obserwacji po wdrożeniu.', correct: true, why: 'Brak dowodu efektu to nie dowód braku efektu.' },
        { text: 'Tak, test to wykluczył.', why: 'Test mówi tylko, że różnica mieści się w szumie.' },
        { text: 'Nie wiadomo nic, test był bezużyteczny.', why: 'Test wykluczył duże spadki, a to cenna informacja.' },
      ],
      explanation: 'Przedział ufności dla różnicy pokazuje, jakie efekty są jeszcze możliwe. To lepsza odpowiedź niż samo „istotne / nieistotne”.',
    },
  ],
  problems: [
    {
      id: 'p17.3.1',
      title: 'Histogram sesji',
      difficulty: 1,
      story: 'Zanim zespół porówna średnie sesji, chce zobaczyć, jak się rozkładają.',
      task: 'Dla uczestników testu policz sesje każdej osoby od 4 do 31 maja 2026 (różne `started_at`). Zwróć przedziały po 5 sesji: `bucket_from` (0, 5, 10, 15, 20; ostatni obejmuje 20 i więcej), `users_a` i `users_b`. Sortuj po `bucket_from`.',
      hints: [
        'Uczestników i ich sesje policz w dwóch CTE, jak w lekcji 17.2.',
        '`LEAST(sessions / 5, 4) * 5` daje dolną granicę przedziału.',
        'Grupy w kolumnach: `COUNT(*) FILTER (WHERE ab_group = \'A\')`.',
      ],
      solution: HISTOGRAM,
      ordered: true,
      wrongSolutions: [
        HISTOGRAM.replace('LEAST(sessions / 5, 4) * 5', '(sessions / 5) * 5'),
        HISTOGRAM.replace('(SELECT COUNT(DISTINCT s.started_at) FROM app_sessions AS s', '(SELECT COUNT(*) FROM app_sessions AS s'),
      ],
      insight: {
        id: 'p17.3.1.insight',
        kind: 'choice',
        prompt: 'W obu grupach jest duże skupisko przy 0–4 sesjach i drugie przy 10–19. Co to oznacza dla porównania średnich?',
        options: [
          { text: 'W teście są dwa typy osób: zaglądający rzadko i codzienni gracze. Średnia ok. 9 leży między nimi i nie opisuje nikogo, a jej rozrzut jest duży.', correct: true, why: 'Rozkład z dwoma skupiskami to znak, że średnią trzeba czytać ostrożnie i że warto porównać też odsetek osób w każdej części rozkładu.' },
          { text: 'Rozkład jest normalny, więc średnia wystarczy.', why: 'Rozkład ma dwa garby, a nie jeden.' },
          { text: 'Osoby z 0–4 sesjami trzeba usunąć z testu.', why: 'Są częścią populacji. Usunięcie ich po fakcie psuje losowanie.' },
        ],
        explanation: 'Na rozmowie dobrze jest powiedzieć: „zanim porównam średnie, spojrzę na rozkład”. Histogram w SQL to jedno GROUP BY.',
      },
    },
    {
      id: 'p17.3.2',
      title: 'Przedział ufności dla średniej',
      difficulty: 2,
      story: 'Metryka strażnicza „sesje na użytkownika” spadła w B o 5,5%. Zespół chce wiedzieć, czy to coś znaczy.',
      task: 'Dla uczestników testu zwróć według grupy: `ab_group`, `users`, `mean_sessions`, `sd` (odchylenie standardowe w próbie), `se` (błąd standardowy średniej) oraz `ci_low` i `ci_high` (95% przedział ufności: średnia ± 1,96 · se). Wszystkie wartości z 2 miejscami. Sortuj po `ab_group`.',
      hints: [
        'W CTE grupy policz `COUNT(*)`, `AVG(sessions)` i `STDDEV_SAMP(sessions)` bez zaokrąglania.',
        '`SQRT(users::numeric)` — inaczej wynik będzie typu double i `ROUND(…, 2)` nie zadziała.',
      ],
      solution: CONFIDENCE,
      ordered: true,
      wrongSolutions: [
        CONFIDENCE.replace('STDDEV_SAMP(sessions) AS sd', 'VAR_SAMP(sessions) AS sd'),
        CONFIDENCE.replaceAll('sd / SQRT(users::numeric)', 'sd / users'),
      ],
      insight: {
        id: 'p17.3.2.insight',
        kind: 'choice',
        prompt: 'A: 9,61 (8,35–10,88). B: 9,08 (7,84–10,32). Co powiesz o spadku sesji?',
        options: [
          { text: 'Przedziały prawie się pokrywają, więc różnica mieści się w szumie. Do tego B miało więcej sesji jeszcze w kwietniu, więc nie ma sygnału, że nowy ekran zmniejsza liczbę sesji.', correct: true, why: 'Łączysz niepewność z wiedzą o różnicy sprzed testu.' },
          { text: 'Nowy ekran zmniejsza sesje o 5,5%.', why: 'Przedziały są dużo szersze niż ta różnica.' },
          { text: 'Przedziały się nakładają, więc grupy są identyczne.', why: 'Nakładanie się przedziałów nie dowodzi, że nie ma różnicy.' },
        ],
        explanation: 'Porównanie przedziałów to szybka ocena. Dokładniej liczy się przedział dla samej różnicy: √(se_A² + se_B²) ≈ 0,9 sesji, więc różnica −0,53 jest daleko od istotności.',
      },
    },
    {
      id: 'p17.3.3',
      title: 'Test dla dwóch proporcji',
      difficulty: 3,
      story: 'Metryka główna wzrosła z 78,9% do 95,0%. Szefowa produktu pyta, czy to nie przypadek.',
      task: 'Dla uczestników testu policz, czy osoba otworzyła gazetkę od 4 do 31 maja 2026. Zwróć jeden wiersz: `pct_a`, `pct_b` (odsetki, 1 miejsce), `diff_pp` (różnica w punktach procentowych, 1 miejsce), `z` (statystyka testu dla dwóch proporcji z proporcją łączną, 2 miejsca) i `significant` (true, gdy |z| > 1,96).',
      hints: [
        'Najpierw liczności i sukcesy w obu grupach: `n_a`, `n_b`, `x_a`, `x_b`.',
        'Proporcje licz z `1.0 *`, żeby uniknąć dzielenia całkowitego.',
        '`p_pool = (x_a + x_b) / (n_a + n_b)`, `se = SQRT(p_pool * (1 - p_pool) * (1.0 / n_a + 1.0 / n_b))`, `z = (p_b - p_a) / se`.',
      ],
      solution: Z_TEST,
      ordered: false,
      wrongSolutions: [
        Z_TEST.replaceAll('SQRT(p_pool * (1 - p_pool) * (1.0 / n_a + 1.0 / n_b))', 'SQRT(p_pool * (1 - p_pool) / (n_a + n_b))'),
        Z_TEST.replace('ROUND(100 * (p_b - p_a), 1) AS diff_pp', 'ROUND(100 * (p_b - p_a) / p_a, 1) AS diff_pp'),
      ],
      definition: {
        id: 'p17.3.3.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Co jest jedną obserwacją w tym teście?',
        options: [
          { text: 'Uczestnik testu z flagą 0/1: otworzył gazetkę w czasie testu albo nie.', correct: true, why: 'Test proporcji wymaga niezależnych obserwacji 0/1, a losowano ludzi.' },
          { text: 'Jedno otwarcie gazetki.', why: 'Otwarcia tej samej osoby nie są niezależne, a ich liczba zależy od testu.' },
          { text: 'Jeden dzień testu.', why: 'Dni nie były losowane.' },
        ],
        explanation: 'Test dla proporcji porównuje odsetki osób. Gdy obserwacją jest zdarzenie, błąd standardowy wychodzi zaniżony i wszystko wygląda na istotne.',
      },
      insight: {
        id: 'p17.3.3.insight',
        kind: 'choice',
        prompt: 'z = 3,69, różnica +16,1 punktu. Co powiesz szefowej produktu?',
        options: [
          { text: 'Wzrost jest dużo większy niż szum: losowanie dałoby taką różnicę mniej niż raz na tysiąc razy. Metryka główna wygrywa, a strażnicze nie pokazują istotnego spadku.', correct: true, why: 'Podajesz siłę dowodu i łączysz ją z metrykami strażniczymi.' },
          { text: 'Na 99,9% nowy ekran jest lepszy we wszystkim.', why: 'Test dotyczy jednej metryki, a nie wszystkiego.' },
          { text: 'Wynik istotny, więc wzrost wyniesie dokładnie 16,1 punktu po wdrożeniu.', why: 'Istotność nie mówi, że wynik się dokładnie powtórzy. Prawdziwy efekt może być większy albo mniejszy.' },
        ],
        explanation: 'To jest właśnie wynik, który prezes Pomidor zobaczy w finale. Teraz wiesz, skąd się bierze.',
      },
    },
  ],
};
