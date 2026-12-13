import type { Lesson } from '../types';

/** Zamówienie po dostawach: ostatnia dostawa i dobre sztuki (dostarczone − odrzucone); tylko zamówienia zakończone. */
export const PO_CTE = `po AS (
  SELECT o.po_id,
         o.supplier_id,
         o.qty_ordered,
         o.expected_date,
         MAX(d.delivered_at) AS last_delivery,
         COALESCE(SUM(d.qty_delivered - d.qty_rejected), 0) AS qty_good
  FROM purchase_orders AS o
  LEFT JOIN deliveries AS d ON d.po_id = o.po_id
  WHERE o.status IN ('zrealizowane', 'częściowo')
  GROUP BY o.po_id, o.supplier_id, o.qty_ordered, o.expected_date
),
flags AS (
  SELECT po_id,
         supplier_id,
         COALESCE(last_delivery <= expected_date, false) AS on_time,
         qty_good >= qty_ordered AS in_full
  FROM po
)`;

const OTIF = `WITH ${PO_CTE}
SELECT COUNT(*) AS orders,
       ROUND(100.0 * COUNT(*) FILTER (WHERE on_time) / COUNT(*), 1) AS on_time_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE in_full) / COUNT(*), 1) AS in_full_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE on_time AND in_full) / COUNT(*), 1) AS otif_pct
FROM flags;`;

const BY_SUPPLIER = `WITH ${PO_CTE},
s AS (
  SELECT supplier_id,
         REGEXP_REPLACE(tax_id, '[^0-9]', '', 'g') AS nip,
         name
  FROM suppliers
)
SELECT s.nip,
       MIN(s.name) AS supplier,
       COUNT(*) AS orders,
       ROUND(100.0 * COUNT(*) FILTER (WHERE f.on_time AND f.in_full) / COUNT(*), 1) AS otif_pct
FROM flags AS f
JOIN s ON s.supplier_id = f.supplier_id
GROUP BY s.nip
ORDER BY otif_pct, s.nip;`;

const MISSING_PENALTIES = `SELECT o.supplier_id,
       s.name,
       COUNT(*) AS late_deliveries,
       SUM((d.delivered_at - o.expected_date) * c.penalty_per_day) AS missing_amount
FROM deliveries AS d
JOIN purchase_orders AS o ON o.po_id = d.po_id
JOIN contracts AS c ON c.contract_id = o.contract_id
JOIN suppliers AS s ON s.supplier_id = o.supplier_id
WHERE d.delivered_at > o.expected_date
  AND NOT EXISTS (
    SELECT 1
    FROM late_penalties AS lp
    WHERE lp.delivery_id = d.delivery_id
  )
GROUP BY o.supplier_id, s.name
ORDER BY missing_amount DESC, o.supplier_id;`;

