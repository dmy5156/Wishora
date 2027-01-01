-- References are stable across devices. Storage keys and upload attempts are not.
alter table public.media_assets
  add column reference_id uuid,
  add column verifying_at timestamptz;
update public.media_assets set reference_id = id;
alter table public.media_assets alter column reference_id set not null;
create unique index media_live_reference on public.media_assets(project_id, reference_id)
  where status <> 'failed';
alter table public.profiles add column storage_quota_bytes bigint check (storage_quota_bytes >= 0);

-- Remove column-level insert privileges as well as table grants.
revoke insert(project_id,owner_id,object_key,original_filename,mime_type,size_bytes)
  on public.media_assets from authenticated;
revoke delete on public.media_assets from authenticated;
drop policy add_media on public.media_assets;
drop policy delete_media on public.media_assets;
grant update(verifying_at) on public.media_assets to service_role;

create function public.reserve_media(
  actor uuid, target uuid, reference uuid, filename text, mime text, bytes bigint, default_quota bigint
) returns public.media_assets
language plpgsql security definer set search_path = '' as $$
declare
  asset public.media_assets;
  new_id uuid := gen_random_uuid();
  allowance bigint;
begin
  -- Serialize all quota decisions for this owner, even across projects.
  select coalesce(storage_quota_bytes,default_quota) into allowance
    from public.profiles where id=actor for update;
  if allowance is null or not exists (
    select 1 from public.projects where id=target and owner_id=actor
  ) then raise insufficient_privilege; end if;
  if bytes not between 1 and 5242880 then raise invalid_parameter_value; end if;
  update public.media_assets set status='failed' where owner_id=actor and status='pending'
    and created_at < now() - interval '15 minutes';
  select * into asset from public.media_assets where project_id=target
    and reference_id=reference and status <> 'failed';
  if found then
    if asset.status='ready' then return asset; end if;
    raise exception 'Upload in progress' using errcode='P0002';
  end if;
  if (select coalesce(sum(size_bytes),0) from public.media_assets
      where owner_id=actor and status in ('pending','ready')) + bytes > allowance
    then raise exception 'Storage quota exceeded' using errcode='P0001'; end if;
  insert into public.media_assets(id,project_id,owner_id,reference_id,object_key,original_filename,mime_type,size_bytes)
    values(new_id,target,actor,reference,actor::text||'/'||target||'/'||new_id,filename,mime,bytes)
    returning * into asset;
  return asset;
end $$;
revoke all on function public.reserve_media(uuid,uuid,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.reserve_media(uuid,uuid,uuid,text,text,bigint,bigint) to service_role;
