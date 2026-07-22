-- 002_platform_loop_tables.sql
-- Platform-loop persistence for trend diffusion, packages, targets, and company POV.
-- Idempotent only: create/alter/index. No drops. No deletes.

create table if not exists platform_loop_models (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  platform text not null,
  loop_name text not null,
  core_distribution_mechanism text not null,
  rewarded_signals jsonb not null default '[]'::jsonb,
  discouraged_behaviors jsonb not null default '[]'::jsonb,
  recommended_formats jsonb not null default '[]'::jsonb,
  last_verified_at timestamptz,
  source_links jsonb not null default '[]'::jsonb,
  payload jsonb not null default '{}'::jsonb
);

alter table platform_loop_models add column if not exists updated_at timestamptz not null default now();
alter table platform_loop_models add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_platform_loop_models_platform_loop on platform_loop_models(platform, loop_name);

create table if not exists trend_diffusion_scores (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date,
  signal_external_id text,
  topic text not null,
  cross_platform_heat numeric,
  audience_familiarity numeric,
  ved_lens_fit numeric,
  novel_angle_delta numeric,
  debate_potential numeric,
  business_relevance numeric,
  timing_urgency numeric,
  fluff_risk numeric,
  viral_relevance_score numeric,
  verdict text,
  recommended_action text,
  payload jsonb not null default '{}'::jsonb
);

alter table trend_diffusion_scores add column if not exists updated_at timestamptz not null default now();
alter table trend_diffusion_scores add column if not exists run_date date;
alter table trend_diffusion_scores add column if not exists signal_external_id text;
alter table trend_diffusion_scores add column if not exists recommended_action text;
alter table trend_diffusion_scores add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_trend_diffusion_run_signal on trend_diffusion_scores(run_date, signal_external_id) where run_date is not null and signal_external_id is not null;
create index if not exists idx_trend_diffusion_run_date on trend_diffusion_scores(run_date desc);
create index if not exists idx_trend_diffusion_vrs on trend_diffusion_scores(viral_relevance_score desc nulls last);

create table if not exists platform_content_packages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date,
  signal_external_id text,
  platform text not null,
  content_type text not null,
  platform_loop_target text,
  loop_goal text,
  hook_options jsonb not null default '[]'::jsonb,
  final_draft text,
  visual_direction text,
  caption text,
  cta text,
  expected_metric text,
  approval_status text default 'pending',
  score numeric,
  payload jsonb not null default '{}'::jsonb
);

alter table platform_content_packages add column if not exists updated_at timestamptz not null default now();
alter table platform_content_packages add column if not exists run_date date;
alter table platform_content_packages add column if not exists signal_external_id text;
alter table platform_content_packages add column if not exists loop_goal text;
alter table platform_content_packages add column if not exists score numeric;
alter table platform_content_packages add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_platform_content_run_signal_platform on platform_content_packages(run_date, signal_external_id, platform) where run_date is not null and signal_external_id is not null and platform is not null;
create index if not exists idx_platform_content_run_date on platform_content_packages(run_date desc);
create index if not exists idx_platform_content_platform on platform_content_packages(platform);
create index if not exists idx_platform_content_approval on platform_content_packages(approval_status);

create table if not exists target_accounts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  platform text not null,
  handle text not null,
  display_name text,
  category text,
  relevance_reason text,
  suggested_comment_angle text,
  relationship_stage text default 'observe',
  last_seen_run_date date,
  last_engaged_at timestamptz,
  engagement_count integer default 0,
  reply_back_count integer default 0,
  dm_status text,
  notes text,
  payload jsonb not null default '{}'::jsonb
);

alter table target_accounts add column if not exists updated_at timestamptz not null default now();
alter table target_accounts add column if not exists suggested_comment_angle text;
alter table target_accounts add column if not exists last_seen_run_date date;
alter table target_accounts add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_target_accounts_platform_handle on target_accounts(platform, handle);
create index if not exists idx_target_accounts_last_seen on target_accounts(last_seen_run_date desc);
create index if not exists idx_target_accounts_stage on target_accounts(relationship_stage);

create table if not exists company_page_content (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_date date,
  signal_external_id text,
  source_ved_post_id uuid,
  company_angle text,
  draft text not null,
  content_type text,
  approval_status text default 'pending',
  published_url text,
  performance jsonb not null default '{}'::jsonb,
  payload jsonb not null default '{}'::jsonb
);

alter table company_page_content add column if not exists updated_at timestamptz not null default now();
alter table company_page_content add column if not exists run_date date;
alter table company_page_content add column if not exists signal_external_id text;
alter table company_page_content add column if not exists payload jsonb not null default '{}'::jsonb;
create unique index if not exists ux_company_page_run_signal on company_page_content(run_date, signal_external_id) where run_date is not null and signal_external_id is not null;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['platform_loop_models','trend_diffusion_scores','platform_content_packages','target_accounts','company_page_content']
  LOOP
    EXECUTE format('drop trigger if exists trg_%I_updated_at on %I', t, t);
    EXECUTE format('create trigger trg_%I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
  END LOOP;
END $$;
