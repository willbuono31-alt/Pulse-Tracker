-- Pulse Tracker — initial schema
-- All tables use RLS; server uses service_role key (bypasses RLS).
-- Money is stored as integer cents. Timestamps stored UTC, displayed in America/New_York.

-- ── Stores ────────────────────────────────────────────────────────────────────
create table stores (
  id    text primary key,  -- 'orvello' | 'brumes' | 'averra'
  name  text not null,
  color text not null,
  created_at timestamptz not null default now()
);
alter table stores enable row level security;

-- ── Settings (key-value, global or per-store) ─────────────────────────────────
create table settings (
  id         uuid primary key default gen_random_uuid(),
  store_id   text references stores(id),
  key        text not null,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  unique (store_id, key)
);
alter table settings enable row level security;

-- ── Goals ─────────────────────────────────────────────────────────────────────
create table goals (
  id           uuid primary key default gen_random_uuid(),
  store_id     text not null references stores(id),
  period_type  text not null check (period_type in ('monthly')),
  period_start date not null,
  target_cents integer not null,
  created_at   timestamptz not null default now(),
  unique (store_id, period_type, period_start)
);
alter table goals enable row level security;

-- ── Raw emails (PII stripped before insert) ───────────────────────────────────
create table emails_raw (
  id               uuid primary key default gen_random_uuid(),
  gmail_message_id text unique not null,
  store_id         text not null references stores(id),
  source           text not null check (source in ('ebay', 'amazon')),
  from_address     text not null,
  subject          text not null,
  received_at      timestamptz not null,
  text_body        text,
  html_body        text,
  email_type       text,  -- 'sale' | 'cancel_request' | 'return_request' | 'refund' | 'payout' | 'offer' | 'amazon_order' | 'amazon_shipped' | 'unrecognized'
  parse_status     text not null default 'pending' check (parse_status in ('pending', 'parsed', 'failed', 'review')),
  confidence       text check (confidence in ('high', 'low')),
  created_at       timestamptz not null default now()
);
alter table emails_raw enable row level security;
create index emails_raw_store_id_idx on emails_raw (store_id);
create index emails_raw_received_at_idx on emails_raw (received_at);

-- ── Orders ────────────────────────────────────────────────────────────────────
create table orders (
  id               uuid primary key default gen_random_uuid(),
  store_id         text not null references stores(id),
  ebay_order_id    text unique not null,
  buyer_username   text,
  status           text not null default 'active' check (status in ('active', 'at_risk', 'cancelled', 'refunded', 'completed')),
  revenue_cents    integer not null,
  ebay_fee_cents   integer,   -- null = use estimate
  ad_fee_cents     integer,   -- null = use estimate
  amazon_cost_cents integer,  -- null = not matched
  profit_cents     integer,   -- computed on write
  profit_type      text check (profit_type in ('estimated', 'actual', 'exact')),
  sold_at          timestamptz not null,
  email_id         uuid references emails_raw(id),
  created_at       timestamptz not null default now()
);
alter table orders enable row level security;
create index orders_store_id_idx on orders (store_id);
create index orders_sold_at_idx  on orders (sold_at);
create index orders_status_idx   on orders (status);

-- ── Order items ───────────────────────────────────────────────────────────────
create table order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id) on delete cascade,
  title          text not null,
  item_id        text,
  quantity       integer not null default 1,
  unit_price_cents integer not null,
  image_url      text,
  category_id    uuid,  -- references categories(id), added after categories table
  created_at     timestamptz not null default now()
);
alter table order_items enable row level security;
create index order_items_order_id_idx on order_items (order_id);

-- ── Order events ──────────────────────────────────────────────────────────────
create table order_events (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references orders(id) on delete cascade,
  event_type   text not null check (event_type in ('sale', 'cancel_request', 'return_request', 'refund', 'cancelled')),
  amount_cents integer,
  request_id   text,
  respond_by_date date,
  email_id     uuid references emails_raw(id),
  occurred_at  timestamptz not null,
  created_at   timestamptz not null default now()
);
alter table order_events enable row level security;
create index order_events_order_id_idx on order_events (order_id);

-- ── Refunds ───────────────────────────────────────────────────────────────────
create table refunds (
  id           uuid primary key default gen_random_uuid(),
  store_id     text not null references stores(id),
  order_id     uuid references orders(id),
  request_id   text,
  amount_cents integer not null,
  refunded_at  timestamptz not null,
  email_id     uuid references emails_raw(id),
  created_at   timestamptz not null default now()
);
alter table refunds enable row level security;
create index refunds_store_id_idx    on refunds (store_id);
create index refunds_refunded_at_idx on refunds (refunded_at);

