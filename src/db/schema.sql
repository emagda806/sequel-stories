-- =====================================================================
--  Sklep spożywczy „Truskaweczka” — schemat bazy do nauki SQL
--  „Dzisiaj” w świecie danych: 2026-06-30
-- =====================================================================

-- ---------- A. SKLEP ----------

CREATE TABLE categories (
  category_id        integer PRIMARY KEY,
  name               text    NOT NULL,
  parent_category_id integer REFERENCES categories(category_id)
);

CREATE TABLE products (
  product_id  integer PRIMARY KEY,
  sku         text    NOT NULL UNIQUE,
  name        text    NOT NULL,
  category_id integer REFERENCES categories(category_id),
  brand       text,
  unit        text    NOT NULL,            -- 'szt', 'kg'
  list_price  numeric(10,2) NOT NULL,      -- cena katalogowa brutto
  vat_rate    numeric(4,2)  NOT NULL,      -- 0.05 / 0.08 / 0.23
  is_active   boolean NOT NULL,
  created_at  date    NOT NULL
);

CREATE TABLE stores (
  store_id  integer PRIMARY KEY,
  name      text NOT NULL,
  city      text NOT NULL,
  region    text NOT NULL,                 -- województwo
  opened_at date NOT NULL,
  area_m2   integer NOT NULL
);

CREATE TABLE employees (
  employee_id integer PRIMARY KEY,
  store_id    integer NOT NULL REFERENCES stores(store_id),
  first_name  text    NOT NULL,
  last_name   text    NOT NULL,
  pesel       text    NOT NULL UNIQUE,     -- 11 cyfr jako TEKST (może zaczynać się od zera)
  position    text    NOT NULL,            -- 'kierownik sklepu', 'kierownik zmiany', 'kasjer', 'magazynier'
  hired_at    date    NOT NULL
);

CREATE TABLE promotions (
  promotion_id integer PRIMARY KEY,
  name         text    NOT NULL,
  product_id   integer NOT NULL REFERENCES products(product_id),
  discount_pct integer NOT NULL,
  starts_on    date    NOT NULL,
  ends_on      date    NOT NULL
);

-- ---------- C. PROGRAM LOJALNOŚCIOWY (część potrzebna paragonom) ----------

CREATE TABLE customers (
  customer_id   integer PRIMARY KEY,
  first_name    text NOT NULL,
  last_name     text NOT NULL,
  email         text,
  phone         text,
  city          text,
  birth_date    date,
  registered_at date NOT NULL
);

CREATE TABLE loyalty_tiers (
  tier_id           integer PRIMARY KEY,
  name              text    NOT NULL,
  min_points        integer NOT NULL,
  points_multiplier numeric(3,2) NOT NULL
);

CREATE TABLE loyalty_cards (
  card_id     integer PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES customers(customer_id),
  tier_id     integer NOT NULL REFERENCES loyalty_tiers(tier_id),
  card_number text    NOT NULL UNIQUE,
  issued_at   date    NOT NULL,
  status      text    NOT NULL,            -- 'aktywna', 'zablokowana'
  blocked_at  date
);

-- ---------- A. SKLEP (sprzedaż) ----------

CREATE TABLE receipts (
  receipt_id     integer PRIMARY KEY,
  store_id       integer   NOT NULL REFERENCES stores(store_id),
  card_id        integer   REFERENCES loyalty_cards(card_id),  -- NULL = zakup bez karty
  issued_at      timestamp NOT NULL,
  payment_method text      NOT NULL,       -- 'karta', 'gotówka', 'BLIK'
  total_amount   numeric(10,2) NOT NULL
);

CREATE TABLE receipt_items (
  receipt_id      integer NOT NULL REFERENCES receipts(receipt_id),
  line_no         integer NOT NULL,
  product_id      integer NOT NULL REFERENCES products(product_id),
  quantity        numeric(8,3)  NOT NULL,
  unit_price      numeric(10,2) NOT NULL,
  discount_amount numeric(10,2) NOT NULL DEFAULT 0,
  promotion_id    integer REFERENCES promotions(promotion_id),
  PRIMARY KEY (receipt_id, line_no)
);

