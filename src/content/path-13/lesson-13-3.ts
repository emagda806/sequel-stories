import type { Lesson } from '../types';

const SALES_CTE = `s AS (
  SELECT i.product_id, r.issued_at, i.quantity
  FROM receipt_items AS i
  JOIN receipts AS r ON r.receipt_id = i.receipt_id
)`;

const PROMO_UNITS = `WITH ${SALES_CTE}
SELECT p.promotion_id,
       p.product_id,
       p.discount_pct,
       p.ends_on - p.starts_on + 1 AS days,
       COALESCE(SUM(s.quantity), 0) AS units
FROM promotions AS p
LEFT JOIN s ON s.product_id = p.product_id
           AND s.issued_at >= p.starts_on
           AND s.issued_at < p.ends_on + 1
GROUP BY p.promotion_id, p.product_id, p.discount_pct, p.starts_on, p.ends_on
ORDER BY p.promotion_id;`;

/** Sprzedaż sztuk produktu: w promocji, 28 dni przed i 28 dni po; tylko promocje z pełnymi oknami w danych. */
export const WINDOWS_CTE = `${SALES_CTE},
w AS (
  SELECT p.promotion_id,
         p.discount_pct,
         p.ends_on - p.starts_on + 1 AS days,
         COALESCE(SUM(s.quantity) FILTER (WHERE s.issued_at >= p.starts_on AND s.issued_at < p.ends_on + 1), 0) AS units_promo,
         COALESCE(SUM(s.quantity) FILTER (WHERE s.issued_at < p.starts_on), 0) AS units_before,
         COALESCE(SUM(s.quantity) FILTER (WHERE s.issued_at >= p.ends_on + 1), 0) AS units_after
  FROM promotions AS p
  LEFT JOIN s ON s.product_id = p.product_id
             AND s.issued_at >= p.starts_on - 28
             AND s.issued_at < p.ends_on + 29
  WHERE p.starts_on >= '2025-01-29'
    AND p.ends_on <= '2026-06-02'
  GROUP BY p.promotion_id, p.discount_pct, p.starts_on, p.ends_on
)`;

const UPLIFT = `WITH ${WINDOWS_CTE}
SELECT promotion_id,
       ROUND(units_promo / days, 2) AS daily_promo,
       ROUND(units_before / 28, 2) AS daily_base,
       ROUND((units_promo / days) / NULLIF(units_before / 28, 0), 2) AS uplift
FROM w
ORDER BY promotion_id;`;

const BY_DISCOUNT = `WITH ${WINDOWS_CTE}
SELECT discount_pct,
       COUNT(*) AS promotions,
       ROUND(SUM(units_promo / days) / SUM(units_before / 28), 2) AS uplift,
       ROUND(SUM(units_after / 28) / SUM(units_before / 28), 2) AS after_ratio
FROM w
GROUP BY discount_pct
ORDER BY discount_pct;`;

