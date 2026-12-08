-- Run after: supabase_stub.sql, the migration, the seed.
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

do $$ begin
  assert (select count(*) from design_styles) = 14, 'styles';
  assert (select count(*) from industry_profiles) = 25, 'industries';
  assert (select count(*) from placement_specs) = 4, 'placements';
  assert (select count(*) from industry_profiles where risk = 'high') = 1, 'one high-risk industry';
end $$;

-- avoided style cannot also be suggested
do $$ begin
  begin
    update industry_profiles set suggested_styles = '{7,5,2}' where id = 1; -- gastronomy avoids 7
    raise exception 'constraint missing';
  exception when check_violation then null;
  end;
end $$;

insert into workspaces (id, name) values ('11111111-1111-1111-1111-111111111111', 'A'), ('22222222-2222-2222-2222-222222222222', 'B');
insert into workspace_members values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'owner'),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000002', 'owner');
insert into creative_jobs (id, workspace_id, industry_id, client_request, max_cost_eur, idempotency_key)
values ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 1, 'reklamë pice', 1.00, 'k1');

-- idempotency
do $$ begin
  begin
    insert into creative_jobs (workspace_id, industry_id, client_request, max_cost_eur, idempotency_key)
    values ('11111111-1111-1111-1111-111111111111', 1, 'përsëri', 1.00, 'k1');
    raise exception 'duplicate job allowed';
  exception when unique_violation then null;
  end;
end $$;

-- budget: grows, never past the cap
do $$ begin
  assert creative_add_cost('cccccccc-0000-0000-0000-000000000001', 0.60) = 0.60;
  begin
    perform creative_add_cost('cccccccc-0000-0000-0000-000000000001', 0.50);
    raise exception 'cap not enforced';
  exception when others then
    if sqlerrm <> 'budget_exceeded' then raise; end if;
  end;
  begin
    perform creative_add_cost('cccccccc-0000-0000-0000-000000000001', -0.1);
    raise exception 'negative cost allowed';
  exception when others then
    if sqlerrm not like 'cost must be%' then raise; end if;
  end;
  assert (select cost_eur from creative_jobs where id = 'cccccccc-0000-0000-0000-000000000001') = 0.60;
end $$;

insert into concept_history (workspace_id, industry_id, municipality, hook_norm, style_id, hook_type)
values ('22222222-2222-2222-2222-222222222222', 1, 'Prishtinë', 'e nxehtë nga furra', 5, 'demo');

-- RLS: member of A sees A's job, not B's data; member of B cannot see A's job.
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
do $$ begin
  assert (select count(*) from creative_jobs) = 1, 'A sees own job';
  assert (select count(*) from concept_history) = 0, 'A cannot read B history directly';
  assert (select count(*) from recent_competitor_concepts('11111111-1111-1111-1111-111111111111', 1::smallint, 'Prishtinë')) = 1, 'similarity via function';
  assert (select count(*) from recent_competitor_concepts('22222222-2222-2222-2222-222222222222', 1::smallint, 'Prishtinë')) = 0, 'not a member of B';
  assert (select count(*) from design_styles) = 14, 'reference data readable';
end $$;
do $$ begin
  begin
    insert into creative_jobs (workspace_id, industry_id, client_request, max_cost_eur, idempotency_key)
    values ('22222222-2222-2222-2222-222222222222', 1, 'hyrje e paautorizuar', 1, 'x');
    raise exception 'RLS insert into foreign workspace allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
do $$ begin
  assert (select count(*) from creative_jobs) = 0, 'B cannot see A job';
end $$;
reset role;
select 'ALL SQL TESTS PASSED';
