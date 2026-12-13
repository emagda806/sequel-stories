import type { Lesson } from '../types';

/** Paragon × podkategoria, bez powtórzeń (kilka produktów z tej samej kategorii liczy się raz). */
const RC_CTE = `rc AS (
  SELECT DISTINCT i.receipt_id, p.category_id
  FROM receipt_items AS i
  JOIN products AS p ON p.product_id = i.product_id
)`;

const PAIRS_CTE = `pairs AS (
  SELECT a.category_id AS a_id,
         b.category_id AS b_id,
         COUNT(*) AS together
  FROM rc AS a
  JOIN rc AS b ON b.receipt_id = a.receipt_id
              AND b.category_id > a.category_id
  GROUP BY 1, 2
)`;

const TOP_PAIRS = `WITH ${RC_CTE},
${PAIRS_CTE}
SELECT ca.name AS category_a,
       cb.name AS category_b,
       together
FROM pairs
JOIN categories AS ca ON ca.category_id = pairs.a_id
JOIN categories AS cb ON cb.category_id = pairs.b_id
ORDER BY together DESC, category_a, category_b
LIMIT 10;`;

const LIFT = `WITH ${RC_CTE},
${PAIRS_CTE},
single AS (
  SELECT category_id, COUNT(*) AS receipts
  FROM rc
  GROUP BY category_id
),
total AS (
  SELECT COUNT(*)::numeric AS n FROM receipts
)
SELECT ca.name AS category_a,
       cb.name AS category_b,
       pairs.together,
       ROUND(100 * pairs.together / total.n, 1) AS support_pct,
       ROUND(pairs.together * total.n / (sa.receipts * sb.receipts), 2) AS lift
FROM pairs
CROSS JOIN total
JOIN single AS sa ON sa.category_id = pairs.a_id
JOIN single AS sb ON sb.category_id = pairs.b_id
JOIN categories AS ca ON ca.category_id = pairs.a_id
JOIN categories AS cb ON cb.category_id = pairs.b_id
WHERE pairs.together >= 100
ORDER BY lift DESC, category_a, category_b
LIMIT 10;`;

const CROSS_SELL = `WITH rp AS (
  SELECT DISTINCT receipt_id, product_id
  FROM receipt_items
),
chips AS (
  SELECT receipt_id FROM rp WHERE product_id = 138
),
single AS (
  SELECT product_id, COUNT(*) AS receipts
  FROM rp
  GROUP BY product_id
),
k AS (
  SELECT (SELECT COUNT(*) FROM receipts)::numeric AS n,
         (SELECT COUNT(*) FROM chips) AS chips_receipts
)
SELECT rp.product_id,
       p.name,
       COUNT(*) AS together,
       ROUND(100.0 * COUNT(*) / k.chips_receipts, 1) AS confidence_pct,
       ROUND(COUNT(*) * k.n / (k.chips_receipts * s.receipts), 2) AS lift
FROM chips
JOIN rp ON rp.receipt_id = chips.receipt_id
       AND rp.product_id <> 138
JOIN products AS p ON p.product_id = rp.product_id
JOIN single AS s ON s.product_id = rp.product_id
CROSS JOIN k
GROUP BY rp.product_id, p.name, s.receipts, k.n, k.chips_receipts
HAVING COUNT(*) >= 15
ORDER BY lift DESC, rp.product_id
LIMIT 5;`;

