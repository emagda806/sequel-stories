import type { Lesson } from '../types';

const FUNNEL_CTE = `per_customer AS (
  SELECT c.customer_id,
         COUNT(DISTINCT lc.card_id) AS cards,
         COUNT(r.receipt_id) AS receipts
  FROM customers AS c
  LEFT JOIN loyalty_cards AS lc ON lc.customer_id = c.customer_id
  LEFT JOIN receipts AS r ON r.card_id = lc.card_id
  GROUP BY c.customer_id
),
funnel AS (
  SELECT 1 AS step, 'zarejestrowani' AS stage, COUNT(*) AS customers FROM per_customer
  UNION ALL
  SELECT 2, 'z kartą', COUNT(*) FILTER (WHERE cards > 0) FROM per_customer
  UNION ALL
  SELECT 3, 'pierwszy zakup', COUNT(*) FILTER (WHERE receipts >= 1) FROM per_customer
  UNION ALL
  SELECT 4, 'drugi zakup', COUNT(*) FILTER (WHERE receipts >= 2) FROM per_customer
  UNION ALL
  SELECT 5, 'co najmniej 5 zakupów', COUNT(*) FILTER (WHERE receipts >= 5) FROM per_customer
)`;

const FUNNEL = `WITH ${FUNNEL_CTE}
SELECT step, stage, customers
FROM funnel
ORDER BY step;`;

const CONVERSION = `WITH ${FUNNEL_CTE}
SELECT step,
       stage,
       customers,
       ROUND(100.0 * customers / LAG(customers) OVER (ORDER BY step), 1) AS from_prev_pct,
       ROUND(100.0 * customers / FIRST_VALUE(customers) OVER (ORDER BY step), 1) AS from_start_pct
FROM funnel
ORDER BY step;`;

const SECOND_PURCHASE = `WITH o AS (
  SELECT lc.customer_id,
         r.issued_at::date AS day,
         ROW_NUMBER() OVER (PARTITION BY lc.customer_id ORDER BY r.issued_at) AS n
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
),
p AS (
  SELECT customer_id,
         MAX(day) FILTER (WHERE n = 2) - MAX(day) FILTER (WHERE n = 1) AS days_to_second
  FROM o
  WHERE n <= 2
  GROUP BY customer_id
  HAVING COUNT(*) = 2
)
SELECT COUNT(*) AS customers,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY days_to_second) AS median_days,
       ROUND(AVG(days_to_second), 1) AS avg_days
FROM p;`;

const VALUE_90 = `WITH f AS (
  SELECT lc.customer_id,
         MIN(r.issued_at) AS first_purchase
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  GROUP BY lc.customer_id
)
SELECT DATE_TRUNC('quarter', f.first_purchase)::date AS cohort,
       COUNT(DISTINCT f.customer_id) AS customers,
       ROUND(SUM(r.total_amount) / COUNT(DISTINCT f.customer_id), 2) AS revenue_per_customer,
       ROUND(COUNT(*)::numeric / COUNT(DISTINCT f.customer_id), 2) AS receipts_per_customer
FROM f
JOIN loyalty_cards AS lc ON lc.customer_id = f.customer_id
JOIN receipts AS r ON r.card_id = lc.card_id
                  AND r.issued_at < f.first_purchase + INTERVAL '90 days'
WHERE f.first_purchase >= '2025-04-01'
  AND f.first_purchase < '2026-04-01'
GROUP BY 1
ORDER BY cohort;`;

