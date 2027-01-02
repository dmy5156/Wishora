begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  owner_id uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  ref uuid := gen_random_uuid();
  project uuid;
  design jsonb;
  attempt public.media_assets;
begin
  insert into auth.users(id,raw_user_meta_data) values (owner_id,'{}'),(stranger,'{}');
  select default_config into strict design from public.templates where id='evergreen';
  project := (public.save_project(owner_id,'Library',design,0)).id;
  attempt := public.reserve_media(owner_id,project,ref,'photo.jpg','image/jpeg',128,512);
  assert public.remove_unused_media(owner_id,project,attempt.id) is null;
  update public.media_assets set created_at=now()-interval '2 days' where id=attempt.id;
  assert public.remove_unused_media(owner_id,project,attempt.id) is null;
  update public.media_assets set status='ready',created_at=now() where id=attempt.id;
  assert public.remove_unused_media(owner_id,project,attempt.id) is null;
  update public.media_assets set created_at=now()-interval '2 days' where id=attempt.id;
  assert public.remove_unused_media(stranger,project,attempt.id) is null;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',stranger::text,true);
  assert not exists(select id from public.media_assets where id=attempt.id);
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  assert exists(select id from public.media_assets where id=attempt.id);
  begin
    perform object_key from public.media_assets;
    raise exception 'private key readable';
  exception when insufficient_privilege then null; end;
  begin
    perform public.remove_unused_media(owner_id,project,attempt.id);
    raise exception 'unprivileged removal';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.projects set config=jsonb_set(design,'{content,photos}',jsonb_build_array(jsonb_build_object('src','local:'||ref))) where id=project;
  assert public.remove_unused_media(owner_id,project,attempt.id) is null;
  update public.projects set config=design where id=project;
  update public.project_versions set config=jsonb_set(design,'{sections,0}',jsonb_build_object('visible',false,'overrides',jsonb_build_object('photos',jsonb_build_array(jsonb_build_object('src','local:'||ref))))) where project_id=project;
  assert public.remove_unused_media(owner_id,project,attempt.id) is null;
  update public.project_versions set config=design where project_id=project;
  set local role service_role;
  assert public.remove_unused_media(owner_id,project,attempt.id)=attempt.object_key;
  assert not exists(select id from public.media_assets where id=attempt.id);
end
$test$;
rollback;
