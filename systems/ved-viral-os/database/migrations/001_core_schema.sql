-- 001_core_schema.sql
-- Core persistence tables for Ved Viral OS.
-- Idempotent only: create/alter/index. No drops. No deletes.

create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- db_apply_schema.py creates this before running migrations; keep this here too for manual runs.
create table if not exists schema_migrations (
  version text primary key,
  filename text not null,
  checksum text not null,
  applied_at timestamptz not null default now()
);

create table if not exists signal_cards (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date,
  signal_external_id text,
  status text not null default 'captured',
  platform text,
  source text,
  source_type text,
  source_url text,
  topic text,
  signal text,
  content_pillar text,
  pillar text,
  series text,
  possible_hook text,
  risk_level text,
  final_priority numeric,
  score numeric,
  topic_tags text[] default '{}',
  payload jsonb not null default '{}'::jsonb
);

alter table signal_cards add column if not exists run_date date;
alter table signal_cards add column if not exists signal_external_id text;
alter table signal_cards add column if not exists topic text;
alter table signal_cards add column if not exists pillar text;
alter table signal_cards add column if not exists series text;
alter table signal_cards add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_signal_cards_run_signal on signal_cards(run_date, signal_external_id) where run_date is not null and signal_external_id is not null;
create index if not exists idx_signal_cards_run_date on signal_cards(run_date desc);
create index if not exists idx_signal_cards_score on signal_cards(score desc nulls last);
create index if not exists idx_signal_cards_topic on signal_cards(topic);

create table if not exists content_briefs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date,
  signal_external_id text,
  status text not null default 'draft',
  platform text,
  topic text,
  pillar text,
  series text,
  best_hook text,
  memorable_phrase text,
  approval_status text default 'pending',
  score numeric,
  topic_tags text[] default '{}',
  payload jsonb not null default '{}'::jsonb
);

alter table content_briefs add column if not exists run_date date;
alter table content_briefs add column if not exists signal_external_id text;
alter table content_briefs add column if not exists topic text;
alter table content_briefs add column if not exists pillar text;
alter table content_briefs add column if not exists series text;
alter table content_briefs add column if not exists best_hook text;
alter table content_briefs add column if not exists approval_status text default 'pending';
alter table content_briefs add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_content_briefs_run_signal on content_briefs(run_date, signal_external_id) where run_date is not null and signal_external_id is not null;
create index if not exists idx_content_briefs_run_date on content_briefs(run_date desc);
create index if not exists idx_content_briefs_approval on content_briefs(approval_status);

create table if not exists memory_objects (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'active',
  run_date date,
  platform text,
  memory_type text,
  memory_key text,
  summary text,
  confidence numeric,
  last_updated timestamptz default now(),
  topic_tags text[] default '{}',
  score numeric,
  payload jsonb not null default '{}'::jsonb
);

alter table memory_objects add column if not exists run_date date;
alter table memory_objects add column if not exists platform text;
alter table memory_objects add column if not exists memory_type text;
alter table memory_objects add column if not exists memory_key text;
alter table memory_objects add column if not exists summary text;
alter table memory_objects add column if not exists confidence numeric;
alter table memory_objects add column if not exists last_updated timestamptz default now();
alter table memory_objects add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_memory_objects_type_key on memory_objects(memory_type, memory_key) where memory_type is not null and memory_key is not null;
create index if not exists idx_memory_objects_run_date on memory_objects(run_date desc);
create index if not exists idx_memory_objects_platform on memory_objects(platform);
create index if not exists idx_memory_objects_score on memory_objects(score desc nulls last);

-- updated_at triggers for core tables
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['signal_cards','content_briefs','memory_objects']
  LOOP
    EXECUTE format('drop trigger if exists trg_%I_updated_at on %I', t, t);
    EXECUTE format('create trigger trg_%I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
  END LOOP;
END $$;
