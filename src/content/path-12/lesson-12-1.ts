import type { Lesson } from '../types';

/** Paragony klientów: karta → klient. Jeden klient może mieć dwie karty (stara zablokowana i nowa). */
export const CUSTOMER_RECEIPTS = `SELECT lc.customer_id,
         r.receipt_id,
         r.issued_at,
         r.total_amount
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id`;

const FIRST_PURCHASE = `SELECT lc.customer_id,
       MIN(r.issued_at)::date AS first_purchase,
       DATE_TRUNC('quarter', MIN(r.issued_at))::date AS cohort,
       COUNT(*) AS receipts
FROM receipts AS r
JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
GROUP BY lc.customer_id
ORDER BY lc.customer_id;`;

const COHORT_SIZES = `WITH f AS (
  SELECT lc.customer_id,
         DATE_TRUNC('quarter', MIN(r.issued_at))::date AS cohort
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  GROUP BY lc.customer_id
)
SELECT cohort,
       COUNT(*) AS new_customers
FROM f
GROUP BY cohort
ORDER BY cohort;`;

const RETENTION = `WITH c AS (
  ${CUSTOMER_RECEIPTS}
),
f AS (
  SELECT customer_id,
         DATE_TRUNC('quarter', MIN(issued_at))::date AS cohort
  FROM c
  GROUP BY customer_id
),
a AS (
  SELECT DISTINCT customer_id,
         DATE_TRUNC('quarter', issued_at)::date AS quarter
  FROM c
),
t AS (
  SELECT f.cohort,
         ((EXTRACT(YEAR FROM a.quarter) - EXTRACT(YEAR FROM f.cohort)) * 4
           + EXTRACT(QUARTER FROM a.quarter) - EXTRACT(QUARTER FROM f.cohort))::int AS quarter_offset,
         COUNT(*) AS active_customers
  FROM f
  JOIN a ON a.customer_id = f.customer_id
  WHERE f.cohort >= '2025-04-01'
  GROUP BY 1, 2
)
SELECT cohort,
       quarter_offset,
       active_customers,
       ROUND(100.0 * active_customers
             / FIRST_VALUE(active_customers) OVER (PARTITION BY cohort ORDER BY quarter_offset), 1) AS retention_pct
FROM t
ORDER BY cohort, quarter_offset;`;

