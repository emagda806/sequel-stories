import type { Story } from './story';

/** Dodatek „Tosia szuka miejsca na sklep”: geografia w BigQuery (GoogleSQL). */
export const lokalizacja: Story = {
  id: 'lokalizacja',
  title: 'Tosia szuka miejsca na sklep',
  subtitle: 'Geografia w BigQuery: punkty, odległości, złączenia przestrzenne, strefy, skupiska, siatki i dane OSM',
  dialect: 'BigQuery (GoogleSQL)',
  intro:
    'Prezes Pomidor chce otworzyć 9. sklep sieci, a Tosia ma wskazać, gdzie. Ta opowieść jest poza ścieżkami: zamiast karty składni są krótkie sceny, a po każdym rozdziale kilka pytań. Kod jest w dialekcie **BigQuery** i służy tylko do czytania, bo w dodatku nie ma danych. Na końcu zobaczysz listę pytań, w których odpowiedź była zła.\n\nTabele z opowieści (projekt `truskaweczka.geo`):\n\n• `stores_geo`: store_id, name, location (punkt GEOGRAPHY)\n• `customers_geo`: customer_id, home (punkt GEOGRAPHY: środek kwartału, nie dokładny adres)\n• `districts`: district_name, boundary (wielokąt GEOGRAPHY dzielnicy Warszawy)',
  chapters: [
    // ------------------------------------------------------------ rozdział 1
    {
      id: 'geo1',
      title: 'Pinezka na mapie',
      scenes: [
        {
          speaker: 'pomidor',
          text: 'Tosiu, mazowieckie daje prawie jedną trzecią paragonów sieci, a w Warszawie mamy tylko Mokotów i Pragę. Chcę 9. sklep w Warszawie. Za trzy tygodnie jeden slajd: **gdzie**.',
        },
        {
          speaker: 'tosia',
          text: 'Najpierw muszę mieć sklepy i klientów jako punkty na mapie. Adresy już są przeliczone na współrzędne, zostaje zamienić je na typ, który rozumie BigQuery.',
        },
        {
          speaker: 'banan',
          text: 'Do tego jest typ `GEOGRAPHY`. Punkt robisz funkcją `ST_GEOGPOINT`. Uwaga na kolejność: **najpierw długość** geograficzna (lng, wschód–zachód), **potem szerokość** (lat, północ–południe). Warszawa to mniej więcej lng 21.0, lat 52.2.',
          code: 'SELECT store_id, name,\n       ST_GEOGPOINT(lng, lat) AS location\nFROM truskaweczka.stores;',
        },
        {
          speaker: 'tosia',
          text: 'Ojej. Zamieniłam kolejność i Mokotów wylądował na pustyni Rub al-Chali na Półwyspie Arabskim: lng 52.2, lat 21.0.',
        },
        {
          speaker: 'banan',
          text: 'Klasyka. Mapy Google pokazują „szerokość, długość”, a funkcje BigQuery chcą „długość, szerokość”. Punkt zapiszesz też tekstem w formacie **WKT**, i tam także najpierw jest długość. W drugą stronę, z GEOGRAPHY na tekst, zamienia `ST_ASTEXT`.',
          code: "SELECT ST_GEOGFROMTEXT('POINT(21.02 52.19)') AS mokotow,\n       ST_ASTEXT(location) AS wkt\nFROM truskaweczka.geo.stores_geo;",
          note: 'GEOGRAPHY w BigQuery to zawsze współrzędne WGS84 (SRID 4326) na kuli ziemskiej. W PostGIS są dwa typy: `geography` (jak w BigQuery) i `geometry` (płaszczyzna), przy którym trzeba pilnować układu współrzędnych.',
        },
      ],
      quiz: [
        {
          id: 'geo1.1',
          kind: 'choice',
          prompt: 'Sklep na Mokotowie ma szerokość geograficzną (lat) 52.19 i długość (lng) 21.02. Który zapis daje poprawny punkt w BigQuery?',
          options: [
            { text: '`ST_GEOGPOINT(21.02, 52.19)`', correct: true, why: 'Najpierw długość, potem szerokość.' },
            { text: '`ST_GEOGPOINT(52.19, 21.02)`', why: 'Odwrócona kolejność: punkt trafi na Półwysep Arabski.' },
            { text: "`ST_GEOGPOINT('52.19, 21.02')`", why: '`ST_GEOGPOINT` przyjmuje dwie liczby, nie tekst. Tekst zamienia `ST_GEOGFROMTEXT`, i to w formacie WKT.' },
          ],
          explanation: '`ST_GEOGPOINT(długość, szerokość)`: kolejność jak w osiach x, y.',
        },
        {
          id: 'geo1.2',
          kind: 'choice',
          prompt: 'Wszystkie sklepy sieci są w Polsce, a na mapie wyników jeden z nich leży na Półwyspie Arabskim. Pozostałe są na swoich miejscach. Co jest najbardziej prawdopodobną przyczyną?',
          options: [
            { text: 'Przy tym sklepie zamieniono długość i szerokość geograficzną.', correct: true, why: 'Polska ma szerokość ok. 49–55 i długość ok. 14–24. Po zamianie punkt ląduje w okolicy 20° N, 50° E, czyli właśnie na Półwyspie Arabskim.' },
            { text: 'BigQuery liczy współrzędne w innym układzie niż WGS84.', why: 'GEOGRAPHY w BigQuery to zawsze WGS84. Inny układ przesunąłby wszystkie sklepy, a nie jeden.' },
            { text: 'Mapa wyników źle wyświetla punkty.', why: 'Pozostałe sklepy są na miejscu, więc mapa działa. Błąd jest w danych jednego punktu.' },
          ],
          explanation: 'Punkt daleko od reszty, ale „w rozsądnym miejscu” po zamianie liczb, to prawie zawsze zamienione lat i lng.',
        },
        {
          id: 'geo1.3',
          kind: 'gap',
          prompt: 'Uzupełnij: punkt z tekstu WKT.',
          template: "SELECT ST_GEOGFROMTEXT('{{0}}(21.01 52.20)') AS point;",
          gaps: [
            {
              options: ['POINT', 'LINESTRING', 'POLYGON'],
              answer: 'POINT',
              why: { LINESTRING: 'Linia wymaga co najmniej dwóch par współrzędnych.', POLYGON: 'Wielokąt to zamknięty pierścień punktów w podwójnych nawiasach.' },
            },
          ],
          explanation: 'WKT: `POINT(lng lat)`, współrzędne rozdzielone spacją, nie przecinkiem.',
        },
        {
          id: 'geo1.4',
          kind: 'choice',
          prompt: 'Kolumna `location` typu GEOGRAPHY zawiera punkt sklepu na Pradze. Co zwróci `ST_ASTEXT(location)`?',
          options: [
            { text: 'Tekst WKT, np. `POINT(21.04 52.25)`.', correct: true, why: '`ST_ASTEXT` zamienia GEOGRAPHY na tekst WKT.' },
            { text: 'Adres sklepu.', why: 'GEOGRAPHY przechowuje współrzędne, nie adres. Adres z punktu to geokodowanie odwrotne, poza SQL.' },
            { text: 'Dwie kolumny: lng i lat.', why: 'Tu jest jedna wartość tekstowa. Liczby wyciągają `ST_X` i `ST_Y`.' },
          ],
          explanation: '`ST_GEOGFROMTEXT` i `ST_ASTEXT` to para: tekst WKT na GEOGRAPHY i z powrotem.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 2
    {
      id: 'geo2',
      title: 'Jak daleko do sklepu',
      scenes: [
        {
          speaker: 'pomidor',
          text: 'Ilu klientów z kartą mieszka dalej niż 3 km od naszych sklepów? To oni powinni się ucieszyć z nowego.',
        },
        {
          speaker: 'tosia',
          text: 'Zacznę od odległości każdego klienta do Mokotowa. `ST_DISTANCE` na GEOGRAPHY zwraca **metry**, liczone po powierzchni Ziemi, a nie stopnie.',
          code: 'SELECT c.customer_id,\n       ST_DISTANCE(c.home, s.location) AS meters\nFROM truskaweczka.geo.customers_geo AS c\nCROSS JOIN truskaweczka.geo.stores_geo AS s\nWHERE s.store_id = 3;',
        },
        {
          speaker: 'banan',
          text: 'Do warunku „w promieniu” jest osobna funkcja: `ST_DWITHIN(a, b, 3000)`. Wynik ten sam co `ST_DISTANCE(a, b) <= 3000`, ale BigQuery umie ją zoptymalizować, zwłaszcza w złączeniach. Zapamiętaj: promień to `ST_DWITHIN`.',
          code: 'SELECT COUNT(*) AS near_mokotow\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s\n  ON s.store_id = 3\n AND ST_DWITHIN(c.home, s.location, 3000);',
        },
        {
          speaker: 'tosia',
          text: 'Mogę też narysować linię od klienta do sklepu (`ST_MAKELINE`) i zmierzyć ją przez `ST_LENGTH`, też w metrach.',
          code: 'SELECT ST_LENGTH(ST_MAKELINE(c.home, s.location)) AS line_m\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s ON s.store_id = 3;',
        },
        {
          speaker: 'pomidor',
          text: 'Czyli to jest czas dojazdu?',
        },
        {
          speaker: 'tosia',
          text: 'Nie, to odległość **w linii prostej**. Przez Wisłę 2 km w linii prostej może oznaczać 25 minut jazdy. Czas dojazdu daje API tras Google Maps, a nie SQL. Na początek linia prosta wystarczy do porównania kandydatów, ale napiszę to na slajdzie.',
        },
      ],
      quiz: [
        {
          id: 'geo2.1',
          kind: 'choice',
          prompt: '`ST_DISTANCE(home, location)` dla dwóch punktów GEOGRAPHY zwraca 2450. Co to znaczy?',
          options: [
            { text: '2450 metrów.', correct: true, why: 'Na GEOGRAPHY odległości i długości są w metrach.' },
            { text: '2450 kilometrów.', why: 'BigQuery zwraca metry. 2450 km to mniej więcej Warszawa–Lizbona.' },
            { text: '2450 stopni.', why: 'Stopni jest najwyżej 360, a GEOGRAPHY i tak liczy odległość w metrach.' },
          ],
          explanation: 'GEOGRAPHY: odległość i długość w metrach, powierzchnia w metrach kwadratowych.',
        },
        {
          id: 'geo2.2',
          kind: 'choice',
          multiple: true,
          prompt: 'Które warunki wybiorą klientów mieszkających najwyżej 3 km od sklepu? Kolumny `home` i `location` są typu GEOGRAPHY. Zaznacz wszystkie.',
          options: [
            { text: '`ST_DWITHIN(home, location, 3000)`', correct: true, why: 'Promień w metrach.' },
            { text: '`ST_DISTANCE(home, location) <= 3000`', correct: true, why: 'Ten sam wynik, choć BigQuery gorzej go optymalizuje w złączeniu.' },
            { text: '`ST_DWITHIN(home, location, 3)`', why: 'To 3 metry, nie 3 km.' },
            { text: '`ST_DISTANCE(home, location) <= 0.03`', why: 'Wartość wygląda na stopnie, a odległość jest w metrach: to 3 centymetry.' },
          ],
          explanation: 'Oba poprawne warunki dają ten sam wynik. `ST_DWITHIN` jest zalecany, bo BigQuery umie go zoptymalizować.',
        },
        {
          id: 'geo2.3',
          kind: 'choice',
          prompt: 'Klient mieszka 1,8 km od sklepu w linii prostej, ale po drugiej stronie Wisły. Najbliższy most jest 4 km dalej. Co zwróci `ST_DISTANCE` między jego domem a sklepem?',
          options: [
            { text: 'Ok. 1800 m: odległość w linii prostej.', correct: true, why: '`ST_DISTANCE` nie zna dróg ani mostów.' },
            { text: 'Ok. 9800 m: droga przez most.', why: 'Tak liczyłoby API tras, nie funkcja geograficzna w SQL.' },
            { text: 'NULL, bo punkty rozdziela rzeka.', why: 'Rzeka nie ma znaczenia dla odległości między dwoma punktami.' },
          ],
          explanation: 'Linia prosta to dobre przybliżenie do porównań, ale nie czas dojazdu. Trzeba to zaznaczyć przy wnioskach.',
        },
        {
          id: 'geo2.4',
          kind: 'choice',
          prompt: 'Banan radzi w złączeniu klientów ze sklepami pisać `ON ST_DWITHIN(c.home, s.location, 3000)` zamiast `ON ST_DISTANCE(c.home, s.location) <= 3000`. Wynik obu jest identyczny. Dlaczego warto?',
          options: [
            { text: 'BigQuery wykona je jako zoptymalizowane złączenie przestrzenne, zamiast liczyć odległość dla każdej pary.', correct: true, why: '`ST_DWITHIN` jest jednym z predykatów, które BigQuery umie wykonać jako złączenie przestrzenne.' },
            { text: '`ST_DISTANCE` w warunku złączenia jest niedozwolone.', why: 'Jest dozwolone i da ten sam wynik, tylko wolniej i drożej.' },
            { text: '`ST_DWITHIN` liczy odległość drogą, a nie w linii prostej.', why: 'Obie funkcje liczą w linii prostej po powierzchni Ziemi.' },
          ],
          explanation: 'Przy milionach klientów i wielu sklepach różnica w czasie i koszcie zapytania jest duża.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 3
    {
      id: 'geo3',
      title: 'Każdy klient do swojego sklepu',
      scenes: [
        {
          speaker: 'pomidor',
          text: 'Który sklep jest „domowy” dla każdego klienta? Chcę wiedzieć, kogo obsługuje Mokotów, a kogo Praga.',
        },
        {
          speaker: 'tosia',
          text: 'To **złączenie przestrzenne**: tabele łączę nie po kluczu, tylko po warunku geograficznym. `ST_DWITHIN` wstępnie odcina daleko położone pary, a `QUALIFY` z `ROW_NUMBER` zostawia najbliższy sklep.',
          code: 'SELECT c.customer_id, s.store_id,\n       ST_DISTANCE(c.home, s.location) AS meters\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s\n  ON ST_DWITHIN(c.home, s.location, 10000)\nWHERE c.home IS NOT NULL\nQUALIFY ROW_NUMBER() OVER (\n  PARTITION BY c.customer_id\n  ORDER BY ST_DISTANCE(c.home, s.location)\n) = 1;',
          note: 'BigQuery nie ma gotowego „najbliższego sąsiada”, więc robi się to tak: zawęzić promieniem, potem ranking. W PostGIS jest operator `<->`, który szuka najbliższych punktów z użyciem indeksu. Więcej o `QUALIFY`: karta lekcji 6.2.',
        },
        {
          speaker: 'banan',
          text: 'A klient, który ma dalej niż 10 km do każdego sklepu? Zwykły JOIN go wyrzuci, bo nie ma pary.',
        },
        {
          speaker: 'tosia',
          text: 'I dobrze: to klienci spoza zasięgu. Policzę ich osobno przez `LEFT JOIN` i `WHERE s.store_id IS NULL`. To dla prezesa ważniejsza liczba.',
        },
        {
          speaker: 'tosia',
          text: 'Teraz dzielnice. Granica dzielnicy to wielokąt, a pytanie „w której dzielnicy mieszka klient” to **punkt w wielokącie**. `ST_CONTAINS(wielokąt, punkt)`: najpierw to, co zawiera.',
          code: 'SELECT d.district_name, COUNT(*) AS customers\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.districts AS d\n  ON ST_CONTAINS(d.boundary, c.home)\nGROUP BY d.district_name\nORDER BY customers DESC;',
        },
        {
          speaker: 'banan',
          text: 'Pamiętaj o granicach. Punkt leżący dokładnie na granicy `ST_CONTAINS` pomija, `ST_COVERS` liczy. A `ST_INTERSECTS` jest symetryczne i przy punkcie na wspólnej granicy dwóch dzielnic zwróci TRUE dla obu.',
        },
      ],
      quiz: [
        {
          id: 'geo3.1',
          kind: 'gap',
          prompt: 'Uzupełnij: połącz klientów ze sklepami w promieniu 10 km.',
          template: 'SELECT c.customer_id, s.store_id\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s\n  ON {{0}}(c.home, s.location, 10000);',
          gaps: [
            {
              options: ['ST_DWITHIN', 'ST_DISTANCE', 'ST_CONTAINS'],
              answer: 'ST_DWITHIN',
              why: {
                ST_DISTANCE: '`ST_DISTANCE` przyjmuje dwa argumenty i zwraca liczbę, a nie warunek. Trzeci argument 10000 nie pasuje.',
                ST_CONTAINS: '`ST_CONTAINS` sprawdza zawieranie i nie ma argumentu odległości. Punkt nie zawiera innego punktu.',
              },
            },
          ],
          explanation: '`ST_DWITHIN(a, b, metry)` to warunek złączenia przestrzennego „w promieniu”.',
        },
        {
          id: 'geo3.2',
          kind: 'bug',
          prompt: 'Zapytanie ma przypisać każdemu klientowi **najbliższy** sklep w promieniu 10 km. Który fragment powoduje błąd w wyniku?',
          fragments: [
            'SELECT c.customer_id, s.store_id',
            '\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s\n  ON ST_DWITHIN(c.home, s.location, 10000)',
            '\nWHERE c.home IS NOT NULL',
            '\nQUALIFY ROW_NUMBER() OVER (PARTITION BY c.customer_id ORDER BY ST_DISTANCE(c.home, s.location) DESC) = 1;',
          ],
          bugIndex: 3,
          fragmentWhy: {
            1: 'Złączenie w promieniu 10 km jest poprawne.',
            2: 'Odrzucenie klientów bez punktu jest w porządku.',
          },
          fixedSql: 'SELECT c.customer_id, s.store_id\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s\n  ON ST_DWITHIN(c.home, s.location, 10000)\nWHERE c.home IS NOT NULL\nQUALIFY ROW_NUMBER() OVER (PARTITION BY c.customer_id ORDER BY ST_DISTANCE(c.home, s.location)) = 1;',
          explanation: '`DESC` ustawia na pierwszym miejscu najdalszy sklep. Najbliższy to sortowanie rosnące po odległości.',
        },
        {
          id: 'geo3.3',
          kind: 'choice',
          prompt: 'Tosia pisze `JOIN districts AS d ON ST_CONTAINS(c.home, d.boundary)`, gdzie `home` to punkt klienta, a `boundary` to wielokąt dzielnicy. Wynik jest pusty. Dlaczego?',
          options: [
            { text: 'Argumenty są odwrócone: punkt nie może zawierać wielokąta.', correct: true, why: '`ST_CONTAINS(a, b)` pyta, czy `a` zawiera `b`. Poprawnie: `ST_CONTAINS(d.boundary, c.home)`.' },
            { text: '`ST_CONTAINS` działa tylko na typie geometry, nie GEOGRAPHY.', why: 'W BigQuery `ST_CONTAINS` działa na GEOGRAPHY.' },
            { text: 'Wielokąty dzielnic trzeba najpierw zamienić na punkty.', why: 'Właśnie wielokąt jest potrzebny, żeby sprawdzić, czy punkt leży w środku.' },
          ],
          explanation: 'Przy `ST_CONTAINS` kolejność ma znaczenie. `ST_INTERSECTS` jest symetryczne i kolejność jest tam obojętna.',
        },
        {
          id: 'geo3.4',
          kind: 'choice',
          prompt: 'Klient mieszka w punkcie leżącym dokładnie na wspólnej granicy Woli i Ochoty. Tosia liczy klientów w dzielnicach przez `JOIN districts AS d ON ST_INTERSECTS(d.boundary, c.home)` i `GROUP BY d.district_name`. Ile razy ten klient zostanie policzony?',
          options: [
            { text: 'Dwa razy: raz na Woli i raz na Ochocie.', correct: true, why: 'Punkt na granicy przecina oba wielokąty, więc złączenie daje dwa wiersze.' },
            { text: 'Ani razu, bo leży na granicy.', why: 'Tak zachowałby się `ST_CONTAINS`, który pomija punkty na brzegu.' },
            { text: 'Raz, w dzielnicy, która jest pierwsza w tabeli.', why: 'Złączenie nie wybiera jednej pary, zwraca wszystkie pasujące.' },
          ],
          explanation: 'Przy granicach trzeba przyjąć regułę, np. `ST_CONTAINS` albo przypisanie do jednej dzielnicy przez `QUALIFY`, i sprawdzić, czy suma klientów się zgadza.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 4
    {
      id: 'geo4',
      title: 'Strefy i kanibalizacja',
      scenes: [
        {
          speaker: 'pomidor',
          text: 'Mam trzech kandydatów od agenta nieruchomości: Wola, Ursynów i Bielany. Boję się jednego: że nowy sklep zabierze klientów Mokotowowi. Jak to się nazywa?',
        },
        {
          speaker: 'tosia',
          text: '**Kanibalizacja**. Żeby ją zmierzyć, każdemu sklepowi daję strefę: okrąg 1,5 km wokół punktu. `ST_BUFFER(location, 1500)` rysuje wielokąt w promieniu 1500 metrów.',
          code: 'SELECT store_id,\n       ST_BUFFER(location, 1500) AS zone\nFROM truskaweczka.geo.stores_geo;',
        },
        {
          speaker: 'banan',
          text: 'Strefy obu warszawskich sklepów możesz skleić w jeden kształt agregatem `ST_UNION_AGG`. A część wspólną dwóch kształtów daje `ST_INTERSECTION`.',
          code: "WITH existing AS (\n  SELECT ST_UNION_AGG(ST_BUFFER(location, 1500)) AS zones\n  FROM truskaweczka.geo.stores_geo\n  WHERE store_id IN (3, 4)\n),\ncand AS (\n  SELECT 'Ursynów' AS name, ST_BUFFER(ST_GEOGPOINT(21.05, 52.15), 1500) AS zone\n)\nSELECT name,\n       ST_AREA(ST_INTERSECTION(cand.zone, existing.zones)) / ST_AREA(cand.zone) AS overlap_share\nFROM cand CROSS JOIN existing;",
          note: '`ST_AREA` zwraca metry kwadratowe. Okrąg o promieniu 1,5 km ma ok. 7,1 km², czyli 7 100 000 m².',
        },
        {
          speaker: 'tosia',
          text: 'Ursynów pokrywa się z Mokotowem w ok. jednej trzeciej strefy. Ale powierzchnia to słaba miara: pole, park albo tory też mają powierzchnię, a nie mają klientów.',
        },
        {
          speaker: 'banan',
          text: 'Więc policz **klientów** we wspólnej części. Klient jest „wspólny”, gdy ma do kandydata i do obecnego sklepu najwyżej 1,5 km.',
          code: "SELECT COUNT(DISTINCT c.customer_id) AS shared_customers\nFROM truskaweczka.geo.customers_geo AS c\nJOIN truskaweczka.geo.stores_geo AS s\n  ON s.store_id IN (3, 4)\n AND ST_DWITHIN(c.home, s.location, 1500)\nWHERE ST_DWITHIN(c.home, ST_GEOGPOINT(21.05, 52.15), 1500);",
        },
      ],
      quiz: [
        {
          id: 'geo4.1',
          kind: 'choice',
          prompt: 'W jakich jednostkach jest promień w `ST_BUFFER(location, 1500)`, gdy `location` jest typu GEOGRAPHY?',
          options: [
            { text: 'W metrach.', correct: true, why: 'Na GEOGRAPHY promień bufora, odległości i długości są w metrach.' },
            { text: 'W stopniach.', why: '1500 stopni nie ma sensu: cały obwód Ziemi to 360 stopni.' },
            { text: 'W kilometrach.', why: 'To byłoby 1500 km, czyli bufor większy niż Polska.' },
          ],
          explanation: 'Te same jednostki co w `ST_DISTANCE` i `ST_DWITHIN`: metry.',
        },
        {
          id: 'geo4.2',
          kind: 'choice',
          prompt: 'Strefa kandydata na Ursynowie ma 7,1 km². Jej część wspólna ze strefą Mokotowa ma 2,4 km². Jaki odsetek strefy kandydata pokrywa się z Mokotowem?',
          options: [
            { text: 'Ok. 34%.', correct: true, why: '2,4 / 7,1 ≈ 0,34.' },
            { text: 'Ok. 66%.', why: 'To część strefy, która **nie** pokrywa się z Mokotowem: 1 − 0,34.' },
            { text: 'Ok. 296%.', why: 'To odwrócony iloraz: 7,1 / 2,4. Część nie może być większa niż całość.' },
          ],
          explanation: 'Udział nakładania: `ST_AREA(ST_INTERSECTION(a, b)) / ST_AREA(a)`.',
        },
        {
          id: 'geo4.3',
          kind: 'choice',
          prompt: 'Wola: 10% strefy pokrywa się ze strefą obecnego sklepu, a w tej części mieszka 900 klientów z kartą. Bielany: 30% strefy się pokrywa, ale w tej części mieszka 200 klientów. Gdzie kanibalizacja grozi bardziej?',
          options: [
            { text: 'Na Woli, bo we wspólnej części mieszka więcej klientów.', correct: true, why: 'Kanibalizacja to odebrani klienci, a nie powierzchnia.' },
            { text: 'Na Bielanach, bo większa część strefy się pokrywa.', why: 'Duża wspólna powierzchnia może być lasem albo terenem przemysłowym, bez klientów.' },
            { text: 'Tak samo, bo obie strefy mają ten sam promień.', why: 'Promień jest ten sam, ale klienci rozkładają się różnie.' },
          ],
          explanation: 'Powierzchnia jest łatwa do policzenia, ale o decyzji mówią ludzie w tej powierzchni.',
        },
        {
          id: 'geo4.4',
          kind: 'order',
          prompt: 'Ułóż kroki liczenia, jaka część strefy kandydata pokrywa się ze strefami obecnych sklepów.',
          items: ['ST_GEOGPOINT: punkty sklepów i kandydata', 'ST_BUFFER: okręgi wokół punktów', 'ST_UNION_AGG: sklejenie stref obecnych sklepów', 'ST_INTERSECTION: część wspólna ze strefą kandydata', 'ST_AREA: powierzchnie i ich iloraz'],
          explanation: 'Najpierw kształty, potem operacje na nich, na końcu liczby.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 5
    {
      id: 'geo5',
      title: 'Gdzie mieszkają skupiska',
      scenes: [
        {
          speaker: 'tosia',
          text: 'Trzech kandydatów wskazał agent. Ja chcę sprawdzić, czy w ogóle tam są nasi ludzie. Szukam **skupisk** klientów, którzy mają dalej niż 3 km do każdego sklepu.',
        },
        {
          speaker: 'banan',
          text: 'W BigQuery jest do tego `ST_CLUSTERDBSCAN`. To **funkcja okna**, tak jak `SUM(…) OVER ()` z lekcji 6.1: każdy wiersz zostaje i dostaje numer skupiska.',
          code: 'SELECT customer_id, home,\n       ST_CLUSTERDBSCAN(home, 400, 25) OVER () AS cluster_id\nFROM truskaweczka.geo.customers_geo AS c\nWHERE NOT EXISTS (\n  SELECT 1 FROM truskaweczka.geo.stores_geo AS s\n  WHERE ST_DWITHIN(c.home, s.location, 3000)\n);',
          note: '400 to promień sąsiedztwa w metrach (epsilon). 25 to minimalna liczba punktów, żeby powstało skupisko. Punkty, które nie należą do żadnego skupiska, dostają `cluster_id` równe NULL: to **szum**.',
        },
        {
          speaker: 'tosia',
          text: 'Teraz środek i obrys każdego skupiska: `ST_CENTROID_AGG` daje środek ciężkości punktów, a `ST_CONVEXHULL` z ich sumy daje obrys.',
          code: 'SELECT cluster_id,\n       COUNT(*) AS customers,\n       ST_CENTROID_AGG(home) AS center,\n       ST_CONVEXHULL(ST_UNION_AGG(home)) AS outline\nFROM clustered\nGROUP BY cluster_id\nORDER BY customers DESC;',
        },
        {
          speaker: 'tosia',
          text: 'Ups. Największe „skupisko” ma środek w Wiśle i obrys na pół miasta. To szum: zapomniałam o `WHERE cluster_id IS NOT NULL` i wszystkie punkty z NULL zebrały się w jedną grupę.',
        },
        {
          speaker: 'banan',
          text: 'A może k-means z BigQuery ML? `CREATE MODEL … OPTIONS (model_type = \'KMEANS\', num_clusters = 5)` na kolumnach lng i lat.',
        },
        {
          speaker: 'tosia',
          text: 'K-means przypisze **każdy** punkt do jakiegoś skupiska, więc nie ma szumu, a liczbę skupisk ustala się przed treningiem, a nie z gęstości punktów. Do tego liczy zwykłą odległość na liczbach lng i lat, a nie metry na kuli: w Warszawie stopień długości to ok. 68 km, a stopień szerokości ok. 111 km. DBSCAN liczy w metrach i sam znajduje, ile jest skupisk.',
        },
        {
          speaker: 'banan',
          text: 'Jeszcze parametry. Większy epsilon skleja skupiska, aż w skrajności zostaje jedno na całe miasto. Większe minimum punktów daje mniej skupisk i więcej szumu. Warto sprawdzić 2–3 ustawienia.',
        },
      ],
      quiz: [
        {
          id: 'geo5.1',
          kind: 'choice',
          prompt: 'Co oznacza NULL w kolumnie `cluster_id` zwróconej przez `ST_CLUSTERDBSCAN`?',
          options: [
            { text: 'Punkt nie należy do żadnego skupiska (szum).', correct: true, why: 'DBSCAN zostawia rzadko położone punkty poza skupiskami.' },
            { text: 'Punkt leży poza Warszawą.', why: 'Funkcja nie wie nic o granicach miasta. Liczy się tylko to, ilu sąsiadów punkt ma w promieniu epsilon.' },
            { text: 'Punkt należy do pierwszego skupiska.', why: 'Skupiska mają numery, a NULL to brak skupiska.' },
          ],
          explanation: 'Przed agregacją skupisk odrzuć szum: `WHERE cluster_id IS NOT NULL`.',
        },
        {
          id: 'geo5.2',
          kind: 'gap',
          prompt: 'Uzupełnij: skupiska punktów w promieniu 400 m, co najmniej 25 punktów w skupisku.',
          template: 'SELECT customer_id,\n       ST_CLUSTERDBSCAN(home, {{0}}, {{1}}) {{2}} () AS cluster_id\nFROM truskaweczka.geo.customers_geo;',
          gaps: [
            { options: ['400', '0.4', '25'], answer: '400', why: { '0.4': 'Epsilon jest w metrach, a nie w kilometrach.', '25': 'Pierwsza liczba to promień, druga to minimalna liczba punktów.' } },
            { options: ['25', '400', '5'], answer: '25', why: { '400': 'Promień już jest podany: drugi argument to minimalna liczba punktów.', '5': 'Polecenie mówi o co najmniej 25 punktach.' } },
            { options: ['OVER', 'GROUP BY', 'WITHIN'], answer: 'OVER', why: { 'GROUP BY': '`ST_CLUSTERDBSCAN` to funkcja okna: potrzebuje `OVER`, a nie grupowania.', WITHIN: 'Nie ma takiej klauzuli przy funkcjach okna.' } },
          ],
          explanation: '`ST_CLUSTERDBSCAN(geografia, epsilon_w_metrach, minimum_punktów) OVER (…)`.',
        },
        {
          id: 'geo5.3',
          kind: 'choice',
          prompt: 'Przy epsilon 400 m Tosia ma 7 skupisk i 30% punktów w szumie. Zmienia epsilon na 5000 m, a minimum punktów zostawia. Czego się spodziewać?',
          options: [
            { text: 'Mniej i większych skupisk, w skrajności jednego na całe miasto, i mniej szumu.', correct: true, why: 'Większy promień łączy więcej sąsiadów, więc skupiska się zlewają.' },
            { text: 'Więcej i mniejszych skupisk.', why: 'Tak zadziała raczej zmniejszenie epsilon albo zwiększenie minimum punktów.' },
            { text: 'Tyle samo skupisk, tylko o innych numerach.', why: 'Epsilon zmienia to, które punkty są sąsiadami, więc zmienia też skupiska.' },
          ],
          explanation: 'Wyniki DBSCAN zależą od parametrów. Warto sprawdzić kilka ustawień i opisać, które wybrałaś.',
        },
        {
          id: 'geo5.4',
          kind: 'choice',
          multiple: true,
          prompt: 'Czym k-means z BigQuery ML, uczony na kolumnach lng i lat, różni się od `ST_CLUSTERDBSCAN`? Zaznacz wszystkie.',
          options: [
            { text: 'Każdy punkt trafia do jakiegoś skupiska, nie ma szumu.', correct: true, why: 'K-means przypisuje każdy punkt do najbliższego środka.' },
            { text: 'Liczba skupisk jest ustalona przed treningiem, a nie wynika z gęstości punktów.', correct: true, why: 'Podajesz `num_clusters` albo BigQuery ML dobiera ją z liczby wierszy.' },
            { text: 'Odległość liczy na liczbach lng i lat, a nie w metrach na kuli.', correct: true, why: 'W Warszawie stopień długości to ok. 68 km, a szerokości ok. 111 km, więc skupiska wychodzą zniekształcone.' },
            { text: 'K-means nie działa w BigQuery.', why: 'Działa: `model_type = \'KMEANS\'` w BigQuery ML.' },
          ],
          explanation: 'Do skupisk na mapie lepszy jest DBSCAN w metrach. K-means przydaje się, gdy z góry chcesz podzielić klientów na N grup.',
        },
        {
          id: 'geo5.5',
          kind: 'bug',
          prompt: 'Zapytanie ma dać środek i liczbę klientów **każdego skupiska**, bez szumu. Tabela `clustered` ma kolumny `customer_id`, `home` i `cluster_id` z `ST_CLUSTERDBSCAN`. Który fragment trzeba poprawić?',
          fragments: [
            'SELECT cluster_id, COUNT(*) AS customers,\n       ST_CENTROID_AGG(home) AS center',
            '\nFROM clustered',
            '\nGROUP BY cluster_id',
            '\nORDER BY customers DESC;',
          ],
          bugIndex: 1,
          fragmentWhy: {
            0: 'Agregaty są poprawne: liczba klientów i środek ciężkości punktów.',
            2: 'Grupowanie po skupisku jest potrzebne.',
            3: 'Sortowanie nie zmienia zawartości wyniku.',
          },
          fixedSql: 'SELECT cluster_id, COUNT(*) AS customers,\n       ST_CENTROID_AGG(home) AS center\nFROM clustered\nWHERE cluster_id IS NOT NULL\nGROUP BY cluster_id\nORDER BY customers DESC;',
          explanation: 'Brakuje `WHERE cluster_id IS NOT NULL` po FROM. Bez niego szum tworzy osobną grupę z NULL, często największą.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 6
    {
      id: 'geo6',
      title: 'Siatka zamiast punktów',
      scenes: [
        {
          speaker: 'pomidor',
          text: 'Chcę mapę gęstości klientów, taką kolorową jak u pogodynki. Może po dzielnicach?',
        },
        {
          speaker: 'tosia',
          text: 'Dzielnice mają bardzo różną powierzchnię: Wawer jest wiele razy większy od Żoliborza. Duża dzielnica „wygrywa” samą liczbą klientów. Lepsza jest siatka **równych komórek**, wtedy kolory da się porównywać.',
        },
        {
          speaker: 'banan',
          text: 'W BigQuery wbudowane są komórki **S2**. `S2_CELLIDFROMPOINT(home, level => 13)` daje numer komórki na poziomie 13, średnio ok. 1,3 km². Wyższy poziom to mniejsze komórki.',
          code: 'SELECT S2_CELLIDFROMPOINT(home, level => 13) AS cell,\n       COUNT(*) AS customers\nFROM truskaweczka.geo.customers_geo\nGROUP BY cell\nORDER BY customers DESC;',
          note: 'Krótszy, tekstowy kod komórki daje `ST_GEOHASH(home, 6)`: 6 znaków to prostokąt ok. 1,2 × 0,6 km.',
        },
        {
          speaker: 'banan',
          text: 'Popularne są też sześciokąty **H3**. W BigQuery nie ma ich wśród wbudowanych funkcji, ale można użyć darmowego zestawu funkcji CARTO (Analytics Toolbox), na przykład `carto-un.carto.H3_FROMGEOGPOINT(home, 8)`. Do narysowania komórki jest `H3_BOUNDARY`.',
          note: 'Projekt z funkcjami zależy od regionu danych, np. `carto-un` dla US i `carto-un-eu` dla EU.',
        },
        {
          speaker: 'tosia',
          text: 'Sześciokąt ma 6 sąsiadów w tej samej odległości od środka, więc łatwiej uśrednić gęstość z sąsiadami. Na slajd wezmę H3, a do szybkiego sprawdzenia wystarczy S2.',
        },
      ],
      quiz: [
        {
          id: 'geo6.1',
          kind: 'choice',
          prompt: 'Wawer ma ok. 79 km², a Żoliborz ok. 8,5 km². Dlaczego mapa gęstości klientów lepiej wygląda na siatce równych komórek niż na dzielnicach?',
          options: [
            { text: 'Równe komórki można porównywać, a dzielnice różnej wielkości zniekształcają obraz.', correct: true, why: 'W dużej dzielnicy zawsze będzie więcej klientów, nawet przy niskiej gęstości.' },
            { text: 'Bo BigQuery nie umie grupować po wielokątach.', why: 'Umie: złączenie `ST_CONTAINS` z dzielnicami i `GROUP BY` działa.' },
            { text: 'Bo dzielnice zmieniają się co roku.', why: 'Granice dzielnic są stałe przez lata. Problem to ich różna wielkość.' },
          ],
          explanation: 'Gdy porównujesz obszary, liczy się gęstość albo równe komórki. Sama liczba zależy od wielkości obszaru.',
        },
        {
          id: 'geo6.2',
          kind: 'choice',
          prompt: 'Co zwraca `S2_CELLIDFROMPOINT(home, level => 13)`?',
          options: [
            { text: 'Numer komórki S2 (INT64), po którym można grupować.', correct: true, why: 'Punkty w tej samej komórce dostają ten sam numer.' },
            { text: 'Wielokąt komórki do narysowania na mapie.', why: 'Funkcja zwraca liczbę. Wielokąt trzeba uzyskać osobno.' },
            { text: 'Odległość punktu od środka komórki.', why: 'To nie jest miara odległości, tylko identyfikator komórki.' },
          ],
          explanation: 'Siatka zamienia geografię na zwykły klucz do `GROUP BY`.',
        },
        {
          id: 'geo6.3',
          kind: 'choice',
          prompt: 'Tosia zmienia poziom komórek S2 z 13 na 15 dla tych samych klientów. Co się stanie?',
          options: [
            { text: 'Komórki będą mniejsze, więc jest ich więcej, a w każdej mniej klientów.', correct: true, why: 'Każdy kolejny poziom dzieli komórkę na 4 mniejsze.' },
            { text: 'Komórki będą większe.', why: 'Odwrotnie: wyższy poziom to drobniejsza siatka.' },
            { text: 'Nic, poziom zmienia tylko numerację.', why: 'Poziom zmienia wielkość komórek, a więc i grupowanie.' },
          ],
          explanation: 'Za małe komórki dają szum (po 1–2 klientach), za duże zacierają różnice. Poziom dobiera się do pytania.',
        },
        {
          id: 'geo6.4',
          kind: 'choice',
          prompt: 'Skąd w BigQuery wziąć funkcje do sześciokątów H3?',
          options: [
            { text: 'Z zewnętrznego zestawu funkcji, np. CARTO Analytics Toolbox (`carto-un.carto.H3_FROMGEOGPOINT`).', correct: true, why: 'H3 nie ma wśród wbudowanych funkcji GoogleSQL.' },
            { text: 'Z funkcji `S2_CELLIDFROMPOINT` z parametrem `hex => TRUE`.', why: 'Nie ma takiego parametru. S2 to inna siatka.' },
            { text: 'Nie da się: H3 działa tylko w PostGIS.', why: 'W BigQuery działa przez zestawy funkcji zewnętrznych. W PostGIS też jest rozszerzeniem (`h3-pg`).' },
          ],
          explanation: 'Wbudowane: S2 i geohash. H3: przez zestaw funkcji zewnętrznych.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 7
    {
      id: 'geo7',
      title: 'Konkurencja z danych publicznych',
      scenes: [
        {
          speaker: 'pomidor',
          text: 'A konkurencja? Nie chcę stawiać sklepu naprzeciwko dużego supermarketu.',
        },
        {
          speaker: 'tosia',
          text: 'W publicznych zbiorach BigQuery są dane OpenStreetMap. Tabela `planet_features` ma geometrię i tagi każdego obiektu. Tagi to tablica par klucz–wartość, więc filtruję je przez `UNNEST`.',
          code: "SELECT osm_id, geometry,\n       (SELECT value FROM UNNEST(all_tags) WHERE key = 'name') AS name\nFROM `bigquery-public-data.geo_openstreetmap.planet_features`\nWHERE EXISTS (\n  SELECT 1 FROM UNNEST(all_tags)\n  WHERE key = 'shop' AND value = 'supermarket'\n)\n  AND ST_DWITHIN(geometry, ST_GEOGPOINT(21.01, 52.23), 15000);",
        },
        {
          speaker: 'banan',
          text: 'Stop! Ta tabela to **cały świat**. Przy rozliczeniu na żądanie płacisz za **przeskanowane bajty**, a BigQuery czyta kolumny użyte w `SELECT` i `WHERE`, przy tak dużej tabeli to bardzo dużo bajtów. `LIMIT` tego nie obniży.',
        },
        {
          speaker: 'banan',
          text: 'Zrób raz wycinek Warszawy do własnej tabeli, **pogrupowanej** (clustering) po kolumnie z geografią. Wtedy filtr przestrzenny pozwala BigQuery pominąć bloki danych, które są daleko.',
          code: "CREATE TABLE truskaweczka.geo.osm_warsaw\nCLUSTER BY geometry AS\nSELECT osm_id, geometry, all_tags\nFROM `bigquery-public-data.geo_openstreetmap.planet_features`\nWHERE ST_DWITHIN(geometry, ST_GEOGPOINT(21.01, 52.23), 25000);",
        },
        {
          speaker: 'tosia',
          text: 'Granice dzielnic dostałam z urzędu jako GeoJSON. Zamieniam je funkcją `ST_GEOGFROMGEOJSON`. Na slajdzie zaznaczę, że OSM tworzą wolontariusze: dane mogą być niepełne, więc listę konkurentów sprawdzę wyrywkowo w terenie.',
          code: 'SELECT district_name,\n       ST_GEOGFROMGEOJSON(geojson) AS boundary\nFROM truskaweczka.geo.districts_raw;',
        },
      ],
      quiz: [
        {
          id: 'geo7.1',
          kind: 'choice',
          prompt: 'Przy rozliczeniu na żądanie (on-demand) w BigQuery: za co płaci się przy zapytaniu?',
          options: [
            { text: 'Za bajty przeskanowane w kolumnach, których używa zapytanie.', correct: true, why: 'BigQuery czyta dane kolumnami i liczy, ile ich przeczytało.' },
            { text: 'Za liczbę wierszy w wyniku.', why: 'Mały wynik może wymagać przeczytania ogromnej tabeli.' },
            { text: 'Za czas działania zapytania.', why: 'Na żądanie liczą się bajty. Za moc obliczeniową płaci się w innym modelu rozliczeń (sloty).' },
          ],
          explanation: 'Dlatego `SELECT *` na dużej tabeli jest drogie, a `LIMIT 10` niczego nie obniża.',
        },
        {
          id: 'geo7.2',
          kind: 'choice',
          prompt: 'Tosia będzie pisać kilkadziesiąt zapytań do danych OSM, zawsze tylko dla Warszawy. Co najbardziej obniży koszt?',
          options: [
            { text: 'Raz wyciąć Warszawę do własnej tabeli pogrupowanej po kolumnie z geografią i pracować na niej.', correct: true, why: 'Każde kolejne zapytanie czyta mały wycinek zamiast całego świata.' },
            { text: 'Dopisywać `LIMIT 100` do każdego zapytania.', why: '`LIMIT` przycina wynik, a nie ilość czytanych danych.' },
            { text: 'Pisać `SELECT *`, żeby nie wracać po brakujące kolumny.', why: 'Więcej kolumn to więcej przeskanowanych bajtów.' },
          ],
          explanation: 'Wycinek, potrzebne kolumny i clustering po geografii: te trzy rzeczy robią największą różnicę.',
        },
        {
          id: 'geo7.3',
          kind: 'gap',
          prompt: 'Uzupełnij: obiekty z tagiem `shop` w danych OSM (tagi są w tablicy `all_tags` par `key`, `value`).',
          template: "SELECT osm_id\nFROM `bigquery-public-data.geo_openstreetmap.planet_features`\nWHERE EXISTS (SELECT 1 FROM {{0}}(all_tags) WHERE key = 'shop');",
          gaps: [
            { options: ['UNNEST', 'ARRAY', 'STRUCT'], answer: 'UNNEST', why: { ARRAY: '`ARRAY(…)` buduje tablicę z podzapytania, a tu trzeba ją rozwinąć na wiersze.', STRUCT: '`STRUCT` tworzy rekord, a nie rozwija tablicy.' } },
          ],
          explanation: '`UNNEST` zamienia tablicę na wiersze, po których można filtrować w podzapytaniu.',
        },
        {
          id: 'geo7.4',
          kind: 'choice',
          prompt: 'Granice dzielnic są w kolumnie tekstowej z GeoJSON, np. `{"type": "Polygon", "coordinates": …}`. Która funkcja zamieni je na GEOGRAPHY?',
          options: [
            { text: '`ST_GEOGFROMGEOJSON(geojson)`', correct: true, why: 'To funkcja do tekstu w formacie GeoJSON.' },
            { text: '`ST_GEOGFROMTEXT(geojson)`', why: '`ST_GEOGFROMTEXT` czyta WKT, np. `POLYGON((…))`, a nie GeoJSON.' },
            { text: '`ST_GEOGPOINT(geojson)`', why: '`ST_GEOGPOINT` buduje punkt z dwóch liczb.' },
          ],
          explanation: 'WKT: `ST_GEOGFROMTEXT`. GeoJSON: `ST_GEOGFROMGEOJSON`. W drugą stronę: `ST_ASTEXT` i `ST_ASGEOJSON`.',
        },
      ],
    },
    // ------------------------------------------------------------ rozdział 8
    {
      id: 'geo8',
      title: 'Decyzja',
      scenes: [
        {
          speaker: 'tosia',
          text: 'Składam tabelę kandydatów. Dla każdego: klienci z kartą w promieniu 2 km, klienci bez sklepu w promieniu 3 km, klienci we wspólnej strefie z obecnymi sklepami i liczba supermarketów w promieniu 1 km.',
        },
        {
          speaker: 'tosia',
          text: 'Wskaźniki mają różne skale: setki klientów i kilka supermarketów. Każdy sprowadzam do 0–1 (min–max między kandydatami) i ważę: zasięg 40%, nowi klienci 30%, kanibalizacja −20%, konkurencja −10%.',
          code: 'SELECT name,\n       SAFE_DIVIDE(reach - MIN(reach) OVER (),\n                   MAX(reach) OVER () - MIN(reach) OVER ()) AS reach_norm\nFROM candidates;',
          note: 'Min i max między kandydatami to znów funkcje okna z pustym `OVER ()`. `SAFE_DIVIDE` zwraca NULL zamiast błędu przy dzieleniu przez zero.',
        },
        {
          speaker: 'pomidor',
          text: 'Wola 0,71, Bielany 0,58, Ursynów 0,44. Ale te wagi sama wymyśliłaś?',
        },
        {
          speaker: 'tosia',
          text: 'Są założeniem, więc sprawdziłam **wrażliwość**: przy wadze konkurencji 30% zamiast 10% kolejność się nie zmienia. Mapę pokażę w Looker Studio, a podgląd mam w wynikach BigQuery Studio.',
        },
        {
          speaker: 'tosia',
          text: 'Na slajdzie są też ograniczenia: odległość w linii prostej, a nie czas dojazdu; adres zamieszkania klienta, a nie miejsce pracy; inny podział na strefy daje inne liczby; OSM może być niepełne. Rekomendacja: **Wola**, do potwierdzenia czasem dojazdu i wizją lokalną.',
        },
        {
          speaker: 'pomidor',
          text: 'Jeden slajd, liczby, ograniczenia i następny krok. Tak lubię. Jedziemy na Wolę!',
        },
      ],
      quiz: [
        {
          id: 'geo8.1',
          kind: 'choice',
          prompt: 'Zasięg kandydatów to 900, 600 i 300 klientów. Ile wynosi zasięg po normalizacji min–max dla kandydata z 600 klientami?',
          options: [
            { text: '0,5', correct: true, why: '(600 − 300) / (900 − 300) = 0,5.' },
            { text: '0,67', why: 'To 600 / 900, czyli dzielenie przez maksimum bez odejmowania minimum.' },
            { text: '0,33', why: 'To udział w sumie: 600 / 1800.' },
          ],
          explanation: 'Min–max: (x − min) / (max − min). Najmniejszy kandydat dostaje 0, największy 1.',
        },
        {
          id: 'geo8.2',
          kind: 'choice',
          prompt: 'Po co normalizować wskaźniki przed ważeniem? Zasięg liczy się w setkach klientów, a konkurencja to 0–4 supermarkety.',
          options: [
            { text: 'Żeby wskaźnik o największych liczbach nie przeważył ocen niezależnie od wag.', correct: true, why: 'Bez normalizacji 900 klientów zagłuszy każdą różnicę w liczbie supermarketów.' },
            { text: 'Żeby wynik był prawdopodobieństwem sukcesu sklepu.', why: 'Normalizacja zmienia skalę, a nie znaczenie liczby.' },
            { text: 'Bo BigQuery nie dodaje liczb o różnych skalach.', why: 'Doda, tylko wynik nie będzie miał sensu.' },
          ],
          explanation: 'Wagi mają sens dopiero wtedy, gdy wskaźniki są w tej samej skali.',
        },
        {
          id: 'geo8.3',
          kind: 'choice',
          prompt: 'Tosia podnosi wagę konkurencji z 10% do 30%, a kolejność kandydatów (Wola, Bielany, Ursynów) się nie zmienia. Co z tego wynika?',
          options: [
            { text: 'Rekomendacja jest odporna na to założenie o wadze.', correct: true, why: 'To właśnie sprawdza analiza wrażliwości.' },
            { text: 'Konkurencja nie ma żadnego wpływu na wynik.', why: 'Wpływ ma, oceny się zmieniły. Nie zmieniła się tylko kolejność.' },
            { text: 'Wagi są na pewno dobrze dobrane.', why: 'Wrażliwość nie mówi, że wagi są „prawdziwe”, tylko że decyzja od nich nie zależy w tym zakresie.' },
          ],
          explanation: 'Gdy wagi to założenia, pokaż, czy decyzja się zmienia przy innych rozsądnych wagach.',
        },
        {
          id: 'geo8.4',
          kind: 'choice',
          multiple: true,
          prompt: 'Które ograniczenia warto zapisać przy rekomendacji Tosi? Zaznacz wszystkie.',
          options: [
            { text: 'Odległości są w linii prostej, a nie czasem dojazdu.', correct: true, why: '`ST_DISTANCE` nie zna dróg ani mostów.' },
            { text: 'Klienci są przypisani do adresu zamieszkania, a nie do miejsca pracy.', correct: true, why: 'Część zakupów robi się w drodze z pracy.' },
            { text: 'Dane OSM o konkurencji mogą być niepełne.', correct: true, why: 'OSM tworzą wolontariusze.' },
            { text: 'BigQuery liczy odległości w stopniach, więc są niedokładne.', why: 'Na GEOGRAPHY odległości są w metrach na kuli ziemskiej.' },
          ],
          explanation: 'Ograniczenia na slajdzie to nie słabość analizy, tylko informacja, co jeszcze sprawdzić.',
        },
        {
          id: 'geo8.5',
          kind: 'choice',
          prompt: 'Prezes pyta: „Wola ma 0,71. Czyli 71% szans, że sklep się uda?”. Co powinna odpowiedzieć Tosia?',
          options: [
            { text: 'Nie: 0,71 to względna ocena kandydatów przy przyjętych wagach, a nie prawdopodobieństwo.', correct: true, why: 'Ocena porównuje kandydatów ze sobą. Nie mówi nic o szansie sukcesu.' },
            { text: 'Tak, bo ocena jest w skali 0–1.', why: 'Skala 0–1 nie czyni liczby prawdopodobieństwem.' },
            { text: 'Tak, jeśli dodać jeszcze zasięg Bielan.', why: 'Suma ocen różnych kandydatów nie ma tu znaczenia.' },
          ],
          explanation: 'Przy ocenach punktowych mów „lepszy od innych kandydatów przy tych założeniach”, a nie „szansa”.',
        },
      ],
    },
  ],
};

export const STORIES = [lokalizacja];
export const storyById = (id: string) => STORIES.find((s) => s.id === id);
