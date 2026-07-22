-- 003_metrics_learning_tables.sql
-- Metrics, approval, ingestion runs, and snapshot support.
-- Idempotent only: create/alter/index. No drops. No deletes.

create table if not exists approval_queue_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date not null,
  item_index integer not null,
  signal_external_id text,
  topic text,
  approval_status text not null default 'pending',
  decision text,
  queue_markdown text,
  payload jsonb not null default '{}'::jsonb
);

alter table approval_queue_items add column if not exists signal_external_id text;
alter table approval_queue_items add column if not exists decision text;
alter table approval_queue_items add column if not exists queue_markdown text;
alter table approval_queue_items add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_approval_queue_items_run_index on approval_queue_items(run_date, item_index);
create index if not exists idx_approval_queue_items_status on approval_queue_items(approval_status);
create index if not exists idx_approval_queue_items_run_date on approval_queue_items(run_date desc);

create table if not exists manual_metrics_imports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date not null,
  metric_date date,
  platform text not null,
  account_type text,
  post_id text not null,
  content_package_id text,
  url text,
  content_type text,
  pillar text,
  series text,
  topic text,
  hook text,
  views numeric default 0,
  impressions numeric default 0,
  reach numeric default 0,
  likes numeric default 0,
  comments numeric default 0,
  shares numeric default 0,
  saves numeric default 0,
  reposts numeric default 0,
  quote_posts numeric default 0,
  bookmarks numeric default 0,
  profile_visits numeric default 0,
  follows numeric default 0,
  dm_count numeric default 0,
  avg_watch_time numeric default 0,
  completion_rate numeric default 0,
  three_sec_hold_rate numeric default 0,
  high_intent_comments numeric default 0,
  engagement_rate numeric default 0,
  share_rate numeric default 0,
  save_rate numeric default 0,
  comment_rate numeric default 0,
  follow_rate numeric default 0,
  profile_visit_rate numeric default 0,
  structural_virality_proxy numeric default 0,
  hook_score numeric default 0,
  platform_loop_score numeric default 0,
  authority_score numeric default 0,
  business_relevance_score numeric default 0,
  classification text,
  notes text,
  payload jsonb not null default '{}'::jsonb
);

alter table manual_metrics_imports add column if not exists account_type text;
alter table manual_metrics_imports add column if not exists content_package_id text;
alter table manual_metrics_imports add column if not exists impressions numeric default 0;
alter table manual_metrics_imports add column if not exists reach numeric default 0;
alter table manual_metrics_imports add column if not exists bookmarks numeric default 0;
alter table manual_metrics_imports add column if not exists dm_count numeric default 0;
alter table manual_metrics_imports add column if not exists avg_watch_time numeric default 0;
alter table manual_metrics_imports add column if not exists three_sec_hold_rate numeric default 0;
alter table manual_metrics_imports add column if not exists engagement_rate numeric default 0;
alter table manual_metrics_imports add column if not exists share_rate numeric default 0;
alter table manual_metrics_imports add column if not exists save_rate numeric default 0;
alter table manual_metrics_imports add column if not exists comment_rate numeric default 0;
alter table manual_metrics_imports add column if not exists follow_rate numeric default 0;
alter table manual_metrics_imports add column if not exists profile_visit_rate numeric default 0;
alter table manual_metrics_imports add column if not exists structural_virality_proxy numeric default 0;
alter table manual_metrics_imports add column if not exists hook_score numeric default 0;
alter table manual_metrics_imports add column if not exists platform_loop_score numeric default 0;
alter table manual_metrics_imports add column if not exists authority_score numeric default 0;
alter table manual_metrics_imports add column if not exists business_relevance_score numeric default 0;
alter table manual_metrics_imports add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_manual_metrics_run_platform_post on manual_metrics_imports(run_date, platform, post_id);
create index if not exists idx_manual_metrics_run_date on manual_metrics_imports(run_date desc);
create index if not exists idx_manual_metrics_platform on manual_metrics_imports(platform);
create index if not exists idx_manual_metrics_svp on manual_metrics_imports(structural_virality_proxy desc nulls last);
create index if not exists idx_manual_metrics_hook_score on manual_metrics_imports(hook_score desc nulls last);

create table if not exists content_pillar_performance (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date not null,
  platform text not null,
  pillar text not null,
  posts_count integer default 0,
  avg_structural_virality_proxy numeric default 0,
  avg_platform_loop_score numeric default 0,
  avg_authority_score numeric default 0,
  payload jsonb not null default '{}'::jsonb
);

create unique index if not exists ux_content_pillar_perf_run_platform_pillar on content_pillar_performance(run_date, platform, pillar);

create table if not exists daily_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date not null unique,
  status text not null default 'captured',
  counts jsonb not null default '{}'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  payload jsonb not null default '{}'::jsonb
);

create table if not exists db_daily_snapshots (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date not null unique,
  snapshot jsonb not null default '{}'::jsonb,
  output_path text
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['approval_queue_items','manual_metrics_imports','content_pillar_performance','daily_ingestion_runs','db_daily_snapshots']
  LOOP
    EXECUTE format('drop trigger if exists trg_%I_updated_at on %I', t, t);
    EXECUTE format('create trigger trg_%I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
  END LOOP;
END $$;
