import type { Lesson } from '../types';

/** Użytkownicy aplikacji zainstalowani przed lutym 2026 z flagą „gracz” (zagrał choć raz w „Potrząśnij truskawką”). */
export const PLAYERS = `u AS (
  SELECT a.customer_id,
         EXISTS (SELECT 1 FROM shake_plays AS p WHERE p.customer_id = a.customer_id) AS player
  FROM app_users AS a
  WHERE a.installed_at < '2026-02-01'
)`;

const NAIVE = `WITH ${PLAYERS},
jun AS (
  SELECT lc.customer_id,
         COUNT(*) AS receipts,
         SUM(r.total_amount) AS amount
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  WHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01'
  GROUP BY lc.customer_id
)
SELECT CASE WHEN u.player THEN 'gracze' ELSE 'pozostali' END AS segment,
       COUNT(*) AS users,
       ROUND(AVG(COALESCE(j.receipts, 0)), 2) AS receipts_per_user,
       ROUND(AVG(COALESCE(j.amount, 0)), 2) AS amount_per_user
FROM u
LEFT JOIN jun AS j ON j.customer_id = u.customer_id
GROUP BY 1
ORDER BY 1;`;

const BEFORE_AFTER = `WITH ${PLAYERS},
days AS (
  SELECT DISTINCT customer_id, started_at::date AS d
  FROM app_sessions
),
rec AS (
  SELECT lc.customer_id, r.issued_at
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
),
periods AS (
  SELECT * FROM (VALUES
    (1, 'przed', DATE '2026-02-01', DATE '2026-04-01'),
    (2, 'po', DATE '2026-05-01', DATE '2026-07-01')
  ) AS v(ord, period, p_from, p_to)
)
SELECT p.period,
       COUNT(*) AS users,
       ROUND(AVG((SELECT COUNT(*) FROM days
                  WHERE days.customer_id = u.customer_id
                    AND days.d >= p.p_from AND days.d < p.p_to)), 2) AS active_days,
       ROUND(AVG((SELECT COUNT(*) FROM rec
                  WHERE rec.customer_id = u.customer_id
                    AND rec.issued_at >= p.p_from AND rec.issued_at < p.p_to)), 2) AS receipts
FROM u
CROSS JOIN periods AS p
WHERE u.player
GROUP BY p.ord, p.period
ORDER BY p.ord;`;

const ADJUSTED = `WITH u AS (
  SELECT customer_id, platform, channel, installed_at::date AS d0
  FROM app_users
  WHERE installed_at < '2026-06-03'
    AND platform IN ('android', 'ios')
),
act AS (
  SELECT DISTINCT customer_id, started_at::date AS d
  FROM app_sessions
),
r AS (
  SELECT u.customer_id,
         u.platform,
         u.channel,
         BOOL_OR(a.d - u.d0 BETWEEN 1 AND 7) AS week1
  FROM u
  LEFT JOIN act AS a ON a.customer_id = u.customer_id
  GROUP BY u.customer_id, u.platform, u.channel
),
cell AS (
  SELECT platform, channel,
         COUNT(*) AS users,
         AVG(week1::int) AS rate
  FROM r
  GROUP BY platform, channel
),
mix AS (
  SELECT channel,
         1.0 * COUNT(*) / SUM(COUNT(*)) OVER () AS weight
  FROM r
  GROUP BY channel
)
SELECT c.platform,
       SUM(c.users) AS users,
       ROUND(100.0 * SUM(c.users) FILTER (WHERE c.channel = 'kampania') / SUM(c.users), 1) AS campaign_pct,
       ROUND(100.0 * SUM(c.rate * c.users) / SUM(c.users), 1) AS raw_week1_pct,
       ROUND(100.0 * SUM(c.rate * m.weight), 1) AS adjusted_week1_pct
FROM cell AS c
JOIN mix AS m ON m.channel = c.channel
GROUP BY c.platform
ORDER BY c.platform;`;

