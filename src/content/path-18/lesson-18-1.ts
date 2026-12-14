import type { Lesson } from '../types';

const CHANNELS = `SELECT channel,
       COUNT(*) AS users,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM app_users
GROUP BY channel
ORDER BY users DESC, channel;`;

const SPECIAL_LEAFLETS = `SELECT title, valid_from, pages
FROM leaflets
WHERE title <> 'Gazetka tygodniowa'
ORDER BY valid_from;`;

const REFERRALS = `SELECT c.first_name || ' ' || c.last_name AS referred,
       r.first_name || ' ' || r.last_name AS referrer,
       u.installed_at::date AS installed_on
FROM app_users AS u
JOIN customers AS c ON c.customer_id = u.customer_id
JOIN customers AS r ON r.customer_id = u.referred_by
ORDER BY u.installed_at;`;

export const lesson181: Lesson = {
  id: '18.1',
  title: 'Rozmowa z HR',
  summary: 'Malinki z HR pytają o teorię SQL, metryki produktu i pracę z ludźmi. 30 pytań i rozgrzewka na danych aplikacji.',
  sprite: 'heart',
  card: {
    intro:
      'Malinki z działu HR witają Cię w gabinecie na ostatnim piętrze. „Zanim Banan z IT da Ci zadania na czas, porozmawiamy. Sprawdzamy, czy rozumiesz, **dlaczego** zapytanie działa, a nie tylko czy umiesz je napisać.”',
    blocks: [
      {
        kind: 'text',
        text: 'Rekrutacja do zespołu danych w dużych firmach technologicznych ma zwykle kilka etapów. Ten finał je odtwarza. Pytania i zadania są napisane od nowa na danych Truskaweczki, a wzorujemy się na typach zadań, które kandydaci opisują po rozmowach w Meta, Spotify, Netflix, Amazon czy Google.',
      },
      {
        kind: 'table',
        headers: ['Etap', 'Kto pyta', 'Co sprawdza'],
        rows: [
          ['Rozmowa z HR', 'Malinki', 'teoria SQL, metryki, komunikacja'],
          ['Screen techniczny (3 zestawy)', 'Banan z IT', '5 zadań łatwych lub średnich i 1 trudne, na czas'],
          ['Rundy tematyczne', 'Banan i Malinki', 'definicja metryki → SQL → wniosek'],
          ['Finał', 'Pomidor, prezes', 'jeden duży case i decyzja biznesowa'],
        ],
      },
      {
        kind: 'text',
        text: 'Zadania są głównie na danych **aplikacji mobilnej**, które znasz ze ścieżki 16 (działa od 1 września 2025). Tabele: `app_users` (instalacje, kanał, kto polecił, grupa testu A/B), `app_sessions` (otwarcia aplikacji), `leaflets`, `leaflet_views` i `leaflet_clicks` (gazetka), `coupon_offers` i `coupon_activations` (kupony w aplikacji), `shake_plays` (gra „Potrząśnij truskawką”), `search_events` (wyszukiwarka), `product_reviews` (oceny) i `vouchers` (bony za punkty z karty).',
      },
      {
        kind: 'example',
        title: 'Rozgrzewka: skąd przychodzą użytkownicy',
        sql: CHANNELS,
        note: '`SUM(COUNT(*)) OVER ()` to suma wszystkich grup policzona obok każdej grupy — gotowy mianownik do udziału procentowego.',
      },
      {
        kind: 'why',
        title: 'Jak odpowiadać na pytania teoretyczne',
        text: 'Najpierw krótka definicja, potem przykład na danych, na końcu pułapka. Na przykład: „UNION usuwa duplikaty, UNION ALL nie. Przy sklejaniu sesji z dwóch systemów biorę UNION ALL, bo dwie identyczne sesje to dwie różne wizyty. UNION jest też wolniejszy, bo musi sortować albo haszować.”',
      },
      {
        kind: 'pitfall',
        text: 'Na rozmowie liczy się głośne myślenie. Gdy nie znasz odpowiedzi, powiedz, jak byś ją sprawdziła — na przykład „uruchomiłabym to na trzech wierszach z NULL-em”. To lepsze niż zgadywanie.',
      },
      {
        kind: 'example',
        title: 'Kto kogo polecił (złączenie tabeli z samą sobą)',
        sql: REFERRALS.replace('ORDER BY u.installed_at;', 'ORDER BY u.installed_at\nLIMIT 5;'),
        note: 'Tabela `customers` występuje dwa razy, pod dwoma aliasami: raz jako polecony, raz jako polecający.',
      },
    ],
  },
  quiz: [
    // ---------- podstawy
    {
      id: 'q18.1.1',
      kind: 'choice',
      prompt: '„Czym różni się WHERE od HAVING?”',
      options: [
        { text: 'WHERE filtruje wiersze przed grupowaniem, HAVING filtruje grupy po agregacji.', correct: true, why: 'Dlatego `HAVING COUNT(*) > 5` działa, a `WHERE COUNT(*) > 5` nie.' },
        { text: 'To synonimy, HAVING jest nowszym zapisem.', why: 'Działają na różnych etapach zapytania.' },
        { text: 'HAVING działa tylko z ORDER BY.', why: 'HAVING jest związane z GROUP BY, nie z sortowaniem.' },
      ],
      explanation: 'Kolejność logiczna: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY. Warunek na pojedyncze wiersze daj do WHERE — zmniejszy dane przed grupowaniem.',
    },
    {
      id: 'q18.1.2',
      kind: 'gap',
      prompt: 'Uzupełnij odpowiedź na pytanie „UNION czy UNION ALL?”.',
      template: '{{0}} usuwa duplikaty, {{1}} zostawia wszystkie wiersze i jest szybszy.',
      gaps: [
        { options: ['UNION', 'UNION ALL', 'INTERSECT'], answer: 'UNION', why: { 'UNION ALL': 'UNION ALL właśnie zostawia duplikaty.', INTERSECT: 'INTERSECT zwraca część wspólną, a nie sumę zbiorów.' } },
        { options: ['UNION ALL', 'UNION', 'EXCEPT'], answer: 'UNION ALL', why: { UNION: 'UNION musi wyszukać duplikaty, więc pracuje więcej.', EXCEPT: 'EXCEPT to różnica zbiorów.' } },
      ],
      explanation: 'Domyślnie wybieraj UNION ALL. UNION tylko wtedy, gdy świadomie chcesz usunąć powtórzenia.',
    },
    {
      id: 'q18.1.3',
      kind: 'choice',
      prompt: 'W `app_users` jest 287 wierszy, w `coupon_activations` część klientów ma po kilka aktywacji, a część żadnej. Ile wierszy zwróci `app_users LEFT JOIN coupon_activations USING (customer_id)`?',
      options: [
        { text: 'Co najmniej 287: klient bez aktywacji daje 1 wiersz, klient z 5 aktywacjami daje 5.', correct: true, why: 'LEFT JOIN zachowuje każdy wiersz z lewej i mnoży go przez liczbę dopasowań.' },
        { text: 'Dokładnie 287.', why: 'Tylko gdy każdy klient ma najwyżej jedną aktywację.' },
        { text: 'Tyle, ile jest aktywacji.', why: 'To byłby INNER JOIN — i też bez klientów bez aktywacji.' },
      ],
      explanation: 'Pytanie o liczbę wierszy po złączeniu pada na niemal każdej rozmowie. Myśl o relacji: 1:N mnoży wiersze z lewej strony.',
    },
    {
      id: 'q18.1.4',
      kind: 'gap',
      prompt: 'Trzy sklepy mają obroty 100, 100, 80. Uzupełnij numery, które nadadzą im funkcje rankingowe.',
      template: 'ROW_NUMBER: 1, 2, {{0}}   RANK: 1, 1, {{1}}   DENSE_RANK: 1, 1, {{2}}',
      gaps: [
        { options: ['3', '2'], answer: '3', why: { 2: 'ROW_NUMBER zawsze numeruje kolejno, bez powtórzeń.' } },
        { options: ['3', '2'], answer: '3', why: { 2: 'RANK zostawia lukę po remisie: dwa miejsca 1, potem 3.' } },
        { options: ['2', '3'], answer: '2', why: { 3: 'DENSE_RANK nie zostawia luk po remisie.' } },
      ],
      explanation: 'Do „top 3 w grupie” z remisami zwykle bierze się DENSE_RANK albo RANK. ROW_NUMBER — gdy potrzebny dokładnie jeden wiersz (np. deduplikacja).',
    },
    {
      id: 'q18.1.5',
      kind: 'choice',
      prompt: 'Co zwróci `SELECT COUNT(*), COUNT(referred_by), COUNT(DISTINCT referred_by) FROM app_users`?',
      options: [
        { text: 'Liczbę użytkowników, liczbę poleconych (bez NULL) i liczbę różnych polecających.', correct: true, why: '`COUNT(kolumna)` pomija NULL, `COUNT(DISTINCT …)` liczy różne wartości.' },
        { text: 'Trzy takie same liczby.', why: 'NULL-e i powtórzenia sprawiają, że liczby się różnią.' },
        { text: 'Błąd: nie można mieszać COUNT(*) z COUNT(kolumna).', why: 'Można — to trzy niezależne agregaty.' },
      ],
      explanation: 'Różnica między `COUNT(*)` a `COUNT(kolumna)` to klasyczne pytanie o NULL-e.',
    },
    {
      id: 'q18.1.6',
      kind: 'bug',
      prompt: 'Zapytanie miało zwrócić użytkowników bez polecającego, ale zwraca 0 wierszy. Gdzie jest błąd?',
      fragments: ['SELECT customer_id', '\nFROM app_users', '\nWHERE referred_by = NULL;'],
      bugIndex: 2,
      fixedSql: 'SELECT customer_id\nFROM app_users\nWHERE referred_by IS NULL;',
      fragmentWhy: { 0: 'Lista kolumn jest poprawna.', 1: 'Tabela jest właściwa.' },
      explanation: 'Porównanie z NULL przez `=` daje NULL (nieznane), a WHERE przepuszcza tylko prawdę. Do NULL-a służy `IS NULL`.',
    },
    {
      id: 'q18.1.7',
      kind: 'order',
      prompt: 'Ułóż etapy w kolejności, w jakiej baza **logicznie** wykonuje zapytanie.',
      items: ['FROM / JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT (z funkcjami okna)', 'ORDER BY', 'LIMIT'],
      explanation: 'Dlatego alias z SELECT nie działa w WHERE, ale działa w ORDER BY. Funkcje okna liczą się po HAVING — nie da się ich użyć w WHERE bez podzapytania.',
    },
    {
      id: 'q18.1.8',
      kind: 'choice',
      prompt: 'Dlaczego `WHERE ROW_NUMBER() OVER (…) = 1` kończy się błędem?',
      options: [
        { text: 'Funkcje okna liczą się po WHERE, więc trzeba je policzyć w CTE albo podzapytaniu i filtrować piętro wyżej.', correct: true, why: 'To bezpośredni skutek kolejności wykonania.' },
        { text: 'ROW_NUMBER wymaga GROUP BY.', why: 'Funkcje okna nie potrzebują GROUP BY.' },
        { text: 'Bo `= 1` trzeba zapisać jako `IS 1`.', why: '`IS` służy do NULL i wartości logicznych.' },
      ],
      explanation: 'W BigQuery i Snowflake jest skrót `QUALIFY ROW_NUMBER() OVER (…) = 1`. W PostgreSQL go nie ma — używa się CTE.',
    },
    {
      id: 'q18.1.9',
      kind: 'choice',
      prompt: 'Lista `referred_by` zawiera NULL-e. Ile wierszy zwróci `SELECT * FROM customers WHERE customer_id NOT IN (SELECT referred_by FROM app_users)`?',
      options: [
        { text: '0 — przez NULL na liście warunek NOT IN nigdy nie jest prawdziwy.', correct: true, why: '`x NOT IN (1, NULL)` to `x <> 1 AND x <> NULL`, a drugi człon jest zawsze nieznany.' },
        { text: 'Wszystkich klientów, którzy nikogo nie polecili.', why: 'Tak działałoby `NOT EXISTS` albo `NOT IN` z odfiltrowanym NULL.' },
        { text: 'Błąd składni.', why: 'Zapytanie jest poprawne składniowo — i właśnie dlatego ta pułapka jest groźna.' },
      ],
      explanation: 'Bezpieczne wersje: `NOT EXISTS (…)` albo `NOT IN (SELECT referred_by FROM app_users WHERE referred_by IS NOT NULL)`.',
    },
    {
      id: 'q18.1.10',
      kind: 'choice',
      prompt: 'Czym różni się podzapytanie skorelowane od zwykłego?',
      options: [
        { text: 'Skorelowane odwołuje się do kolumny zapytania zewnętrznego i logicznie liczy się dla każdego jego wiersza.', correct: true, why: 'Np. `WHERE EXISTS (SELECT 1 FROM app_sessions s WHERE s.customer_id = u.customer_id)`.' },
        { text: 'Skorelowane zawsze jest w FROM.', why: 'Zwykle stoi w WHERE albo SELECT.' },
        { text: 'Zwykłe nie może zwracać wielu wierszy.', why: 'Zwykłe podzapytanie z IN zwraca listę wartości.' },
      ],
      explanation: 'Optymalizator często zamienia EXISTS na złączenie, więc „skorelowane = wolne” to mit — ale warto to umieć uzasadnić planem (EXPLAIN).',
    },
    {
      id: 'q18.1.11',
      kind: 'choice',
      prompt: '„CTE czy podzapytanie?” — która odpowiedź jest najlepsza?',
      options: [
        { text: 'Logicznie to samo. CTE wybieram dla czytelności i gdy ten sam wynik pośredni użyję kilka razy; rekurencja wymaga CTE.', correct: true, why: 'Pokazuje, że znasz różnicę i masz kryterium wyboru.' },
        { text: 'CTE jest zawsze szybsze.', why: 'W PostgreSQL 12+ CTE zwykle jest wklejane jak podzapytanie — czas bywa ten sam.' },
        { text: 'Podzapytania są przestarzałe.', why: 'Są w pełni poprawne i często krótsze.' },
      ],
      explanation: 'Na rozmowie dobrze brzmi kryterium („czytelność, reużycie, rekurencja”), a nie dogmat.',
    },
    {
      id: 'q18.1.12',
      kind: 'bug',
      prompt: 'Miało wyjść: wszyscy użytkownicy i liczba ich aktywacji w czerwcu (także 0). Wychodzą tylko aktywni. Gdzie błąd?',
      fragments: ['SELECT u.customer_id, COUNT(a.activation_id) AS june_activations', '\nFROM app_users AS u\nLEFT JOIN coupon_activations AS a ON a.customer_id = u.customer_id', "\nWHERE a.activated_at >= '2026-06-01'", '\nGROUP BY u.customer_id;'],
      bugIndex: 2,
      fixedSql: "SELECT u.customer_id, COUNT(a.activation_id) AS june_activations\nFROM app_users AS u\nLEFT JOIN coupon_activations AS a\n  ON a.customer_id = u.customer_id\n AND a.activated_at >= '2026-06-01'\nGROUP BY u.customer_id;",
      fragmentWhy: { 0: '`COUNT(a.activation_id)` poprawnie da 0 dla klienta bez dopasowania.', 1: 'LEFT JOIN jest właściwy.', 3: 'Grupowanie jest poprawne.' },
      explanation: 'Warunek na prawą tabelę w WHERE wyrzuca wiersze z NULL-em, czyli zamienia LEFT JOIN w INNER JOIN. Taki warunek przenosi się do ON.',
    },
    {
      id: 'q18.1.13',
      kind: 'choice',
      prompt: 'Odsetek realizacji kuponów liczony jako `COUNT(redeemed_receipt_id) / COUNT(*)` wychodzi 0. Dlaczego?',
      options: [
        { text: 'Dzielenie liczb całkowitych obcina wynik — trzeba `100.0 *` albo rzutowania na numeric.', correct: true, why: 'Na przykład 170 / 916 w liczbach całkowitych to 0.' },
        { text: 'COUNT pomija wszystkie wiersze z NULL.', why: '`COUNT(*)` liczy wszystkie wiersze.' },
        { text: 'Bo brakuje GROUP BY.', why: 'Bez GROUP BY cała tabela to jedna grupa — to poprawne.' },
      ],
      explanation: 'W PostgreSQL `integer / integer` daje integer. W BigQuery `/` zawsze daje FLOAT64, a dzielenie całkowite to `DIV()` — warto o tym wspomnieć.',
    },
    {
      id: 'q18.1.14',
      kind: 'choice',
      prompt: 'Suma wartości bonów wyszła trzy razy za duża. Zapytanie łączy `loyalty_cards` z `vouchers` i z `receipts` (paragony tej karty), a potem robi `SUM(v.value)`. Co się stało?',
      options: [
        { text: 'Złączenie z drugą tabelą 1:N (paragony) zmnożyło każdy bon przez liczbę paragonów karty.', correct: true, why: 'To „fan-out”: dwie niezależne relacje 1:N w jednym złączeniu.' },
        { text: 'SUM liczy NULL jako 1.', why: 'SUM pomija NULL.' },
        { text: 'Trzeba było użyć AVG.', why: 'AVG też byłoby zawyżone przez zmultiplikowane wiersze — i nie jest sumą.' },
      ],
      explanation: 'Rozwiązanie: zagregować każdą tabelę osobno (CTE) i dopiero potem złączyć wyniki po kluczu karty.',
    },
    {
      id: 'q18.1.15',
      kind: 'choice',
      prompt: 'Czym różnią się DELETE, TRUNCATE i DROP?',
      options: [
        { text: 'DELETE usuwa wybrane wiersze (z WHERE), TRUNCATE szybko czyści całą tabelę, DROP usuwa tabelę razem ze strukturą.', correct: true, why: 'Po DROP tabeli już nie ma; po TRUNCATE jest pusta.' },
        { text: 'To trzy nazwy tego samego.', why: 'Mają inny zakres i koszt.' },
        { text: 'TRUNCATE usuwa tylko duplikaty.', why: 'TRUNCATE usuwa wszystkie wiersze.' },
      ],
      explanation: 'W PostgreSQL wszystkie trzy da się wycofać w transakcji. W wielu innych bazach TRUNCATE i DROP zatwierdzają się od razu.',
    },
    {
      id: 'q18.1.16',
      kind: 'choice',
      prompt: 'Kiedy indeks na `app_sessions(customer_id, started_at)` **nie** pomoże?',
      options: [
        { text: "Przy warunku tylko na `started_at`, np. `WHERE started_at >= '2026-06-01'` bez `customer_id`.", correct: true, why: 'Indeks złożony działa od lewej kolumny. Bez `customer_id` trudno z niego skorzystać.' },
        { text: 'Przy `WHERE customer_id = 42`.', why: 'To dokładnie lewa kolumna indeksu.' },
        { text: "Przy `WHERE customer_id = 42 AND started_at >= '2026-06-01'`.", why: 'Idealny przypadek dla tego indeksu.' },
      ],
      explanation: 'Kolejność kolumn w indeksie złożonym ma znaczenie: najpierw kolumna z warunkiem równości, potem zakres.',
    },
    {
      id: 'q18.1.17',
      kind: 'choice',
      prompt: '`SUM(x) OVER (ORDER BY day)` — dwa wiersze mają ten sam `day`. Co pokaże suma narastająca w obu?',
      options: [
        { text: 'Tę samą wartość: sumę łącznie z oboma wierszami, bo domyślna ramka to RANGE i remisy wchodzą razem.', correct: true, why: 'Domyślnie: `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.' },
        { text: 'Różne wartości, rosnące wiersz po wierszu.', why: 'Tak działa ramka `ROWS`, a nie domyślna.' },
        { text: 'Błąd z powodu remisu.', why: 'Remisy są dozwolone.' },
      ],
      explanation: 'Chcesz rosnąco wiersz po wierszu — dodaj unikalny klucz do ORDER BY albo napisz `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.',
    },
    {
      id: 'q18.1.18',
      kind: 'bug',
      prompt: 'Zapytanie kończy się błędem „column must appear in the GROUP BY clause”. Który fragment trzeba poprawić?',
      fragments: ['SELECT u.platform, u.channel, COUNT(*) AS users', '\nFROM app_users AS u', '\nGROUP BY u.platform;'],
      bugIndex: 2,
      fixedSql: 'SELECT u.platform, u.channel, COUNT(*) AS users\nFROM app_users AS u\nGROUP BY u.platform, u.channel;',
      fragmentWhy: { 0: 'Można też usunąć `u.channel` z SELECT — ale wtedy zmienia się wynik. Pytanie dotyczy brakującej kolumny w grupowaniu.', 1: 'Tabela jest właściwa.' },
      explanation: 'Każda kolumna w SELECT musi być w GROUP BY albo w agregacie. MySQL w starym trybie przepuszczał takie zapytania i zwracał przypadkową wartość — PostgreSQL nie.',
    },
    // ---------- metryki produktu
    {
      id: 'q18.1.19',
      kind: 'choice',
      prompt: 'DAU/MAU w czerwcu wynosi 0,30. Co to znaczy?',
      options: [
        { text: 'Przeciętny miesięczny użytkownik otwiera aplikację w około 30% dni miesiąca (ok. 9 dni z 30).', correct: true, why: 'Średni DAU podzielony przez MAU to „lepkość” aplikacji.' },
        { text: '30% użytkowników odinstalowało aplikację.', why: 'DAU/MAU nie mierzy odinstalowań.' },
        { text: 'Aplikacja ma 30% dziennego wzrostu.', why: 'To wskaźnik zaangażowania, a nie wzrostu.' },
      ],
      explanation: 'DAU/MAU (stickiness) to częste pytanie w Meta. Dla aplikacji zakupowej 0,2–0,3 to dobry wynik, bo zakupów nie robi się codziennie.',
    },
    {
      id: 'q18.1.20',
      kind: 'choice',
      prompt: 'Jak zdefiniować retencję D7 tak, żeby nikt nie miał wątpliwości?',
      options: [
        { text: 'Odsetek użytkowników z co najmniej jedną sesją w dniach 1–7 po dniu instalacji, liczony tylko dla tych, którzy zainstalowali co najmniej 7 dni temu.', correct: true, why: 'Jasny licznik, mianownik i okno — oraz pominięte świeże instalacje.' },
        { text: 'Odsetek użytkowników aktywnych w ostatnich 7 dniach.', why: 'To aktywność tygodniowa (WAU), a nie retencja kohorty.' },
        { text: 'Liczba sesji w pierwszym tygodniu.', why: 'To intensywność, nie odsetek powracających.' },
      ],
      explanation: 'Istnieją dwie wersje: „dokładnie w dniu 7” i „w dniach 1–7”. Na rozmowie powiedz, którą wybierasz, i dlaczego. Ta jasność jest oceniana.',
    },
    {
      id: 'q18.1.21',
      kind: 'choice',
      prompt: 'W teście A/B grupa A ma 5000 użytkowników, a grupa B 4400, choć losowanie miało być 50/50. Co robisz najpierw?',
      options: [
        { text: 'Sprawdzam niezgodność proporcji grup (SRM) — wynik testu może być nieważny, zanim spojrzę na metryki.', correct: true, why: 'Tak duża różnica przy losowaniu 50/50 sugeruje błąd w przydziale albo w logowaniu.' },
        { text: 'Porównuję konwersję w obu grupach.', why: 'Przy zepsutym przydziale porównanie może wprowadzać w błąd.' },
        { text: 'Dosypuję użytkowników do grupy B.', why: 'To psuje losowość testu.' },
      ],
      explanation: 'Sample Ratio Mismatch to klasyk w rozmowach o eksperymentach. Kontrolę jakości robi się przed czytaniem wyniku.',
    },
    {
      id: 'q18.1.22',
      kind: 'choice',
      prompt: 'Czas sesji w aplikacji: średnia 218 s, mediana 105 s. Którą liczbę pokażesz menedżerowi jako „typową sesję”?',
      options: [
        { text: 'Medianę — kilka bardzo długich sesji zawyża średnią.', correct: true, why: 'Rozkład czasu sesji jest prawoskośny.' },
        { text: 'Średnią, bo jest dokładniejsza.', why: 'Średnia jest wrażliwa na wartości skrajne.' },
        { text: 'Maksimum, żeby pokazać potencjał.', why: 'Jedna rekordowa sesja nie opisuje typowej.' },
      ],
      explanation: 'W SQL: `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_sec)`. W BigQuery: `APPROX_QUANTILES(x, 2)[OFFSET(1)]`.',
    },
    {
      id: 'q18.1.23',
      kind: 'choice',
      prompt: 'Aplikacja czasem wysyła tę samą sesję dwa razy (ten sam klient, ten sam czas). Jak to obsłużysz w SQL?',
      options: [
        { text: '`ROW_NUMBER() OVER (PARTITION BY customer_id, started_at ORDER BY session_id)` i zostawiam wiersze z numerem 1.', correct: true, why: 'Deterministycznie zostaje jeden wiersz z każdej grupy duplikatów.' },
        { text: '`SELECT DISTINCT *`.', why: 'Duplikaty mają różne `session_id`, więc DISTINCT ich nie złączy.' },
        { text: 'Ignoruję je, to tylko 1%.', why: 'Duplikaty zawyżają liczniki sesji i zaburzają serie dni.' },
      ],
      explanation: 'Deduplikacja zdarzeń to codzienność w danych z aplikacji. Najpierw ustal klucz biznesowy duplikatu, potem wybierz jeden wiersz.',
    },
    {
      id: 'q18.1.24',
      kind: 'choice',
      prompt: 'Gracze „Potrząśnij truskawką” mają w czerwcu 14,5 aktywnego dnia, a pozostali 2,5. Menedżer: „Gra zwiększa aktywność sześciokrotnie!”. Co odpowiadasz?',
      options: [
        { text: 'To korelacja: w grę grają z natury aktywniejsi klienci. Wpływ gry trzeba zmierzyć testem A/B albo porównaniem przed i po u tych samych osób.', correct: true, why: 'Efekt selekcji: kto i tak często otwiera aplikację, częściej gra.' },
        { text: 'Zgadzam się, liczby są jednoznaczne.', why: 'Porównanie grup, które same się wybrały, nie pokazuje przyczyny.' },
        { text: 'To przypadek, bo grupy są małe.', why: 'Różnica jest ogromna — problemem jest przyczynowość, a nie wielkość próby.' },
      ],
      explanation: 'Pytanie „korelacja czy przyczyna?” pada w rundach produktowych prawie zawsze. Dobra odpowiedź proponuje, jak sprawdzić przyczynowość.',
    },
    {
      id: 'q18.1.25',
      kind: 'choice',
      prompt: 'Czym jest „ziarno” (grain) tabeli `leaflet_views`?',
      options: [
        { text: 'Jeden wiersz = jedno otwarcie gazetki przez klienta w danej sesji.', correct: true, why: 'Ziarno mówi, co oznacza jeden wiersz — od tego zależy, co wolno sumować.' },
        { text: 'Jedna gazetka.', why: 'To ziarno tabeli `leaflets`.' },
        { text: 'Jeden klient.', why: 'Klient ma wiele otwarć.' },
      ],
      explanation: 'Przed każdym zapytaniem na rozmowie warto powiedzieć głośno ziarno tabel — to od razu chroni przed fan-outem.',
    },
    {
      id: 'q18.1.26',
      kind: 'choice',
      prompt: 'Co gwarantuje transakcja w bazie (ACID) przy wymianie punktów na bon?',
      options: [
        { text: 'Odjęcie punktów i wystawienie bonu wykonają się razem albo wcale — nie zostanie stan pośredni.', correct: true, why: 'To niepodzielność (atomicity).' },
        { text: 'Że zapytanie będzie szybsze.', why: 'Transakcje dotyczą poprawności, nie szybkości.' },
        { text: 'Że bon nie wygaśnie.', why: 'Termin ważności to reguła biznesowa, a nie właściwość transakcji.' },
      ],
      explanation: 'A — niepodzielność, C — spójność, I — izolacja, D — trwałość. Wymiana punktów to podręcznikowy przykład.',
    },
    // ---------- praca z ludźmi
    {
      id: 'q18.1.27',
      kind: 'choice',
      prompt: '„Opowiedz o sytuacji, w której znalazłaś błąd w danych.” Która struktura odpowiedzi jest najlepsza?',
      options: [
        { text: 'Sytuacja → zadanie → co konkretnie zrobiłam → efekt w liczbach (metoda STAR).', correct: true, why: 'Rekruterzy oceniają konkret i Twoją rolę, a nie ogólniki.' },
        { text: 'Krótkie „zawsze sprawdzam dane”.', why: 'Brak przykładu — nie da się ocenić.' },
        { text: 'Szczegółowy opis zapytań SQL.', why: 'Technika jest ważna, ale pytanie dotyczy działania i wpływu.' },
      ],
      explanation: 'Przykład: „Raport pokazywał 2× więcej sesji niż Google Analytics (S). Miałam wyjaśnić różnicę (T). Znalazłam zdublowane zdarzenia i dodałam deduplikację (A). Różnica spadła do 3%, a raport przestał wprowadzać w błąd (R).”',
    },
    {
      id: 'q18.1.28',
      kind: 'choice',
      prompt: 'Jest 17:00. Kierowniczka potrzebuje liczby na jutrzejszy zarząd, a Ty widzisz, że część danych z ostatniego tygodnia jeszcze nie spłynęła. Co robisz?',
      options: [
        { text: 'Podaję liczbę z wyraźnym zastrzeżeniem (dane do wtorku, brak X), szacuję wpływ braków i proponuję aktualizację, gdy dane spłyną.', correct: true, why: 'Szybko, uczciwie i z oceną ryzyka.' },
        { text: 'Odmawiam, dopóki dane nie będą pełne.', why: 'Biznes potrzebuje decyzji — lepsza liczba z zastrzeżeniem niż żadna.' },
        { text: 'Podaję liczbę bez komentarza.', why: 'Ukryte braki podważają zaufanie, gdy wyjdą na jaw.' },
      ],
      explanation: 'Takie pytania sprawdzają, czy umiesz pogodzić tempo z jakością i jasno mówić o niepewności.',
    },
    {
      id: 'q18.1.29',
      kind: 'choice',
      prompt: 'Jak wytłumaczysz prezesowi, czym jest retencja D7?',
      options: [
        { text: '„Ze 100 osób, które zainstalowały aplikację, tyle wróciło do niej w pierwszym tygodniu.”', correct: true, why: 'Jedno zdanie, bez żargonu, z liczbą w głowie.' },
        { text: '„To odsetek kohorty z sesją w oknie D1–D7.”', why: 'Poprawne, ale pełne żargonu.' },
        { text: '„To skomplikowane, pokażę zapytanie.”', why: 'Zapytanie nic nie wyjaśnia osobie nietechnicznej.' },
      ],
      explanation: 'Umiejętność tłumaczenia metryk na język biznesu oceniana jest w każdej rundzie, nie tylko u HR.',
    },
    {
      id: 'q18.1.30',
      kind: 'choice',
      prompt: 'Zadanie na rozmowie jest niejasne: „policz aktywnych użytkowników”. Co robisz najpierw?',
      options: [
        { text: 'Dopytuję: aktywny to znaczy co (sesja, zakup, gra?), w jakim okresie i czy liczymy duplikaty.', correct: true, why: 'Doprecyzowanie definicji to część oceny, a nie strata czasu.' },
        { text: 'Od razu piszę `COUNT(*) FROM app_sessions`.', why: 'Liczy sesje, a nie użytkowników — i bez okresu.' },
        { text: 'Wybieram dowolną definicję po cichu.', why: 'Rekruter nie zobaczy Twojego założenia.' },
      ],
      explanation: 'W rundach produktowych celowo podaje się nieprecyzyjne polecenia. Głośno wypowiedziane założenia to plus.',
    },
  ],
  problems: [
    {
      id: 'p18.1.1',
      title: 'Kanały pozyskania',
      difficulty: 1,
      story: 'Malinki chcą zobaczyć, czy umiesz policzyć udział procentowy bez ręcznego dzielenia przez sumę.',
      task: 'Dla każdego kanału (`channel`) zwróć `users` (liczba użytkowników aplikacji) i `share_pct` (udział w %, 1 miejsce po przecinku). Sortuj malejąco po `users`, potem po nazwie kanału.',
      hints: ['Grupuj `app_users` po `channel`.', 'Mianownik: `SUM(COUNT(*)) OVER ()`. Pamiętaj o `100.0`.'],
      solution: CHANNELS,
      ordered: true,
      wrongSolutions: [
        CHANNELS.replace('ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1)', 'ROUND(100 * COUNT(*) / 287, 1)').replace('287', '300'),
        CHANNELS.replace('COUNT(*) AS users', 'COUNT(referred_by) AS users'),
      ],
    },
    {
      id: 'p18.1.2',
      title: 'Gazetki specjalne',
      difficulty: 1,
      story: 'Marketing pyta, kiedy wychodziły gazetki inne niż tygodniowe i ile miały stron.',
      task: 'Zwróć `title`, `valid_from`, `pages` gazetek, których tytuł nie brzmi `Gazetka tygodniowa`. Sortuj po `valid_from`.',
      hints: ['Tabela `leaflets`, warunek `title <> …`.'],
      solution: SPECIAL_LEAFLETS,
      ordered: true,
      wrongSolutions: [
        SPECIAL_LEAFLETS.replace("WHERE title <> 'Gazetka tygodniowa'", "WHERE title LIKE 'Gazetka %'"),
        SPECIAL_LEAFLETS.replace('ORDER BY valid_from', 'ORDER BY title'),
      ],
    },
    {
      id: 'p18.1.3',
      title: 'Kto kogo polecił',
      difficulty: 2,
      story: 'Program poleceń ma dostać nagrody. HR prosi o listę par: polecony i osoba, która go poleciła.',
      task: 'Zwróć `referred` (imię i nazwisko poleconego), `referrer` (imię i nazwisko polecającego) i `installed_on` (data instalacji poleconego). Tylko użytkownicy z wpisanym polecającym. Sortuj po czasie instalacji.',
      hints: ['`app_users.referred_by` wskazuje `customers.customer_id` polecającego.', 'Dołącz `customers` dwa razy, z różnymi aliasami. Imię i nazwisko: `first_name || \' \' || last_name`.'],
      solution: REFERRALS,
      ordered: true,
      wrongSolutions: [
        REFERRALS.replace('JOIN customers AS r ON r.customer_id = u.referred_by', 'JOIN customers AS r ON r.customer_id = u.customer_id'),
        REFERRALS.replace("c.first_name || ' ' || c.last_name AS referred,\n       r.first_name || ' ' || r.last_name AS referrer", "r.first_name || ' ' || r.last_name AS referred,\n       c.first_name || ' ' || c.last_name AS referrer"),
      ],
      solutionNote: 'Złączenie tabeli z samą sobą (tu: przez `app_users`) to klasyk rozmów: „pracownik i jego kierownik”, „użytkownik i znajomy”.',
    },
  ],
};