-- ── Payouts ───────────────────────────────────────────────────────────────────
create table payouts (
  id           uuid primary key default gen_random_uuid(),
  store_id     text not null references stores(id),
  amount_cents integer not null,
  payout_type  text,
  paid_at      date not null,
  email_id     uuid references emails_raw(id),
  created_at   timestamptz not null default now()
);
alter table payouts enable row level security;
create index payouts_store_id_idx on payouts (store_id);
create index payouts_paid_at_idx  on payouts (paid_at);

-- ── Offers ────────────────────────────────────────────────────────────────────
create table offers (
  id                 uuid primary key default gen_random_uuid(),
  store_id           text not null references stores(id),
  item_id            text not null,
  item_title         text not null,
  offer_amount_cents integer not null,
  status             text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'expired')),
  email_id           uuid references emails_raw(id),
  created_at         timestamptz not null default now()
);
alter table offers enable row level security;

-- ── Amazon orders ─────────────────────────────────────────────────────────────
create table amazon_orders (
  id               uuid primary key default gen_random_uuid(),
  amazon_order_id  text unique not null,
  items            jsonb not null,
  total_cents      integer not null,
  ordered_at       timestamptz not null,
  shipped_at       timestamptz,
  ship_to_hash     text not null,  -- salted hash of normalized name+ZIP, never raw PII
  email_id         uuid references emails_raw(id),
  created_at       timestamptz not null default now()
);
alter table amazon_orders enable row level security;

-- ── Amazon matches ────────────────────────────────────────────────────────────
create table amazon_matches (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references orders(id),
  amazon_order_id  uuid not null references amazon_orders(id),
  match_score      numeric not null,
  match_status     text not null default 'pending' check (match_status in ('pending', 'confirmed', 'rejected')),
  confirmed_at     timestamptz,
  created_at       timestamptz not null default now(),
  unique (order_id, amazon_order_id)
);
alter table amazon_matches enable row level security;

-- ── Categories ────────────────────────────────────────────────────────────────
create table categories (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  parent_id       uuid references categories(id),
  normalized_name text not null unique,
  created_at      timestamptz not null default now()
);
alter table categories enable row level security;

-- Add FK now that categories exists
alter table order_items
  add constraint order_items_category_id_fkey
  foreign key (category_id) references categories(id);

-- ── Item categories ───────────────────────────────────────────────────────────
create table item_categories (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items(id) on delete cascade,
  category_id   uuid not null references categories(id),
  confidence    text,
  created_at    timestamptz not null default now(),
  unique (order_item_id, category_id)
);
alter table item_categories enable row level security;

-- ── Uploads ───────────────────────────────────────────────────────────────────
create table uploads (
  id           uuid primary key default gen_random_uuid(),
  store_id     text references stores(id),
  upload_type  text not null check (upload_type in ('transaction_report', 'traffic_report', 'active_listings', 'orders_report')),
  filename     text not null,
  row_count    integer,
  processed_at timestamptz,
  summary      jsonb,
  created_at   timestamptz not null default now()
);
alter table uploads enable row level security;

-- ── Fee actuals (from transaction report upload) ──────────────────────────────
create table fee_actuals (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id),
  ebay_fee_cents integer not null,
  ad_fee_cents   integer not null,
  upload_id      uuid references uploads(id),
  created_at     timestamptz not null default now(),
  unique (order_id)
);
alter table fee_actuals enable row level security;

-- ── Traffic stats ─────────────────────────────────────────────────────────────
create table traffic_stats (
  id            uuid primary key default gen_random_uuid(),
  store_id      text not null references stores(id),
  item_id       text not null,
  item_title    text not null,
  period_start  date not null,
  period_end    date not null,
  impressions   integer,
  page_views    integer,
  quantity_sold integer,
  upload_id     uuid references uploads(id),
  created_at    timestamptz not null default now(),
  unique (store_id, item_id, period_start)
);
alter table traffic_stats enable row level security;

