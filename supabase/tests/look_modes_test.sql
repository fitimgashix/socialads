-- Look modes on style_choices (migration 20261208000002). Run after creative_director_test.sql.
do $$
declare ws uuid := '11111111-1111-1111-1111-111111111111';
begin
  insert into style_choices (workspace_id, style_id, choice) values (ws, 5, 'picked');
  assert (select look from style_choices order by id desc limit 1) = 'natural', 'default look is natural';
  insert into style_choices (workspace_id, style_id, choice, look, look_emphasis) values (ws, 5, 'picked', 'hybrid', 'light');
  begin
    insert into style_choices (workspace_id, style_id, choice, look) values (ws, 5, 'picked', 'hybrid');
    raise exception 'hybrid without emphasis accepted';
  exception when check_violation then null;
  end;
  begin
    insert into style_choices (workspace_id, style_id, choice, look, look_emphasis) values (ws, 5, 'picked', 'punchy', 'color');
    raise exception 'emphasis on punchy accepted';
  exception when check_violation then null;
  end;
  begin
    insert into style_choices (workspace_id, style_id, choice, look) values (ws, 5, 'picked', 'neon');
    raise exception 'unknown look accepted';
  exception when check_violation then null;
  end;
end $$;
select 'LOOK MODE SQL TESTS PASSED';
