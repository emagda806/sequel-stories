import type { Lesson } from '../types';

const PRIZES = `SELECT prize,
       COUNT(*) AS plays,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct,
       SUM(prize_points) AS points
FROM shake_plays
GROUP BY prize
ORDER BY plays DESC;`;

const COUPON_RATE = `SELECT o.discount_pct,
       COUNT(*) AS activations,
       COUNT(a.redeemed_receipt_id) AS redeemed,
       ROUND(100.0 * COUNT(a.redeemed_receipt_id) / COUNT(*), 1) AS redeem_pct
FROM coupon_activations AS a
JOIN coupon_offers AS o USING (offer_id)
GROUP BY o.discount_pct
ORDER BY o.discount_pct;`;

const MAU = `WITH m AS (
  SELECT DATE_TRUNC('month', started_at)::date AS month,
         COUNT(DISTINCT customer_id) AS mau
  FROM app_sessions
  GROUP BY 1
)
SELECT month,
       mau,
       ROUND(100.0 * (mau - LAG(mau) OVER (ORDER BY month)) / LAG(mau) OVER (ORDER BY month), 1) AS mom_pct
FROM m
ORDER BY month;`;

const VOUCHERS = `SELECT CASE
         WHEN v.redeemed_receipt_id IS NULL AND v.valid_until >= DATE '2026-06-30' THEN 'ważny'
         WHEN v.redeemed_receipt_id IS NULL THEN 'przepadł'
         WHEN r.issued_at::date <= v.valid_until THEN 'zrealizowany'
         ELSE 'zrealizowany po terminie'
       END AS status,
       COUNT(*) AS vouchers,
       SUM(v.value) AS value
FROM vouchers AS v
LEFT JOIN receipts AS r ON r.receipt_id = v.redeemed_receipt_id
GROUP BY 1
ORDER BY vouchers DESC;`;

const PLAYERS = `WITH june AS (
  SELECT customer_id, COUNT(DISTINCT started_at::date) AS active_days
  FROM app_sessions
  WHERE started_at >= '2026-06-01'
  GROUP BY customer_id
),
players AS (
  SELECT DISTINCT customer_id
  FROM shake_plays
  WHERE played_at >= '2026-06-01'
)
SELECT CASE WHEN p.customer_id IS NULL THEN 'nie gra' ELSE 'gra' END AS segment,
       COUNT(*) AS users,
       ROUND(AVG(j.active_days), 1) AS avg_active_days
FROM june AS j
LEFT JOIN players AS p USING (customer_id)
GROUP BY 1
ORDER BY 1;`;

const D7 = `WITH u AS (
  SELECT customer_id, channel, installed_at::date AS d0
  FROM app_users
  WHERE installed_at < '2026-06-23'
),
act AS (
  SELECT DISTINCT customer_id, started_at::date AS d
  FROM app_sessions
)
SELECT u.channel,
       COUNT(*) AS users,
       COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM act AS a
         WHERE a.customer_id = u.customer_id AND a.d BETWEEN u.d0 + 1 AND u.d0 + 7)) AS retained,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM act AS a
         WHERE a.customer_id = u.customer_id AND a.d BETWEEN u.d0 + 1 AND u.d0 + 7)) / COUNT(*), 1) AS d7_pct
FROM u
GROUP BY u.channel
ORDER BY d7_pct DESC;`;

