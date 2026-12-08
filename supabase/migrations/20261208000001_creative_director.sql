-- Creative Director module: reference data + job tables, workspace-scoped with RLS.
-- Assumes Supabase (auth.uid()). For plain Postgres tests a stub auth schema is created by the test script.

create extension if not exists pgcrypto;

-- Workspaces and memberships (minimal; reuse the app's own tables if they exist).
create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner', 'admin', 'marketer', 'analyst', 'client_viewer')),
  primary key (workspace_id, user_id)
);

create or replace function is_workspace_member(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from workspace_members m where m.workspace_id = ws and m.user_id = auth.uid());
$$;

-- Reference data -------------------------------------------------------------
create table design_styles (
  id smallint primary key check (id between 1 and 14),
  name_sq text not null unique,
  technical_name text not null unique,
  visual text not null,
  caution text,
  is_universal boolean not null default false
);

create table industry_profiles (
  id smallint primary key check (id between 1 and 25),
  name_sq text not null unique,
  risk text not null check (risk in ('low', 'medium', 'high')),
  suggested_styles smallint[] not null check (cardinality(suggested_styles) = 3),
  avoid_style smallint not null references design_styles(id),
  typical_objective text not null,
  hooks text not null,
  proof text not null,
  cta text not null,
  caution text not null,
  check (not (avoid_style = any (suggested_styles)))
);

create table placement_specs (
  id text primary key check (id in ('meta_feed', 'meta_story', 'meta_reel', 'tiktok')),
  ratios text[] not null,
  width_px int not null,
  height_px int not null,
  safe_top numeric(4,3) not null,
  safe_bottom numeric(4,3) not null,
  max_hook int not null,
  max_headline int not null,
  max_primary_text int not null,
  max_cta int not null,
  verified_against_platform_docs boolean not null default false
);

-- Jobs and outputs -----------------------------------------------------------
create table creative_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  industry_id smallint not null references industry_profiles(id),
  client_request text not null,
  status text not null default 'queued' check (status in
    ('queued', 'needs_input', 'awaiting_choice', 'generating', 'awaiting_approval', 'approved', 'rejected', 'failed', 'budget_stopped')),
  chosen_concept smallint,
  approval_route text check (approval_route in ('autopilot', 'policy_check_then_autopilot', 'human')),
  max_cost_eur numeric(10,4) not null,
  cost_eur numeric(10,4) not null default 0,
  idempotency_key text not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, idempotency_key),
  check (cost_eur >= 0 and max_cost_eur > 0)
);

create table creative_phase_outputs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references creative_jobs(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  phase char(1) not null check (phase in ('A', 'B', 'C', 'D', 'E')),
  output jsonb not null,
  attempts smallint not null check (attempts between 1 and 2),
  prompt_version text not null,
  model text not null,
  confidence numeric(3,2) check (confidence between 0 and 1),
  review_required boolean not null default false,
  violations jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index on creative_phase_outputs (job_id, phase);

create table creative_variants (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references creative_jobs(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  asset_index smallint not null,
  placement text not null references placement_specs(id),
  status text not null check (status in ('passed', 'template_fallback', 'human_review', 'budget_stopped', 'approved', 'rejected')),
  source text not null check (source in ('ai_background', 'template')),
  attempts smallint not null,
  storage_path text,
  layers jsonb,
  created_at timestamptz not null default now()
);

create table creative_checks (
  id bigint generated always as identity primary key,
  variant_id uuid not null references creative_variants(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  pass boolean not null,
  reason text not null default '',
  kind text not null check (kind in ('code', 'model'))
);

create table style_choices (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  job_id uuid references creative_jobs(id) on delete set null,
  style_id smallint not null references design_styles(id),
  hook_type text,
  choice text not null check (choice in ('picked', 'rejected', 'liked_in_picker')),
  created_at timestamptz not null default now()
);
create index on style_choices (workspace_id, created_at desc);

-- Used by the similarity rule: same industry + municipality, last 7 days.
create table concept_history (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  industry_id smallint not null references industry_profiles(id),
  municipality text,
  hook_norm text not null,
  style_id smallint not null references design_styles(id),
  hook_type text not null,
  created_at timestamptz not null default now()
);
create index on concept_history (industry_id, municipality, created_at desc);

-- Cost can only grow and never past the cap.
create or replace function creative_add_cost(p_job uuid, p_eur numeric) returns numeric
language plpgsql as $$
declare v_new numeric;
begin
  if p_eur < 0 then raise exception 'cost must be >= 0'; end if;
  update creative_jobs set cost_eur = cost_eur + p_eur, updated_at = now()
   where id = p_job and cost_eur + p_eur <= max_cost_eur
   returning cost_eur into v_new;
  if v_new is null then raise exception 'budget_exceeded'; end if;
  return v_new;
end $$;

-- Row Level Security ---------------------------------------------------------
alter table design_styles enable row level security;
alter table industry_profiles enable row level security;
alter table placement_specs enable row level security;
create policy read_ref on design_styles for select to authenticated using (true);
create policy read_ref on industry_profiles for select to authenticated using (true);
create policy read_ref on placement_specs for select to authenticated using (true);

alter table workspaces enable row level security;
alter table workspace_members enable row level security;
create policy member_read on workspaces for select to authenticated using (is_workspace_member(id));
create policy member_read on workspace_members for select to authenticated using (is_workspace_member(workspace_id));

do $$
declare t text;
begin
  foreach t in array array['creative_jobs','creative_phase_outputs','creative_variants','creative_checks','style_choices','concept_history'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy ws_member_all on %I for all to authenticated using (is_workspace_member(workspace_id)) with check (is_workspace_member(workspace_id))', t);
  end loop;
end $$;

-- Concept history is read across workspaces only through this function (no hook text of other businesses is exposed beyond the normalized hook).
create or replace function recent_competitor_concepts(p_workspace uuid, p_industry smallint, p_municipality text)
returns table (hook_norm text, style_id smallint, hook_type text)
language sql stable security definer set search_path = public as $$
  select h.hook_norm, h.style_id, h.hook_type from concept_history h
   where is_workspace_member(p_workspace)
     and h.workspace_id <> p_workspace and h.industry_id = p_industry
     and h.municipality is not distinct from p_municipality
     and h.created_at > now() - interval '7 days';
$$;
