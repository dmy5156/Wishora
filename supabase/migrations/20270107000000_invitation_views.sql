-- One aggregate per publication per UTC date. No visitor or event rows.
create table wishora_private.invitation_views (
  publication_id uuid not null references public.publications(id) on delete cascade,
  day date not null,
  views integer not null check (views > 0),
  first_seen timestamptz not null,
  last_seen timestamptz not null check (last_seen >= first_seen),
  minute_views integer not null check (minute_views between 1 and 120),
  primary key (publication_id,day)
);
alter table wishora_private.invitation_views enable row level security;
revoke all on wishora_private.invitation_views from public,anon,authenticated,service_role;

create function public.record_invitation_view(requested_slug text)
returns void language plpgsql security definer set search_path='' as $$
declare
  target uuid;
  seen timestamptz;
  bucket timestamptz;
begin
  -- Prevent unpublish/delete between checking the active release and counting.
  select id into target from public.publications
    where slug=requested_slug and status='published'
      and active_version_id is not null and unpublished_at is null
    for share;
  if not found then return; end if;
  seen := clock_timestamp();
  bucket := date_trunc('minute',seen,'UTC');
  insert into wishora_private.invitation_views as d
    (publication_id,day,views,first_seen,last_seen,minute_views)
    values(target,(seen at time zone 'UTC')::date,1,seen,seen,1)
  on conflict (publication_id,day) do update set
    views=d.views+1,
    first_seen=least(d.first_seen,excluded.first_seen),
    last_seen=greatest(d.last_seen,excluded.last_seen),
    minute_views=case when d.last_seen<bucket then 1 else d.minute_views+1 end
  where d.last_seen<bucket or d.minute_views<120;
end $$;
revoke all on function public.record_invitation_view(text) from public,anon,authenticated;
grant execute on function public.record_invitation_view(text) to service_role;

-- Scope before aggregation. History follows the publication across releases.
create function public.my_invitation_views()
returns jsonb language sql stable security definer set search_path='' as $$
  with owned as (
    select p.slug,coalesce(sum(d.views),0) as total,
      coalesce(sum(d.views) filter (where d.day >= (now() at time zone 'UTC')::date-6),0) as week,
      coalesce(sum(d.views) filter (where d.day >= (now() at time zone 'UTC')::date-29),0) as month,
      min(d.first_seen) as first_seen,max(d.last_seen) as last_seen
    from public.projects pr join public.publications p on p.project_id=pr.id
    left join wishora_private.invitation_views d on d.publication_id=p.id
    where pr.owner_id=auth.uid()
    group by p.id
  )
  select coalesce(jsonb_agg(to_jsonb(owned) order by last_seen desc nulls last,slug),'[]'::jsonb)
  from owned
$$;
revoke all on function public.my_invitation_views() from public,anon;
grant execute on function public.my_invitation_views() to authenticated;
