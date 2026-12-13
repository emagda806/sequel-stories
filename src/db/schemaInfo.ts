/** Opis schematu do panelu „Schemat bazy”. Test sprawdza zgodność z prawdziwą bazą. */
export interface ColumnInfo {
  name: string;
  type: string;
  pk?: boolean;
  fk?: { table: string; column: string; note?: string };
  nullable?: boolean;
  note?: string;
}
export interface TableInfo {
  name: string;
  area: 'sklep' | 'dostawcy' | 'lojalność' | 'aplikacja';
  description: string;
  columns: ColumnInfo[];
}

export const AREAS: Record<TableInfo['area'], { label: string; sprite: 'cart' | 'truck' | 'card' | 'sparkle' }> = {
  sklep: { label: 'Sklep', sprite: 'cart' },
  dostawcy: { label: 'Dostawcy', sprite: 'truck' },
  lojalność: { label: 'Program lojalnościowy', sprite: 'card' },
  aplikacja: { label: 'Aplikacja mobilna', sprite: 'sparkle' },
};

const fk = (table: string, column: string, note?: string) => ({ table, column, note });

export const SCHEMA: TableInfo[] = [
  {
    name: 'categories', area: 'sklep', description: 'Drzewo kategorii (3 poziomy).',
    columns: [
      { name: 'category_id', type: 'integer', pk: true },
      { name: 'name', type: 'text' },
      { name: 'parent_category_id', type: 'integer', nullable: true, fk: fk('categories', 'category_id'), note: 'NULL = kategoria główna' },
    ],
  },
  {
    name: 'products', area: 'sklep', description: 'Produkty w ofercie (także wycofane).',
    columns: [
      { name: 'product_id', type: 'integer', pk: true },
      { name: 'sku', type: 'text', note: 'unikalny kod' },
      { name: 'name', type: 'text' },
      { name: 'category_id', type: 'integer', nullable: true, fk: fk('categories', 'category_id') },
      { name: 'brand', type: 'text', nullable: true, note: 'NULL = towar luzem' },
      { name: 'unit', type: 'text', note: "'szt' / 'kg'" },
      { name: 'list_price', type: 'numeric(10,2)', note: 'cena katalogowa brutto (aktualna)' },
      { name: 'vat_rate', type: 'numeric(4,2)', note: '0.05 / 0.08 / 0.23' },
      { name: 'is_active', type: 'boolean' },
      { name: 'created_at', type: 'date' },
    ],
  },
  {
    name: 'stores', area: 'sklep', description: 'Sklepy sieci Truskaweczka.',
    columns: [
      { name: 'store_id', type: 'integer', pk: true },
      { name: 'name', type: 'text' },
      { name: 'city', type: 'text' },
      { name: 'region', type: 'text', note: 'województwo' },
      { name: 'opened_at', type: 'date' },
      { name: 'area_m2', type: 'integer' },
    ],
  },
  {
    name: 'employees', area: 'sklep', description: 'Pracownicy sklepów. Datę urodzenia i płeć zapisuje tylko PESEL.',
    columns: [
      { name: 'employee_id', type: 'integer', pk: true },
      { name: 'store_id', type: 'integer', fk: fk('stores', 'store_id') },
      { name: 'first_name', type: 'text' },
      { name: 'last_name', type: 'text' },
      { name: 'pesel', type: 'text', note: '11 cyfr RRMMDDZZZPK, tekst — może zaczynać się od 0' },
      { name: 'position', type: 'text', note: "'kierownik sklepu', 'kierownik zmiany', 'kasjer', 'magazynier'" },
      { name: 'hired_at', type: 'date' },
    ],
  },
  {
    name: 'promotions', area: 'sklep', description: 'Promocje cenowe na produkty.',
    columns: [
      { name: 'promotion_id', type: 'integer', pk: true },
      { name: 'name', type: 'text' },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'discount_pct', type: 'integer' },
      { name: 'starts_on', type: 'date' },
      { name: 'ends_on', type: 'date' },
    ],
  },
  {
    name: 'receipts', area: 'sklep', description: 'Paragony (nagłówki).',
    columns: [
      { name: 'receipt_id', type: 'integer', pk: true },
      { name: 'store_id', type: 'integer', fk: fk('stores', 'store_id') },
      { name: 'card_id', type: 'integer', nullable: true, fk: fk('loyalty_cards', 'card_id'), note: 'NULL = zakup bez karty' },
      { name: 'issued_at', type: 'timestamp' },
      { name: 'payment_method', type: 'text', note: "'karta' / 'BLIK' / 'gotówka'" },
      { name: 'total_amount', type: 'numeric(10,2)' },
    ],
  },
  {
    name: 'receipt_items', area: 'sklep', description: 'Pozycje paragonów.',
    columns: [
      { name: 'receipt_id', type: 'integer', pk: true, fk: fk('receipts', 'receipt_id') },
      { name: 'line_no', type: 'integer', pk: true },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'quantity', type: 'numeric(8,3)', note: 'sztuki lub kg' },
      { name: 'unit_price', type: 'numeric(10,2)', note: 'cena w dniu sprzedaży' },
      { name: 'discount_amount', type: 'numeric(10,2)' },
      { name: 'promotion_id', type: 'integer', nullable: true, fk: fk('promotions', 'promotion_id') },
    ],
  },
  {
    name: 'inventory_snapshots', area: 'sklep', description: 'Stany magazynowe na koniec miesiąca (I półrocze 2026).',
    columns: [
      { name: 'store_id', type: 'integer', pk: true, fk: fk('stores', 'store_id') },
      { name: 'product_id', type: 'integer', pk: true, fk: fk('products', 'product_id') },
      { name: 'snapshot_date', type: 'date', pk: true },
      { name: 'qty_on_hand', type: 'numeric(10,3)' },
    ],
  },
  {
    name: 'suppliers', area: 'dostawcy', description: 'Dostawcy.',
    columns: [
      { name: 'supplier_id', type: 'integer', pk: true },
      { name: 'name', type: 'text' },
      { name: 'tax_id', type: 'text', note: 'NIP — różne formaty zapisu' },
      { name: 'city', type: 'text' },
      { name: 'email', type: 'text', nullable: true },
      { name: 'phone', type: 'text', nullable: true },
    ],
  },
  {
    name: 'contracts', area: 'dostawcy', description: 'Ceny kontraktowe produktu u dostawcy w danym okresie.',
    columns: [
      { name: 'contract_id', type: 'integer', pk: true },
      { name: 'supplier_id', type: 'integer', fk: fk('suppliers', 'supplier_id') },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'unit_price', type: 'numeric(10,2)', note: 'cena zakupu netto' },
      { name: 'valid_from', type: 'date' },
      { name: 'valid_to', type: 'date' },
      { name: 'penalty_per_day', type: 'numeric(10,2)', note: 'kara za dzień opóźnienia' },
    ],
  },
  {
    name: 'purchase_orders', area: 'dostawcy', description: 'Zamówienia do dostawców (jeden produkt na zamówienie).',
    columns: [
      { name: 'po_id', type: 'integer', pk: true },
      { name: 'supplier_id', type: 'integer', fk: fk('suppliers', 'supplier_id') },
      { name: 'store_id', type: 'integer', fk: fk('stores', 'store_id') },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'contract_id', type: 'integer', nullable: true, fk: fk('contracts', 'contract_id') },
      { name: 'qty_ordered', type: 'integer' },
      { name: 'unit_price', type: 'numeric(10,2)' },
      { name: 'ordered_at', type: 'date' },
      { name: 'expected_date', type: 'date', note: 'planowana data dostawy' },
      { name: 'status', type: 'text', note: "'zrealizowane' / 'częściowo' / 'w drodze' / 'anulowane'" },
    ],
  },
  {
    name: 'deliveries', area: 'dostawcy', description: 'Dostawy (zamówienie może przyjść w kilku częściach).',
    columns: [
      { name: 'delivery_id', type: 'integer', pk: true },
      { name: 'po_id', type: 'integer', fk: fk('purchase_orders', 'po_id') },
      { name: 'delivered_at', type: 'date', nullable: true, note: 'faktyczna data; NULL = w drodze' },
      { name: 'qty_delivered', type: 'integer' },
      { name: 'qty_rejected', type: 'integer', note: 'odrzucone przy odbiorze' },
    ],
  },
  {
    name: 'late_penalties', area: 'dostawcy', description: 'Kary za opóźnione dostawy.',
    columns: [
      { name: 'penalty_id', type: 'integer', pk: true },
      { name: 'delivery_id', type: 'integer', fk: fk('deliveries', 'delivery_id') },
      { name: 'days_late', type: 'integer' },
      { name: 'amount', type: 'numeric(10,2)' },
      { name: 'status', type: 'text', note: "'naliczona' / 'zapłacona' / 'anulowana'" },
    ],
  },
  {
    name: 'customers', area: 'lojalność', description: 'Klienci programu lojalnościowego.',
    columns: [
      { name: 'customer_id', type: 'integer', pk: true },
      { name: 'first_name', type: 'text' },
      { name: 'last_name', type: 'text' },
      { name: 'email', type: 'text', nullable: true },
      { name: 'phone', type: 'text', nullable: true },
      { name: 'city', type: 'text', nullable: true },
      { name: 'birth_date', type: 'date', nullable: true },
      { name: 'registered_at', type: 'date' },
    ],
  },
  {
    name: 'loyalty_tiers', area: 'lojalność', description: 'Poziomy programu: Brąz, Srebro, Złoto.',
    columns: [
      { name: 'tier_id', type: 'integer', pk: true },
      { name: 'name', type: 'text' },
      { name: 'min_points', type: 'integer' },
      { name: 'points_multiplier', type: 'numeric(3,2)' },
    ],
  },
  {
    name: 'loyalty_cards', area: 'lojalność', description: 'Karty lojalnościowe (klient może mieć kilka).',
    columns: [
      { name: 'card_id', type: 'integer', pk: true },
      { name: 'customer_id', type: 'integer', fk: fk('customers', 'customer_id') },
      { name: 'tier_id', type: 'integer', fk: fk('loyalty_tiers', 'tier_id') },
      { name: 'card_number', type: 'text' },
      { name: 'issued_at', type: 'date' },
      { name: 'status', type: 'text', note: "'aktywna' / 'zablokowana'" },
      { name: 'blocked_at', type: 'date', nullable: true },
    ],
  },
  {
    name: 'points_transactions', area: 'lojalność', description: 'Ruchy punktów: naliczenia i wykorzystania.',
    columns: [
      { name: 'txn_id', type: 'integer', pk: true },
      { name: 'card_id', type: 'integer', fk: fk('loyalty_cards', 'card_id') },
      { name: 'receipt_id', type: 'integer', nullable: true, fk: fk('receipts', 'receipt_id', 'logiczna relacja, bez FK w bazie') },
      { name: 'txn_type', type: 'text', note: "'EARN' / 'REDEEM' (wymiana na bon) / 'EXPIRE'" },
      { name: 'points', type: 'integer', note: 'EARN > 0, REDEEM/EXPIRE < 0' },
      { name: 'created_at', type: 'timestamp' },
    ],
  },
  {
    name: 'coupons', area: 'lojalność', description: 'Kupony rabatowe dla klientów.',
    columns: [
      { name: 'coupon_id', type: 'integer', pk: true },
      { name: 'customer_id', type: 'integer', fk: fk('customers', 'customer_id') },
      { name: 'code', type: 'text' },
      { name: 'discount_value', type: 'numeric(10,2)' },
      { name: 'valid_until', type: 'date' },
      { name: 'used_receipt_id', type: 'integer', nullable: true, fk: fk('receipts', 'receipt_id'), note: 'NULL = niewykorzystany' },
    ],
  },
  {
    name: 'app_users', area: 'aplikacja', description: 'Klienci z aplikacją mobilną (działa od 2025-09-01).',
    columns: [
      { name: 'customer_id', type: 'integer', pk: true, fk: fk('customers', 'customer_id') },
      { name: 'installed_at', type: 'timestamp' },
      { name: 'platform', type: 'text', note: "'ios' / 'android' / 'web'" },
      { name: 'channel', type: 'text', note: "'organiczny' / 'polecenie' / 'kampania' / 'kod QR w sklepie'" },
      { name: 'referred_by', type: 'integer', nullable: true, fk: fk('customers', 'customer_id'), note: 'kto polecił aplikację' },
      { name: 'ab_group', type: 'text', nullable: true, note: "test ekranu głównego 4–31 maja 2026 (B: gazetka na starcie): 'A' / 'B'" },
    ],
  },
  {
    name: 'app_sessions', area: 'aplikacja', description: 'Sesje w aplikacji (otwarcia).',
    columns: [
      { name: 'session_id', type: 'integer', pk: true },
      { name: 'customer_id', type: 'integer', fk: fk('app_users', 'customer_id') },
      { name: 'started_at', type: 'timestamp' },
      { name: 'duration_sec', type: 'integer' },
    ],
  },
  {
    name: 'shake_plays', area: 'aplikacja', description: 'Gra „Potrząśnij truskawką” (od 2026-04-01): jedna gra dziennie, nagroda.',
    columns: [
      { name: 'play_id', type: 'integer', pk: true },
      { name: 'customer_id', type: 'integer', fk: fk('app_users', 'customer_id') },
      { name: 'played_at', type: 'timestamp' },
      { name: 'prize', type: 'text', note: "'nic' / 'punkty' / 'kupon'" },
      { name: 'prize_points', type: 'integer', note: '0, gdy nagroda to nie punkty' },
    ],
  },
  {
    name: 'leaflets', area: 'aplikacja', description: 'Gazetki tygodniowe (od czwartku do środy).',
    columns: [
      { name: 'leaflet_id', type: 'integer', pk: true },
      { name: 'title', type: 'text' },
      { name: 'valid_from', type: 'date' },
      { name: 'valid_to', type: 'date' },
      { name: 'pages', type: 'integer' },
    ],
  },
  {
    name: 'leaflet_views', area: 'aplikacja', description: 'Otwarcia gazetki w aplikacji.',
    columns: [
      { name: 'view_id', type: 'integer', pk: true },
      { name: 'session_id', type: 'integer', fk: fk('app_sessions', 'session_id') },
      { name: 'customer_id', type: 'integer', fk: fk('app_users', 'customer_id') },
      { name: 'leaflet_id', type: 'integer', fk: fk('leaflets', 'leaflet_id') },
      { name: 'opened_at', type: 'timestamp' },
      { name: 'pages_viewed', type: 'integer', note: 'ile stron przejrzano' },
    ],
  },
  {
    name: 'leaflet_clicks', area: 'aplikacja', description: 'Kliknięcia ofert w gazetce.',
    columns: [
      { name: 'click_id', type: 'integer', pk: true },
      { name: 'view_id', type: 'integer', fk: fk('leaflet_views', 'view_id') },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'clicked_at', type: 'timestamp' },
    ],
  },
  {
    name: 'coupon_offers', area: 'aplikacja', description: 'Kupony w aplikacji: oferty tygodniowe (pon–niedz).',
    columns: [
      { name: 'offer_id', type: 'integer', pk: true },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'discount_pct', type: 'integer' },
      { name: 'valid_from', type: 'date' },
      { name: 'valid_to', type: 'date' },
    ],
  },
  {
    name: 'coupon_activations', area: 'aplikacja', description: 'Kupony aktywowane przez klientów i ich realizacja na paragonie.',
    columns: [
      { name: 'activation_id', type: 'integer', pk: true },
      { name: 'offer_id', type: 'integer', fk: fk('coupon_offers', 'offer_id') },
      { name: 'customer_id', type: 'integer', fk: fk('app_users', 'customer_id') },
      { name: 'activated_at', type: 'timestamp' },
      { name: 'redeemed_receipt_id', type: 'integer', nullable: true, fk: fk('receipts', 'receipt_id'), note: 'NULL = niewykorzystany' },
    ],
  },
  {
    name: 'vouchers', area: 'lojalność', description: 'Bony za punkty: każda wymiana (REDEEM) daje bon ważny 30 dni.',
    columns: [
      { name: 'voucher_id', type: 'integer', pk: true },
      { name: 'card_id', type: 'integer', fk: fk('loyalty_cards', 'card_id') },
      { name: 'txn_id', type: 'integer', fk: fk('points_transactions', 'txn_id'), note: 'transakcja REDEEM' },
      { name: 'value', type: 'numeric(10,2)', note: '100 punktów = 10 zł' },
      { name: 'issued_at', type: 'timestamp' },
      { name: 'valid_until', type: 'date' },
      { name: 'exchanged_in', type: 'text', note: "'kasa' / 'aplikacja'" },
      { name: 'redeemed_receipt_id', type: 'integer', nullable: true, fk: fk('receipts', 'receipt_id'), note: 'NULL = niewykorzystany' },
    ],
  },
  {
    name: 'search_events', area: 'aplikacja', description: 'Wyszukiwania produktów w aplikacji.',
    columns: [
      { name: 'search_id', type: 'integer', pk: true },
      { name: 'session_id', type: 'integer', fk: fk('app_sessions', 'session_id') },
      { name: 'customer_id', type: 'integer', fk: fk('app_users', 'customer_id') },
      { name: 'searched_at', type: 'timestamp' },
      { name: 'query', type: 'text', note: 'tak, jak wpisał klient' },
      { name: 'results_count', type: 'integer' },
      { name: 'clicked_product_id', type: 'integer', nullable: true, fk: fk('products', 'product_id'), note: 'NULL = bez kliknięcia' },
      { name: 'click_position', type: 'integer', nullable: true, note: 'pozycja klikniętego wyniku, od 1' },
    ],
  },
  {
    name: 'product_reviews', area: 'aplikacja', description: 'Oceny produktów wystawione w aplikacji.',
    columns: [
      { name: 'review_id', type: 'integer', pk: true },
      { name: 'product_id', type: 'integer', fk: fk('products', 'product_id') },
      { name: 'customer_id', type: 'integer', fk: fk('customers', 'customer_id') },
      { name: 'rating', type: 'integer', note: '1–5' },
      { name: 'reviewed_at', type: 'date' },
      { name: 'comment', type: 'text', nullable: true, note: 'NULL = sama ocena' },
    ],
  },
];
