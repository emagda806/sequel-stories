import type { Lesson } from '../types';

const LEAFLETS = `SELECT l.leaflet_id,
       l.title,
       l.valid_from,
       COUNT(DISTINCT v.view_id) AS views,
       COUNT(DISTINCT v.customer_id) AS viewers,
       COUNT(c.click_id) AS clicks,
       ROUND(1.0 * COUNT(c.click_id) / COUNT(DISTINCT v.view_id), 2) AS clicks_per_view
FROM leaflets AS l
JOIN leaflet_views AS v ON v.leaflet_id = l.leaflet_id
LEFT JOIN leaflet_clicks AS c ON c.view_id = v.view_id
WHERE l.valid_from >= '2026-04-01'
GROUP BY l.leaflet_id, l.title, l.valid_from
ORDER BY l.valid_from;`;

const FUNNEL = `WITH jun AS (
  SELECT DISTINCT customer_id
  FROM app_sessions
  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
),
f AS (
  SELECT j.customer_id,
         EXISTS (SELECT 1 FROM leaflet_views AS v
                 WHERE v.customer_id = j.customer_id
                   AND v.opened_at >= '2026-06-01' AND v.opened_at < '2026-07-01') AS viewed,
         EXISTS (SELECT 1 FROM leaflet_clicks AS c
                 JOIN leaflet_views AS v ON v.view_id = c.view_id
                 WHERE v.customer_id = j.customer_id
                   AND c.clicked_at >= '2026-06-01' AND c.clicked_at < '2026-07-01') AS clicked,
         EXISTS (SELECT 1 FROM coupon_activations AS a
                 WHERE a.customer_id = j.customer_id
                   AND a.activated_at >= '2026-06-01' AND a.activated_at < '2026-07-01') AS activated,
         EXISTS (SELECT 1 FROM coupon_activations AS a
                 WHERE a.customer_id = j.customer_id
                   AND a.activated_at >= '2026-06-01' AND a.activated_at < '2026-07-01'
                   AND a.redeemed_receipt_id IS NOT NULL) AS redeemed
  FROM jun AS j
)
SELECT COUNT(*) AS active_users,
       COUNT(*) FILTER (WHERE viewed) AS opened_leaflet,
       COUNT(*) FILTER (WHERE viewed AND clicked) AS clicked_product,
       COUNT(*) FILTER (WHERE viewed AND clicked AND activated) AS activated_coupon,
       COUNT(*) FILTER (WHERE viewed AND clicked AND activated AND redeemed) AS redeemed_coupon,
       ROUND(100.0 * COUNT(*) FILTER (WHERE viewed AND clicked AND activated AND redeemed) / COUNT(*), 1) AS conversion_pct
FROM f;`;

const ATTRIBUTION = `WITH clicks AS (
  SELECT v.customer_id,
         c.product_id,
         c.clicked_at
  FROM leaflet_clicks AS c
  JOIN leaflet_views AS v ON v.view_id = c.view_id
),
lines AS (
  SELECT lc.customer_id,
         ri.product_id,
         r.issued_at,
         ri.quantity * ri.unit_price - ri.discount_amount AS amount
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  JOIN receipt_items AS ri ON ri.receipt_id = r.receipt_id
  JOIN app_users AS u ON u.customer_id = lc.customer_id
  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'
),
flagged AS (
  SELECT l.*,
         EXISTS (
           SELECT 1 FROM clicks AS k
           WHERE k.customer_id = l.customer_id
             AND k.product_id = l.product_id
             AND k.clicked_at < l.issued_at
             AND k.clicked_at >= l.issued_at - INTERVAL '7 days'
         ) AS from_leaflet
  FROM lines AS l
)
SELECT DATE_TRUNC('month', issued_at)::date AS month,
       COUNT(*) FILTER (WHERE from_leaflet) AS attributed_lines,
       ROUND(SUM(amount) FILTER (WHERE from_leaflet), 2) AS attributed_revenue,
       ROUND(100.0 * SUM(amount) FILTER (WHERE from_leaflet) / SUM(amount), 2) AS revenue_share_pct
FROM flagged
GROUP BY 1
ORDER BY month;`;

