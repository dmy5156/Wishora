begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  alice uuid:=gen_random_uuid();
  bob uuid:=gen_random_uuid();
  proj uuid;
  other uuid;
  ref uuid:=gen_random_uuid();
  handle uuid:=gen_random_uuid();
  attempt public.media_assets;
  draft jsonb;
  clean jsonb;
  snap jsonb;
  approvals jsonb;
  first_request uuid:=gen_random_uuid();
  cmd jsonb:='{"action":"publish","slug":"Spring-Fete","expectedRevision":1,"expectedGeneration":0}';
  next_cmd jsonb;
  receipt jsonb;
  initial jsonb;
  tbl text;
begin
  insert into auth.users(id,raw_user_meta_data) values(alice,'{}'),(bob,'{}');
  select default_config into strict clean from public.templates where id='evergreen';
  draft:=jsonb_set(clean,'{content,photos}',jsonb_build_array(jsonb_build_object('src','local:'||ref,'alt','Rose')));
  proj:=(public.save_project(alice,'Private title',draft,0)).id;
  other:=(public.save_project(bob,'Other',clean,0)).id;
  snap:=jsonb_set(draft-'content','{sections}',jsonb_build_array(jsonb_build_object(
    'id','section-1','kind','gallery','visible',true,'overrides',jsonb_build_object(
    'photos',jsonb_build_array(jsonb_build_object('src','media:'||handle,'alt','Rose'))))));
  attempt:=public.reserve_media(alice,proj,ref,'private.jpg','image/jpeg',128,1024);
  approvals:=jsonb_build_array(jsonb_build_object('reference',ref,'asset',attempt.id,'handle',handle));
  begin
    perform public.change_publication(bob,proj,first_request,cmd,snap,approvals);
    raise exception 'wrong owner';
  exception when insufficient_privilege then null; end;
  begin
    perform public.change_publication(alice,proj,first_request,cmd,snap,approvals);
    raise exception 'pending media';
  exception when invalid_parameter_value then null; end;
  update public.media_assets set status='ready',created_at=now()-interval '2 days' where id=attempt.id;
  begin
    perform public.change_publication(alice,proj,first_request,cmd||'{"slug":"ADMIN"}',snap,approvals);
    raise exception 'reserved slug';
  exception when check_violation then null; end;
  begin
    perform public.change_publication(bob,other,gen_random_uuid(),cmd,snap,approvals);
    raise exception 'foreign asset';
  exception when invalid_parameter_value then null; end;
  assert public.read_publication('spring-fete') is null;

  set local role service_role;
  assert public.publication_review(alice,proj,'ADMIN')='{"available":false}'::jsonb;
  assert public.publication_review(alice,proj,'a--b')='{"available":false}'::jsonb;
  assert public.publication_review(alice,proj,'Spring-Fete')='{"available":true}'::jsonb;
  receipt:=public.change_publication(alice,proj,first_request,cmd,snap,approvals);
  assert receipt @> '{"version":1,"generation":1,"revision":1,"slug":"spring-fete","status":"published"}';
  assert public.change_publication(alice,proj,first_request,cmd,snap,approvals)=receipt;
  assert public.resolve_publication_media('SPRING-FETE',handle)
    = jsonb_build_object('object_key',attempt.object_key,'size_bytes',128,'mime_type','image/jpeg');
  assert public.resolve_publication_media('spring-fete',attempt.id) is null;
  assert public.resolve_publication_media('spring-fete',ref) is null;
  perform public.change_publication(bob,other,gen_random_uuid(),cmd||'{"slug":"winter-fete"}',
    jsonb_set(clean-'content','{sections}', '[{"kind":"message","visible":true,"overrides":{"message":"Winter"}}]'),'[]');
  assert public.read_publication('winter-fete') is not null;
  assert public.resolve_publication_media('winter-fete',handle) is null;
  -- Exercise unpublishing while the image is active, then restore the fixture.
  begin
    perform public.change_publication(alice,proj,gen_random_uuid(),
      cmd||'{"action":"unpublish","expectedGeneration":1}',null,null);
    assert public.resolve_publication_media('spring-fete',handle) is null;
    raise sqlstate 'ZX001';
  exception when sqlstate 'ZX001' then null; end;
  assert public.resolve_publication_media('spring-fete',handle) is not null;
  assert public.publication_review(alice,proj,'SPRING-FETE')='{"available":true}'::jsonb;
  assert public.publication_review(alice,proj,'winter-fete')='{"available":false}'::jsonb;
  begin
    perform public.publication_review(bob,proj);
    raise exception 'cross-user review';
  exception when insufficient_privilege then null; end;
  initial:=public.read_publication('SPRING-FETE');
  assert initial->'config'=snap and initial->'media'->0->>'handle'=handle::text;
  assert strpos(initial::text,alice::text)=0 and strpos(initial::text,attempt.id::text)=0
    and strpos(initial::text,ref::text)=0 and strpos(initial::text,'private.jpg')=0;
  reset role;
  begin
    update public.publication_versions set config='{}' where publication_id=(select id from public.publications where project_id=proj);
    raise exception 'mutable snapshot';
  exception when sqlstate '23000' then null; end;
  begin
    update public.publication_media set size_bytes=42 where media_asset_id=attempt.id;
    raise exception 'mutable manifest';
  exception when sqlstate '23000' then null; end;

  foreach tbl in array array['publications','publication_versions','publication_media'] loop
    assert (select relrowsecurity from pg_class where oid=('public.'||tbl)::regclass);
    assert not has_any_column_privilege('anon','public.'||tbl,'select,insert,update');
    assert not has_any_column_privilege('authenticated','public.'||tbl,'select,insert,update');
    assert not has_table_privilege('authenticated','public.'||tbl,'delete');
  end loop;
  assert not has_function_privilege('anon','public.resolve_publication_media(text,uuid)','execute');
  assert not has_function_privilege('authenticated','public.resolve_publication_media(text,uuid)','execute');
  set local role anon;
  begin
    perform public.read_publication('spring-fete');
    raise exception 'anonymous direct RPC';
  exception when insufficient_privilege then null; end;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  assert (select count(*) from public.my_publications(array[proj,other]))=1;
  assert (select project_id=proj and status='published' and revision=1 from public.my_publications(array[proj,other]));
  assert not has_function_privilege('authenticated','public.publication_review(uuid,uuid,text)','execute');
  assert not has_function_privilege('anon','public.my_publications(uuid[])','execute');
  begin
    update public.publications set status='unpublished' where project_id=proj;
    raise exception 'direct update';
  exception when insufficient_privilege then null; end;
  begin
    perform public.change_publication(alice,proj,first_request,cmd,snap,approvals);
    raise exception 'browser bypass';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.projects where id=proj;
    raise exception 'live project deletion';
  exception when foreign_key_violation then null; end;
  reset role;

  -- A bad manifest fails after inserting a candidate version. Everything rolls back.
  next_cmd:=cmd||'{"expectedGeneration":1}';
  begin
    perform public.change_publication(alice,proj,gen_random_uuid(),next_cmd,snap,'[]');
    raise exception 'incomplete manifest';
  exception when invalid_parameter_value then null; end;
  assert public.read_publication('spring-fete')=initial;
  assert (select count(*) from public.publication_versions where publication_id=(select id from public.publications where project_id=proj))=1;
  perform public.save_project(alice,'Next',clean,1,proj);
  assert public.read_publication('spring-fete')=initial;
  begin
    perform public.change_publication(alice,proj,gen_random_uuid(),next_cmd,snap,approvals);
    raise exception 'expected stale revision' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  next_cmd:=next_cmd||'{"expectedRevision":2}';
  snap:=jsonb_set(clean-'content','{sections}', '[{"kind":"message","visible":true,"overrides":{"message":"Second"}}]');
  receipt:=public.change_publication(alice,proj,gen_random_uuid(),next_cmd,snap,'[]');
  assert public.resolve_publication_media('spring-fete',handle) is null;
  delete from public.project_versions where project_id=proj;
  assert public.remove_unused_media(alice,proj,attempt.id) is null;
  assert receipt @> '{"version":2,"generation":2}';
  assert public.read_publication('spring-fete')=jsonb_build_object('config',snap,'media','[]'::jsonb);
  assert (select count(*) from public.publication_versions where publication_id=(select id from public.publications where project_id=proj))=2;
  begin
    perform public.change_publication(alice,proj,gen_random_uuid(),next_cmd,snap,'[]');
    raise exception 'expected stale generation' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  receipt:=public.change_publication(alice,proj,gen_random_uuid(),
    next_cmd||'{"action":"unpublish","expectedGeneration":2}',null,null);
  assert public.publication_review(alice,proj) @> '{"state":{"status":"unpublished"},"history":[{"version":1,"revision":1},{"version":2,"revision":2}]}';
  assert public.publication_review(alice,proj)#>>'{history,0,version}'='2';
  assert strpos(public.publication_review(alice,proj)::text,'config')=0;
  assert receipt @> '{"generation":3,"status":"unpublished"}';
  assert public.read_publication('spring-fete') is null;
  perform public.change_publication(alice,proj,first_request,cmd,snap,'[]');
  assert public.read_publication('spring-fete') is null;
  delete from public.project_versions where project_id=proj;
  assert public.remove_unused_media(alice,proj,attempt.id) is null;
  assert exists(select from public.media_assets where id=attempt.id);
  set constraints all immediate;
  delete from public.projects where id=proj;
  assert not exists(select from public.publications where project_id=proj);
end
$test$;
rollback;
