-- Ved Viral OS database schema
-- Target: Supabase/Postgres. Manual approval remains outside DB enforcement unless integrated in app layer.

create extension if not exists pgcrypto;
-- Optional if available:
-- create extension if not exists vector;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists creators (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'active',
  platform text,
  creator text,
  creator_name text,
  source_url text,
  source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  tags text[] default '{}',
  topic_tags text[] default '{}',
  score numeric,
  payload jsonb not null default '{}'::jsonb
);

create table if not exists source_items (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'new',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  title_or_caption text, ownership_status text default 'public_metadata_only', visible_performance jsonb default '{}'::jsonb,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists media_assets (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'new',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  source_item_id uuid references source_items(id), storage_url text, local_path text, media_type text, duration_sec numeric,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists transcripts (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'new',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  source_item_id uuid references source_items(id), transcript text, transcript_summary text, language text, confidence numeric, permission_scope text default 'summary_only',
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists transcript_segments (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'new',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  transcript_id uuid references transcripts(id), start_sec numeric, end_sec numeric, text text, label text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists creator_style_cards (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  content_archetype text, belief_system text, adaptation_rule text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists viral_pattern_cards (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'active',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  pattern_name text, pattern_type text, template text, works_because text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists ved_lens_cards (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  raw_input text, final_angle text, memorable_phrase text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists idea_cards (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  idea_key text, core_idea text, series_fit text, approval_status text default 'draft',
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists script_bundles (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  idea_card_id uuid references idea_cards(id), core_idea text, series text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists platform_packages (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  script_bundle_id uuid references script_bundles(id), idea text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists reddit_opportunities (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text default 'reddit', creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  subreddit text, thread_url text, ved_can_contribute boolean,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists published_posts (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'published',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  platform_post_id text, published_at timestamptz, content_ref_id uuid,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists performance_metrics (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'captured',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  published_post_id uuid references published_posts(id), captured_at timestamptz, views numeric default 0, structural_virality_proxy numeric,
  shares numeric default 0, saves numeric default 0, reposts numeric default 0, quote_posts numeric default 0, high_intent_comments numeric default 0, dms numeric default 0,
  completion_rate numeric, watch_time_sec numeric, profile_visits numeric default 0, follows numeric default 0,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists signal_cards (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'captured',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  signal text, source text, source_type text, content_pillar text, possible_hook text, risk_level text, final_priority numeric,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists content_briefs (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  idea_card_id uuid references idea_cards(id), topic text, pillar text, series text, best_hook text, memorable_phrase text, approval_status text default 'draft',
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists hook_experiments (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  idea_card_id uuid references idea_cards(id), base_idea text, hook text, hook_type text, hypothesis text, target_metric text,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists memory_objects (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'active',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  memory_type text, memory_key text, summary text, confidence numeric, last_updated timestamptz,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists weekly_lessons (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'draft',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  period text, week_start date, week_end date,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists approval_queue (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'waiting_approval',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  content_ref_table text, content_ref_id uuid, approval_type text, approved_by text, approved_at timestamptz,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);

create table if not exists risk_reviews (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), status text not null default 'reviewed',
  platform text, creator_id uuid references creators(id), creator text, creator_name text, source_url text, source_url_hash text generated always as (md5(coalesce(source_url,''))) stored,
  content_ref_table text, content_ref_id uuid, quality_score numeric, passes boolean,
  tags text[] default '{}', topic_tags text[] default '{}', score numeric, payload jsonb not null default '{}'::jsonb
);


-- Platform-loop architecture additions
create table if not exists platform_loop_models (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  loop_name text not null,
  core_distribution_mechanism text not null,
  rewarded_signals jsonb not null,
  discouraged_behaviors jsonb,
  recommended_formats jsonb,
  last_verified_at timestamptz,
  source_links jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists trend_diffusion_scores (
  id uuid primary key default gen_random_uuid(),
  signal_id uuid,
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
  created_at timestamptz default now()
);

create table if not exists target_accounts (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  handle text not null,
  display_name text,
  category text,
  relevance_reason text,
  relationship_stage text default 'observe',
  last_engaged_at timestamptz,
  engagement_count integer default 0,
  reply_back_count integer default 0,
  dm_status text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists platform_content_packages (
  id uuid primary key default gen_random_uuid(),
  signal_id uuid,
  platform text not null,
  content_type text not null,
  platform_loop_target text,
  hook_options jsonb,
  final_draft text,
  visual_direction text,
  caption text,
  cta text,
  expected_metric text,
  approval_status text default 'pending',
  created_at timestamptz default now()
);

create table if not exists company_page_content (
  id uuid primary key default gen_random_uuid(),
  source_ved_post_id uuid,
  company_angle text not null,
  draft text not null,
  content_type text,
  approval_status text default 'pending',
  published_url text,
  performance jsonb,
  created_at timestamptz default now()
);

-- triggers
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['creators','source_items','media_assets','transcripts','transcript_segments','creator_style_cards','viral_pattern_cards','ved_lens_cards','idea_cards','script_bundles','platform_packages','reddit_opportunities','published_posts','performance_metrics','signal_cards','content_briefs','hook_experiments','memory_objects','weekly_lessons','approval_queue','risk_reviews','platform_loop_models']
  LOOP
    EXECUTE format('drop trigger if exists trg_%I_updated_at on %I', t, t);
    EXECUTE format('create trigger trg_%I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
    EXECUTE format('create index if not exists idx_%I_platform on %I(platform)', t, t);
    EXECUTE format('create index if not exists idx_%I_creator on %I(creator)', t, t);
    EXECUTE format('create index if not exists idx_%I_status on %I(status)', t, t);
    EXECUTE format('create index if not exists idx_%I_created_at on %I(created_at desc)', t, t);
    EXECUTE format('create index if not exists idx_%I_topic_tags on %I using gin(topic_tags)', t, t);
    EXECUTE format('create index if not exists idx_%I_score on %I(score desc nulls last)', t, t);
    EXECUTE format('create index if not exists idx_%I_source_url_hash on %I(source_url_hash)', t, t);
    EXECUTE format('create index if not exists idx_%I_payload on %I using gin(payload)', t, t);
  END LOOP;
END $$;
