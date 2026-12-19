import type { Story } from './story';

/** Dodatek „Tosia szuka miejsca na sklep”: geografia w BigQuery (GoogleSQL). */
export const lokalizacja: Story = {
  id: 'lokalizacja',
  title: 'Tosia szuka miejsca na sklep',
  subtitle: 'Geografia w BigQuery: punkty, odległości, złączenia przestrzenne, strefy i skupiska',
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
          note: 'BigQuery nie ma gotowego „najbliższego sąsiada”, więc robi się to tak: zawęzić promieniem, potem ranking. W PostGIS jest operator `<->`, który szuka najbliższych punktów z użyciem indeksu.',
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
  ],
};

export const STORIES = [lokalizacja];
export const storyById = (id: string) => STORIES.find((s) => s.id === id);