export const lesson141: Lesson = {
  id: '14.1',
  title: 'Dostawcy: OTIF',
  summary: 'Zamówienie z kilkoma dostawami, na czas i w całości, OTIF sieci i dostawców, scalanie zdublowanych dostawców, kary, których nie naliczono.',
  sprite: 'truck',
  card: {
    intro:
      '**OTIF** (*On Time In Full*) to podstawowa miara jakości dostawcy: jaki odsetek zamówień przyszedł **na czas** i **w całości**. Oba warunki naraz — zamówienie spóźnione o dzień albo z brakującą skrzynką nie jest OTIF.\n\nW tej bazie zamówienie (`purchase_orders`) może mieć **kilka dostaw** (`deliveries`). Dlatego najpierw sprowadzamy dostawy do jednego wiersza na zamówienie:\n\n- na czas: **ostatnia** dostawa nie później niż `expected_date`,\n- w całości: dostarczone minus odrzucone (`qty_delivered − qty_rejected`) co najmniej tyle, ile zamówiono.\n\nLiczymy tylko zamówienia zakończone (`zrealizowane`, `częściowo`) — anulowane i będące w drodze nie mają jeszcze wyniku.',
    blocks: [
      { kind: 'syntax', code: "-- krok 1: jeden wiersz na zamówienie\nSELECT o.po_id, o.qty_ordered, o.expected_date,\n       MAX(d.delivered_at) AS last_delivery,\n       COALESCE(SUM(d.qty_delivered - d.qty_rejected), 0) AS qty_good\nFROM purchase_orders AS o\nLEFT JOIN deliveries AS d ON d.po_id = o.po_id\nGROUP BY ...\n\n-- krok 2: flagi i odsetki\nlast_delivery <= expected_date AS on_time\nqty_good >= qty_ordered       AS in_full\n100.0 * COUNT(*) FILTER (WHERE on_time AND in_full) / COUNT(*) AS otif_pct" },
      {
        kind: 'example',
        title: 'Zamówienia z dwiema dostawami',
        sql: 'SELECT o.po_id, o.qty_ordered, o.expected_date,\n       d.delivered_at, d.qty_delivered, d.qty_rejected\nFROM purchase_orders AS o\nJOIN deliveries AS d ON d.po_id = o.po_id\nWHERE o.po_id IN (SELECT po_id FROM deliveries GROUP BY po_id HAVING COUNT(*) = 2)\nORDER BY o.po_id, d.delivered_at\nLIMIT 10;',
        note: '167 zamówień ma dwie dostawy. Licząc OTIF bez zgrupowania, każde z nich policzysz dwa razy — raz jako spóźnione, raz nie.',
      },
      {
        kind: 'why',
        title: 'Dlaczego `COALESCE(… , false)` przy „na czas”?',
        text: 'Część zamówień ma status „zrealizowane”, ale nie ma żadnej dostawy w danych (błąd danych). `MAX(delivered_at)` daje wtedy NULL, a `NULL <= data` to NULL — takie zamówienie wypadłoby z licznika, ale zostało w mianowniku. Jawne `false` mówi wprost: brak dostawy to nie „na czas”.',
      },
      {
        kind: 'pitfall',
        text: 'Ten sam dostawca bywa w tabeli dwa razy z różnie zapisanym NIP-em (`8278583592` i `827-85-83-592`). Ranking dostawców liczony po `supplier_id` rozbija jego wyniki. Scal po znormalizowanym NIP-ie: `REGEXP_REPLACE(tax_id, \'[^0-9]\', \'\', \'g\')` (lekcje 8.1 i 8.2).',
      },
    ],
  },
  quiz: [
    {
      id: 'q14.1.1',
      kind: 'gap',
      prompt: 'Uzupełnij zamówienie po dostawach: ostatnia dostawa i dobre sztuki.',
      template: 'SELECT o.po_id,\n       {{0}}(d.delivered_at) AS last_delivery,\n       COALESCE(SUM(d.qty_delivered {{1}} d.qty_rejected), 0) AS qty_good\nFROM purchase_orders AS o\nLEFT JOIN deliveries AS d ON d.po_id = o.po_id\nGROUP BY o.po_id;',
      gaps: [
        { options: ['MAX', 'MIN', 'COUNT'], answer: 'MAX', why: { MIN: 'Pierwsza dostawa mogła być na czas, a reszta przyszła później.', COUNT: 'To liczba dostaw, nie data.' } },
        { options: ['-', '+', '*'], answer: '-', why: { '+': 'Odrzucone sztuki nie trafiły na półkę — trzeba je odjąć.', '*': 'Iloczyn nie ma tu sensu.' } },
      ],
      explanation: 'Zamówienie jest na czas, gdy **ostatnia** dostawa zmieściła się w terminie, i w całości, gdy przyjęto co najmniej tyle, ile zamówiono.',
    },
    {
      id: 'q14.1.2',
      kind: 'choice',
      prompt: 'Zamówiono 100 sztuk na 10 maja. Dostawy: 10 maja — 60 szt., 12 maja — 40 szt. (5 odrzuconych). Czy zamówienie jest OTIF?',
      options: [
        { text: 'Nie: ostatnia dostawa po terminie i przyjęto tylko 95 sztuk.', correct: true, why: 'Oba warunki niespełnione.' },
        { text: 'Tak: dostarczono 100 sztuk, a pierwsza dostawa była na czas.', why: 'Liczy się ostatnia dostawa i sztuki przyjęte, nie dostarczone.' },
        { text: 'Częściowo: 60%.', why: 'OTIF jest zero-jedynkowy dla zamówienia; procent liczy się dla wielu zamówień.' },
      ],
      explanation: 'OTIF jest surowy z założenia: klient na półce widzi brak, a nie „prawie całą dostawę”.',
    },
    {
      id: 'q14.1.3',
      kind: 'bug',
      prompt: 'Raport OTIF pokazuje więcej zamówień, niż jest zakończonych (1548). Który fragment jest błędny?',
      fragments: [
        'SELECT COUNT(*) AS orders,\n       100.0 * COUNT(*) FILTER (WHERE d.delivered_at <= o.expected_date) / COUNT(*) AS on_time_pct\n',
        'FROM purchase_orders AS o\nJOIN deliveries AS d ON d.po_id = o.po_id\n',
        "WHERE o.status IN ('zrealizowane', 'częściowo');",
      ],
      bugIndex: 0,
      fixedSql: '-- najpierw jeden wiersz na zamówienie (CTE z MAX(delivered_at) i GROUP BY o.po_id),\n-- dopiero potem COUNT(*) i odsetki',
      fragmentWhy: { 1: 'Złączenie jest potrzebne — problem w tym, że liczysz jego wiersze, czyli dostawy.', 2: 'Filtr statusów jest właściwy.' },
      explanation: 'Po złączeniu jeden wiersz to jedna **dostawa**. Odsetek zamówień wymaga najpierw zgrupowania po `po_id`.',
    },
    {
      id: 'q14.1.4',
      kind: 'choice',
      prompt: 'On time: 68,4%, in full: 85,4%. Ile może wynosić OTIF?',
      options: [
        { text: 'Najwyżej 68,4% — a zwykle mniej, bo część zamówień na czas nie przyszła w całości.', correct: true, why: 'OTIF to część wspólna; nie przekroczy mniejszego z odsetków.' },
        { text: '76,9% — średnia z obu.', why: 'Średnia nie opisuje zamówień spełniających oba warunki naraz.' },
        { text: '58,4% — iloczyn obu.', why: 'Iloczyn byłby dobry tylko przy niezależności warunków — trzeba policzyć wprost.' },
      ],
      explanation: 'W tej sieci OTIF wynosi 58,2%.',
    },
    {
      id: 'q14.1.5',
      kind: 'choice',
      prompt: 'Dlaczego nie liczyć OTIF dla zamówień „w drodze”?',
      options: [
        { text: 'Nie mają jeszcze wyniku — wliczone jako porażki zaniżyłyby OTIF za ostatnie tygodnie.', correct: true, why: 'Wynik zamówienia znamy dopiero po jego zakończeniu.' },
        { text: 'Bo dostawca jeszcze może się spóźnić.', why: 'Może, i dlatego liczymy je, gdy się zakończą — nie wcześniej.' },
        { text: 'Bo nie mają `expected_date`.', why: 'Mają; nie mają za to kompletu dostaw.' },
      ],
      explanation: 'Zasada jak w kohortach z lekcji 12.4: porównuj tylko to, co miało czas się wydarzyć.',
    },
    {
      id: 'q14.1.6',
      kind: 'choice',
      prompt: 'Spóźniona dostawa ma umowę z karą 25 zł za dzień, ale w `late_penalties` nie ma żadnego wpisu. Co to oznacza dla sieci?',
      options: [
        { text: 'Kary nie naliczono — sieć traci pieniądze, które się jej należą.', correct: true, why: 'Kara jest w umowie; brak wpisu to luka w procesie.' },
        { text: 'Nic — kara jest opcjonalna.', why: 'Umowa ją przewiduje; jej brak to strata.' },
        { text: 'Dostawa nie była spóźniona.', why: 'Opóźnienie wynika z dat dostawy i terminu.' },
      ],
      explanation: 'Uzgadnianie danych z umowami (co powinno być vs co jest) to częste zadanie analityka operacji.',
    },
  ],
  problems: [
    {
      id: 'p14.1.1',
      title: 'OTIF sieci',
      difficulty: 1,
      story: 'Dyrektor zakupów chce jednej liczby na kwartalne spotkanie z dostawcami: jak często dostawy przychodzą na czas i w całości.',
      task: 'Dla zamówień zakończonych (`zrealizowane`, `częściowo`) zwróć jeden wiersz: `orders`, `on_time_pct`, `in_full_pct` i `otif_pct` (1 miejsce). Definicje „na czas” i „w całości” ustal w pytaniu o definicję. Zamówienie bez żadnej dostawy nie jest na czas.',
      hints: ['CTE: jeden wiersz na zamówienie z `MAX(d.delivered_at)` i `SUM(d.qty_delivered - d.qty_rejected)`; LEFT JOIN, żeby zostały zamówienia bez dostaw.', 'Drugie CTE z flagami `on_time`, `in_full`; brak dostawy: `COALESCE(… , false)`.', '`100.0 * COUNT(*) FILTER (WHERE …) / COUNT(*)`.'],
      solution: OTIF,
      ordered: false,
      wrongSolutions: [
        OTIF.replace('COALESCE(SUM(d.qty_delivered - d.qty_rejected), 0)', 'COALESCE(SUM(d.qty_delivered), 0)'),
        OTIF.replace('MAX(d.delivered_at) AS last_delivery', 'MIN(d.delivered_at) AS last_delivery'),
        OTIF.replace("  WHERE o.status IN ('zrealizowane', 'częściowo')\n", ''),
      ],
      definition: {
        id: 'p14.1.1.definition',
        kind: 'choice',
        prompt: 'Zamówienie przyszło w dwóch dostawach, część towaru odrzucono przy przyjęciu. Kiedy jest „na czas i w całości”?',
        options: [
          { text: 'Ostatnia dostawa ≤ termin i (dostarczone − odrzucone) ≥ zamówione.', correct: true, why: 'Na półkę trafia tylko towar przyjęty, a dostępność zależy od ostatniej dostawy.' },
          { text: 'Pierwsza dostawa ≤ termin i dostarczone ≥ zamówione.', why: 'Pierwsza dostawa na czas nie pomoże, jeśli reszta przyjdzie tydzień później; odrzucone sztuki też się nie liczą.' },
          { text: 'Każda dostawa ≤ termin, a odrzucenia pomijamy.', why: 'Warunek czasu jest dobry, ale towar odrzucony nie trafia na półkę.' },
        ],
        explanation: 'Definicję OTIF zapisuje się w umowie z dostawcą. Tu: liczy się ostatnia dostawa i ilość przyjęta.',
      },
    },
    {
      id: 'p14.1.2',
      title: 'Ranking dostawców',
      difficulty: 2,
      story: 'Na spotkanie potrzebny jest ranking: którzy dostawcy psują wynik. Uwaga — jedna mleczarnia jest w bazie dwa razy z różnie zapisanym NIP-em.',
      task: 'Policz OTIF (te same definicje) dla każdego dostawcy, scalając dostawców po NIP-ie bez znaków innych niż cyfry. Zwróć `nip`, `supplier` (alfabetycznie pierwsza z nazw pod tym NIP-em), `orders` i `otif_pct` (1 miejsce). Sortuj od najniższego OTIF, przy remisie po `nip`.',
      hints: ["Normalizacja: `REGEXP_REPLACE(tax_id, '[^0-9]', '', 'g')`.", 'Złącz flagi zamówień z dostawcami po `supplier_id`, grupuj po znormalizowanym NIP-ie, nazwa: `MIN(name)`.'],
      solution: BY_SUPPLIER,
      ordered: true,
      wrongSolutions: [
        BY_SUPPLIER.replace("REGEXP_REPLACE(tax_id, '[^0-9]', '', 'g') AS nip", 'tax_id AS nip'),
        BY_SUPPLIER.replace('ORDER BY otif_pct, s.nip', 'ORDER BY otif_pct DESC, s.nip'),
      ],
      insight: {
        id: 'p14.1.2.insight',
        kind: 'choice',
        prompt: 'Najsłabszy dostawca: Napoje Magiczny Bąbelek — OTIF 30,4% (46 zamówień). Najlepsi ok. 81%. Średnia sieci 58,2%. Co zaproponujesz?',
        options: [
          { text: 'Rozmowę z najsłabszymi dostawcami opartą na danych: OTIF i jego składniki (czas czy ilość), a przy powtarzalnym wyniku — szukanie zastępstwa.', correct: true, why: 'Konkret, przyczyna i następny krok.' },
          { text: 'Natychmiast zerwać umowę z Magicznym Bąbelkiem.', why: 'Najpierw ustal przyczynę i daj szansę poprawy; zmiana dostawcy też kosztuje.' },
          { text: 'Nic — średnia sieci jest w porządku.', why: '58% to znaczy, że prawie co druga dostawa ma problem.' },
        ],
        explanation: 'Rozbij OTIF na „on time” i „in full”: spóźnienia i braki mają różne przyczyny i różne rozwiązania.',
      },
    },
    {
      id: 'p14.1.3',
      title: 'Kary, których nie naliczono',
      difficulty: 3,
      story: 'Kontroling podejrzewa, że nie wszystkie kary za spóźnienia trafiają do systemu. Każda umowa ma karę za dzień opóźnienia (`contracts.penalty_per_day`).',
      task: 'Znajdź dostawy spóźnione (`delivered_at > expected_date` zamówienia) do zamówień z umową (`contract_id`), dla których nie ma żadnego wpisu w `late_penalties`. Dla każdego dostawcy zwróć `supplier_id`, `name`, `late_deliveries` i `missing_amount` — sumę (dni opóźnienia × kara za dzień). Sortuj od największej kwoty, przy remisie po `supplier_id`.',
      hints: ['Złącz dostawy → zamówienia → umowy → dostawców; JOIN z umową sam odfiltruje zamówienia bez umowy.', 'Brak kary: `NOT EXISTS (SELECT 1 FROM late_penalties lp WHERE lp.delivery_id = d.delivery_id)`.', '`date - date` daje liczbę dni.'],
      solution: MISSING_PENALTIES,
      ordered: true,
      wrongSolutions: [
        MISSING_PENALTIES.replace('WHERE d.delivered_at > o.expected_date', 'WHERE d.delivered_at >= o.expected_date'),
        MISSING_PENALTIES.replace('SUM((d.delivered_at - o.expected_date) * c.penalty_per_day)', 'SUM(c.penalty_per_day)'),
        MISSING_PENALTIES.replace('  AND NOT EXISTS (', '  AND EXISTS ('),
      ],
      insight: {
        id: 'p14.1.3.insight',
        kind: 'choice',
        prompt: 'Wynik: 68 spóźnionych dostaw od 20 dostawców bez naliczonej kary, łącznie ok. 20,7 tys. zł. Co z tym zrobić?',
        options: [
          { text: 'Przekazać listę dostaw kontrolingowi do naliczenia (jeśli umowa na to pozwala) i ustalić, dlaczego proces je pominął.', correct: true, why: 'Odzyskujesz pieniądze i naprawiasz przyczynę.' },
          { text: 'Pominąć — kwota jest mała w skali obrotu.', why: 'To czysta strata, a luka w procesie będzie się powtarzać.' },
          { text: 'Naliczyć kary od razu, z bazy, bez weryfikacji.', why: 'Analityk wskazuje rozbieżności; naliczenie należy do procesu z umowami i weryfikacją.' },
        ],
        explanation: 'Takie uzgodnienia („powinno być” vs „jest”) często zwracają koszt pracy analityka wielokrotnie.',
      },
    },
  ],
};