export const lesson184: Lesson = {
  id: '18.4',
  title: 'Screen techniczny: zestaw C',
  summary: 'Zaangażowanie i lojalność: nagrody w grze, realizacja kuponów, MAU, bony za punkty, gracze i retencja D7 — 6 zadań na 60 minut.',
  sprite: 'card',
  timeLimitMin: 60,
  card: {
    intro:
      'Banan: „Ostatni zestaw jest jak w aplikacjach społecznościowych i muzycznych: zaangażowanie, nawyki, retencja. U nas zamiast piosenek jest gra, zamiast subskrypcji — kupony i bony.”',
    blocks: [
      {
        kind: 'text',
        text: 'Gra „Potrząśnij truskawką” działa od 1 kwietnia 2026: raz dziennie klient potrząsa telefonem i dostaje nagrodę (`nic`, `punkty` albo `kupon`). Kupony aktywuje się w aplikacji, a realizuje przy kasie — wtedy `redeemed_receipt_id` wskazuje paragon. Bony powstają z wymiany punktów z karty (`points_transactions` typu REDEEM) i są ważne 30 dni.',
      },
      {
        kind: 'example',
        title: 'Lejek kuponu',
        sql: 'SELECT COUNT(*) AS activations,\n       COUNT(redeemed_receipt_id) AS redeemed,\n       ROUND(100.0 * COUNT(redeemed_receipt_id) / COUNT(*), 1) AS redeem_pct\nFROM coupon_activations;',
        note: 'Aktywacja to deklaracja, realizacja to zakup. Między nimi zwykle znika większość.',
      },
      {
        kind: 'example',
        title: 'Bon i jego paragon',
        sql: "SELECT v.voucher_id, v.value, v.issued_at, v.valid_until, r.issued_at AS used_at\nFROM vouchers AS v\nLEFT JOIN receipts AS r ON r.receipt_id = v.redeemed_receipt_id\nORDER BY v.voucher_id\nLIMIT 8;",
        note: 'LEFT JOIN — bo niewykorzystany bon też jest bonem.',
      },
      {
        kind: 'why',
        title: 'Retencja: licznik, mianownik, okno',
        text: 'D7 w tej rundzie: odsetek użytkowników z sesją w dniach 1–7 po dniu instalacji. Do mianownika wchodzą tylko ci, którzy mieli pełne 7 dni (instalacja przed 23 czerwca). Dzień instalacji się nie liczy — każdy ma wtedy sesję.',
      },
      {
        kind: 'pitfall',
        text: 'Wzrost m/m o 77% w marcu to nie sukces produktu, tylko kampania. Przy każdej metryce wzrostu zapytaj, co jeszcze zmieniło się w tym miesiącu.',
      },
    ],
  },
  quiz: [
    {
      id: 'q18.4.1',
      kind: 'choice',
      prompt: 'Retencja D7 liczona z dniem instalacji włącznie wyszła prawie 100%. Dlaczego?',
      options: [
        { text: 'W dniu instalacji każdy ma sesję, więc okno musi zaczynać się od dnia 1.', correct: true, why: 'Pierwsza sesja to sama instalacja, a nie powrót.' },
        { text: 'Bo aplikacja ma świetną retencję.', why: 'To błąd definicji, a nie wynik.' },
        { text: 'Bo zdublowane sesje.', why: 'Duplikaty nie tworzą sesji w dniu, w którym ich nie było.' },
      ],
      explanation: 'Dobrze zdefiniowana retencja: kohorta, okno (dni 1–7), tylko pełne okna w mianowniku.',
    },
    {
      id: 'q18.4.2',
      kind: 'gap',
      prompt: 'Uzupełnij zmianę miesiąc do miesiąca.',
      template: 'ROUND(100.0 * (mau - {{0}}(mau) OVER (ORDER BY {{1}})) / LAG(mau) OVER (ORDER BY month), 1)',
      gaps: [
        { options: ['LAG', 'LEAD'], answer: 'LAG', why: { LEAD: 'LEAD bierze następny miesiąc, a zmiana m/m porównuje z poprzednim.' } },
        { options: ['month', 'mau'], answer: 'month', why: { mau: 'Sortowanie po MAU pomieszałoby kolejność miesięcy.' } },
      ],
      explanation: 'Pierwszy miesiąc nie ma poprzednika — zmiana wychodzi NULL i tak ma zostać.',
    },
    {
      id: 'q18.4.3',
      kind: 'choice',
      prompt: 'Bon wystawiony 1 maja, ważny do 31 maja, przyjęty na paragonie z 3 czerwca. Jaki ma status w zadaniu o bonach?',
      options: [
        { text: '`zrealizowany po terminie` — to błąd kasy, który trzeba pokazać osobno.', correct: true, why: 'Data paragonu jest późniejsza niż `valid_until`.' },
        { text: '`zrealizowany`', why: 'Wtedy błąd kasy zniknąłby w statystyce.' },
        { text: '`przepadł`', why: 'Bon został użyty — ma paragon.' },
      ],
      explanation: 'W CASE kolejność warunków ma znaczenie: najpierw przypadki bez paragonu, potem z paragonem w terminie, na końcu reszta.',
    },
    {
      id: 'q18.4.4',
      kind: 'bug',
      prompt: 'Zapytanie miało pokazać odsetek realizacji kuponów według rabatu. Wychodzi 100% wszędzie. Gdzie błąd?',
      fragments: ['SELECT o.discount_pct,', '\n       ROUND(100.0 * COUNT(*) / COUNT(*), 1) AS redeem_pct', '\nFROM coupon_activations AS a\nJOIN coupon_offers AS o USING (offer_id)', '\nGROUP BY o.discount_pct;'],
      bugIndex: 1,
      fixedSql: 'SELECT o.discount_pct,\n       ROUND(100.0 * COUNT(a.redeemed_receipt_id) / COUNT(*), 1) AS redeem_pct\nFROM coupon_activations AS a\nJOIN coupon_offers AS o USING (offer_id)\nGROUP BY o.discount_pct;',
      fragmentWhy: { 0: 'Grupowanie po rabacie jest dobre.', 2: 'Złączenie jest poprawne.', 3: 'Grupowanie jest poprawne.' },
      explanation: 'Licznik musi liczyć tylko zrealizowane: `COUNT(redeemed_receipt_id)` pomija NULL-e.',
    },
    {
      id: 'q18.4.5',
      kind: 'choice',
      prompt: 'Dlaczego w zadaniu o graczach liczymy **dni** aktywności (`COUNT(DISTINCT started_at::date)`), a nie sesje?',
      options: [
        { text: 'Gra jest raz dziennie — liczba sesji zawyżyłaby aktywność osób, które otwierają aplikację kilka razy dziennie, i duplikaty.', correct: true, why: 'Dni aktywności to porównywalna miara nawyku.' },
        { text: 'Bo sesje nie mają daty.', why: '`started_at` ma datę i godzinę.' },
        { text: 'Bez powodu, to to samo.', why: 'Sesji jest więcej niż dni.' },
      ],
      explanation: 'Dobór jednostki (osoba, dzień, sesja) to połowa pracy przy metrykach zaangażowania.',
    },
    {
      id: 'q18.4.6',
      kind: 'choice',
      prompt: 'Udział nagród w grze: `nic` 52,7%, `punkty` 37,3%, `kupon` 10%. Jak policzysz udział w jednym zapytaniu?',
      options: [
        { text: '`100.0 * COUNT(*) / SUM(COUNT(*)) OVER ()` przy `GROUP BY prize`.', correct: true, why: 'Funkcja okna nad agregatem daje sumę wszystkich grup.' },
        { text: '`100.0 * COUNT(*) / COUNT(*)`', why: 'Daje 100% w każdej grupie.' },
        { text: 'Dwa zapytania i dzielenie w Excelu.', why: 'Na rozmowie oczekuje się jednego zapytania.' },
      ],
      explanation: '`SUM(COUNT(*)) OVER ()` to jeden z najprzydatniejszych trików na testach.',
    },
  ],
  problems: [
    {
      id: 'p18.4.1',
      title: 'Nagrody w grze',
      difficulty: 1,
      story: 'Dział lojalności chce sprawdzić, czy losowanie nagród działa zgodnie z założeniami (ok. 50% „nic”).',
      task: 'Dla każdej nagrody (`prize`) zwróć `plays`, `share_pct` (udział w %, 1 miejsce) i `points` (suma `prize_points`). Sortuj malejąco po `plays`.',
      hints: ['`SUM(COUNT(*)) OVER ()` jako mianownik.'],
      solution: PRIZES,
      ordered: true,
      wrongSolutions: [PRIZES.replace('SUM(COUNT(*)) OVER ()', 'COUNT(*)'), PRIZES.replace('SUM(prize_points) AS points', 'COUNT(prize_points) AS points')],
    },
    {
      id: 'p18.4.2',
      title: 'Czy większy rabat działa',
      difficulty: 1,
      story: 'Marketing chce dawać tylko kupony -40%, „bo działają najlepiej”. Sprawdź to.',
      task: 'Dla każdej wysokości rabatu (`discount_pct`) zwróć `activations`, `redeemed` (aktywacje zrealizowane na paragonie) i `redeem_pct` (1 miejsce). Sortuj rosnąco po rabacie.',
      hints: ['Rabat jest w `coupon_offers`.', 'Zrealizowane: `COUNT(a.redeemed_receipt_id)`.'],
      solution: COUPON_RATE,
      ordered: true,
      wrongSolutions: [COUPON_RATE.replace('COUNT(a.redeemed_receipt_id) AS redeemed', 'COUNT(*) AS redeemed'), COUPON_RATE.replace('ROUND(100.0 * COUNT(a.redeemed_receipt_id) / COUNT(*), 1)', 'ROUND(100 * COUNT(a.redeemed_receipt_id) / COUNT(*), 1)')],
    },
    {
      id: 'p18.4.3',
      title: 'MAU i wzrost',
      difficulty: 2,
      story: 'Raport miesięczny aplikacji: ilu było aktywnych użytkowników i jak to się zmieniało.',
      task: 'Dla każdego miesiąca zwróć `month` (date), `mau` (liczba różnych aktywnych użytkowników) i `mom_pct` — zmianę MAU do poprzedniego miesiąca w % (1 miejsce). Sortuj po miesiącu.',
      hints: ['MAU w CTE: `COUNT(DISTINCT customer_id)`.', '`LAG(mau) OVER (ORDER BY month)`'],
      solution: MAU,
      ordered: true,
      wrongSolutions: [MAU.replace('COUNT(DISTINCT customer_id)', 'COUNT(*)'), MAU.replaceAll('LAG(mau)', 'LEAD(mau)')],
    },
    {
      id: 'p18.4.4',
      title: 'Losy bonów',
      difficulty: 2,
      story: 'Księgowość pyta, ile bonów za punkty przepadło, a ile przyjęto po terminie — to drugie to błąd kas.',
      task: "Nadaj każdemu bonowi status: `ważny` (niewykorzystany, `valid_until` nie wcześniej niż 30.06.2026), `przepadł` (niewykorzystany, termin minął), `zrealizowany` (paragon nie później niż `valid_until`), `zrealizowany po terminie`. Zwróć `status`, `vouchers` i `value` (suma wartości). Sortuj malejąco po liczbie.",
      hints: ['LEFT JOIN `receipts` po `redeemed_receipt_id`.', 'CASE: najpierw przypadki bez paragonu, potem porównanie `r.issued_at::date <= v.valid_until`.'],
      solution: VOUCHERS,
      ordered: true,
      wrongSolutions: [
        VOUCHERS.replace('LEFT JOIN receipts', 'JOIN receipts'),
        VOUCHERS.replace("         WHEN r.issued_at::date <= v.valid_until THEN 'zrealizowany'\n         ELSE 'zrealizowany po terminie'", "         ELSE 'zrealizowany'"),
      ],
    },
    {
      id: 'p18.4.5',
      title: 'Gracze a reszta',
      difficulty: 2,
      story: 'Zespół gry chce pokazać zarządowi, że gracze są aktywniejsi. Przygotuj porównanie dla czerwca.',
      task: 'Weź użytkowników aktywnych w czerwcu 2026. Podziel ich na `gra` (co najmniej jedna gra w czerwcu) i `nie gra`. Zwróć `segment`, `users` i `avg_active_days` (średnia liczba dni z sesją w czerwcu, 1 miejsce). Sortuj po segmencie.',
      hints: ['CTE `june`: dni aktywności na klienta. CTE `players`: gracze z czerwca.', '`LEFT JOIN players` i CASE na NULL.'],
      solution: PLAYERS,
      ordered: true,
      wrongSolutions: [
        PLAYERS.replace('COUNT(DISTINCT started_at::date) AS active_days', 'COUNT(*) AS active_days'),
        PLAYERS.replace("  FROM shake_plays\n  WHERE played_at >= '2026-06-01'", '  FROM shake_plays'),
      ],
      insight: {
        id: 'p18.4.5.insight',
        kind: 'choice',
        prompt: 'Gracze mają ok. 14,5 aktywnego dnia, pozostali ok. 2,5. Czy to dowód, że gra zwiększa aktywność?',
        options: [
          { text: 'Nie — grają głównie ci, którzy i tak często otwierają aplikację. Trzeba testu A/B albo porównania tych samych osób przed i po starcie gry.', correct: true, why: 'Efekt selekcji: grupy wybrały się same.' },
          { text: 'Tak, różnica jest sześciokrotna.', why: 'Wielkość różnicy nie mówi nic o przyczynie.' },
          { text: 'Nie, bo grupy mają różną liczebność.', why: 'Różna liczebność nie jest tu problemem.' },
        ],
        explanation: 'Gra codziennie dokłada dzień aktywności (żeby zagrać, trzeba otworzyć aplikację), więc część różnicy jest wręcz wbudowana w definicję.',
      },
    },
    {
      id: 'p18.4.6',
      title: 'Retencja D7 według kanału',
      difficulty: 3,
      story: 'Kampania w marcu przyniosła najwięcej instalacji. Dyrektorka marketingu chce ją powtórzyć. Banan prosi, żebyś najpierw sprawdziła jakość tych użytkowników.',
      task: 'Dla użytkowników zainstalowanych przed 23 czerwca 2026 policz według kanału: `users`, `retained` (z sesją w dniach 1–7 po **dniu** instalacji) i `d7_pct` (1 miejsce). Sortuj malejąco po `d7_pct`.',
      hints: ['Dzień instalacji: `installed_at::date AS d0`. Okno: `BETWEEN d0 + 1 AND d0 + 7`.', 'Dni aktywności klienta w CTE z `DISTINCT`, potem `EXISTS` w `COUNT(*) FILTER (WHERE …)`.'],
      solution: D7,
      ordered: true,
      wrongSolutions: [
        D7.replaceAll('BETWEEN u.d0 + 1 AND u.d0 + 7', 'BETWEEN u.d0 AND u.d0 + 7'),
        D7.replace("  WHERE installed_at < '2026-06-23'\n", ''),
      ],
      definition: {
        id: 'p18.4.6.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Kogo liczysz w mianowniku retencji D7?',
        options: [
          { text: 'Użytkowników, którzy mieli pełne 7 dni od instalacji (instalacja przed 23 czerwca).', correct: true, why: 'Świeże instalacje nie zdążyły wrócić — zaniżyłyby wynik.' },
          { text: 'Wszystkich użytkowników aplikacji.', why: 'Instalacje z ostatniego tygodnia nie miały szansy na powrót.' },
          { text: 'Tylko tych, którzy wrócili.', why: 'Wtedy retencja zawsze wynosi 100%.' },
        ],
        explanation: 'Retencja kohorty wymaga pełnego okna obserwacji dla każdej osoby w mianowniku.',
      },
      insight: {
        id: 'p18.4.6.insight',
        kind: 'choice',
        prompt: 'Kampania ma ok. 49% D7, pozostałe kanały ok. 78–83%. Co rekomendujesz?',
        options: [
          { text: 'Nie powtarzać kampanii w tej formie: przyciąga osoby, które rzadko wracają. Porównać koszt pozyskania aktywnego użytkownika, a nie instalacji.', correct: true, why: 'Liczy się koszt użytkownika, który zostaje.' },
          { text: 'Powtórzyć — dała najwięcej instalacji.', why: 'Instalacje bez powrotów nie budują przychodu.' },
          { text: 'Wyłączyć polecenia, bo są drogie.', why: 'Polecenia mają jedną z najlepszych retencji.' },
        ],
        explanation: 'Metryka wejścia (instalacje) i metryka jakości (retencja) muszą iść razem — inaczej optymalizuje się pod niewłaściwy cel.',
      },
    },
  ],
};