export const lesson132: Lesson = {
  id: '13.2',
  title: 'Co kupuje się razem',
  summary: 'Pary z jednego paragonu przez self-join, wsparcie, ufność i lift, minimalna liczność, rekomendacje „kupujący X kupują też…”.',
  sprite: 'receipt',
  card: {
    intro:
      '**Analiza koszyka** szuka produktów lub kategorii, które trafiają na ten sam paragon częściej, niż wynikałoby z przypadku. Trzy miary dla pary A i B:\n\n- **wsparcie** (*support*) — jaki odsetek wszystkich paragonów zawiera A i B,\n- **ufność** (*confidence*) A → B — jaki odsetek paragonów z A zawiera też B,\n- **lift** — ile razy częściej A i B występują razem, niż gdyby były niezależne: `razem · wszystkie / (paragony z A · paragony z B)`.\n\nLift = 1 oznacza brak związku, powyżej 1 — przyciąganie. Pary buduje się **self-joinem** tabeli „paragon–produkt” po `receipt_id`.',
    blocks: [
      { kind: 'syntax', code: "WITH rp AS (SELECT DISTINCT receipt_id, product_id FROM receipt_items)\nSELECT a.product_id AS a_id, b.product_id AS b_id, COUNT(*) AS together\nFROM rp AS a\nJOIN rp AS b ON b.receipt_id = a.receipt_id\n            AND b.product_id > a.product_id   -- każda para raz, bez par (X, X)\nGROUP BY 1, 2\n\nlift = together * liczba_paragonów / (paragony_z_A * paragony_z_B)" },
      {
        kind: 'example',
        title: 'Najpopularniejszy produkt: pozycje czy paragony?',
        sql: 'SELECT COUNT(*) AS lines,\n       COUNT(DISTINCT receipt_id) AS receipts\nFROM receipt_items\nWHERE product_id = 138;',
        note: '601 pozycji, ale 600 paragonów: na jednym paragonie ten sam produkt jest w dwóch pozycjach. Bez DISTINCT para zostałaby policzona podwójnie.',
      },
      {
        kind: 'table',
        headers: ['Miara', 'Pytanie', 'Pułapka'],
        rows: [
          ['wsparcie', 'jak często para w ogóle występuje?', 'wysokie dla par popularnych produktów — nawet bez związku'],
          ['ufność A → B', 'kto kupił A, jak często kupił B?', 'wysoka, gdy B jest po prostu popularne'],
          ['lift', 'czy A i B się przyciągają?', 'przy kilku paragonach lift jest przypadkowy'],
        ],
      },
      {
        kind: 'why',
        title: 'Dlaczego `b.product_id > a.product_id`?',
        text: 'Warunek `<>` dałby każdą parę dwa razy (A, B) i (B, A). Brak warunku dodałby pary produktu z samym sobą. Nierówność `>` zostawia każdą parę raz.',
      },
      {
        kind: 'pitfall',
        text: 'Lift liczony z kilkunastu paragonów jest niestabilny: para kupiona razem 20 razy może mieć lift 2,7 przez przypadek. Zawsze ustaw minimalną liczbę wspólnych paragonów i patrz na lift **razem** z licznością.',
      },
    ],
  },
  quiz: [
    {
      id: 'q13.2.1',
      kind: 'gap',
      prompt: 'Uzupełnij pary produktów kupionych na jednym paragonie — każda para raz.',
      template: 'WITH rp AS (SELECT {{0}} receipt_id, product_id FROM receipt_items)\nSELECT a.product_id, b.product_id, COUNT(*) AS together\nFROM rp AS a\nJOIN rp AS b ON b.receipt_id = a.receipt_id\n            AND b.product_id {{1}} a.product_id\nGROUP BY 1, 2;',
      gaps: [
        { options: ['DISTINCT', 'ALL', 'TOP 1'], answer: 'DISTINCT', why: { ALL: 'Zostawi zdublowane pozycje — para policzy się podwójnie.', 'TOP 1': 'To nie jest składnia PostgreSQL.' } },
        { options: ['>', '<>', '='], answer: '>', why: { '<>': 'Każda para pojawi się dwa razy: (A, B) i (B, A).', '=': 'To pary produktu z samym sobą.' } },
      ],
      explanation: 'DISTINCT usuwa powtórzenia produktu na paragonie, `>` — powtórzenia pary.',
    },
    {
      id: 'q13.2.2',
      kind: 'choice',
      prompt: 'Paragonów jest 10 000. Mleko jest na 2000, kawa na 500, razem na 200. Ile wynosi lift pary mleko–kawa?',
      options: [
        { text: '2,0', correct: true, why: '200 · 10 000 / (2000 · 500) = 2.' },
        { text: '0,4', why: 'To ufność kawa → mleko (200 / 500).' },
        { text: '0,02', why: 'To wsparcie (200 / 10 000).' },
      ],
      explanation: 'Przy niezależności razem byłoby 2000 · 500 / 10 000 = 100 paragonów. Jest 200 — dwa razy więcej.',
    },
    {
      id: 'q13.2.3',
      kind: 'choice',
      prompt: 'Para „wędliny + chipsy” ma najwięcej wspólnych paragonów w sieci. Czy to znaczy, że te kategorie się przyciągają?',
      options: [
        { text: 'Niekoniecznie — obie są bardzo popularne, więc często trafiają na paragon razem przez przypadek. Rozstrzyga lift.', correct: true, why: 'Liczba wspólnych paragonów rośnie z popularnością każdej z kategorii.' },
        { text: 'Tak — najwięcej wspólnych paragonów to najsilniejszy związek.', why: 'To myli popularność ze związkiem.' },
        { text: 'Nie — popularne kategorie nigdy się nie przyciągają.', why: 'Mogą; ale wymaga to sprawdzenia liftu.' },
      ],
      explanation: 'Wsparcie mówi, czy para jest ważna biznesowo, lift — czy jest związek. Potrzebne są obie miary.',
    },
    {
      id: 'q13.2.4',
      kind: 'bug',
      prompt: 'W wyniku każda para kategorii występuje dwa razy, w odwrotnej kolejności. Który fragment jest błędny?',
      fragments: [
        'SELECT a.category_id, b.category_id, COUNT(*) AS together\nFROM rc AS a\n',
        'JOIN rc AS b ON b.receipt_id = a.receipt_id\n            AND b.category_id <> a.category_id\n',
        'GROUP BY 1, 2\nORDER BY together DESC;',
      ],
      bugIndex: 1,
      fixedSql: 'JOIN rc AS b ON b.receipt_id = a.receipt_id\n            AND b.category_id > a.category_id',
      fragmentWhy: { 0: 'Lista kolumn jest dobra.', 2: 'Grupowanie i sortowanie są dobre.' },
      explanation: '`<>` przepuszcza obie kolejności; `>` tylko jedną.',
    },
    {
      id: 'q13.2.5',
      kind: 'choice',
      prompt: 'Para produktów: razem na 22 paragonach, lift 2,6. Inna para: razem na 300 paragonach, lift 1,3. Którą rekomendację wdrożyć w sklepie?',
      options: [
        { text: 'Drugą: związek jest słabszy, ale pewny i dotyczy wielu klientów.', correct: true, why: 'Lift z 22 paragonów może być przypadkiem, a nawet jeśli nie — dotyczy garstki osób.' },
        { text: 'Pierwszą: ma dwa razy wyższy lift.', why: 'Przy tak małej liczności lift jest niestabilny.' },
        { text: 'Żadną — lift poniżej 3 nic nie znaczy.', why: 'Nie ma takiej granicy; liczy się lift razem z licznością.' },
      ],
      explanation: 'Dobra para do cross-sellingu: lift wyraźnie powyżej 1 i duża liczba wspólnych paragonów.',
    },
    {
      id: 'q13.2.6',
      kind: 'choice',
      prompt: 'Ufność chipsy → spaghetti wynosi 5,7%. Co to znaczy?',
      options: [
        { text: 'Na 5,7% paragonów z chipsami jest też spaghetti.', correct: true, why: 'Ufność A → B = paragony z A i B / paragony z A.' },
        { text: 'Na 5,7% paragonów ze spaghetti są też chipsy.', why: 'To ufność w drugą stronę: spaghetti → chipsy.' },
        { text: '5,7% wszystkich paragonów ma chipsy i spaghetti.', why: 'To wsparcie, liczone od wszystkich paragonów.' },
      ],
      explanation: 'Ufność nie jest symetryczna: A → B i B → A mają różne mianowniki.',
    },
  ],
  problems: [
    {
      id: 'p13.2.1',
      title: 'Pary kategorii',
      difficulty: 1,
      story: 'Kierowniczka sklepu planuje ekspozycje: chce wiedzieć, które kategorie najczęściej trafiają razem na paragon.',
      task: 'Dla par podkategorii produktów (z `products.category_id`) policz, na ilu paragonach wystąpiły razem. Każdą parę licz raz, kategorię na paragonie też raz. Zwróć `category_a`, `category_b` (nazwy, pierwsza ma mniejsze `category_id`) i `together`. 10 par z największym `together`, przy remisie po nazwach.',
      hints: ['CTE: `SELECT DISTINCT i.receipt_id, p.category_id`.', 'Self-join po `receipt_id` z `b.category_id > a.category_id`, potem dwa złączenia z `categories` po nazwy.'],
      solution: TOP_PAIRS,
      ordered: true,
      wrongSolutions: [
        TOP_PAIRS.replace('SELECT DISTINCT i.receipt_id, p.category_id', 'SELECT i.receipt_id, p.category_id'),
        TOP_PAIRS.replace('AND b.category_id > a.category_id', 'AND b.category_id <> a.category_id'),
      ],
    },
    {
      id: 'p13.2.2',
      title: 'Lift kategorii',
      difficulty: 2,
      story: 'Liczby z poprzedniego zadania to głównie popularne kategorie. Kierowniczka pyta, które pary naprawdę się przyciągają.',
      task: 'Dla par podkategorii z co najmniej 100 wspólnymi paragonami zwróć `category_a`, `category_b`, `together`, `support_pct` (procent wszystkich paragonów, 1 miejsce) i `lift` (2 miejsca). 10 par z najwyższym liftem, przy remisie po nazwach.',
      hints: ['Dodaj CTE z liczbą paragonów na kategorię i z liczbą wszystkich paragonów (`::numeric`).', 'Lift: `together * n / (paragony_a * paragony_b)`.', 'Próg liczności w WHERE: `together >= 100`.'],
      solution: LIFT,
      ordered: true,
      wrongSolutions: [
        LIFT.replace('WHERE pairs.together >= 100\n', ''),
        LIFT.replace('ROUND(pairs.together * total.n / (sa.receipts * sb.receipts), 2)', 'ROUND(pairs.together / sa.receipts::numeric, 2)'),
      ],
      insight: {
        id: 'p13.2.2.insight',
        kind: 'choice',
        prompt: 'Najwyższy lift wśród par z co najmniej 100 paragonami to ok. 1,4 (jogurty i desery + soki), dalej 1,25–1,3. Co powiesz kierowniczce?',
        options: [
          { text: 'W naszych danych nie ma silnych par kategorii — związki są słabe (lift do 1,4). Ekspozycje warto testować, ale nie obiecywać dużego efektu.', correct: true, why: 'Uczciwy wniosek: lift blisko 1 to słaby związek.' },
          { text: 'Jogurty i soki trzeba postawić obok siebie — to pewny wzrost sprzedaży.', why: 'Lift 1,4 to umiarkowany związek; wzrostu nie gwarantuje.' },
          { text: 'Analiza koszyka nie działa w sklepie spożywczym.', why: 'Działa — tu po prostu pokazała, że silnych par nie ma.' },
        ],
        explanation: 'Wynik „nie ma silnego efektu” też jest wynikiem. Lepiej go przekazać niż szukać na siłę pary z liftem 2,7 z kilkunastu paragonów.',
      },
    },
    {
      id: 'p13.2.3',
      title: 'Kupujący chipsy kupują też…',
      difficulty: 3,
      story: 'Najczęściej kupowany produkt sieci to chipsy solone Marki Truskaweczka (produkt 138). Marketing chce przy kasie podpowiadać produkt, który klienci chipsów kupują wyraźnie częściej niż inni.',
      task: 'Dla produktów kupionych razem z produktem 138 na co najmniej 15 paragonach zwróć `product_id`, `name`, `together`, `confidence_pct` (procent paragonów z produktem 138, na których jest też ten produkt; 1 miejsce) i `lift` (2 miejsca). 5 produktów z najwyższym liftem, przy remisie po `product_id`. Paragon z produktem liczy się raz.',
      hints: ['CTE: `DISTINCT receipt_id, product_id`, paragony z produktem 138, liczba paragonów każdego produktu.', 'Złącz paragony z chipsami z `rp` po `receipt_id`, z warunkiem `product_id <> 138`.', 'Lift: `together * liczba_paragonów / (paragony_z_138 * paragony_produktu)`.'],
      solution: CROSS_SELL,
      ordered: true,
      wrongSolutions: [
        CROSS_SELL.replace('HAVING COUNT(*) >= 15\n', ''),
        CROSS_SELL.replace('ORDER BY lift DESC, rp.product_id', 'ORDER BY confidence_pct DESC, rp.product_id'),
        CROSS_SELL.replace(/  SELECT DISTINCT receipt_id, product_id\n  FROM receipt_items/, '  SELECT receipt_id, product_id\n  FROM receipt_items'),
      ],
      insight: {
        id: 'p13.2.3.insight',
        kind: 'choice',
        prompt: 'Najwyższy lift ma spaghetti Słonecznego Kłoska: 34 wspólne paragony, ufność 5,7%, lift 1,77. Sortowanie po ufności dałoby inną listę. Dlaczego?',
        options: [
          { text: 'Po ufności wygrywają produkty po prostu popularne — kupowane często przez wszystkich, nie tylko przez klientów chipsów.', correct: true, why: 'Ufność rośnie z popularnością B; lift ją koryguje.' },
          { text: 'Ufność jest błędnie policzona.', why: 'Jest dobra — tylko odpowiada na inne pytanie.' },
          { text: 'Lift i ufność zawsze dają tę samą kolejność.', why: 'Tylko gdy wszystkie produkty B są równie popularne.' },
        ],
        explanation: 'Do rekomendacji „kupujący X kupują też Y” szukasz produktów z liftem wyraźnie powyżej 1 — wtedy podpowiedź mówi coś o klientach X, a nie o całym sklepie.',
      },
    },
  ],
};
