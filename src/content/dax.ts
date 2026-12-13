import type { RichText } from './types';

/**
 * „To samo w DAX”: odpowiednik rozwiązania w Power BI, pokazywany po rozwiązaniu zadania.
 * Założony model: tabele jak w bazie (receipts, stores, customers, loyalty_cards…), tabela dat 'Calendar'
 * oznaczona jako tabela dat, relacje 1:N od wymiarów do faktów i miary bazowe z DAX_BASE.
 * Kod DAX nie jest uruchamiany w aplikacji.
 */
export interface DaxNote {
  code: string;
  note: RichText;
}

export const DAX_BASE = `Obrót    := SUM ( receipts[total_amount] )
Paragony := COUNTROWS ( receipts )`;

export const DAX_NOTES: Record<string, DaxNote> = {
  // ------------------------------------------------------------ ścieżka 11
  'p11.1.1': {
    code: `Obrót m-1 := CALCULATE ( [Obrót], DATEADD ( 'Calendar'[Date], -1, MONTH ) )
m/m %     := DIVIDE ( [Obrót] - [Obrót m-1], [Obrót m-1] )`,
    note: '`LAG` ↔ `DATEADD`: zamiast „poprzedniego wiersza” przesuwasz filtr dat o miesiąc. `DIVIDE` zwraca pustą wartość zamiast błędu przy dzieleniu przez zero, jak `NULLIF` w SQL.',
  },
  'p11.1.2': {
    code: `Obrót r-1 := CALCULATE ( [Obrót], SAMEPERIODLASTYEAR ( 'Calendar'[Date] ) )
r/r %     := DIVIDE ( [Obrót] - [Obrót r-1], [Obrót r-1] )`,
    note: '`SAMEPERIODLASTYEAR` działa jak złączenie po dacie `month - INTERVAL \'1 year\'`, a nie jak `LAG(…, 12)`: brakujący miesiąc nie przesuwa porównania.',
  },
  'p11.1.3': {
    code: `Obrót YTD     := TOTALYTD ( [Obrót], 'Calendar'[Date] )
Obrót YTD r-1 := CALCULATE ( [Obrót YTD], SAMEPERIODLASTYEAR ( 'Calendar'[Date] ) )`,
    note: '`SUM(…) OVER (PARTITION BY rok ORDER BY miesiąc)` ↔ `TOTALYTD`: suma od 1 stycznia do końca bieżącego okresu, zerowana co rok.',
  },
  'p11.1.4': {
    code: `-- ta sama miara co w zadaniu „Rok do roku”
r/r % := DIVIDE ( [Obrót] - [Obrót r-1], [Obrót r-1] )
-- wizualizacja: wiersze = stores[store_id], kolumny = 'Calendar'[Miesiąc]`,
    note: 'W SQL rozbicie na sklepy to `GROUP BY` / `PARTITION BY store_id`. W DAX miara się nie zmienia — sklep przychodzi z wiersza wizualizacji jako **kontekst filtra**.',
  },
  'p11.2.1': {
    code: `Obrót MA3 :=
VAR okno =
    DATESINPERIOD ( 'Calendar'[Date], MAX ( 'Calendar'[Date] ), -3, MONTH )
VAR miesiace =
    CALCULATETABLE ( VALUES ( 'Calendar'[Miesiąc] ), okno, receipts )
RETURN
    IF ( COUNTROWS ( miesiace ) = 3, AVERAGEX ( miesiace, [Obrót] ) )`,
    note: '`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` ↔ `DATESINPERIOD` z trzema miesiącami. Warunek „okno ma 3 miesiące” to ten sam, co `n = 3` w SQL.',
  },
  'p11.2.3': {
    code: `-- kolumna wyliczana w receipts (liczona raz, przy odświeżeniu)
Godzina = HOUR ( receipts[issued_at] )

-- miara (liczona przy każdym wyświetleniu)
Udział godziny % := DIVIDE ( [Paragony], CALCULATE ( [Paragony], ALL ( receipts[Godzina] ) ) )`,
    note: '`SUM(COUNT(*)) OVER ()` ↔ `CALCULATE(…, ALL(kolumna))`: mianownik ignoruje filtr godziny, ale zachowuje inne (np. dni robocze w fragmentatorze). Godzina to **kolumna wyliczana** — cecha wiersza; udział to **miara** — zależy od tego, co jest w wizualizacji.',
  },
  'p11.2.4': {
    code: `Indeks sezonowości :=
DIVIDE (
    [Obrót],
    CALCULATE (
        AVERAGEX ( VALUES ( 'Calendar'[Miesiąc] ), [Obrót] ),
        ALLEXCEPT ( 'Calendar', 'Calendar'[Rok] )
    )
)`,
    note: '`AVG(revenue) OVER ()` ↔ `AVERAGEX` po miesiącach z `ALLEXCEPT`: zdejmujesz filtr miesiąca, ale zostawiasz rok.',
  },
  'p11.3.1': {
    code: `-- kolumna wyliczana w stores
Porównywalny = stores[opened_at] <= DATE ( 2025, 1, 1 )`,
    note: 'Kolumna true/false w SQL ↔ kolumna wyliczana w DAX. Cechy wymiaru (sklep porównywalny, kohorta klienta) to kolumny, po których się filtruje; wyniki to miary.',
  },
  'p11.3.2': {
    code: `-- kolumna wyliczana w receipts
W LFL =
    RELATED ( stores[Porównywalny] )
        && NOT ( receipts[store_id] = 5 && MONTH ( receipts[issued_at] ) = 2 )

Obrót LFL     := CALCULATE ( [Obrót], receipts[W LFL] = TRUE () )
Obrót LFL r-1 := CALCULATE ( [Obrót LFL], SAMEPERIODLASTYEAR ( 'Calendar'[Date] ) )`,
    note: '`SUM(…) FILTER (WHERE warunek)` ↔ `CALCULATE([miara], warunek)`. Złożony warunek najlepiej zapisać raz jako kolumnę, a miara tylko po niej filtruje — jak kolumna `lfl` w bossie ścieżki 11.',
  },
  'p11.4.1': {
    code: `Średni koszyk := DIVIDE ( [Obrót], [Paragony] )`,
    note: 'W DAX średni koszyk to iloraz dwóch miar, a nie `AVERAGE` — dzięki temu sumuje się poprawnie w każdym przekroju, także w wierszu sumy.',
  },
  // ------------------------------------------------------------ ścieżka 12
  'p12.1.1': {
    code: `-- kolumna wyliczana w receipts: klient z karty
customer_id = RELATED ( loyalty_cards[customer_id] )

Klienci := DISTINCTCOUNT ( receipts[customer_id] )`,
    note: '`COUNT(DISTINCT lc.customer_id)` ↔ `DISTINCTCOUNT`. W praktyce `customer_id` dokleja się do faktów już w widoku SQL, a nie w DAX — o tym ścieżka 15.',
  },
  'p12.1.2': {
    code: `-- kolumny wyliczane w customers
Pierwszy zakup = CALCULATE ( MIN ( receipts[issued_at] ) )
Kohorta =
    DATE ( YEAR ( customers[Pierwszy zakup] ),
           ( QUARTER ( customers[Pierwszy zakup] ) - 1 ) * 3 + 1, 1 )`,
    note: 'Kohorta to cecha klienta, więc kolumna, nie miara. `CALCULATE` w kolumnie zamienia bieżący wiersz klienta w filtr, który przez relacje dociera do jego paragonów — odpowiednik `GROUP BY customer_id`.',
  },
  'p12.1.3': {
    code: `Retencja % := DIVIDE ( [Klienci], COUNTROWS ( customers ) )
-- macierz: wiersze = customers[Kohorta], kolumny = 'Calendar'[Kwartał]`,
    note: 'Licznik: ilu klientów z kohorty kupiło w kwartale z kolumny. Mianownik: wszyscy klienci kohorty (kalendarz ich nie filtruje). Numer kwartału od startu (`quarter_offset`) wygodniej policzyć w SQL — w DAX dostaniesz kwartały kalendarzowe.',
  },
  'p12.2.1': {
    code: `-- kolumny wyliczane w customers (data raportu na sztywno, nie TODAY())
Recency =
    DATEDIFF ( CALCULATE ( MAX ( receipts[issued_at] ) ), DATE ( 2026, 6, 30 ), DAY )
Frequency =
    CALCULATE ( COUNTROWS ( receipts ), receipts[issued_at] >= DATE ( 2025, 7, 1 ) )
Monetary =
    CALCULATE ( [Obrót], receipts[issued_at] >= DATE ( 2025, 7, 1 ) )`,
    note: '`CURRENT_DATE` ↔ `TODAY()` — ta sama pułapka: raport ma mieć ustaloną datę odniesienia. Recency uwzględnij tylko dla klientów z zakupem w oknie 12 miesięcy.',
  },
  'p12.2.3': {
    code: `-- kolumna wyliczana w customers
Segment =
    SWITCH (
        TRUE (),
        customers[R] = 3 && customers[F] = 3, "mistrzowie",
        customers[R] = 3, "obiecujący",
        customers[F] >= 2, "zagrożeni",
        "okazjonalni"
    )

Udział w obrocie % := DIVIDE ( [Monetary], CALCULATE ( [Monetary], ALL ( customers[Segment] ) ) )`,
    note: '`CASE WHEN …` ↔ `SWITCH(TRUE(), …)` — też wygrywa pierwszy pasujący warunek. `SUM(SUM(…)) OVER ()` ↔ `ALL(kolumna)` w mianowniku.',
  },
  'p12.3.1': {
    code: `Aktywni (30 dni) :=
CALCULATE (
    [Klienci],
    DATESINPERIOD ( 'Calendar'[Date], MAX ( 'Calendar'[Date] ), -30, DAY )
)`,
    note: 'Status „na dzień” to miara: dla każdego dnia na osi liczy klientów z zakupem w ostatnich 30 dniach. Odpowiednik złączenia z tabelą dat `issued_at < as_of + 1` z zadania o stanie na trzy daty.',
  },
  'p12.4.3': {
    code: `-- kolumna policzona w widoku SQL (ROW_NUMBER, różnica dat), w DAX tylko:
Mediana dni do 2. zakupu := MEDIAN ( customers[days_to_second] )`,
    note: '`PERCENTILE_CONT(0.5) WITHIN GROUP` ↔ `MEDIAN` (albo `MEDIANX` po tabeli). Numerowanie zakupów jest prostsze w SQL — trudną logikę wiersz po wierszu zostaw bazie, a w DAX licz agregaty.',
  },
  // ------------------------------------------------------------ ścieżka 13
  'p13.1.1': {
    code: `Obrót pozycji :=
SUMX (
    receipt_items,
    receipt_items[quantity] * receipt_items[unit_price] - receipt_items[discount_amount]
)`,
    note: '`SUM(wyrażenie)` w SQL ↔ iterator `SUMX` w DAX: zwykłe `SUM` przyjmuje tylko kolumnę, więc wyrażenie liczone wiersz po wierszu wymaga wersji z X.',
  },
  'p13.1.2': {
    code: `Udział skumulowany % :=
VAR obrot = [Obrót pozycji]
VAR wyzej =
    FILTER ( ALLSELECTED ( products[product_id] ), [Obrót pozycji] >= obrot )
RETURN
    DIVIDE ( SUMX ( wyzej, [Obrót pozycji] ), CALCULATE ( [Obrót pozycji], ALLSELECTED ( products ) ) )`,
    note: '`SUM(…) OVER (ORDER BY revenue DESC)` ↔ suma po produktach z obrotem nie mniejszym niż bieżący. Warunek `>=` traktuje remisy jak ramka RANGE — w DAX nie ma prostego drugiego klucza sortowania.',
  },
  'p13.1.3': {
    code: `-- kolumny wyliczane w products
Obrót 12m =
    CALCULATE ( [Obrót pozycji], receipts[issued_at] >= DATE ( 2025, 7, 1 ) )
Klasa ABC =
VAR obrot = products[Obrót 12m]
VAR cum =
    DIVIDE (
        SUMX ( FILTER ( products, products[Obrót 12m] >= obrot ), products[Obrót 12m] ),
        SUM ( products[Obrót 12m] )
    )
RETURN
    SWITCH ( TRUE (), cum <= 0.8, "A", cum <= 0.95, "B", "C" )`,
    note: 'Klasa ABC to cecha produktu, więc kolumna. Liczy się ją raz przy odświeżeniu — dlatego wiele zespołów liczy ją w SQL (widok) i do Power BI wczytuje gotową.',
  },
  'p13.2.2': {
    code: `-- tabela par z widoku SQL: category_a, category_b, together, receipts_a, receipts_b
Lift :=
DIVIDE (
    SUM ( pairs[together] ) * [Paragony],
    SUM ( pairs[receipts_a] ) * SUM ( pairs[receipts_b] )
)`,
    note: 'Self-join „paragon z samym sobą” w DAX jest kosztowny i nieczytelny. Analizę koszyka licz w SQL, a w Power BI pokazuj gotową tabelę par — to typowy podział pracy.',
  },
  'p13.3.2': {
    code: `Sztuki dziennie :=
DIVIDE ( SUM ( receipt_items[quantity] ), COUNTROWS ( 'Calendar' ) )

Sztuki dziennie (baza 28 dni) :=
CALCULATE (
    [Sztuki dziennie],
    DATESINPERIOD ( 'Calendar'[Date], MIN ( 'Calendar'[Date] ) - 1, -28, DAY )
)

Uplift := DIVIDE ( [Sztuki dziennie], [Sztuki dziennie (baza 28 dni)] )`,
    note: 'Okno „28 dni przed” ↔ `DATESINPERIOD` liczone od dnia przed początkiem zaznaczonego okresu. Produkt i daty promocji przychodzą z fragmentatorów. `DIVIDE` daje pustą wartość przy zerowej bazie, jak `NULLIF`.',
  },
  'p13.4.1': {
    code: `Udział marki własnej % :=
DIVIDE (
    CALCULATE ( [Obrót pozycji], products[brand] = "Marka Truskaweczka" ),
    [Obrót pozycji]
)`,
    note: '`SUM(…) FILTER (WHERE brand = …) / SUM(…)` ↔ `CALCULATE` z filtrem w liczniku. Kwartały dostarcza oś wykresu z tabeli dat.',
  },
  'p13.4.3': {
    code: `-- kolumny wyliczane w products
Cena netto = products[list_price] / ( 1 + products[vat_rate] )
Koszt =
    CALCULATE (
        MIN ( contracts[unit_price] ),
        contracts[valid_from] <= DATE ( 2026, 6, 30 ),
        contracts[valid_to] >= DATE ( 2026, 6, 30 )
    )
Marża % = IF ( NOT ISBLANK ( products[Koszt] ), 1 - DIVIDE ( products[Koszt], products[Cena netto] ) )

Średnia marża := AVERAGE ( products[Marża %] )`,
    note: 'Marża produktu to kolumna (cecha produktu), średnia marża grupy — miara. `ISBLANK` pilnuje produktów bez umowy, jak LEFT JOIN z NULL-em w SQL.',
  },
  // ------------------------------------------------------------ ścieżka 14
  'p14.1.1': {
    code: `-- tabela orders z widoku SQL: jeden wiersz na zamówienie, kolumny on_time, in_full
Zamówienia := COUNTROWS ( orders )
OTIF %     := DIVIDE ( CALCULATE ( [Zamówienia], orders[on_time] && orders[in_full] ), [Zamówienia] )`,
    note: 'Zgrupowanie dostaw do zamówienia (MAX, SUM) zrób w widoku SQL — wtedy tabela w Power BI ma jasne ziarno „jedno zamówienie”, a miara OTIF to prosty iloraz.',
  },
  'p14.1.2': {
    code: `-- kolumna wyliczana w suppliers (albo kolumna w widoku SQL)
NIP = SUBSTITUTE ( SUBSTITUTE ( suppliers[tax_id], "-", "" ), " ", "" )
-- wizualizacja: wiersze = suppliers[NIP], wartości = [OTIF %]`,
    note: 'DAX nie ma wyrażeń regularnych — `SUBSTITUTE` usuwa znaki po jednym. Normalizację kluczy lepiej zrobić w SQL (`REGEXP_REPLACE`) albo w Power Query.',
  },
  'p14.2.2': {
    code: `Stan (ostatni dzień) :=
CALCULATE (
    SUM ( inventory_snapshots[qty_on_hand] ),
    LASTNONBLANK ( 'Calendar'[Date], CALCULATE ( SUM ( inventory_snapshots[qty_on_hand] ) ) )
)
Sprzedaż dzienna (91 dni) :=
CALCULATE (
    SUM ( receipt_items[quantity] ),
    DATESINPERIOD ( 'Calendar'[Date], MAX ( 'Calendar'[Date] ), -91, DAY )
) / 91
Dni zapasu := DIVIDE ( [Stan (ostatni dzień)], [Sprzedaż dzienna (91 dni)] )`,
    note: 'Stan jest **póładdytywny**: sumuje się po sklepach i produktach, ale nie po czasie. Dlatego miara stanu bierze ostatnie zdjęcie w zaznaczonym okresie (`LASTNONBLANK`), a nie sumę — ta sama zasada co „nie dodawaj zdjęć stanu” w SQL.',
  },
  'p14.3.1': {
    code: `Obrót na m²        := DIVIDE ( [Obrót], SUM ( stores[area_m2] ) )
Pracownicy         := COUNTROWS ( employees )
Obrót na pracownika := DIVIDE ( [Obrót], [Pracownicy] )`,
    note: 'W modelu gwiazdy nie ma pułapki mnożenia wierszy: `receipts` i `employees` to osobne tabele połączone ze `stores`, a każda miara liczy się na swojej tabeli. To główny powód, dla którego w Power BI buduje się model zamiast jednej szerokiej tabeli.',
  },
  'p14.3.3': {
    code: `-- dzienny obrót sklepu i z-score policz w widoku SQL (okno PARTITION BY sklep, dzień tygodnia),
-- w Power BI tylko filtr:
Nietypowe dni := CALCULATE ( COUNTROWS ( daily_store_sales ), ABS ( daily_store_sales[z_score] ) >= 3 )`,
    note: 'Odchylenie standardowe w grupach (`STDEV.S` po `SUMMARIZE`) da się napisać w DAX, ale jest wolne i trudne do sprawdzenia. Statystyki wierszowe licz w SQL, w raporcie je pokazuj.',
  },
};