CREATE TABLE inventory_snapshots (
  store_id      integer NOT NULL REFERENCES stores(store_id),
  product_id    integer NOT NULL REFERENCES products(product_id),
  snapshot_date date    NOT NULL,          -- stan na koniec miesiąca
  qty_on_hand   numeric(10,3) NOT NULL,
  PRIMARY KEY (store_id, product_id, snapshot_date)
);

-- ---------- B. DOSTAWCY ----------

CREATE TABLE suppliers (
  supplier_id integer PRIMARY KEY,
  name        text NOT NULL,
  tax_id      text NOT NULL,               -- NIP (różne formaty zapisu!)
  city        text NOT NULL,
  email       text,
  phone       text
);

CREATE TABLE contracts (
  contract_id     integer PRIMARY KEY,
  supplier_id     integer NOT NULL REFERENCES suppliers(supplier_id),
  product_id      integer NOT NULL REFERENCES products(product_id),
  unit_price      numeric(10,2) NOT NULL,  -- cena zakupu netto
  valid_from      date NOT NULL,
  valid_to        date NOT NULL,
  penalty_per_day numeric(10,2) NOT NULL   -- kara za każdy dzień opóźnienia
);

CREATE TABLE purchase_orders (
  po_id         integer PRIMARY KEY,
  supplier_id   integer NOT NULL REFERENCES suppliers(supplier_id),
  store_id      integer NOT NULL REFERENCES stores(store_id),
  product_id    integer NOT NULL REFERENCES products(product_id),
  contract_id   integer REFERENCES contracts(contract_id),
  qty_ordered   integer NOT NULL,
  unit_price    numeric(10,2) NOT NULL,
  ordered_at    date NOT NULL,
  expected_date date NOT NULL,             -- planowana data dostawy
  status        text NOT NULL              -- 'zrealizowane', 'częściowo', 'w drodze', 'anulowane'
);

CREATE TABLE deliveries (
  delivery_id   integer PRIMARY KEY,
  po_id         integer NOT NULL REFERENCES purchase_orders(po_id),
  delivered_at  date,                      -- NULL = w drodze
  qty_delivered integer NOT NULL,
  qty_rejected  integer NOT NULL DEFAULT 0
);

CREATE TABLE late_penalties (
  penalty_id  integer PRIMARY KEY,
  delivery_id integer NOT NULL REFERENCES deliveries(delivery_id),
  days_late   integer NOT NULL,
  amount      numeric(10,2) NOT NULL,
  status      text NOT NULL                -- 'naliczona', 'zapłacona', 'anulowana'
);

-- ---------- C. PROGRAM LOJALNOŚCIOWY (punkty i kupony) ----------

CREATE TABLE points_transactions (
  txn_id     integer PRIMARY KEY,
  card_id    integer NOT NULL REFERENCES loyalty_cards(card_id),
  receipt_id integer,                      -- brak FK: dane importowane z systemu partnera
  txn_type   text    NOT NULL,             -- 'EARN', 'REDEEM' (wymiana na bon), 'EXPIRE'
  points     integer NOT NULL,             -- EARN > 0, REDEEM/EXPIRE < 0
  created_at timestamp NOT NULL
);

CREATE TABLE coupons (
  coupon_id       integer PRIMARY KEY,
  customer_id     integer NOT NULL REFERENCES customers(customer_id),
  code            text    NOT NULL,
  discount_value  numeric(10,2) NOT NULL,
  valid_until     date    NOT NULL,
  used_receipt_id integer REFERENCES receipts(receipt_id)  -- NULL = niewykorzystany
);

-- ---------- D. APLIKACJA MOBILNA (od 2025-09-01) ----------

CREATE TABLE app_users (
  customer_id integer   PRIMARY KEY REFERENCES customers(customer_id),
  installed_at timestamp NOT NULL,
  platform    text      NOT NULL,            -- 'ios', 'android', 'web'
  channel     text      NOT NULL,            -- 'organiczny', 'polecenie', 'kampania', 'kod QR w sklepie'
  referred_by integer   REFERENCES customers(customer_id),  -- kto polecił (tylko kanał 'polecenie')
  ab_group    text                           -- test ekranu głównego 2026-05-04 – 2026-05-31: 'A' / 'B'
);

