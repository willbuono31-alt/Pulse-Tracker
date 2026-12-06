-- ── Migration 002: columns needed by the email ingest parser ─────────────────
--
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query → Run).
-- All statements use "if not exists" / "if column not exists" so it's safe
-- to re-run if something fails partway through.

-- emails_raw: track parse status and what type was detected
alter table emails_raw
  add column if not exists parse_status text not null default 'pending'
    check (parse_status in ('pending', 'parsed', 'unrecognized', 'error')),
  add column if not exists detected_type text;

-- orders: parser confidence + ship-by date
alter table orders
  add column if not exists parse_confidence text check (parse_confidence in ('high', 'low')),
  add column if not exists ship_by_date timestamptz;

-- payouts: parser confidence
alter table payouts
  add column if not exists parse_confidence text check (parse_confidence in ('high', 'low'));

-- refunds: ebay_order_id link + parser confidence
alter table refunds
  add column if not exists ebay_order_id text,
  add column if not exists parse_confidence text check (parse_confidence in ('high', 'low'));

-- Index to quickly find unprocessed emails
create index if not exists emails_raw_parse_status_idx on emails_raw (parse_status);
create index if not exists emails_raw_gmail_message_id_idx on emails_raw (gmail_message_id);

-- ── RLS policies ──────────────────────────────────────────────────────────────
-- Allow service_role (used by ingest API) to insert/update all tables it touches.
-- (service_role bypasses RLS by default, but explicit grants are good practice.)
grant insert, update, select on orders, order_items, payouts, refunds, emails_raw
  to service_role;
