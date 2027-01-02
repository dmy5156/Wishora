-- Only the server can exchange a release-scoped handle for a private key.
create function public.resolve_publication_media(requested_slug text, requested_handle uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('object_key',a.object_key,
    'size_bytes',m.size_bytes,'mime_type',m.mime_type)
  from public.publications p
  join public.publication_versions v on v.publication_id=p.id and v.id=p.active_version_id
  join public.publication_media m on m.publication_version_id=v.id
  join public.media_assets a on a.id=m.media_asset_id and a.project_id=p.project_id
  where p.slug=lower(requested_slug collate "C") and p.status='published'
    and p.unpublished_at is null and m.handle=requested_handle
    and a.status='ready' and a.mime_type=m.mime_type and a.size_bytes=m.size_bytes
$$;
revoke all on function public.resolve_publication_media(text,uuid) from public,anon,authenticated;
grant execute on function public.resolve_publication_media(text,uuid) to service_role;