export const lesson174: Lesson = {
  id: '17.4',
  title: 'Korelacja a przyczyna',
  summary: 'Porównanie grup, które same się wybrały, porównanie przed i po, efekt składu, standaryzacja i paradoks Simpsona.',
  sprite: 'dragon',
  card: {
    intro:
      'Nie każdą zmianę da się sprawdzić testem. Gra „Potrząśnij truskawką” ruszyła w kwietniu dla wszystkich. Marketing chce wiedzieć: **czy gra zwiększyła zakupy?**\n\nGracze nie zostali wylosowani, tylko **sami zdecydowali**, że zagrają. Porównanie graczy z resztą miesza efekt gry z tym, czym gracze różnią się od innych. Na rozmowach to pytanie pada w wersji: „użytkownicy funkcji X robią więcej Y — czy X działa?”.',
    blocks: [
      {
        kind: 'table',
        headers: ['Porównanie', 'Co miesza', 'Jak się bronić'],
        rows: [
          ['gracze vs. pozostali', 'kto wybiera grę (efekt selekcji)', 'porównaj te same osoby przed startem gry'],
          ['przed vs. po (sami gracze)', 'zmiany w czasie: sezon, ceny, pogoda', 'dołóż grupę porównawczą'],
          ['zmiana graczy − zmiana pozostałych', 'tylko to, co spotkało graczy inaczej', 'różnica różnic (DiD)'],
          ['platforma A vs. platforma B', 'skład grup (kanały, kraje, wiek)', 'porównaj w warstwach albo standaryzuj'],
        ],
      },
      { kind: 'syntax', code: "-- różnica różnic\n(gracze_po - gracze_przed) - (pozostali_po - pozostali_przed)\n\n-- standaryzacja: wynik w każdej warstwie × wspólna waga warstwy\nSUM(rate_w_warstwie * udzial_warstwy_w_calosci)" },
      {
        kind: 'example',
        title: 'Aktywność graczy i pozostałych miesiąc po miesiącu',
        sql: `WITH ${PLAYERS},\ns AS (\n  SELECT customer_id,\n         DATE_TRUNC('month', started_at)::date AS month,\n         COUNT(DISTINCT started_at::date) AS days\n  FROM app_sessions\n  WHERE started_at >= '2026-01-01'\n  GROUP BY 1, 2\n)\nSELECT s.month,\n       ROUND(1.0 * SUM(s.days) FILTER (WHERE u.player) / (SELECT COUNT(*) FROM u WHERE player), 2) AS players,\n       ROUND(1.0 * SUM(s.days) FILTER (WHERE NOT u.player) / (SELECT COUNT(*) FROM u WHERE NOT player), 2) AS others\nFROM u\nJOIN s ON s.customer_id = u.customer_id\nGROUP BY s.month\nORDER BY s.month;`,
        note: 'Do marca obie grupy są aktywne podobnie, ok. 2 dni w miesiącu. Od kwietnia gracze mają ok. 14 dni. Grupy nie różniły się przed grą, więc tę zmianę wywołała gra.',
      },
      {
        kind: 'why',
        title: 'Paradoks Simpsona',
        text: 'Gdy grupy mają różny skład, wynik ogólny może wskazywać w przeciwną stronę niż wynik w każdej warstwie. Przykład: lek A wypada lepiej niż B w każdej grupie wieku, ale ogólnie gorzej, bo A dostawali głównie starsi pacjenci. Zanim porównasz dwie liczby ogólne, sprawdź, czy grupy mają podobny skład.',
      },
      {
        kind: 'pitfall',
        text: 'Warstwa musi być cechą sprzed zmiany (kanał, platforma, data instalacji). Podział według czegoś, na co zmiana wpłynęła (na przykład „aktywni w maju”), wprowadza nowy błąd zamiast go usuwać.',
      },
    ],
  },
  quiz: [
    {
      id: 'q17.4.1',
      kind: 'choice',
      prompt: 'Gracze mieli w czerwcu 0,57 paragonu na osobę, pozostali 0,42 (+36%). Marketing: „Gra zwiększa zakupy o 36%”. Co jest najważniejszym zastrzeżeniem?',
      options: [
        { text: 'Gracze sami wybrali grę. Mogli kupować częściej już wcześniej, więc trzeba porównać ich zakupy sprzed startu gry.', correct: true, why: 'To efekt selekcji: grupa wybrała się sama, nie została wylosowana.' },
        { text: '36% to za mało, żeby mówić o efekcie.', why: 'Problemem nie jest wielkość różnicy, tylko to, skąd się bierze.' },
        { text: 'Trzeba policzyć to samo za maj.', why: 'Inny miesiąc ma ten sam problem z wyborem grupy.' },
      ],
      explanation: 'Korelacja między funkcją a zachowaniem to punkt wyjścia, a nie dowód. Pierwsze pytanie brzmi: kto wybiera tę funkcję?',
    },
    {
      id: 'q17.4.2',
      kind: 'choice',
      prompt: 'Gracze: 0,81 paragonu na osobę w lutym–marcu, 0,94 w maju–czerwcu. Pozostali: 0,88 i 0,95. Ile wynosi różnica różnic?',
      options: [
        { text: '+0,06', correct: true, why: '(0,94 − 0,81) − (0,95 − 0,88) = 0,13 − 0,07 = 0,06. Z niezaokrąglonych danych wychodzi 0,05.' },
        { text: '+0,13', why: 'To zmiana samych graczy, bez grupy porównawczej.' },
        { text: '−0,01', why: 'To różnica między grupami po starcie gry (0,94 − 0,95).' },
      ],
      explanation: 'Zmiana pozostałych pokazuje, co działo się w tym czasie bez gry: sezon, ceny, pogoda. Odejmujesz ją od zmiany graczy.',
    },
    {
      id: 'q17.4.3',
      kind: 'choice',
      prompt: 'Na czym opiera się różnica różnic?',
      options: [
        { text: 'Na założeniu, że bez gry obie grupy zmieniałyby się tak samo (równoległe trendy).', correct: true, why: 'Dlatego warto pokazać kilka miesięcy przed zmianą i sprawdzić, czy grupy szły równo.' },
        { text: 'Na tym, że grupy były wylosowane.', why: 'Gdyby były, wystarczyłoby porównać wyniki po zmianie.' },
        { text: 'Na tym, że grupy mają tyle samo osób.', why: 'Liczność nie ma znaczenia dla tego założenia.' },
      ],
      explanation: 'Wykres obu grup miesiąc po miesiącu przed zmianą to najprostszy sposób sprawdzenia tego założenia.',
    },
    {
      id: 'q17.4.4',
      kind: 'choice',
      prompt: 'Android: 71,2% wraca w pierwszym tygodniu, iOS 78,8%. W Androidzie 28% użytkowników przyszło z kampanii (najsłabszy kanał), w iOS 17%. Co zrobić przed wnioskiem „Android ma gorszą aplikację”?',
      options: [
        { text: 'Porównać platformy w każdym kanale osobno albo przeliczyć wynik przy wspólnym składzie kanałów.', correct: true, why: 'Część różnicy wynika ze składu, a nie z platformy.' },
        { text: 'Usunąć użytkowników z kampanii z obu platform.', why: 'To możliwe, ale tracisz dane i nadal nie sprawdzasz pozostałych kanałów.' },
        { text: 'Nic, 7,6 punktu to duża różnica.', why: 'Duża różnica nie mówi, skąd się bierze.' },
      ],
      explanation: 'Różnica w składzie grup to najczęstsza przyczyna fałszywych wniosków z porównań. Paradoks Simpsona to jej skrajna wersja.',
    },
    {
      id: 'q17.4.5',
      kind: 'order',
      prompt: 'Ułóż kroki standaryzacji wyniku według kanału.',
      items: [
        'Policz wynik w każdej parze platforma–kanał.',
        'Policz udział każdego kanału w całości (wspólne wagi).',
        'Dla każdej platformy zsumuj wynik w kanale × waga kanału.',
        'Porównaj platformy na wynikach standaryzowanych.',
      ],
      explanation: 'Standaryzowany wynik odpowiada na pytanie: jaki byłby wynik platformy, gdyby miała taki skład kanałów jak całość?',
    },
    {
      id: 'q17.4.6',
      kind: 'choice',
      prompt: 'Szpital A ma wyższą śmiertelność niż szpital B. W każdej grupie ciężkości choroby A ma jednak niższą śmiertelność. Jak to możliwe?',
      options: [
        { text: 'A leczy dużo więcej ciężkich przypadków. Skład pacjentów zmienia wynik ogólny.', correct: true, why: 'Klasyczny paradoks Simpsona: ciężkie przypadki mają wysoką śmiertelność wszędzie.' },
        { text: 'To błąd w danych — taki wynik jest niemożliwy.', why: 'Jest możliwy, gdy grupy mają różny skład.' },
        { text: 'B leczy lepiej, a podział na grupy zaciemnia obraz.', why: 'W każdej porównywalnej grupie lepiej wypada A.' },
      ],
      explanation: 'Gdy wynik w warstwach i ogólny wskazują w różne strony, zwykle właściwe są warstwy, o ile warstwa to cecha sprzed leczenia lub zmiany.',
    },
  ],
  problems: [
    {
      id: 'p17.4.1',
      title: 'Gracze kupują więcej?',
      difficulty: 1,
      story: 'Marketing przygotowuje slajd o sukcesie gry „Potrząśnij truskawką”. Chce porównać zakupy graczy i pozostałych.',
      task: 'Weź użytkowników aplikacji zainstalowanych przed 1 lutego 2026. Gracz to osoba z co najmniej jedną grą w `shake_plays`. Zwróć `segment` (`gracze` albo `pozostali`), `users`, `receipts_per_user` i `amount_per_user` (paragony i suma kwot z kartą w czerwcu 2026 na osobę, osoby bez zakupów liczą się jako 0, 2 miejsca). Sortuj po `segment`.',
      hints: [
        'Flaga gracza: `EXISTS (SELECT 1 FROM shake_plays …)`.',
        'Zakupy z czerwca zsumuj po `customer_id` w osobnym CTE, potem `LEFT JOIN` i `COALESCE(…, 0)`.',
      ],
      solution: NAIVE,
      ordered: true,
      wrongSolutions: [
        NAIVE.replace('FROM u\nLEFT JOIN jun', 'FROM u\nJOIN jun'),
        NAIVE.replace("  WHERE a.installed_at < '2026-02-01'\n", ''),
      ],
      insight: {
        id: 'p17.4.1.insight',
        kind: 'choice',
        prompt: 'Gracze: 0,57 paragonu i 28,57 zł na osobę. Pozostali: 0,42 paragonu i 28,71 zł. Co napiszesz na slajdzie?',
        options: [
          { text: 'Gracze robią więcej zakupów, ale wydają tyle samo. Na podstawie samego porównania nie da się powiedzieć, czy to zasługa gry — trzeba porównać zmiany od czasu sprzed gry.', correct: true, why: 'Opisujesz to, co widać, i nie przypisujesz tego grze bez dowodu.' },
          { text: 'Gra zwiększa liczbę zakupów o 36%.', why: 'To wniosek przyczynowy z porównania grup, które same się wybrały.' },
          { text: 'Gra zmniejsza wydatki.', why: 'Różnica 14 groszy to szum.' },
        ],
        explanation: 'Liczba zakupów i kwota mogą iść w różne strony. Przy jednej liczbie na slajdzie łatwo pokazać tylko tę, która „wychodzi”.',
      },
    },
    {
      id: 'p17.4.2',
      title: 'Przed i po starcie gry',
      difficulty: 2,
      story: 'Analityczka proponuje porównać tych samych graczy przed startem gry i po nim. Te same osoby, więc efekt selekcji znika.',
      task: 'Dla graczy z poprzedniego zadania zwróć dwa wiersze: `period` (`przed` = luty–marzec 2026, `po` = maj–czerwiec 2026), `users`, `active_days` (średnia liczba dni z sesją na osobę w okresie) i `receipts` (średnia liczba paragonów z kartą na osobę w okresie), oba z 2 miejscami. Kolejność: `przed`, `po`.',
      hints: [
        'Okresy jako mała tabela: `(VALUES (1, \'przed\', DATE \'2026-02-01\', DATE \'2026-04-01\'), …)`.',
        '`CROSS JOIN` graczy z okresami daje wiersz na osobę i okres. Policz w nim dni i paragony podzapytaniami.',
        'Dni z sesją: `SELECT DISTINCT customer_id, started_at::date` — inaczej dzień z dwiema sesjami liczy się podwójnie.',
      ],
      solution: BEFORE_AFTER,
      ordered: true,
      wrongSolutions: [
        BEFORE_AFTER.replace('  SELECT DISTINCT customer_id, started_at::date AS d\n  FROM app_sessions', '  SELECT customer_id, started_at::date AS d\n  FROM app_sessions'),
        BEFORE_AFTER.replace('WHERE u.player\n', ''),
      ],
      insight: {
        id: 'p17.4.2.insight',
        kind: 'choice',
        prompt: 'Gracze: aktywne dni 3,97 → 28,71, paragony 0,81 → 0,94 (+16%). Czy gra zwiększyła zakupy o 16%?',
        options: [
          { text: 'Nie wiadomo: między lutym a czerwcem zmieniło się więcej niż gra (sezon, promocje). Potrzebna jest grupa porównawcza — pozostali w tych samych okresach.', correct: true, why: 'Porównanie przed i po usuwa selekcję, ale wprowadza zmiany w czasie.' },
          { text: 'Tak, bo to te same osoby.', why: 'Te same osoby żyją w innym czasie: maj i czerwiec mogą różnić się od lutego i marca.' },
          { text: 'Nie, bo aktywność wzrosła siedem razy, a zakupy tylko o 16%.', why: 'Te liczby mierzą co innego. Ich stosunek niczego nie dowodzi.' },
        ],
        explanation: 'Każda metoda bez losowania ma swoją słabość. Przed i po myli efekt z trendem, porównanie grup myli go z selekcją. Różnica różnic łączy obie metody.',
      },
    },
    {
      id: 'p17.4.3',
      title: 'Android czy kampania',
      difficulty: 3,
      story: 'Szefowa produktu widzi, że na Androidzie mniej osób wraca w pierwszym tygodniu, i chce zlecić przegląd aplikacji na Androida. Najpierw prosi o sprawdzenie, czy to nie efekt składu kanałów.',
      task: 'Weź użytkowników Androida i iOS zainstalowanych przed 3 czerwca 2026. „Wrócił” = sesja w dniach 1–7 od dnia instalacji. Dla każdej platformy zwróć `platform`, `users`, `campaign_pct` (odsetek z kanału `kampania`, 1 miejsce), `raw_week1_pct` (odsetek wracających, 1 miejsce) i `adjusted_week1_pct` (odsetek standaryzowany: suma po kanałach odsetka w kanale tej platformy × udział kanału wśród użytkowników obu platform, 1 miejsce). Sortuj po `platform`.',
      hints: [
        'Flaga na osobę jak w lekcji 16.3: `BOOL_OR(a.d - u.d0 BETWEEN 1 AND 7)`.',
        'CTE `cell`: odsetek w każdej parze platforma–kanał. CTE `mix`: udział kanału we wszystkich osobach obu platform.',
        'Wynik standaryzowany: `SUM(rate * weight)` po kanałach platformy.',
      ],
      solution: ADJUSTED,
      ordered: true,
      wrongSolutions: [
        ADJUSTED.replace('ROUND(100.0 * SUM(c.rate * m.weight), 1) AS adjusted_week1_pct', 'ROUND(100.0 * AVG(c.rate), 1) AS adjusted_week1_pct'),
        ADJUSTED.replace('BETWEEN 1 AND 7', 'BETWEEN 0 AND 7'),
        ADJUSTED.replace("  WHERE installed_at < '2026-06-03'\n    AND platform", '  WHERE platform'),
      ],
      definition: {
        id: 'p17.4.3.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Jakie wagi kanałów stosujesz przy standaryzacji?',
        options: [
          { text: 'Wspólne dla obu platform: udział kanału wśród wszystkich użytkowników Androida i iOS razem.', correct: true, why: 'Obie platformy liczone są przy tym samym składzie, więc różnica składu znika.' },
          { text: 'Każda platforma swoje udziały kanałów.', why: 'Wtedy dostaniesz z powrotem zwykły wynik — razem z różnicą składu.' },
          { text: 'Równe wagi: po 25% na kanał.', why: 'To też wspólne wagi, ale nie odpowiadają żadnej prawdziwej populacji.' },
        ],
        explanation: 'Standaryzacja odpowiada na pytanie: jak wypadłyby platformy, gdyby miały identyczny skład kanałów.',
      },
      insight: {
        id: 'p17.4.3.insight',
        kind: 'choice',
        prompt: 'Zwykły wynik: Android 71,2%, iOS 78,8% (różnica 7,6 punktu). Standaryzowany: 73,4% i 78,0% (4,6 punktu). Co powiesz szefowej?',
        options: [
          { text: 'Około 40% różnicy wynika z tego, że kampania przyciągnęła więcej osób z Androidem. Zostaje ok. 4,6 punktu, głównie w kampanii (40,5% wobec 68,4%). Przegląd warto zacząć od tego, co widzą osoby z kampanii na Androidzie.', correct: true, why: 'Oddzielasz efekt składu od różnicy platform i wskazujesz, gdzie leży reszta.' },
          { text: 'Android nie ma żadnego problemu, to tylko skład.', why: 'Po standaryzacji nadal zostaje różnica.' },
          { text: 'Standaryzacja zmniejszyła różnicę, więc nie należy jej używać.', why: 'Zmniejszyła ją, bo usunęła efekt składu. Po to się ją robi.' },
        ],
        explanation: 'Na rozmowie dobrze jest powiedzieć: „zanim porównam platformy, sprawdzę ich skład”. To jedno zdanie odróżnia analityczkę od kogoś, kto tylko liczy.',
      },
    },
  ],
};
