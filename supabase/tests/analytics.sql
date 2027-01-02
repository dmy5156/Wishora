begin;
set local plpgsql.check_asserts=on;
do $test$
declare
  owner uuid:=gen_random_uuid();
  other uuid:=gen_random_uuid();
  project uuid;
  publication uuid;
  today date:=(now() at time zone 'UTC')::date;
  config jsonb;
  snapshot jsonb;
  report jsonb;
  cmd jsonb:='{"action":"publish","slug":"analytics-check","expectedRevision":1,"expectedGeneration":0}';
begin
  assert not has_function_privilege('anon','public.record_invitation_view(text)','execute');
  assert not has_function_privilege('authenticated','public.record_invitation_view(text)','execute');
  assert not has_function_privilege('anon','public.my_invitation_views()','execute');
  assert not has_table_privilege('authenticated','wishora_private.invitation_views','select,insert,update,delete');
  assert not has_table_privilege('anon','wishora_private.invitation_views','select,insert,update,delete');
  assert (select relrowsecurity from pg_class where oid='wishora_private.invitation_views'::regclass);
  insert into auth.users(id) values(owner),(other);
  select default_config into strict config from public.templates where id='evergreen';
  project:=(public.save_project(owner,'Test',config,0)).id;
  snapshot:=jsonb_set(config-'content','{sections}','[{"kind":"message","visible":true,"overrides":{"message":"Hello"}}]');
  perform public.change_publication(owner,project,gen_random_uuid(),cmd,snapshot,'[]');
  select id into strict publication from public.publications where project_id=project;
  set local role service_role;
  perform public.record_invitation_view('unknown--invitation');
  perform public.record_invitation_view('analytics-check');
  reset role;
  assert (select views=1 and first_seen=last_seen from wishora_private.invitation_views where publication_id=publication);
  insert into wishora_private.invitation_views
    select publication,today-n,2,(today-n)::timestamp at time zone 'UTC',(today-n)::timestamp at time zone 'UTC',2
    from unnest(array[6,7,29,30]) n;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.my_invitation_views()='[]'::jsonb;
  perform set_config('request.jwt.claim.sub',owner::text,true);
  report:=public.my_invitation_views();
  assert report @> '[{"slug":"analytics-check","total":9,"week":3,"month":7}]';
  assert (report#>>'{0,first_seen}')::timestamptz=(today-30)::timestamp at time zone 'UTC';
  assert (report#>>'{0,last_seen}')::timestamptz>=now();
  reset role;
  -- Keep the cap test deterministic even if the clock crosses a minute boundary.
  update wishora_private.invitation_views set views=120,minute_views=120,last_seen=clock_timestamp()+interval '1 minute'
    where publication_id=publication and day=today;
  perform public.record_invitation_view('analytics-check');
  assert (select views=120 from wishora_private.invitation_views where publication_id=publication and day=today);
  perform public.change_publication(owner,project,gen_random_uuid(),cmd||'{"action":"unpublish","expectedGeneration":1}',null,null);
  update wishora_private.invitation_views set minute_views=1 where publication_id=publication;
  perform public.record_invitation_view('analytics-check');
  assert (select sum(views)=128 from wishora_private.invitation_views where publication_id=publication);
  delete from public.projects where id=project;
  assert not exists(select from wishora_private.invitation_views where publication_id=publication);
end
$test$;
rollback;
