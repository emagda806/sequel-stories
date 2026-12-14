import type { Lesson } from '../types';

/** Uczestnicy testu ekranu głównego: przydzieleni do grupy i aktywni w czasie testu (4–31 maja 2026). */
export const TEST_USERS = `t AS (
  SELECT u.customer_id,
         u.ab_group
  FROM app_users AS u
  WHERE u.ab_group IS NOT NULL
    AND EXISTS (SELECT 1 FROM app_sessions AS s
                WHERE s.customer_id = u.customer_id
                  AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01')
)`;

const GROUPS = `SELECT ab_group,
       COUNT(*) AS users,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM app_users
WHERE ab_group IS NOT NULL
GROUP BY ab_group
ORDER BY ab_group;`;

const BALANCE = `WITH u AS (
  SELECT customer_id, ab_group, platform, channel
  FROM app_users
  WHERE ab_group IS NOT NULL
    AND installed_at < '2026-04-01'
),
apr AS (
  SELECT customer_id,
         COUNT(DISTINCT started_at::date) AS days
  FROM app_sessions
  WHERE started_at >= '2026-04-01' AND started_at < '2026-05-01'
  GROUP BY customer_id
)
SELECT u.ab_group,
       COUNT(*) AS users,
       ROUND(AVG(COALESCE(apr.days, 0)), 2) AS april_days,
       ROUND(100.0 * COUNT(*) FILTER (WHERE u.platform = 'ios') / COUNT(*), 1) AS ios_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE u.channel = 'kampania') / COUNT(*), 1) AS campaign_pct
FROM u
LEFT JOIN apr ON apr.customer_id = u.customer_id
GROUP BY u.ab_group
ORDER BY u.ab_group;`;

const SRM = `WITH ${TEST_USERS},
c AS (
  SELECT COUNT(*) FILTER (WHERE ab_group = 'A') AS a,
         COUNT(*) FILTER (WHERE ab_group = 'B') AS b
  FROM t
)
SELECT a AS users_a,
       b AS users_b,
       ROUND(((a - (a + b) / 2.0) ^ 2 + (b - (a + b) / 2.0) ^ 2) / ((a + b) / 2.0), 3) AS chi_square,
       ((a - (a + b) / 2.0) ^ 2 + (b - (a + b) / 2.0) ^ 2) / ((a + b) / 2.0) > 3.84 AS srm_alert
FROM c;`;