-- ── Listing snapshots ─────────────────────────────────────────────────────────
create table listing_snapshots (
  id          uuid primary key default gen_random_uuid(),
  store_id    text not null references stores(id),
  item_id     text not null,
  title       text not null,
  price_cents integer,
  quantity    integer,
  status      text,
  upload_id   uuid references uploads(id),
  snapped_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
alter table listing_snapshots enable row level security;

-- ── Personal bests ────────────────────────────────────────────────────────────
create table personal_bests (
  id          uuid primary key default gen_random_uuid(),
  store_id    text references stores(id),  -- null = overall
  metric      text not null,  -- 'best_day_revenue' | 'best_month_revenue' | etc.
  value_cents integer not null,
  achieved_at timestamptz not null,
  created_at  timestamptz not null default now()
);
alter table personal_bests enable row level security;

-- ── Streaks ───────────────────────────────────────────────────────────────────
create table streaks (
  id              uuid primary key default gen_random_uuid(),
  store_id        text references stores(id),  -- null = overall
  current_streak  integer not null default 0,
  longest_streak  integer not null default 0,
  last_sale_date  date,
  updated_at      timestamptz not null default now()
);
alter table streaks enable row level security;

-- ── Insights (AI-generated) ───────────────────────────────────────────────────
create table insights (
  id               uuid primary key default gen_random_uuid(),
  insight_type     text not null check (insight_type in ('weekly', 'daily_tip')),
  store_id         text references stores(id),  -- null = overall
  period_start     date not null,
  period_end       date not null,
  content          jsonb not null,
  sent_to_telegram boolean not null default false,
  created_at       timestamptz not null default now()
);
alter table insights enable row level security;

-- ── Review queue ──────────────────────────────────────────────────────────────
create table review_queue (
  id              uuid primary key default gen_random_uuid(),
  queue_type      text not null check (queue_type in ('unparsed_email', 'low_confidence', 'amazon_match', 'unmatched_refund')),
  email_id        uuid references emails_raw(id),
  amazon_order_id uuid references amazon_orders(id),
  order_id        uuid references orders(id),
  data            jsonb,
  status          text not null default 'pending' check (status in ('pending', 'confirmed', 'fixed', 'ignored')),
  resolved_at     timestamptz,
  created_at      timestamptz not null default now()
);
alter table review_queue enable row level security;
create index review_queue_status_idx on review_queue (status);

-- ── Auth: sessions ────────────────────────────────────────────────────────────
create table sessions (
  id           text primary key,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  user_agent   text,
  ip_address   text
);
alter table sessions enable row level security;
create index sessions_expires_at_idx on sessions (expires_at);

-- ── Auth: passkeys (WebAuthn) ─────────────────────────────────────────────────
create table passkeys (
  id            uuid primary key default gen_random_uuid(),
  credential_id text unique not null,
  public_key    text not null,
  counter       bigint not null default 0,
  device_name   text,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz
);
alter table passkeys enable row level security;

-- ── Auth: passkey challenges (temporary, 5 min TTL) ──────────────────────────
create table auth_challenges (
  id         text primary key,
  challenge  text not null,
  type       text not null check (type in ('registration', 'authentication')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table auth_challenges enable row level security;

-- ── Auth: magic-link login tokens ─────────────────────────────────────────────
create table login_tokens (
  id         uuid primary key default gen_random_uuid(),
  token      text unique not null,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
alter table login_tokens enable row level security;

-- ── API keys (for JARVIS) ─────────────────────────────────────────────────────
create table api_keys (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  key_hash     text unique not null,
  key_prefix   text not null,
  last_used_at timestamptz,
  created_at   timestamptz not null default now()
);
alter table api_keys enable row level security;

-- ── AI usage log ──────────────────────────────────────────────────────────────
create table ai_usage (
  id             uuid primary key default gen_random_uuid(),
  model          text not null,
  purpose        text not null,
  input_tokens   integer not null,
  output_tokens  integer not null,
  cost_cents     numeric not null,
  created_at     timestamptz not null default now()
);
alter table ai_usage enable row level security;

-- ── Seed data ─────────────────────────────────────────────────────────────────

insert into stores (id, name, color) values
  ('orvello', 'Orvello Market', '#E8B84A'),
  ('brumes',  'BrumesGoods',   '#4C8DF6'),
  ('averra',  'Averra',         '#D04A63');

-- Global fee settings
insert into settings (store_id, key, value) values
  (null, 'ebay_fee_percent',       '12.7'),
  (null, 'ebay_fee_fixed_cents',   '40'),
  (null, 'ad_fee_percent',         '5.0'),
  (null, 'blended_profit_percent', '20.0'),
  (null, 'amazon_match_days_window', '3');

-- Monthly goals — December 2026 ($2,000 per store)
insert into goals (store_id, period_type, period_start, target_cents) values
  ('orvello', 'monthly', '2026-12-01', 200000),
  ('brumes',  'monthly', '2026-12-01', 200000),
  ('averra',  'monthly', '2026-12-01', 200000);

-- Streak seed rows
insert into streaks (store_id, current_streak, longest_streak) values
  (null,      0, 0),
  ('orvello', 0, 0),
  ('brumes',  0, 0),
  ('averra',  0, 0);

-- Clean up expired sessions and tokens nightly (requires pg_cron extension in Supabase)
-- Run this once manually in the Supabase SQL editor after enabling pg_cron:
--
-- select cron.schedule(
--   'cleanup-expired-auth',
--   '0 6 * * *',
--   $$
--     delete from sessions     where expires_at < now();
--     delete from login_tokens where expires_at < now();
--     delete from auth_challenges where expires_at < now();
--   $$
-- );