CREATE TABLE app_sessions (
  session_id   integer   PRIMARY KEY,
  customer_id  integer   NOT NULL REFERENCES app_users(customer_id),
  started_at   timestamp NOT NULL,
  duration_sec integer   NOT NULL
);

CREATE TABLE shake_plays (
  play_id      integer   PRIMARY KEY,
  customer_id  integer   NOT NULL REFERENCES app_users(customer_id),
  played_at    timestamp NOT NULL,
  prize        text      NOT NULL,           -- 'nic', 'punkty', 'kupon'
  prize_points integer   NOT NULL            -- punkty na kartę (0, gdy nagroda to nie punkty)
);

CREATE TABLE leaflets (
  leaflet_id integer PRIMARY KEY,
  title      text    NOT NULL,
  valid_from date    NOT NULL,               -- czwartek
  valid_to   date    NOT NULL,               -- środa
  pages      integer NOT NULL
);

CREATE TABLE leaflet_views (
  view_id      integer   PRIMARY KEY,
  session_id   integer   NOT NULL REFERENCES app_sessions(session_id),
  customer_id  integer   NOT NULL REFERENCES app_users(customer_id),
  leaflet_id   integer   NOT NULL REFERENCES leaflets(leaflet_id),
  opened_at    timestamp NOT NULL,
  pages_viewed integer   NOT NULL
);

CREATE TABLE leaflet_clicks (
  click_id   integer   PRIMARY KEY,
  view_id    integer   NOT NULL REFERENCES leaflet_views(view_id),
  product_id integer   NOT NULL REFERENCES products(product_id),
  clicked_at timestamp NOT NULL
);

CREATE TABLE coupon_offers (
  offer_id     integer PRIMARY KEY,
  product_id   integer NOT NULL REFERENCES products(product_id),
  discount_pct integer NOT NULL,
  valid_from   date    NOT NULL,             -- poniedziałek
  valid_to     date    NOT NULL              -- niedziela
);

CREATE TABLE coupon_activations (
  activation_id       integer   PRIMARY KEY,
  offer_id            integer   NOT NULL REFERENCES coupon_offers(offer_id),
  customer_id         integer   NOT NULL REFERENCES app_users(customer_id),
  activated_at        timestamp NOT NULL,
  redeemed_receipt_id integer   REFERENCES receipts(receipt_id)  -- NULL = niewykorzystany
);

CREATE TABLE vouchers (
  voucher_id          integer       PRIMARY KEY,
  card_id             integer       NOT NULL REFERENCES loyalty_cards(card_id),
  txn_id              integer       NOT NULL REFERENCES points_transactions(txn_id),  -- wymiana punktów (REDEEM)
  value               numeric(10,2) NOT NULL,  -- 100 punktów = 10 zł
  issued_at           timestamp     NOT NULL,
  valid_until         date          NOT NULL,
  exchanged_in        text          NOT NULL,  -- 'kasa', 'aplikacja'
  redeemed_receipt_id integer       REFERENCES receipts(receipt_id)  -- NULL = niewykorzystany
);

CREATE TABLE search_events (
  search_id          integer   PRIMARY KEY,
  session_id         integer   NOT NULL REFERENCES app_sessions(session_id),
  customer_id        integer   NOT NULL REFERENCES app_users(customer_id),
  searched_at        timestamp NOT NULL,
  query              text      NOT NULL,     -- tak, jak wpisał klient
  results_count      integer   NOT NULL,
  clicked_product_id integer   REFERENCES products(product_id),  -- NULL = bez kliknięcia
  click_position     integer                 -- pozycja klikniętego wyniku (od 1)
);

CREATE TABLE product_reviews (
  review_id   integer PRIMARY KEY,
  product_id  integer NOT NULL REFERENCES products(product_id),
  customer_id integer NOT NULL REFERENCES customers(customer_id),
  rating      integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  reviewed_at date    NOT NULL,
  comment     text                           -- NULL = sama ocena
);