export const lesson164: Lesson = {
  id: '16.4',
  title: 'Lejek i przypisanie zakupu',
  summary: 'Gazetka w liczbach, lejek od otwarcia aplikacji do realizacji kuponu i przypisanie zakupu do kliknięcia w oknie 7 dni.',
  sprite: 'receipt',
  card: {
    intro:
      'Aplikacja ma prowadzić do zakupów: klient otwiera gazetkę, klika produkt, aktywuje kupon i realizuje go przy kasie. **Lejek** liczy, ilu ludzi przechodzi przez kolejne kroki i gdzie odpada najwięcej.\n\nDrugie pytanie to **przypisanie** (atrybucja): które zakupy „zawdzięczamy” gazetce? Najprostsza reguła: zakup produktu, który ta sama osoba kliknęła w gazetce w ciągu 7 dni przed zakupem.',
    blocks: [
      { kind: 'syntax', code: "-- lejek: jedna flaga na osobę i krok\nEXISTS (SELECT 1 FROM leaflet_views AS v WHERE v.customer_id = u.customer_id AND ...) AS viewed\n\n-- kroki zagnieżdżone: każdy następny wymaga poprzednich\nCOUNT(*) FILTER (WHERE viewed)                  AS step2\nCOUNT(*) FILTER (WHERE viewed AND clicked)      AS step3\n\n-- przypisanie: kliknięcie tej samej osoby i produktu w oknie przed zakupem\nk.clicked_at <  l.issued_at\nAND k.clicked_at >= l.issued_at - INTERVAL '7 days'" },
      {
        kind: 'table',
        headers: ['Krok (czerwiec 2026)', 'Osoby', 'Z poprzedniego'],
        rows: [
          ['aktywni w aplikacji', '260', '—'],
          ['otworzyli gazetkę', '201', '77,3%'],
          ['kliknęli produkt', '147', '73,1%'],
          ['aktywowali kupon', '55', '37,4%'],
          ['zrealizowali kupon', '17', '30,9%'],
        ],
      },
      {
        kind: 'example',
        title: 'Otwarcia i kliknięcia gazetek z czerwca',
        sql: "SELECT l.leaflet_id,\n       l.title,\n       COUNT(DISTINCT v.view_id) AS views,\n       COUNT(c.click_id) AS clicks\nFROM leaflets AS l\nJOIN leaflet_views AS v ON v.leaflet_id = l.leaflet_id\nLEFT JOIN leaflet_clicks AS c ON c.view_id = v.view_id\nWHERE l.valid_from >= '2026-06-01'\nGROUP BY l.leaflet_id, l.title\nORDER BY l.leaflet_id;",
        note: 'Po złączeniu z kliknięciami otwarcie z trzema kliknięciami daje trzy wiersze. Dlatego otwarcia liczysz przez `COUNT(DISTINCT v.view_id)`.',
      },
      {
        kind: 'why',
        title: 'Dlaczego kroki muszą być zagnieżdżone',
        text: 'W czerwcu kupon aktywowało 85 osób, ale 30 z nich w ogóle nie kliknęło w gazetkę: kupony są też na osobnej stronie aplikacji. Gdy liczysz każdy krok niezależnie, lejek może się „rozszerzać”, a odsetki wychodzą bez sensu. W lejku liczysz tylko tych, którzy przeszli **wszystkie** wcześniejsze kroki.',
      },
      {
        kind: 'pitfall',
        text: 'Przypisanie to umowa, nie dowód. Klient, który co tydzień kupuje masło, kliknie masło w gazetce i kupi je, ale kupiłby je i tak. Ile zakupów gazetka naprawdę **dodała**, mówi dopiero test A/B (ścieżka 17).',
      },
      {
        kind: 'pitfall',
        text: 'Kliknięcie musi być **przed** zakupem. Warunek bez kierunku (`ABS(…) <= 7 dni`) przypisze gazetce zakupy, po których ktoś dopiero oglądał produkt.',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.4.1',
      kind: 'choice',
      prompt: 'Otwarcie gazetki ma 3 kliknięcia. Po `JOIN leaflet_clicks` ile razy to otwarcie wejdzie do `COUNT(*)`?',
      options: [
        { text: '3 razy', correct: true, why: 'Złączenie daje wiersz na każde kliknięcie.' },
        { text: '1 raz', why: 'Tak liczy `COUNT(DISTINCT v.view_id)`.' },
        { text: '4 razy', why: 'Wiersz otwarcia nie dochodzi osobno do wierszy kliknięć.' },
      ],
      explanation: 'Mnożenie wierszy przy złączeniu jeden-do-wielu to pytanie numer jeden na rozmowach. Po złączeniu licz rzeczy z tabeli „jeden” przez DISTINCT albo agreguj przed złączeniem.',
    },
    {
      id: 'q16.4.2',
      kind: 'gap',
      prompt: 'Uzupełnij lejek tak, aby kroki były zagnieżdżone.',
      template: 'SELECT COUNT(*) AS active_users,\n       COUNT(*) FILTER (WHERE viewed) AS opened_leaflet,\n       COUNT(*) FILTER (WHERE {{0}}) AS clicked_product\nFROM f;',
      gaps: [
        { options: ['viewed AND clicked', 'clicked', 'viewed OR clicked'], answer: 'viewed AND clicked', why: { clicked: 'W tych danych każdy klikający otworzył gazetkę, ale w ogólnym przypadku krok musi wymagać poprzednich.', 'viewed OR clicked': 'OR liczy każdego, kto zrobił którykolwiek krok — lejek się poszerza.' } },
      ],
      explanation: 'Krok k = osoby, które zrobiły kroki 1..k. Dzięki temu każdy następny krok jest nie większy niż poprzedni.',
    },
    {
      id: 'q16.4.3',
      kind: 'choice',
      prompt: 'W lejku czerwca najwięcej osób odpada między kliknięciem produktu (147) a aktywacją kuponu (55). Co zbadać najpierw?',
      options: [
        { text: 'Czy kliknięte produkty w ogóle mają kupon w tym tygodniu. Jeśli nie, nie ma czego aktywować.', correct: true, why: 'Zanim zaczniesz szukać winy w zachowaniu klientów, sprawdź, czy kolejny krok był w ogóle możliwy.' },
        { text: 'Kolor przycisku „Aktywuj”.', why: 'Może mieć znaczenie, ale najpierw sprawdź, czy przycisk w ogóle się pojawił.' },
        { text: 'Nic, bo 37% to dobry wynik.', why: 'To największy spadek w lejku. Właśnie od niego warto zacząć.' },
      ],
      explanation: 'Największy spadek w lejku wskazuje, gdzie szukać. Najpierw sprawdź, czy kolejny krok był w ogóle dostępny, a dopiero potem, dlaczego go nie wybrano.',
    },
    {
      id: 'q16.4.4',
      kind: 'bug',
      prompt: 'Raport przypisuje gazetce 559 linii paragonów w II kwartale zamiast 44. Który fragment jest błędny?',
      fragments: [
        'WHERE EXISTS (\n  SELECT 1 FROM clicks AS k\n',
        '  WHERE k.product_id = l.product_id\n',
        "    AND k.clicked_at < l.issued_at\n    AND k.clicked_at >= l.issued_at - INTERVAL '7 days'\n)",
      ],
      bugIndex: 1,
      fixedSql: '  WHERE k.customer_id = l.customer_id\n    AND k.product_id = l.product_id',
      fragmentWhy: { 0: 'EXISTS pozwala oznaczyć linię raz, bez względu na liczbę kliknięć.', 2: 'Okno 7 dni przed zakupem jest poprawne.' },
      explanation: 'Bez warunku na klienta każdy zakup masła zostaje „zasługą” gazetki, gdy ktokolwiek kliknął masło w tym tygodniu.',
    },
    {
      id: 'q16.4.5',
      kind: 'choice',
      prompt: 'Klientka kliknęła jogurt w gazetce dwa razy (w poniedziałek i w środę), a w czwartek kupiła go raz. Ile linii paragonu przypisze gazetce `JOIN` z kliknięciami, a ile `EXISTS`?',
      options: [
        { text: 'JOIN: 2, EXISTS: 1', correct: true, why: 'JOIN daje wiersz na każde pasujące kliknięcie, a EXISTS sprawdza tylko, czy jakiekolwiek istnieje.' },
        { text: 'JOIN: 1, EXISTS: 1', why: 'JOIN nie usuwa powtórzeń.' },
        { text: 'JOIN: 2, EXISTS: 2', why: 'EXISTS to tak albo nie — linia jest liczona raz.' },
      ],
      explanation: 'Gdy pytasz, „czy było zdarzenie”, użyj EXISTS. JOIN mnoży wiersze, a kwoty z nim się zdublują.',
    },
    {
      id: 'q16.4.6',
      kind: 'order',
      prompt: 'Ułóż kroki przypisania zakupów do gazetki.',
      items: [
        'Kliknięcia: osoba, produkt i czas (leaflet_clicks + leaflet_views).',
        'Linie paragonów: osoba, produkt, czas i kwota (receipts + loyalty_cards + receipt_items).',
        'Dla każdej linii sprawdź EXISTS kliknięcia tej osoby i produktu w 7 dniach przed zakupem.',
        'Zsumuj linie i kwoty z flagą, podaj też udział w całym obrocie.',
      ],
      explanation: 'Dwie strony (zdarzenia i zakupy) przygotowujesz osobno, a łączysz je regułą czasu dopiero na końcu.',
    },
  ],
  problems: [
    {
      id: 'p16.4.1',
      title: 'Gazetki w liczbach',
      difficulty: 1,
      story: 'Dział marketingu podsumowuje gazetki z II kwartału: ile razy je otwierano i ile było kliknięć w produkty.',
      task: 'Dla gazetek z `valid_from` od 1 kwietnia 2026, które ktoś otworzył, zwróć `leaflet_id`, `title`, `valid_from`, `views` (otwarcia), `viewers` (różne osoby), `clicks` i `clicks_per_view` (2 miejsca). Sortuj po `valid_from`.',
      hints: [
        '`leaflets → leaflet_views` (JOIN), a potem `LEFT JOIN leaflet_clicks`, żeby nie zgubić otwarć bez kliknięć.',
        'Po złączeniu z kliknięciami otwarcia licz przez `COUNT(DISTINCT v.view_id)`.',
      ],
      solution: LEAFLETS,
      ordered: true,
      wrongSolutions: [
        LEAFLETS.replace('COUNT(DISTINCT v.view_id) AS views', 'COUNT(*) AS views'),
        LEAFLETS.replace('LEFT JOIN leaflet_clicks', 'JOIN leaflet_clicks'),
        LEAFLETS.replace('ROUND(1.0 * COUNT(c.click_id) / COUNT(DISTINCT v.view_id), 2)', 'ROUND(1.0 * COUNT(c.click_id) / COUNT(*), 2)'),
      ],
      insight: {
        id: 'p16.4.1.insight',
        kind: 'choice',
        prompt: 'W maju gazetki miały 152–199 otwarć, w kwietniu i czerwcu 111–144. Kliknięć na otwarcie było jednak w maju mniej (0,58–0,67). W maju trwał test nowego ekranu głównego. Co z tego wynika?',
        options: [
          { text: 'Nowy ekran prawdopodobnie częściej otwierał gazetkę, ale te dodatkowe otwarcia rzadziej kończyły się kliknięciem. Trzeba to sprawdzić w wynikach testu.', correct: true, why: 'Więcej otwarć przy mniejszej liczbie kliknięć na otwarcie to typowy skutek eksponowania gazetki.' },
          { text: 'Majowe gazetki były ciekawsze.', why: 'Zbieżność z testem w kalendarzu jest zbyt wyraźna, żeby ją pominąć.' },
          { text: 'Mniej kliknięć na otwarcie oznacza, że test się nie udał.', why: 'Kliknięć łącznie było w maju więcej. Ocena testu zależy od metryki głównej.' },
        ],
        explanation: 'Wskaźnik „na otwarcie” spada, gdy mianownik rośnie szybciej niż licznik. Zawsze patrz też na liczby bezwzględne.',
      },
    },
    {
      id: 'p16.4.2',
      title: 'Lejek czerwca',
      difficulty: 2,
      story: 'Szefowa produktu chce zobaczyć, gdzie w czerwcu ludzie odpadają w drodze od otwarcia aplikacji do realizacji kuponu.',
      task: 'Weź osoby z co najmniej jedną sesją w czerwcu 2026. Zwróć jeden wiersz z kolumnami: `active_users`, `opened_leaflet` (otworzyli gazetkę w czerwcu), `clicked_product` (otworzyli i kliknęli produkt w czerwcu), `activated_coupon` (do tego aktywowali kupon w czerwcu), `redeemed_coupon` (do tego co najmniej jeden kupon aktywowany w czerwcu został zrealizowany) i `conversion_pct` (zrealizowali / aktywni, 1 miejsce). Kroki są zagnieżdżone: każdy wymaga wszystkich poprzednich.',
      hints: [
        'Jeden wiersz na osobę z flagami `EXISTS (…) AS viewed`, `clicked`, `activated`, `redeemed`.',
        'Kroki: `COUNT(*) FILTER (WHERE viewed AND clicked AND …)`.',
        'Kliknięcie należy do osoby przez `leaflet_views.customer_id`.',
      ],
      solution: FUNNEL,
      ordered: false,
      wrongSolutions: [
        FUNNEL.replace('COUNT(*) FILTER (WHERE viewed AND clicked AND activated) AS activated_coupon', 'COUNT(*) FILTER (WHERE activated) AS activated_coupon'),
        FUNNEL.replace(
          "                 WHERE a.customer_id = j.customer_id\n                   AND a.activated_at >= '2026-06-01' AND a.activated_at < '2026-07-01'\n                   AND a.redeemed_receipt_id IS NOT NULL) AS redeemed",
          '                 WHERE a.customer_id = j.customer_id\n                   AND a.redeemed_receipt_id IS NOT NULL) AS redeemed',
        ),
      ],
      definition: {
        id: 'p16.4.2.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Kogo liczysz w kroku „aktywowali kupon”?',
        options: [
          { text: 'Osoby aktywne w czerwcu, które otworzyły gazetkę, kliknęły produkt i aktywowały kupon w czerwcu.', correct: true, why: 'Krok lejka wymaga wszystkich poprzednich kroków.' },
          { text: 'Wszystkie osoby, które aktywowały kupon w czerwcu.', why: 'To 85 osób, w tym 30 bez kliknięcia w gazetkę. Wtedy to już nie jest lejek.' },
          { text: 'Liczbę aktywacji kuponów w czerwcu.', why: 'Jedna osoba może aktywować kilka kuponów. Lejek liczy osoby.' },
        ],
        explanation: 'Lejek liczy osoby i jest zagnieżdżony. Aktywacje bez gazetki to osobna ścieżka do kuponu. Warto ją pokazać obok lejka.',
      },
      insight: {
        id: 'p16.4.2.insight',
        kind: 'choice',
        prompt: 'Lejek: 260 → 201 → 147 → 55 → 17 (6,5%). Co zaproponujesz szefowej produktu?',
        options: [
          { text: 'Największa strata jest między kliknięciem a aktywacją (147 → 55). Warto sprawdzić, czy kliknięte produkty mają kupon i czy przycisk aktywacji jest widoczny na karcie produktu.', correct: true, why: 'Wskazujesz największy spadek i konkretną hipotezę do sprawdzenia.' },
          { text: 'Najwięcej ludzi odpada na początku (260 → 201), więc trzeba promować gazetkę.', why: 'W liczbach bezwzględnych tak, ale 77% przejścia to dobry wynik. Najsłabszy procent jest dalej.' },
          { text: 'Tylko 6,5% konwersji — kupony nie działają.', why: 'To liczba dla całego lejka. Nie mówi, który krok wymaga poprawy.' },
        ],
        explanation: 'Na rozmowie dobra odpowiedź o lejku wskazuje krok z najniższym przejściem i podaje hipotezę, którą da się sprawdzić.',
      },
    },
    {
      id: 'p16.4.3',
      title: 'Ile sprzedaży przypisać gazetce',
      difficulty: 3,
      story: 'Dyrektor marketingu chce wiedzieć, ile obrotu przynosi gazetka w aplikacji. Zespół przyjmuje regułę: linia paragonu należy do gazetki, gdy ta sama osoba kliknęła ten produkt w gazetce w ciągu 7 dni przed zakupem.',
      task: 'Weź linie paragonów z II kwartału 2026 kupione z kartą przez użytkowników aplikacji (klient karty jest w `app_users`). Kwota linii to `quantity * unit_price - discount_amount`. Dla każdego miesiąca zwróć `month` (typ date), `attributed_lines` (linie przypisane gazetce), `attributed_revenue` (ich kwota, 2 miejsca) i `revenue_share_pct` (udział w kwocie wszystkich linii użytkowników aplikacji w tym miesiącu, 2 miejsca). Sortuj po `month`.',
      hints: [
        'Kliknięcia: `leaflet_clicks` + `leaflet_views` (osoba, produkt, czas).',
        'Flaga na linii: `EXISTS` kliknięcia tej samej osoby i produktu, gdzie `clicked_at < issued_at` i `clicked_at >= issued_at - INTERVAL \'7 days\'`.',
        'Przychód przypisany: `SUM(amount) FILTER (WHERE from_leaflet)`, a udział dziel przez `SUM(amount)`.',
      ],
      solution: ATTRIBUTION,
      ordered: true,
      wrongSolutions: [
        ATTRIBUTION.replace('           WHERE k.customer_id = l.customer_id\n             AND k.product_id = l.product_id', '           WHERE k.product_id = l.product_id'),
        ATTRIBUTION.replace("             AND k.clicked_at < l.issued_at\n             AND k.clicked_at >= l.issued_at - INTERVAL '7 days'", "             AND k.clicked_at > l.issued_at\n             AND k.clicked_at <= l.issued_at + INTERVAL '7 days'"),
        ATTRIBUTION.replace("INTERVAL '7 days'", "INTERVAL '30 days'"),
      ],
      insight: {
        id: 'p16.4.3.insight',
        kind: 'choice',
        prompt: 'Gazetce przypisano 10, 13 i 21 linii, czyli 1,6–3,2% obrotu użytkowników aplikacji. Dyrektor pyta: „Czyli gazetka daje nam 3% sprzedaży?”. Co odpowiesz?',
        options: [
          { text: 'Te 3% to zakupy, przed którymi klient kliknął produkt w gazetce. Część z nich byłaby i tak. Ile gazetka naprawdę dodaje, pokaże test: część osób bez gazetki i porównanie zakupów.', correct: true, why: 'Oddzielasz przypisanie (umowę) od efektu (przyczyny) i proponujesz, jak go zmierzyć.' },
          { text: 'Tak, gazetka odpowiada za 3% sprzedaży.', why: 'Przypisanie nie mówi, czy zakup by się nie odbył bez gazetki.' },
          { text: 'Nie, bo okno 7 dni jest za krótkie — przy 30 dniach wyjdzie więcej.', why: 'Wyjdzie więcej, ale to tylko zmiana umowy, a nie dowód.' },
        ],
        explanation: 'Przypisanie zależy od reguły (okno, ostatnie czy pierwsze kliknięcie). Efekt przyczynowy mierzy się eksperymentem. O tym jest ścieżka 17.',
      },
    },
  ],
};