export const lesson171: Lesson = {
  id: '17.1',
  title: 'Projekt testu i kontrola losowania',
  summary: 'Po co losować, kto jest w teście, jednostka testu, porównanie grup przed startem i test proporcji grup (SRM).',
  sprite: 'flag',
  card: {
    intro:
      'W maju 2026 zespół aplikacji sprawdzał nowy ekran główny. Na starym ekranie (grupa **A**) gazetka jest jednym z kafelków, a na nowym (grupa **B**) jest na samej górze. Każdy użytkownik zainstalowany przed 31 maja dostał losowo literę w `app_users.ab_group`. Test trwał od 4 do 31 maja.\n\nLosowanie robi coś, czego nie da żadna analiza po fakcie: obie grupy są **podobne we wszystkim**, także w tym, czego nie mierzymy. Jeśli potem się różnią, przyczyną jest ekran. Zanim jednak spojrzysz na wynik, sprawdź, czy losowanie zadziałało.',
    blocks: [
      {
        kind: 'table',
        headers: ['Pojęcie', 'W tym teście'],
        rows: [
          ['jednostka losowania', 'użytkownik (`customer_id`), nie sesja ani otwarcie'],
          ['populacja testu', 'przydzieleni do grupy, którzy otworzyli aplikację między 4 a 31 maja'],
          ['metryka główna', 'odsetek użytkowników, którzy otworzyli gazetkę'],
          ['metryki strażnicze', 'sesje na użytkownika, realizacja kuponów: nie mogą się pogorszyć'],
        ],
      },
      { kind: 'syntax', code: "-- kontrola proporcji grup (SRM, sample ratio mismatch)\n-- oczekiwanie przy podziale 50/50: (a + b) / 2 w każdej grupie\nchi_kwadrat = (a - oczek)^2 / oczek + (b - oczek)^2 / oczek\n-- powyżej 3,84 → proporcje odbiegają od 50/50 bardziej, niż daje przypadek (poziom 5%)" },
      {
        kind: 'example',
        title: 'Uczestnicy testu',
        sql: `WITH ${TEST_USERS}\nSELECT ab_group, COUNT(*) AS users\nFROM t\nGROUP BY ab_group\nORDER BY ab_group;`,
        note: 'Z 262 przydzielonych 235 otworzyło aplikację w czasie testu. Tylko oni mogli zobaczyć ekran, więc ich porównujemy.',
      },
      {
        kind: 'why',
        title: 'Dlaczego jednostką jest użytkownik',
        text: 'Losowano ludzi, więc liczysz ludzi. Gdy liczysz otwarcia gazetki, jedna aktywna osoba waży tyle, co dziesięć mniej aktywnych, a obserwacje tej samej osoby nie są niezależne. Wtedy proporcje grup i wszystkie testy statystyczne kłamią.',
      },
      {
        kind: 'pitfall',
        text: '**SRM** to sygnał, że coś zepsuło przydział: błąd w aplikacji, który wyrzuca część grupy B, albo filtr, który działa inaczej w obu grupach. Przy SRM nie interpretujesz wyniku, tylko szukasz przyczyny.',
      },
      {
        kind: 'pitfall',
        text: 'Losowanie wyrównuje grupy **średnio**, a nie w każdym teście. Przy ok. 110 osobach w grupie różnica kilku punktów w udziale jakiegoś kanału to normalny przypadek. Dlatego warto porównać grupy przed testem.',
      },
    ],
  },
  quiz: [
    {
      id: 'q17.1.1',
      kind: 'choice',
      prompt: 'Dlaczego w teście A/B przydziela się użytkowników do grup losowo, a nie na przykład „iOS dostaje nowy ekran, Android stary”?',
      options: [
        { text: 'Losowanie sprawia, że grupy różnią się tylko ekranem. Przy podziale według platformy różnicę mogłaby wywołać sama platforma.', correct: true, why: 'Każda inna reguła miesza efekt ekranu z cechą, po której dzielisz.' },
        { text: 'Bo losowanie daje równe grupy co do osoby.', why: 'Nie daje: 130 i 132 to normalny wynik losowania.' },
        { text: 'Bo tak jest szybciej.', why: 'Chodzi o to, żeby wynik dało się przypisać zmianie.' },
      ],
      explanation: 'Losowanie to jedyny sposób, żeby wszystkie inne różnice, także te, których nie widzisz, rozłożyły się po równo.',
    },
    {
      id: 'q17.1.2',
      kind: 'choice',
      prompt: 'Zespół policzył otwarcia gazetki w czasie testu: A — 238, B — 472. „Grupa B jest dwa razy większa, mamy SRM!” Czy to prawda?',
      options: [
        { text: 'Nie. To otwarcia, a nie użytkownicy. Nowy ekran zwiększa liczbę otwarć, więc ich różnica to wynik testu, a nie błąd przydziału.', correct: true, why: 'SRM sprawdza się na jednostce losowania: 114 i 121 użytkowników.' },
        { text: 'Tak, trzeba przerwać test.', why: 'Jednostką testu jest użytkownik, a nie otwarcie.' },
        { text: 'Nie, bo SRM dotyczy tylko testów z więcej niż dwiema grupami.', why: 'SRM sprawdza się w każdym teście.' },
      ],
      explanation: 'Kontrolę proporcji robi się na tym, co było losowane, zanim test cokolwiek zmienił.',
    },
    {
      id: 'q17.1.3',
      kind: 'gap',
      prompt: 'Uzupełnij wkład grupy A do statystyki chi-kwadrat przy oczekiwanym podziale 50/50.',
      template: '(a - {{0}}) ^ 2 / {{1}}',
      gaps: [
        { options: ['(a + b) / 2.0', 'b', 'a / 2.0'], answer: '(a + b) / 2.0', why: { b: 'Oczekiwanie to połowa wszystkich, a nie liczność drugiej grupy.', 'a / 2.0': 'Połowa grupy A nie jest wartością oczekiwaną.' } },
        { options: ['((a + b) / 2.0)', 'a', '(a + b)'], answer: '((a + b) / 2.0)', why: { a: 'Dzielisz przez wartość oczekiwaną, a nie obserwowaną.', '(a + b)': 'Mianownik to oczekiwanie w tej komórce, a nie suma.' } },
      ],
      explanation: 'Chi-kwadrat to suma (obserwowane − oczekiwane)² / oczekiwane po wszystkich grupach.',
    },
    {
      id: 'q17.1.4',
      kind: 'choice',
      prompt: 'Chi-kwadrat dla 114 i 121 użytkowników wynosi 0,21. Próg przy poziomie 5% to 3,84. Co z tego wynika?',
      options: [
        { text: 'Proporcje grup są zgodne z losowaniem 50/50, więc można czytać wynik.', correct: true, why: '0,21 jest daleko poniżej progu.' },
        { text: 'Nowy ekran działa.', why: 'SRM nie mówi nic o metrykach, tylko o przydziale.' },
        { text: 'Grupy są identyczne.', why: 'Mają podobną liczność. To nie znaczy, że są identyczne we wszystkim.' },
      ],
      explanation: 'SRM to bramka: przechodzisz ją albo szukasz błędu. Wynik testu czytasz dopiero potem.',
    },
    {
      id: 'q17.1.5',
      kind: 'choice',
      prompt: 'W kwietniu, przed testem, grupa B była aktywna średnio 8,68 dnia, a A 7,88. Z kampanii przyszło 31% grupy B i 22% grupy A. Co z tym zrobić?',
      options: [
        { text: 'Zapisać: losowanie dało przypadkową różnicę. Przy odczycie porównać też zmianę względem kwietnia, a nie tylko wynik z maja.', correct: true, why: 'Różnica sprzed testu może się przenieść na wynik. Porównanie zmian ją usuwa.' },
        { text: 'Przelosować grupy, aż będą równe.', why: 'Wielokrotne losowanie do „ładnego” wyniku psuje losowość.' },
        { text: 'Nic, losowanie zawsze daje równe grupy.', why: 'Daje je tylko średnio. W jednym teście różnice się zdarzają.' },
      ],
      explanation: 'Porównanie grup sprzed testu, czasem nazywane testem A/A na danych historycznych, pokazuje, ile różnicy wynika z samego losowania.',
    },
    {
      id: 'q17.1.6',
      kind: 'order',
      prompt: 'Ułóż kroki rzetelnego testu A/B w kolejności.',
      items: [
        'Ustal metrykę główną, metryki strażnicze i czas trwania testu.',
        'Wylosuj grupy na poziomie użytkownika.',
        'Po teście sprawdź proporcje grup (SRM).',
        'Porównaj metryki, policz niepewność i podejmij decyzję.',
      ],
      explanation: 'Metrykę wybierasz przed testem. Wybór po fakcie spośród wielu metryk to szukanie wyniku, który „wyjdzie”.',
    },
  ],
  problems: [
    {
      id: 'p17.1.1',
      title: 'Ile osób w każdej grupie',
      difficulty: 1,
      story: 'Zespół aplikacji chce się upewnić, że przydział do grup zadziałał.',
      task: 'Dla użytkowników z przydzieloną grupą (`ab_group` nie jest NULL) zwróć `ab_group`, `users` i `share_pct` (udział w przydzielonych, 1 miejsce). Sortuj po `ab_group`.',
      hints: ['Mianownik udziału: `SUM(COUNT(*)) OVER ()`.', 'Użytkownicy zainstalowani od 31 maja nie mają grupy — odfiltruj NULL.'],
      solution: GROUPS,
      ordered: true,
      wrongSolutions: [
        GROUPS.replace('WHERE ab_group IS NOT NULL\n', ''),
      ],
    },
    {
      id: 'p17.1.2',
      title: 'Czy grupy były podobne przed testem',
      difficulty: 2,
      story: 'Zanim zespół porówna maj, chce wiedzieć, czy grupy różniły się już w kwietniu, przed startem testu.',
      task: 'Weź przydzielonych użytkowników zainstalowanych przed 1 kwietnia 2026. Dla każdej grupy zwróć `ab_group`, `users`, `april_days` (średnia liczba dni z sesją w kwietniu, osoby bez sesji liczą się jako 0, 2 miejsca), `ios_pct` i `campaign_pct` (odsetek z iOS i z kanału `kampania`, 1 miejsce). Sortuj po `ab_group`.',
      hints: [
        'Dni aktywności w kwietniu policz w osobnym CTE: `COUNT(DISTINCT started_at::date)` po kliencie.',
        '`LEFT JOIN` i `COALESCE(days, 0)` — kto nie był aktywny, ma 0 dni, a nie znika ze średniej.',
      ],
      solution: BALANCE,
      ordered: true,
      wrongSolutions: [
        BALANCE.replace('FROM u\nLEFT JOIN apr', 'FROM u\nJOIN apr'),
        BALANCE.replace('COUNT(DISTINCT started_at::date) AS days', 'COUNT(*) AS days'),
      ],
      insight: {
        id: 'p17.1.2.insight',
        kind: 'choice',
        prompt: 'W kwietniu grupa B była aktywna średnio 8,68 dnia, A 7,88 (+10%). W B jest więcej osób z kampanii (31% wobec 22%). Co to znaczy dla odczytu testu?',
        options: [
          { text: 'Grupy różniły się przypadkiem jeszcze przed testem. Jeśli w maju B ma więcej sesji, część różnicy pochodzi z kwietnia, więc trzeba porównać zmianę, a nie sam poziom.', correct: true, why: 'Różnicę sprzed testu odejmujesz od różnicy w teście.' },
          { text: 'Test jest nieważny.', why: 'Przypadkowe różnice są normalne. Trzeba je uwzględnić, a nie wyrzucać test.' },
          { text: 'Grupa B ma lepszych użytkowników, więc nowy ekran wygra.', why: 'To właśnie błąd, przed którym chroni porównanie z okresem przed testem.' },
        ],
        explanation: 'W lekcji 17.2 zobaczysz, że w maju to A ma więcej sesji. Bez kwietnia ten wynik byłby trudny do wyjaśnienia.',
      },
    },
    {
      id: 'p17.1.3',
      title: 'Kontrola proporcji grup (SRM)',
      difficulty: 3,
      story: 'Standard zespołu: przed odczytem wyniku zawsze kontrola proporcji grup. Przydział był 50/50.',
      task: 'Weź uczestników testu: przydzielonych do grupy, z co najmniej jedną sesją od 4 do 31 maja 2026. Zwróć jeden wiersz: `users_a`, `users_b`, `chi_square` (statystyka chi-kwadrat względem podziału 50/50, 3 miejsca) i `srm_alert` (true, gdy chi-kwadrat > 3,84).',
      hints: [
        'Uczestnicy: `ab_group IS NOT NULL` i `EXISTS` sesji w oknie testu.',
        'Oczekiwanie w każdej grupie: `(a + b) / 2.0`.',
        'Chi-kwadrat: suma `(obserwowane − oczekiwane)^2 / oczekiwane` dla A i B. Do potęgi użyj `^`.',
      ],
      solution: SRM,
      ordered: false,
      wrongSolutions: [
        SRM.replace("                  AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01')", ')'),
        SRM.replace('(a + b) / 2.0), 3)', '(a + b)), 3)'),
      ],
      definition: {
        id: 'p17.1.3.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Co liczysz w grupach przy kontroli SRM?',
        options: [
          { text: 'Użytkowników — tę samą jednostkę, którą losowano.', correct: true, why: 'Losowanie dotyczyło ludzi, więc proporcje sprawdzasz na ludziach.' },
          { text: 'Sesje w czasie testu.', why: 'Sesje zależą od zachowania, na które test mógł wpłynąć.' },
          { text: 'Otwarcia gazetki.', why: 'To metryka wyniku. Jej różnica jest celem testu, a nie błędem przydziału.' },
        ],
        explanation: 'SRM liczy się na jednostce losowania i na populacji testu, a nie na metrykach.',
      },
    },
  ],
};
