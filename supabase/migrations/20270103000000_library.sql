-- Customer sessions may read metadata, never permanent storage locations.
revoke select on public.media_assets from authenticated;
grant select (id, owner_id, project_id, reference_id, original_filename,
              size_bytes, mime_type, status, created_at)
  on public.media_assets to authenticated;

-- Serialize with saves and checkpoint creation. Remove the row before
-- releasing its unique object for cleanup, so it can never be served again.
create function public.remove_unused_media(actor uuid, target uuid, asset uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  current_config jsonb;
  candidate public.media_assets;
  needle text;
begin
  select config into current_config from public.projects
    where id=target and owner_id=actor for update;
  if not found then return null; end if;
  select * into candidate from public.media_assets
    where owner_id=actor and project_id=target and id=asset
      and status in ('ready','failed')
      and created_at < now() - interval '24 hours' for update;
  if not found then return null; end if;

  -- Search all fields, including hidden sections and independent overrides.
  needle := 'local:' || candidate.reference_id::text;
  if strpos(current_config::text, needle) > 0 or exists (
    select from public.project_versions where project_id=target
      and strpos(config::text, needle) > 0
  ) then return null; end if;
  delete from public.media_assets where id=candidate.id;
  return candidate.object_key;
end $$;
revoke all on function public.remove_unused_media(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.remove_unused_media(uuid,uuid,uuid) to service_role;