export const lesson124: Lesson = {
  id: '12.4',
  title: 'Lejek i wartość klienta',
  summary: 'Lejek od rejestracji do stałego klienta, konwersja między etapami, czas do drugiego zakupu, wartość klienta w pierwszych 90 dniach.',
  sprite: 'coin',
  card: {
    intro:
      '**Lejek** pokazuje, ile osób przechodzi przez kolejne etapy relacji ze sklepem: rejestracja → karta → pierwszy zakup → drugi zakup → stały klient. Każdy etap to podzbiór poprzedniego, więc liczba może tylko maleć. Najważniejsze jest **gdzie** ubywa najwięcej — tam jest największe pole do działania.\n\n**Wartość klienta** liczymy w ustalonym oknie od pierwszego zakupu (np. 90 dni), żeby porównać kohorty uczciwie. Wartość w całym okresie danych faworyzuje starszych klientów — mieli więcej czasu na zakupy.',
    blocks: [
      { kind: 'syntax', code: "-- etapy lejka z jednej tabeli „na klienta”\nSELECT 1 AS step, 'zarejestrowani' AS stage, COUNT(*) AS customers FROM per_customer\nUNION ALL\nSELECT 2, 'z kartą', COUNT(*) FILTER (WHERE cards > 0) FROM per_customer\n...\n-- konwersja\n100.0 * customers / LAG(customers)         OVER (ORDER BY step)  -- z poprzedniego etapu\n100.0 * customers / FIRST_VALUE(customers) OVER (ORDER BY step)  -- od początku\n\n-- okno od pierwszego zakupu\nAND r.issued_at < f.first_purchase + INTERVAL '90 days'" },
      {
        kind: 'example',
        title: 'Klienci bez karty i karty bez zakupów',
        sql: 'SELECT COUNT(*) FILTER (WHERE lc.card_id IS NULL) AS customers_without_card,\n       COUNT(lc.card_id) FILTER (WHERE NOT EXISTS (\n         SELECT 1 FROM receipts AS r WHERE r.card_id = lc.card_id)) AS cards_without_receipts\nFROM customers AS c\nLEFT JOIN loyalty_cards AS lc ON lc.customer_id = c.customer_id;',
        note: 'Dwie dziury w lejku: klienci zarejestrowani bez karty i karty, na które nikt nic nie kupił (wśród nich stare, zablokowane karty — dlatego lejek liczymy po klientach).',
      },
      {
        kind: 'why',
        title: 'Dlaczego `LEFT JOIN` w tabeli „na klienta”?',
        text: 'Lejek zaczyna się od **wszystkich** zarejestrowanych. Zwykły JOIN z kartami i paragonami wyrzuciłby osoby bez karty i bez zakupów — czyli właśnie tych, którzy odpadli z lejka. `COUNT(r.receipt_id)` liczy tylko dopasowane paragony, więc dla nich daje 0.',
      },
      {
        kind: 'why',
        title: 'Mediana czy średnia?',
        text: 'Czas do drugiego zakupu ma długi „ogon”: większość wraca w kilka tygodni, ale część po pół roku. Średnia ciągnie się za ogonem, mediana (`PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY …)`) mówi, jak zachowuje się typowy klient.',
      },
      {
        kind: 'pitfall',
        text: 'Lejek „na dziś” krzywdzi świeżych klientów: ktoś, kto dostał kartę tydzień temu, nie zdążył jeszcze kupić drugi raz. Przy porównaniach okresów licz lejek w kohortach i w stałym oknie czasu.',
      },
    ],
  },
  quiz: [
    {
      id: 'q12.4.1',
      kind: 'gap',
      prompt: 'Uzupełnij konwersję z poprzedniego etapu lejka i od jego początku.',
      template: 'SELECT step, customers,\n       ROUND(100.0 * customers / {{0}}(customers) OVER (ORDER BY step), 1) AS from_prev_pct,\n       ROUND(100.0 * customers / {{1}}(customers) OVER (ORDER BY step), 1) AS from_start_pct\nFROM funnel;',
      gaps: [
        { options: ['LAG', 'LEAD', 'MAX'], answer: 'LAG', why: { LEAD: 'LEAD to następny etap — wyszłoby ponad 100%.', MAX: 'MAX narastająco to zawsze pierwszy etap, czyli konwersja od początku.' } },
        { options: ['FIRST_VALUE', 'LAST_VALUE', 'LAG'], answer: 'FIRST_VALUE', why: { LAST_VALUE: 'Przy domyślnej ramce LAST_VALUE to bieżący wiersz — zawsze 100%.', LAG: 'To poprzedni etap, a nie pierwszy.' } },
      ],
      explanation: 'Konwersja etapowa wskazuje, gdzie jest dziura; konwersja od początku — jaki odsetek dochodzi do końca.',
    },
    {
      id: 'q12.4.2',
      kind: 'bug',
      prompt: 'Lejek pokazuje 414 zarejestrowanych, choć w `customers` jest 616 osób. Który fragment jest błędny?',
      fragments: [
        'SELECT c.customer_id,\n       COUNT(DISTINCT lc.card_id) AS cards,\n       COUNT(r.receipt_id) AS receipts\nFROM customers AS c\n',
        'LEFT JOIN loyalty_cards AS lc ON lc.customer_id = c.customer_id\n',
        'JOIN receipts AS r ON r.card_id = lc.card_id\nGROUP BY c.customer_id',
      ],
      bugIndex: 2,
      fixedSql: 'LEFT JOIN receipts AS r ON r.card_id = lc.card_id\nGROUP BY c.customer_id',
      fragmentWhy: { 0: '`COUNT(r.receipt_id)` dobrze liczy tylko dopasowane paragony.', 1: 'To złączenie jest już LEFT.' },
      explanation: 'Zwykły JOIN z paragonami zostawia tylko kupujących (414). Każde złączenie po LEFT JOIN też musi być LEFT, inaczej „cofa” poprzednie.',
    },
    {
      id: 'q12.4.3',
      kind: 'choice',
      prompt: 'Lejek: 616 → 542 (88,0%) → 414 (76,4%) → 376 (90,8%) → 295 (78,5%). Na którym przejściu ucieka najwięcej osób?',
      options: [
        { text: 'Karta → pierwszy zakup: 128 osób z kartą nigdy nic nie kupiło.', correct: true, why: 'Najniższa konwersja etapowa (76,4%) i największa liczba osób (128).' },
        { text: 'Rejestracja → karta.', why: 'Tu odpada 74 osoby (12%) — mniej niż na następnym etapie.' },
        { text: 'Drugi zakup → 5 zakupów.', why: 'Odpada 81 osób, ale część po prostu nie zdążyła zrobić 5 zakupów.' },
      ],
      explanation: 'Karta bez zakupu to klient, który już chciał — i nie przyszedł. Typowe działanie: kupon aktywacyjny na pierwszy zakup.',
    },
    {
      id: 'q12.4.4',
      kind: 'choice',
      prompt: 'Czas do drugiego zakupu: mediana 24 dni, średnia 49,4 dnia. Co to znaczy?',
      options: [
        { text: 'Typowy klient wraca po ok. 3 tygodniach, a średnią zawyża grupa wracająca po wielu miesiącach.', correct: true, why: 'Średnia dwa razy większa od mediany = długi prawy ogon.' },
        { text: 'Dane są błędne — mediana i średnia powinny być równe.', why: 'Są równe tylko przy rozkładzie symetrycznym.' },
        { text: 'Klient wraca średnio po 49 dniach, więc przypomnienie wysyłamy po 7 tygodniach.', why: 'Po 7 tygodniach większość klientów i tak już wróciła albo przepadła.' },
      ],
      explanation: 'Przy rozkładach czasu (do zakupu, do dostawy, do odejścia) raportuj medianę.',
    },
    {
      id: 'q12.4.5',
      kind: 'choice',
      prompt: 'Chcesz porównać wartość klientów z kohort II kw. 2025 i I kw. 2026. Które porównanie jest uczciwe?',
      options: [
        { text: 'Obrót każdego klienta w pierwszych 90 dniach od jego pierwszego zakupu.', correct: true, why: 'Każdy klient ma tyle samo czasu na zakupy.' },
        { text: 'Łączny obrót klienta od pierwszego zakupu do dziś.', why: 'Kohorta 2025 miała ponad rok, kohorta 2026 — kilka miesięcy.' },
        { text: 'Obrót klienta w I półroczu 2026.', why: 'Część klientów kohorty 2026 kupiła pierwszy raz w marcu — mieli mniej czasu.' },
      ],
      explanation: 'Wartość klienta porównuje się w stałym oknie od startu: 30, 90, 365 dni.',
    },
    {
      id: 'q12.4.6',
      kind: 'choice',
      prompt: 'Klientka zrobiła pierwszy zakup 2026-05-10. Czy włączyć ją do porównania obrotu w pierwszych 90 dniach (dane do 2026-06-30)?',
      options: [
        { text: 'Nie — jej 90 dni jeszcze nie minęło; wynik byłby zaniżony.', correct: true, why: 'Widzimy tylko 51 z 90 dni.' },
        { text: 'Tak — liczymy wszystko, co mamy.', why: 'Wtedy świeże kohorty zawsze wyglądają gorzej.' },
        { text: 'Tak, ale pomnożyć jej obrót przez 90/51.', why: 'Prosta ekstrapolacja zakłada równomierne zakupy — zwykle zawyża wynik pierwszych tygodni.' },
      ],
      explanation: 'Do porównania w oknie N dni bierz tylko klientów, którzy mieli pełne N dni obserwacji (tzw. kohorty dojrzałe).',
    },
  ],
  problems: [
    {
      id: 'p12.4.1',
      title: 'Lejek klienta',
      difficulty: 1,
      story: 'Szefowa CRM chce zobaczyć cały lejek: od rejestracji do stałego klienta.',
      task: 'Zwróć 5 wierszy z kolumnami `step`, `stage`, `customers`:\n\n1. `zarejestrowani` — wszyscy z tabeli `customers`,\n2. `z kartą` — mający co najmniej jedną kartę,\n3. `pierwszy zakup` — co najmniej 1 paragon z kartą,\n4. `drugi zakup` — co najmniej 2 paragony,\n5. `co najmniej 5 zakupów`.\n\nSortuj po `step`.',
      hints: ['CTE „na klienta”: `customers LEFT JOIN loyalty_cards LEFT JOIN receipts`, z liczbą kart (`COUNT(DISTINCT lc.card_id)`) i paragonów (`COUNT(r.receipt_id)`).', 'Każdy etap to `SELECT n, \'nazwa\', COUNT(*) FILTER (WHERE …) FROM per_customer`, połączone UNION ALL.'],
      solution: FUNNEL,
      ordered: true,
      wrongSolutions: [
        FUNNEL.replace('  LEFT JOIN receipts AS r ON r.card_id = lc.card_id', '  JOIN receipts AS r ON r.card_id = lc.card_id'),
        FUNNEL.replace('COUNT(r.receipt_id) AS receipts', 'COUNT(*) AS receipts'),
        FUNNEL.replace("COUNT(*) FILTER (WHERE cards > 0) FROM per_customer", 'COUNT(*) FROM loyalty_cards'),
      ],
    },
    {
      id: 'p12.4.2',
      title: 'Gdzie ucieka klient',
      difficulty: 2,
      story: 'Sama liczba osób na etapach nie wystarczy — szefowa CRM chce wiedzieć, na którym przejściu tracimy najwięcej.',
      task: 'Do lejka z poprzedniego zadania dodaj `from_prev_pct` (procent poprzedniego etapu, 1 miejsce; NULL dla pierwszego) i `from_start_pct` (procent pierwszego etapu, 1 miejsce). Kolumny: `step`, `stage`, `customers`, `from_prev_pct`, `from_start_pct`.',
      hints: ['`LAG(customers) OVER (ORDER BY step)` i `FIRST_VALUE(customers) OVER (ORDER BY step)`.', 'Dziel przez `100.0`, bo `COUNT` zwraca liczby całkowite.'],
      solution: CONVERSION,
      ordered: true,
      wrongSolutions: [
        CONVERSION.replace('LAG(customers) OVER (ORDER BY step)', 'LEAD(customers) OVER (ORDER BY step)'),
        CONVERSION.replace(/ROUND\(100\.0 \* customers \/ FIRST_VALUE/, 'ROUND(100 * customers / FIRST_VALUE'),
      ],
      insight: {
        id: 'p12.4.2.insight',
        kind: 'choice',
        prompt: 'Konwersja etapowa: 88,0% → 76,4% → 90,8% → 78,5%. Od rejestracji do 5 zakupów dochodzi 47,9%. Jaką akcję zaproponujesz najpierw?',
        options: [
          { text: 'Kupon na pierwszy zakup dla 128 osób z kartą, które nic nie kupiły.', correct: true, why: 'Najsłabsze przejście, a ci ludzie już zadeklarowali zainteresowanie, biorąc kartę.' },
          { text: 'Kampanię zachęcającą do rejestracji.', why: 'Więcej rejestracji wleje ludzi do lejka, który najbardziej cieknie na następnym etapie.' },
          { text: 'Program dla klientów z 5+ zakupami.', why: 'To już najlepsi klienci; lejek pokazuje problem gdzie indziej.' },
        ],
        explanation: 'Zanim wlejesz więcej do lejka, załataj największą dziurę. Uwaga: część kart bez zakupu to karty wydane w czerwcu — przy kampanii odfiltruj najświeższe.',
      },
    },
    {
      id: 'p12.4.3',
      title: 'Kiedy klient wraca',
      difficulty: 2,
      story: 'Marketing chce wysyłać przypomnienie, zanim nowy klient zapomni o sklepie. Potrzebują wiedzieć, po ilu dniach zwykle wraca.',
      task: 'Dla klientów z co najmniej dwoma zakupami policz liczbę dni między pierwszym a drugim zakupem (daty bez godzin). Zwróć jeden wiersz: `customers`, `median_days` (mediana) i `avg_days` (średnia, 1 miejsce).',
      hints: ['`ROW_NUMBER() OVER (PARTITION BY lc.customer_id ORDER BY r.issued_at)` numeruje zakupy klienta.', '`MAX(day) FILTER (WHERE n = 2) - MAX(day) FILTER (WHERE n = 1)` w grupie klienta; `HAVING COUNT(*) = 2` po `WHERE n <= 2`.', 'Mediana: `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY days_to_second)`.'],
      solution: SECOND_PURCHASE,
      ordered: false,
      wrongSolutions: [
        SECOND_PURCHASE.replace('PARTITION BY lc.customer_id', 'PARTITION BY r.card_id'),
        SECOND_PURCHASE.replace('  HAVING COUNT(*) = 2\n', ''),
      ],
      insight: {
        id: 'p12.4.3.insight',
        kind: 'choice',
        prompt: 'Mediana: 24 dni, średnia: 49,4 dnia. Kiedy wysłać przypomnienie nowemu klientowi, który jeszcze nie wrócił?',
        options: [
          { text: 'Około 3–4 tygodnie po pierwszym zakupie — wtedy typowy klient i tak by wrócił, więc brak powrotu to sygnał.', correct: true, why: 'Mediana wyznacza moment, w którym połowa już wróciła.' },
          { text: 'Po 7 tygodniach — zgodnie ze średnią.', why: 'Średnią zawyżają powroty po wielu miesiącach; po 7 tygodniach przypomnienie przyjdzie za późno.' },
          { text: 'Następnego dnia po pierwszym zakupie.', why: 'Za wcześnie: większość klientów i tak wraca po kilku tygodniach.' },
        ],
        explanation: 'Mediana czasu powrotu to też dobra podpowiedź dla progu „aktywny” z lekcji 12.3: 30 dni pasuje do rytmu zakupów.',
      },
    },
    {
      id: 'p12.4.4',
      title: 'Ile wart jest nowy klient',
      difficulty: 3,
      story: 'Dział marketingu planuje budżet na pozyskanie klientów i pyta, ile przynosi nowy klient w pierwszych 90 dniach — i czy nowsze kohorty są lepsze.',
      task: 'Dla klientów z pierwszym zakupem od 2025-04-01 do 2026-03-31 (pełne 90 dni obserwacji, bez kohorty uciętej z lewej) policz obrót i paragony w ciągu 90 dni od pierwszego zakupu (`issued_at < pierwszy zakup + 90 dni`, licząc od jego godziny). Zwróć `cohort` (kwartał pierwszego zakupu), `customers`, `revenue_per_customer` i `receipts_per_customer` (oba 2 miejsca). Sortuj po `cohort`.',
      hints: ['CTE: klient i `MIN(r.issued_at) AS first_purchase`.', "Złącz z powrotem: klient → `loyalty_cards` → `receipts` z warunkiem `r.issued_at < f.first_purchase + INTERVAL '90 days'`.", 'Na klienta: `SUM(...) / COUNT(DISTINCT f.customer_id)`; przy paragonach rzutuj `COUNT(*)::numeric`.'],
      solution: VALUE_90,
      ordered: true,
      wrongSolutions: [
        VALUE_90.replace("                  AND r.issued_at < f.first_purchase + INTERVAL '90 days'\n", ''),
        VALUE_90.replace("WHERE f.first_purchase >= '2025-04-01'\n  AND f.first_purchase < '2026-04-01'", "WHERE f.first_purchase >= '2025-04-01'"),
        VALUE_90.replace('COUNT(*)::numeric', 'COUNT(*)'),
      ],
      insight: {
        id: 'p12.4.4.insight',
        kind: 'choice',
        prompt: 'Obrót na klienta w 90 dniach: 148,35 → 173,34 → 163,73 → 181,38 zł, przy 3,00 → 3,52 paragonu. Co powiesz marketingowi?',
        options: [
          { text: 'Nowy klient przynosi ok. 150–180 zł w 90 dni, a nowsze kohorty kupują częściej. Koszt pozyskania jednej osoby musi być wyraźnie niższy, bo to obrót, nie zysk.', correct: true, why: 'Rząd wielkości, kierunek i najważniejsze zastrzeżenie: marża to tylko część obrotu.' },
          { text: 'Pozyskanie klienta może kosztować do 180 zł.', why: 'To obrót — po odjęciu kosztu towaru zysk jest wielokrotnie mniejszy.' },
          { text: 'Kohorta I kw. 2026 jest najlepsza, więc trzeba powtórzyć kampanię z tego kwartału.', why: '25 osób to za mało, by uznać różnicę za trwałą, a o kampanii dane nic nie mówią.' },
        ],
        explanation: 'Wartość klienta (CLV) w pełnej postaci to przyszły **zysk** z klienta. Obrót w stałym oknie to jej najprostszy, uczciwy zamiennik w SQL.',
      },
    },
  ],
};
