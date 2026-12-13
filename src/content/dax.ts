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
};
