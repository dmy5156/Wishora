-- The advisory check and the atomic unique claim share the same slug policy.
create function wishora_private.valid_slug(slug text)
returns boolean language sql immutable strict set search_path='' as $$
  select length(slug) between 3 and 64 and slug collate "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and slug not in ('admin','api','app','auth','assets','callback','dashboard',
      'edit','forgot-password','help','home','invite','invitation','invitations',
      'login','logout','media','new','preview','privacy','projects','public',
      'publish','register','reset-password','settings','signin','signup','static',
      'studio','support','templates','terms','unpublish','www')
$$;
revoke all on function wishora_private.valid_slug(text) from public,anon,authenticated;
alter table public.publications drop constraint publications_slug_check,
  add constraint publications_slug_check check (wishora_private.valid_slug(slug));

create function public.publication_review(actor uuid, target uuid, candidate text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  current_state jsonb := public.publication_state(actor,target);
  canonical text := lower(btrim(candidate) collate "C");
begin
  if candidate is not null then
    return jsonb_build_object('available',wishora_private.valid_slug(canonical)
      and (not (current_state ? 'slug') or current_state->>'slug'=canonical)
      and not exists(select from public.publications where slug=canonical and project_id<>target));
  end if;
  return jsonb_build_object('state',current_state,'history',coalesce((
    select jsonb_agg(jsonb_build_object('version',v.version_number,
      'revision',v.source_project_revision,'created',v.created_at) order by v.version_number desc)
    from public.publications p join public.publication_versions v on v.publication_id=p.id
    where p.project_id=target
  ),'[]'::jsonb));
end $$;
revoke all on function public.publication_review(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.publication_review(uuid,uuid,text) to service_role;

-- One read for all cards on the current dashboard page.
create function public.my_publications(targets uuid[])
returns table(project_id uuid, status text, revision integer)
language sql stable security definer set search_path='' as $$
  select p.project_id,p.status,v.source_project_revision
  from public.projects d join public.publications p on p.project_id=d.id
  left join public.publication_versions v on v.id=p.active_version_id
  where d.owner_id=auth.uid() and d.id=any(targets)
$$;
revoke all on function public.my_publications(uuid[]) from public,anon;
grant execute on function public.my_publications(uuid[]) to authenticated;