export const lesson133: Lesson = {
  id: '13.3',
  title: 'Efekt promocji',
  summary: 'Sprzedaż w promocji a linia bazowa, okna przed i po, uplift dzienny, dołek po promocji, uśrednianie wielu promocji.',
  sprite: 'coin',
  card: {
    intro:
      'Pytanie „czy promocja zadziałała?” znaczy: ile **więcej** sprzedaliśmy, niż sprzedalibyśmy bez niej. Tego „bez niej” nie widać, więc szacuje się **linię bazową** — zwykle średnią sprzedaż dzienną z okresu tuż przed promocją (tu: 28 dni).\n\n- **uplift** = sprzedaż dzienna w promocji / sprzedaż dzienna bazowa (2,0 = dwa razy więcej),\n- **dołek po promocji**: klienci robią zapasy, więc tuż po promocji sprzedaż spada poniżej bazy; porównuje się 28 dni po z 28 dniami przed.\n\nPromocje trwają różnie długo, dlatego porównuje się sprzedaż **dzienną**, nie łączną.',
    blocks: [
      { kind: 'syntax', code: "LEFT JOIN s ON s.product_id = p.product_id\n           AND s.issued_at >= p.starts_on - 28      -- od 28 dni przed\n           AND s.issued_at <  p.ends_on + 29        -- do 28 dni po\n\nSUM(quantity) FILTER (WHERE issued_at >= starts_on AND issued_at < ends_on + 1)  -- w promocji\nSUM(quantity) FILTER (WHERE issued_at <  starts_on)                               -- przed\n\nuplift = (units_promo / days) / NULLIF(units_before / 28, 0)" },
      {
        kind: 'example',
        title: 'Promocje w danych',
        sql: 'SELECT promotion_id, name, product_id, discount_pct, starts_on, ends_on,\n       ends_on - starts_on + 1 AS days\nFROM promotions\nORDER BY starts_on;',
        note: '`date - date` to liczba dni. Promocja od 6 do 26 stycznia trwa 21 dni — stąd `+ 1`.',
      },
      {
        kind: 'why',
        title: 'Dlaczego okna muszą mieścić się w danych?',
        text: 'Dane zaczynają się 2025-01-01 i kończą 2026-06-30. Promocja z 6 stycznia 2025 nie ma 28 dni historii, a promocja kończąca się 8 czerwca 2026 — 28 dni po. Puste okno daje zerową bazę i fałszywy, nieskończony uplift. Dlatego bierzemy tylko promocje z `starts_on >= 2025-01-29` i `ends_on <= 2026-06-02`.',
      },
      {
        kind: 'pitfall',
        text: '`issued_at BETWEEN starts_on AND ends_on` gubi ostatni dzień promocji: `ends_on` to północ, a paragon z 26 stycznia o 15:00 jest „później”. Używaj `< ends_on + 1`.',
      },
      {
        kind: 'pitfall',
        text: 'Średnia upliftów pojedynczych promocji jest zdominowana przez promocje z małą bazą: 1 sztuka przed i 8 w promocji to uplift kilkanaście razy. Przy podsumowaniu dziel **sumy**: `SUM(dzienna w promocji) / SUM(dzienna bazowa)`.',
      },
    ],
  },
  quiz: [
    {
      id: 'q13.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij sprzedaż w czasie promocji i w 28 dniach przed nią (złączenie już ogranicza dane do okna wokół promocji).',
      template: 'SUM(s.quantity) FILTER (WHERE s.issued_at >= p.starts_on AND s.issued_at < p.ends_on {{0}}) AS units_promo,\nSUM(s.quantity) FILTER (WHERE s.issued_at {{1}} p.starts_on) AS units_before',
      gaps: [
        { options: ['+ 1', '- 1', ''], answer: '+ 1', why: { '- 1': 'Zgubisz dwa ostatnie dni promocji.', '': '`< ends_on` gubi ostatni dzień promocji.' } },
        { options: ['<', '<=', '>'], answer: '<', why: { '<=': 'Paragony z pierwszego dnia o północy trafiłyby do „przed”.', '>': 'To sprzedaż w promocji i po niej.' } },
      ],
      explanation: 'Półotwarte przedziały `[od, do + 1)` nie gubią ani nie dublują dni.',
    },
    {
      id: 'q13.3.2',
      kind: 'choice',
      prompt: 'Promocja trwała 14 dni i sprzedano 42 sztuki. W 28 dniach przed sprzedano 28 sztuk. Ile wynosi uplift?',
      options: [
        { text: '3,0', correct: true, why: '42 / 14 = 3 dziennie; 28 / 28 = 1 dziennie; 3 / 1 = 3.' },
        { text: '1,5', why: 'To porównanie łącznej sprzedaży (42 / 28), bez uwzględnienia długości okresów.' },
        { text: '0,5', why: 'Odwrócone okresy.' },
      ],
      explanation: 'Uplift liczy się na sprzedaży dziennej, bo okresy mają różne długości.',
    },
    {
      id: 'q13.3.3',
      kind: 'bug',
      prompt: 'Uplift wychodzi dla wielu promocji mniejszy niż w rzeczywistości. Który fragment jest błędny?',
      fragments: [
        'LEFT JOIN s ON s.product_id = p.product_id\n',
        '           AND s.issued_at BETWEEN p.starts_on AND p.ends_on\n',
        'GROUP BY p.promotion_id',
      ],
      bugIndex: 1,
      fixedSql: '           AND s.issued_at >= p.starts_on AND s.issued_at < p.ends_on + 1',
      fragmentWhy: { 0: 'Sprzedaż łączymy po produkcie promocji — dobrze.', 2: 'Grupowanie po promocji jest właściwe.' },
      explanation: '`issued_at` to znacznik czasu; `BETWEEN … AND ends_on` kończy się o północy ostatniego dnia.',
    },
    {
      id: 'q13.3.4',
      kind: 'choice',
      prompt: 'Uplift promocji: 2,5. W 28 dniach po promocji sprzedaż dzienna wyniosła 0,6 bazy. Co to sugeruje?',
      options: [
        { text: 'Część „dodatkowej” sprzedaży to zakupy przesunięte w czasie — klienci zrobili zapas.', correct: true, why: 'Dołek po promocji zjada część efektu.' },
        { text: 'Produkt przestał się podobać klientom.', why: 'Spadek tuż po promocji to typowy efekt zapasów, nie zmiana gustu.' },
        { text: 'Promocja nie miała żadnego efektu.', why: 'Miała — ale netto mniejszy, niż pokazuje sam uplift.' },
      ],
      explanation: 'Efekt netto = wzrost w promocji − spadek po promocji (w sztukach).',
    },
    {
      id: 'q13.3.5',
      kind: 'choice',
      prompt: 'Dlaczego w podsumowaniu dzielić sumy (`SUM(dzienna w promocji) / SUM(dzienna bazowa)`), a nie uśredniać upliftów?',
      options: [
        { text: 'Bo pojedyncze promocje z bazą bliską zera dają ogromne uplifty i zawyżają średnią.', correct: true, why: 'Iloraz sum waży promocje sprzedażą, więc skrajności z małą bazą nie dominują.' },
        { text: 'Bo `AVG` nie działa na ilorazach.', why: 'Działa, tylko daje mylący wynik.' },
        { text: 'To bez różnicy.', why: 'Przy różnych bazach wyniki mocno się różnią.' },
      ],
      explanation: 'Ta sama zasada co średni koszyk (obrót / paragony) zamiast średniej ze średnich.',
    },
    {
      id: 'q13.3.6',
      kind: 'choice',
      prompt: 'Jaką linię bazową wybrać dla lodów w promocji w lipcu?',
      options: [
        { text: 'Sprzedaż z lipca poprzedniego roku (skorygowaną o trend) — 28 dni przed promocją to jeszcze inna pora roku.', correct: true, why: 'Przy silnej sezonowości okno przed promocją zaniża bazę.' },
        { text: '28 dni przed promocją — zawsze.', why: 'Dla produktów sezonowych czerwiec to nie lipiec.' },
        { text: 'Średnia z całego roku.', why: 'Zimowe miesiące zaniżą bazę i zawyżą uplift.' },
      ],
      explanation: 'Linia bazowa to założenie. Okno przed promocją jest proste i dobre dla produktów bez wyraźnej sezonowości.',
    },
  ],
  problems: [
    {
      id: 'p13.3.1',
      title: 'Sprzedaż w promocji',
      difficulty: 1,
      story: 'Dział promocji chce zestawienia: ile sztuk promowanego produktu sprzedano w czasie każdej promocji.',
      task: 'Dla każdej promocji zwróć `promotion_id`, `product_id`, `discount_pct`, `days` (długość promocji w dniach, z oboma końcami) i `units` — sumę `quantity` tego produktu na paragonach od `starts_on` do `ends_on` włącznie (0, gdy nic nie sprzedano). Sortuj po `promotion_id`.',
      hints: ['`LEFT JOIN` sprzedaży po produkcie i dacie — promocje bez sprzedaży muszą zostać.', 'Warunek dat: `issued_at >= starts_on AND issued_at < ends_on + 1`.', '`COALESCE(SUM(...), 0)`.'],
      solution: PROMO_UNITS,
      ordered: true,
      wrongSolutions: [
        PROMO_UNITS.replace('           AND s.issued_at >= p.starts_on\n           AND s.issued_at < p.ends_on + 1', '           AND s.issued_at BETWEEN p.starts_on AND p.ends_on'),
        PROMO_UNITS.replace('p.ends_on - p.starts_on + 1 AS days', 'p.ends_on - p.starts_on AS days'),
        PROMO_UNITS.replace('LEFT JOIN s ON', 'JOIN s ON'),
      ],
    },
    {
      id: 'p13.3.2',
      title: 'Uplift każdej promocji',
      difficulty: 2,
      story: 'Teraz dział promocji chce wiedzieć, ile razy więcej sprzedawała każda promocja w porównaniu z normalnymi dniami.',
      task: 'Dla promocji, które mają w danych pełne 28 dni przed i 28 dni po (`starts_on >= 2025-01-29`, `ends_on <= 2026-06-02`), zwróć `promotion_id`, `daily_promo` (sztuki dziennie w promocji), `daily_base` (sztuki dziennie w 28 dniach przed promocją) — oba 2 miejsca — i `uplift` (iloraz dziennych, 2 miejsca; NULL, gdy baza jest zerowa). Linię bazową ustal w pytaniu o definicję. Sortuj po `promotion_id`.',
      hints: ['Jedno złączenie sprzedaży z oknem od `starts_on - 28` do `ends_on + 29` (bez końca), potem `SUM(...) FILTER (WHERE ...)` dla każdego okresu.', 'Dzielenie przez zero: `NULLIF(units_before / 28, 0)`.', 'Zaokrąglaj na końcu — uplift licz z niezaokrąglonych wartości.'],
      solution: UPLIFT,
      ordered: true,
      wrongSolutions: [
        UPLIFT.replace('ROUND((units_promo / days) / NULLIF(units_before / 28, 0), 2)', 'ROUND(units_promo / NULLIF(units_before, 0), 2)'),
        UPLIFT.replace("  WHERE p.starts_on >= '2025-01-29'\n    AND p.ends_on <= '2026-06-02'\n", ''),
      ],
      definition: {
        id: 'p13.3.2.definition',
        kind: 'choice',
        prompt: 'Co przyjąć za sprzedaż „bez promocji”, z którą porównasz sprzedaż w promocji?',
        options: [
          { text: 'Średnią sprzedaż dzienną z 28 dni tuż przed promocją.', correct: true, why: 'Najbliższy okres bez promocji; dobre przybliżenie dla produktów bez silnej sezonowości.' },
          { text: 'Sprzedaż z 28 dni po promocji.', why: 'Po promocji często jest dołek (zapasy klientów) — baza byłaby zaniżona.' },
          { text: 'Średnią sprzedaż z całego okresu danych.', why: 'Obejmuje też dni promocji innych akcji i inne pory roku.' },
        ],
        explanation: 'Okno 28 dni = 4 pełne tygodnie, więc każdy dzień tygodnia jest w bazie tyle samo razy.',
      },
    },
    {
      id: 'p13.3.3',
      title: 'Czy większy rabat się opłaca',
      difficulty: 3,
      story: 'Dyrektorka handlowa pyta, czy promocje −30% działają lepiej niż −15% i czy po promocjach sprzedaż siada.',
      task: 'Dla tych samych promocji (pełne okna) zwróć dla każdego `discount_pct`: `promotions` (liczba promocji), `uplift` — suma sprzedaży dziennych w promocji / suma sprzedaży dziennych bazowych — i `after_ratio` — suma sprzedaży dziennych w 28 dniach po / suma bazowych (oba 2 miejsca). Sortuj po `discount_pct`.',
      hints: ['Wykorzystaj CTE z poprzedniego zadania i dodaj sprzedaż po promocji: `FILTER (WHERE s.issued_at >= p.ends_on + 1)`.', 'Dziel sumy, nie uśredniaj upliftów: `SUM(units_promo / days) / SUM(units_before / 28)`.'],
      solution: BY_DISCOUNT,
      ordered: true,
      wrongSolutions: [
        BY_DISCOUNT.replace('ROUND(SUM(units_promo / days) / SUM(units_before / 28), 2)', 'ROUND(AVG((units_promo / days) / NULLIF(units_before / 28, 0)), 2)'),
        BY_DISCOUNT.replace('ROUND(SUM(units_promo / days) / SUM(units_before / 28), 2)', 'ROUND(SUM(units_promo) / SUM(units_before), 2)'),
      ],
      insight: {
        id: 'p13.3.3.insight',
        kind: 'choice',
        prompt: 'Uplift: −10%: 2,98, −15%: 2,75, −20%: 3,04, −25%: 3,01, −30%: 4,65. Po promocji (after_ratio): od 0,71 do 1,68. W grupach jest 4–12 promocji. Co z tego wynika?',
        options: [
          { text: 'Promocje zwykle potrajają sprzedaż; −30% wypada najlepiej, ale grupy są małe, a sprzedaż po promocji nie wskazuje jednoznacznie na dołek. Wniosek: testować −30%, mierząc też koszt rabatu.', correct: true, why: 'Kierunek, ostrożność co do liczności i brakujący element — koszt.' },
          { text: 'Zawsze dawać −30%, bo daje największy uplift.', why: 'Uplift nie uwzględnia kosztu rabatu ani marży; przy 9 promocjach to też za mało na regułę.' },
          { text: 'Promocje nie działają, bo po nich sprzedaż czasem spada.', why: 'Uplift ok. 3 to wyraźny efekt; after_ratio nie jest systematycznie poniżej 1.' },
        ],
        explanation: 'Uplift w sztukach to połowa odpowiedzi. Opłacalność wymaga marży: czy dodatkowe sztuki pokryły rabat dany na **wszystkie** sztuki w promocji, także te, które klienci kupiliby i tak.',
      },
    },
  ],
};