export const lesson121: Lesson = {
  id: '12.1',
  title: 'Kohorty i retencja',
  summary: 'Klient zamiast karty, pierwszy zakup, kohorty kwartalne, tabela retencji i jej pułapki.',
  sprite: 'heart',
  card: {
    intro:
      'Obrót mówi, **ile** sprzedajemy. Analiza klientów mówi, **kto** kupuje i czy **wraca**. Podstawowe narzędzie to **kohorta**: grupa klientów, którzy pierwszy raz kupili w tym samym okresie. Dla każdej kohorty liczymy, jaka część wróciła w kolejnych okresach — to **retencja**.\n\nW tej sieci klienta rozpoznajemy po karcie lojalnościowej: `receipts.card_id` → `loyalty_cards.customer_id`. Paragon bez karty to klient anonimowy. Uwaga: 18 klientów ma **dwie** karty (starą zablokowaną i nową), więc liczymy `customer_id`, nie `card_id`.',
    blocks: [
      { kind: 'syntax', code: "-- 1. kohorta: kwartał pierwszego zakupu klienta\nDATE_TRUNC('quarter', MIN(issued_at))::date AS cohort   -- GROUP BY customer_id\n\n-- 2. aktywność: w których kwartałach klient kupował\nSELECT DISTINCT customer_id, DATE_TRUNC('quarter', issued_at)::date AS quarter\n\n-- 3. numer kwartału od startu kohorty (0 = kwartał pierwszego zakupu)\n(rok_q - rok_c) * 4 + kwartał_q - kwartał_c AS quarter_offset\n\n-- 4. retencja = aktywni w kwartale k / wielkość kohorty (aktywni w kwartale 0)" },
      {
        kind: 'example',
        title: 'Karta czy klient?',
        sql: 'SELECT COUNT(DISTINCT r.card_id) AS cards,\n       COUNT(DISTINCT lc.customer_id) AS customers\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id;',
        note: '422 karty, ale 414 klientów: 8 osób kupowało na dwóch kartach. Licząc karty, policzyłabyś ich podwójnie.',
      },
      {
        kind: 'table',
        headers: ['Kohorta', 'k = 0', 'k = 1', 'k = 2'],
        rows: [
          ['II kw. 2025', '53 (100%)', '41 (77,4%)', '38 (71,7%)'],
          ['III kw. 2025', '43 (100%)', '27 (62,8%)', '26 (60,5%)'],
          ['IV kw. 2025', '46 (100%)', '30 (65,2%)', '35 (76,1%)'],
        ],
      },
      {
        kind: 'why',
        title: 'Dlaczego `COUNT(DISTINCT …)` albo `SELECT DISTINCT`?',
        text: 'Klient kupuje kilka razy w kwartale. Retencja pyta, **czy** wrócił, a nie ile razy. Bez DISTINCT policzysz paragony i retencja przekroczy 100%.',
      },
      {
        kind: 'pitfall',
        text: 'Dane zaczynają się w styczniu 2025. Kto kupował od lat, w danych „pierwszy raz” kupi w I kwartale 2025. Kohorta I kw. 2025 to więc głównie **stali klienci**, a nie nowi — nie porównuj jej z pozostałymi (to tzw. ucięcie lewostronne).',
      },
      {
        kind: 'pitfall',
        text: 'Kohorty z końca danych mają mniej okresów do obserwacji. Kohorta II kw. 2026 ma tylko k = 0 — brak k = 1 nie oznacza, że klienci odeszli.',
      },
    ],
  },
  quiz: [
    {
      id: 'q12.1.1',
      kind: 'gap',
      prompt: 'Uzupełnij kohortę klienta: kwartał jego pierwszego zakupu.',
      template: "SELECT lc.customer_id,\n       DATE_TRUNC('quarter', {{0}}(r.issued_at))::date AS cohort\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id\nGROUP BY {{1}};",
      gaps: [
        { options: ['MIN', 'MAX', 'COUNT'], answer: 'MIN', why: { MAX: 'MAX to ostatni zakup, nie pierwszy.', COUNT: 'COUNT zwraca liczbę, nie datę.' } },
        { options: ['lc.customer_id', 'r.card_id', 'r.store_id'], answer: 'lc.customer_id', why: { 'r.card_id': 'Klient z dwiema kartami trafiłby do dwóch kohort.', 'r.store_id': 'Dostałabyś pierwszy zakup w sklepie, nie klienta.' } },
      ],
      explanation: 'Kohorta to cecha klienta: jedna wartość na `customer_id`, liczona z jego najwcześniejszego paragonu.',
    },
    {
      id: 'q12.1.2',
      kind: 'choice',
      prompt: 'Kohorta II kw. 2025 liczy 53 klientów. W III kw. 2025 kupiło 41 z nich. Ile wynosi retencja w k = 1?',
      options: [
        { text: '77,4%', correct: true, why: '41 / 53 = 0,774.' },
        { text: '22,6%', why: 'To odsetek tych, którzy **nie** wrócili (churn).' },
        { text: '129,3%', why: 'Odwrócone dzielenie: 53 / 41.' },
      ],
      explanation: 'Retencja w kwartale k = aktywni z kohorty w kwartale k / wielkość kohorty.',
    },
    {
      id: 'q12.1.3',
      kind: 'bug',
      prompt: 'W tabeli retencji wychodzi 180%. Który fragment jest błędny?',
      fragments: [
        'SELECT f.cohort, a.quarter,\n       COUNT(*) AS active_customers\n',
        'FROM f\nJOIN (SELECT customer_id, DATE_TRUNC(\'quarter\', issued_at)::date AS quarter FROM c) AS a\n',
        '  ON a.customer_id = f.customer_id\nGROUP BY 1, 2;',
      ],
      bugIndex: 1,
      fixedSql: "JOIN (SELECT DISTINCT customer_id, DATE_TRUNC('quarter', issued_at)::date AS quarter FROM c) AS a",
      fragmentWhy: { 0: '`COUNT(*)` jest w porządku, jeśli `a` ma jeden wiersz na klienta i kwartał.', 2: 'Złączenie po kliencie jest właściwe.' },
      explanation: 'Bez DISTINCT `a` ma wiersz na każdy paragon i `COUNT(*)` liczy zakupy, nie klientów.',
    },
    {
      id: 'q12.1.4',
      kind: 'choice',
      prompt: 'Kohorta I kw. 2025 liczy 218 klientów, a kolejne kohorty 25–53. Co jest najbardziej prawdopodobną przyczyną?',
      options: [
        { text: 'Dane zaczynają się w styczniu 2025, więc stali klienci wyglądają na nowych.', correct: true, why: 'Pierwszy zakup **w danych** to nie pierwszy zakup **w ogóle**.' },
        { text: 'W I kwartale 2025 była świetna kampania pozyskania klientów.', why: 'Możliwe, ale najpierw wyklucz artefakt danych — kart wydano wtedy tylko kilkadziesiąt.' },
        { text: 'Błąd: kohorty powinny mieć równą wielkość.', why: 'Kohorty mają taką wielkość, ilu klientów zaczęło kupować w danym okresie.' },
      ],
      explanation: 'Zanim zinterpretujesz pierwszą kohortę, sprawdź, od kiedy masz dane. Bezpieczniej ją pominąć albo opisać osobno.',
    },
    {
      id: 'q12.1.5',
      kind: 'choice',
      prompt: 'Klient kupił pierwszy raz w listopadzie 2025 (kohorta IV kw. 2025), a potem w maju 2026. Jaki to `quarter_offset` dla maja 2026?',
      options: [
        { text: '2', correct: true, why: '(2026 − 2025) · 4 + 2 − 4 = 2.' },
        { text: '6', why: 'To różnica w miesiącach (listopad → maj), nie w kwartałach.' },
        { text: '−2', why: 'Pominięty rok: 2 − 4. Trzeba dodać (różnica lat) · 4.' },
      ],
      explanation: 'Numer kwartału od startu: `(rok_q − rok_c) · 4 + kwartał_q − kwartał_c`.',
    },
    {
      id: 'q12.1.6',
      kind: 'choice',
      prompt: 'Kohorta I kw. 2026 ma retencję 84% w k = 1, a kohorta III kw. 2025 — 62,8%. Kohorta I kw. 2026 liczy 25 klientów. Jak to ocenić?',
      options: [
        { text: 'Ostrożnie: przy 25 klientach jedna osoba to 4 p.p., więc różnica może być przypadkowa.', correct: true, why: 'Małe kohorty mają duże wahania; trzeba obserwować kilka kolejnych kwartałów.' },
        { text: 'Retencja wyraźnie się poprawiła — sukces programu lojalnościowego.', why: 'Wniosek zbyt mocny jak na 25 osób i jeden okres.' },
        { text: 'Kohort nie wolno porównywać między sobą.', why: 'Wolno i po to się je liczy — ale z uwagą na ich wielkość.' },
      ],
      explanation: 'Przy każdej retencji pokaż też wielkość kohorty. Procent bez liczności łatwo przeczytać za mocno.',
    },
  ],
  problems: [
    {
      id: 'p12.1.1',
      title: 'Kim są nasi klienci',
      difficulty: 1,
      story: 'Dział CRM zaczyna analizę klientów i potrzebuje tabeli bazowej: jeden wiersz na klienta.',
      task: 'Dla każdego klienta, który kupił z kartą, zwróć `customer_id`, `first_purchase` (data pierwszego zakupu, typ date), `cohort` (pierwszy dzień kwartału pierwszego zakupu, typ date) i `receipts` (liczba paragonów). Klienta zdefiniuj zgodnie z odpowiedzią na pytanie o definicję. Sortuj po `customer_id`.',
      hints: ['Złącz `receipts` z `loyalty_cards` po `card_id`.', "`DATE_TRUNC('quarter', MIN(r.issued_at))::date` daje pierwszy dzień kwartału."],
      solution: FIRST_PURCHASE,
      ordered: true,
      wrongSolutions: [
        FIRST_PURCHASE.replace('SELECT lc.customer_id,', 'SELECT r.card_id,').replace('GROUP BY lc.customer_id\nORDER BY lc.customer_id', 'GROUP BY r.card_id\nORDER BY r.card_id'),
        FIRST_PURCHASE.replace("DATE_TRUNC('quarter', MIN(r.issued_at))", "DATE_TRUNC('month', MIN(r.issued_at))"),
      ],
      definition: {
        id: 'p12.1.1.definition',
        kind: 'choice',
        prompt: 'Klientka zgubiła kartę; starą zablokowano, dostała nową. Kim jest „klient” w tej analizie?',
        options: [
          { text: 'Osoba: `loyalty_cards.customer_id` — obie karty to ten sam klient.', correct: true, why: 'Pytamy o zachowanie ludzi, a karta to tylko nośnik.' },
          { text: 'Karta: `receipts.card_id`.', why: 'Wtedy po wymianie karty klientka „odchodzi”, a ktoś „nowy” przychodzi — fałszywy churn i fałszywe pozyskanie.' },
          { text: 'Każdy paragon, także bez karty.', why: 'Paragonu bez karty nie da się przypisać do osoby.' },
        ],
        explanation: 'Wymiana karty to typowa pułapka w danych lojalnościowych. Analiza klienta zawsze przez `customer_id`.',
      },
    },
    {
      id: 'p12.1.2',
      title: 'Ilu nowych klientów co kwartał',
      difficulty: 2,
      story: 'Szefowa CRM chce wiedzieć, ilu klientów pozyskujemy co kwartał.',
      task: 'Zwróć `cohort` (kwartał pierwszego zakupu, typ date) i `new_customers` (liczba klientów w kohorcie). Sortuj po `cohort`.',
      hints: ['Najpierw CTE: jeden wiersz na klienta z jego kohortą (jak w poprzednim zadaniu).', 'Potem `GROUP BY cohort` i `COUNT(*)`.'],
      solution: COHORT_SIZES,
      ordered: true,
      wrongSolutions: [
        COHORT_SIZES.replace('SELECT lc.customer_id,', 'SELECT r.card_id,').replace('GROUP BY lc.customer_id', 'GROUP BY r.card_id'),
        COHORT_SIZES.replace(/DATE_TRUNC\('quarter', MIN\(r\.issued_at\)\)/, "DATE_TRUNC('quarter', MAX(r.issued_at))"),
      ],
      insight: {
        id: 'p12.1.2.insight',
        kind: 'choice',
        prompt: 'I kw. 2025: 218 nowych klientów. Kolejne kwartały: 53, 43, 46, 25, 29. Co napiszesz szefowej CRM?',
        options: [
          { text: 'Liczba z I kw. 2025 jest zawyżona: dane startują w styczniu 2025, więc stali klienci wyglądają jak nowi. Realne pozyskanie to 25–53 osoby na kwartał.', correct: true, why: 'Oddzielasz artefakt danych od zjawiska biznesowego.' },
          { text: 'Pozyskanie spadło czterokrotnie po I kwartale 2025.', why: 'To porównanie z liczbą, która nie mierzy nowych klientów.' },
          { text: 'Pozyskanie rośnie: 25 → 29 w 2026.', why: 'Za mało danych na trend; i to pomija główny problem tabeli.' },
        ],
        explanation: 'Pierwsza kohorta w danych prawie zawsze jest „ucięta z lewej”. W kolejnym zadaniu ją pominiemy.',
      },
    },
    {
      id: 'p12.1.3',
      title: 'Tabela retencji',
      difficulty: 3,
      story: 'Teraz najważniejsze: czy nowi klienci wracają? Szefowa CRM prosi o tabelę retencji kwartalnej.',
      task: 'Dla kohort od II kw. 2025 (bez ucięcia lewostronnego) zwróć `cohort`, `quarter_offset` (liczba całkowita; 0 = kwartał pierwszego zakupu), `active_customers` (ilu klientów kohorty kupiło w tym kwartale) i `retention_pct` (procent wielkości kohorty, 1 miejsce). Sortuj po `cohort` i `quarter_offset`.',
      hints: [
        'Trzy CTE: paragony klientów, kohorta klienta, `SELECT DISTINCT customer_id, kwartał` (aktywność).',
        'Numer kwartału: `(EXTRACT(YEAR FROM quarter) - EXTRACT(YEAR FROM cohort)) * 4 + EXTRACT(QUARTER FROM quarter) - EXTRACT(QUARTER FROM cohort)`.',
        'Wielkość kohorty to `active_customers` w k = 0: `FIRST_VALUE(active_customers) OVER (PARTITION BY cohort ORDER BY quarter_offset)`. Dziel przez `100.0`, nie `100`.',
      ],
      solution: RETENTION,
      ordered: true,
      wrongSolutions: [
        RETENTION.replace('SELECT DISTINCT customer_id,', 'SELECT customer_id,'),
        RETENTION.replace("  WHERE f.cohort >= '2025-04-01'\n", ''),
        RETENTION.replace('ROUND(100.0 * active_customers', 'ROUND(100 * active_customers'),
        RETENTION.replace(/\(\(EXTRACT\(YEAR FROM a\.quarter\) - EXTRACT\(YEAR FROM f\.cohort\)\) \* 4\n\s+\+ /, '('),
      ],
      insight: {
        id: 'p12.1.3.insight',
        kind: 'choice',
        prompt: 'Retencja w k = 1: II kw. 2025 — 77,4%, III kw. — 62,8%, IV kw. — 65,2%, I kw. 2026 — 84,0%. Co z tego wynika?',
        options: [
          { text: 'Po pierwszym kwartale wraca ok. 2/3–3/4 nowych klientów; najsłabiej kohorty z drugiego półrocza 2025. Kohorty są małe, więc trend trzeba potwierdzić.', correct: true, why: 'Podajesz rząd wielkości, wskazujesz słabsze kohorty i zastrzegasz liczność.' },
          { text: 'Retencja rośnie — od I kw. 2026 jest najlepsza w historii.', why: 'Jedna kohorta 25 osób i jeden okres to za mało na „najlepszą w historii”.' },
          { text: 'Co trzeci klient odchodzi na zawsze po pierwszym kwartale.', why: 'Nie na zawsze: kohorta IV kw. 2025 ma 65,2% w k = 1, ale 76,1% w k = 2 — część klientów wraca po przerwie.' },
        ],
        explanation: 'Retencja kwartalna w handlu spożywczym nie spada monotonicznie: klient może opuścić kwartał i wrócić. Dlatego „odszedł” definiuje się osobno — w lekcji 12.3.',
      },
    },
  ],
};
