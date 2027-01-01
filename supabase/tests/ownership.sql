-- Run as postgres against a disposable migrated Supabase database.
begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  alice uuid := gen_random_uuid();
  bob uuid := gen_random_uuid();
  a uuid;
  b uuid;
  doc jsonb;
  asset_key text;
begin
  insert into auth.users(id,raw_user_meta_data) values
    (alice,jsonb_build_object('id',bob,'role','admin')), (bob,'{}');
  assert (select count(*) from public.profiles where id in (alice,bob)) = 2;
  select default_config into strict doc from public.templates where id = 'evergreen';
  set local role service_role;
  update public.templates set is_active = false where id = 'amalfi-coast';
  begin
    perform public.save_project(alice,'bad config',doc - 'content',0);
    raise exception 'invalid config accepted';
  exception when check_violation then null; end;
  begin
    perform public.save_project(alice,'inactive',
      (select default_config from public.templates where id='amalfi-coast'),0);
    raise exception 'inactive template accepted';
  exception when invalid_parameter_value then null; end;
  a := (public.save_project(alice,'A',doc,0)).id;
  b := (public.save_project(bob,'B',doc,0)).id;
  assert (public.save_project(alice,'A2',doc,1,a)).revision = 2;
  begin
    perform public.save_project(alice,'stale',doc,1,a);
    raise exception 'stale save succeeded';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'Project unavailable or revision conflict' then raise; end if;
  end;
  begin
    perform public.save_project(bob,'wrong owner',doc,2,a);
    raise exception 'cross-owner update succeeded';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'Project unavailable or revision conflict' then raise; end if;
  end;
  assert (select title from public.projects where id=a) = 'A2';
  asset_key := (public.reserve_media(alice,a,gen_random_uuid(),'photo.jpg','image/jpeg',123,200)).object_key;
  begin
    perform public.reserve_media(alice,b,gen_random_uuid(),'photo.jpg','image/jpeg',1,200);
    raise exception 'foreign project reservation allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform public.reserve_media(alice,a,gen_random_uuid(),'photo.jpg','image/jpeg',78,200);
    raise exception 'quota exceeded';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'Storage quota exceeded' then raise; end if;
  end;
  update public.media_assets set status='failed' where object_key=asset_key;
  asset_key := (public.reserve_media(alice,a,gen_random_uuid(),'new.jpg','image/jpeg',200,200)).object_key;
  update public.media_assets set status='ready' where object_key=asset_key;
  reset role;
  set local role anon;
  assert (select count(*) from public.templates where id in ('blush-garden','evergreen','amalfi-coast')) = 2;
  begin
    perform 1 from public.projects;
    raise exception 'anonymous project access';
  exception when insufficient_privilege then null; end;
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  assert (select count(*) from public.profiles) = 1;
  update public.profiles set display_name = 'Alice' where id = alice;
  assert found;
  update public.profiles set display_name = 'attacker' where id = bob;
  assert not found;
  assert (select count(*) from public.projects) = 1;
  assert (select count(*) from public.project_versions where project_id=a) = 1;
  assert not exists (select from public.project_versions where project_id=b);
  assert not exists (select from public.templates where id='amalfi-coast');
  delete from public.projects where id=b;
  assert not found;
  begin
    update public.templates set is_active=true;
    raise exception 'template administration allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.projects(owner_id,template_id,title,config,schema_version)
      values (bob,'evergreen','forged',doc,1);
    raise exception 'forged project insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.projects set owner_id=bob where id=a;
    raise exception 'ownership reassignment allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.projects set config='{}' where id=a;
    raise exception 'revision bypass allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_project(bob,'forged',doc,1,b);
    raise exception 'forged actor allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.project_versions(project_id,version_number,config,schema_version) values (b,2,doc,1);
    raise exception 'foreign version allowed';
  exception when insufficient_privilege then null; end;
  begin
  insert into public.media_assets(project_id,owner_id,object_key,original_filename,mime_type,size_bytes)
    values (a,alice,asset_key,'photo.jpg','image/jpeg',123);
    raise exception 'direct key insertion allowed';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.media_assets where project_id=a;
    raise exception 'direct asset deletion allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.media_assets(project_id,owner_id,object_key,original_filename,mime_type,size_bytes)
      values (b,alice,alice || '/' || b || '/photo.jpg','photo.jpg','image/jpeg',123);
    raise exception 'foreign project allowed';
  exception when insufficient_privilege or foreign_key_violation then null; end;
  begin
    insert into public.media_assets(project_id,owner_id,object_key,original_filename,mime_type,size_bytes)
      values (b,bob,bob || '/' || b || '/photo.jpg','photo.jpg','image/jpeg',123);
    raise exception 'forged asset owner allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.media_assets set project_id=b where object_key=asset_key;
    raise exception 'asset reassignment allowed';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',bob::text,true);
  assert not exists (select from public.media_assets where project_id=a);

  assert not exists (select from public.projects where id=a);
  assert (select count(*) from public.project_versions) = 1;
  delete from public.projects where id=b;
  assert found;
  reset role;
  assert not exists (select from public.project_versions where project_id=b);
  assert exists (select from public.media_assets where project_id=a);
  -- Rapid saves share a checkpoint. Design changes retain only the newest 20.
  for i in 2..26 loop
    select default_config into strict doc from public.templates
      where id = case when i % 2 = 0 then 'blush-garden' else 'evergreen' end;
    perform public.save_project(alice, 'Switch', doc, i, a);
  end loop;
  assert (select count(*) from public.project_versions where project_id=a) = 20;
  assert (select min(version_number) from public.project_versions where project_id=a) = 8;
  delete from auth.users where id=alice;
  assert not exists (select from public.media_assets where project_id=a);
end
$test$;
rollback;
