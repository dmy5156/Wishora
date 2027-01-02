-- Private by default. Only the server's narrow RPCs have access.
create table public.publications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  slug text collate "C" not null unique check (
    length(slug) between 3 and 64 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and slug not in ('admin','api','app','auth','assets','callback','dashboard',
      'edit','forgot-password','help','home','invite','invitation','invitations',
      'login','logout','media','new','preview','privacy','projects','public',
      'publish','register','reset-password','settings','signin','signup','static',
      'studio','support','templates','terms','unpublish','www')
  ),
  status text not null check (status in ('published','unpublished')),
  generation integer not null check (generation > 0),
  active_version_id uuid,
  first_published_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unpublished_at timestamptz,
  check ((status='published' and active_version_id is not null and unpublished_at is null)
      or (status='unpublished' and active_version_id is null and unpublished_at is not null))
);

create table public.publication_versions (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  source_project_revision integer not null check (source_project_revision > 0),
  version_number integer not null check (version_number > 0),
  config jsonb not null,
  schema_version integer not null check (schema_version=1),
  created_at timestamptz not null default now(),
  unique (publication_id,version_number),
  unique (publication_id,id),
  check (config->'schemaVersion'=to_jsonb(schema_version)
    and jsonb_array_length(config->'sections') between 1 and 50)
);
alter table public.publications add constraint active_belongs_to_publication
  foreign key(id,active_version_id) references public.publication_versions(publication_id,id)
  deferrable initially deferred;

create table public.publication_media (
  publication_version_id uuid not null references public.publication_versions(id) on delete cascade,
  media_asset_id uuid not null references public.media_assets(id) deferrable initially deferred,
  handle uuid not null unique,
  mime_type text not null check (mime_type in ('image/png','image/jpeg','image/webp')),
  size_bytes bigint not null check (size_bytes between 1 and 5242880),
  primary key(publication_version_id,media_asset_id)
);
create index publication_media_asset on public.publication_media(media_asset_id);

-- Keep receipts across unpublish and republish. A replay never moves the pointer.
create table wishora_private.publication_requests (
  project_id uuid references public.projects(id) on delete cascade,
  request_id uuid,
  command jsonb not null,
  receipt jsonb not null,
  primary key(project_id, request_id)
);
alter table public.publications enable row level security;
alter table public.publication_versions enable row level security;
alter table public.publication_media enable row level security;
alter table wishora_private.publication_requests enable row level security;
revoke all on public.publications, public.publication_versions, public.publication_media,
  wishora_private.publication_requests from public, anon, authenticated, service_role;

create function wishora_private.freeze_release() returns trigger language plpgsql
set search_path='' as $$
begin
  raise exception 'Immutable publication snapshot' using errcode='23000';
end $$;
create trigger immutable_version before update on public.publication_versions
  for each row execute function wishora_private.freeze_release();
create trigger immutable_manifest before update on public.publication_media
  for each row execute function wishora_private.freeze_release();

-- Direct owner deletes also run this check. Unpublished projects may be
-- explicitly deleted together with their releases, receipts and media rows.
create function wishora_private.guard_live_project() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from public.publications where project_id=old.id and status='published')
  then raise exception 'Unpublish first' using errcode='23503'; end if;
  -- Remove inactive manifests before the project's media cascade, even with immediate constraints.
  delete from public.publications where project_id=old.id;
  return old;
end $$;
create trigger protect_live_project before delete on public.projects
  for each row execute function wishora_private.guard_live_project();

create function public.publication_state(actor uuid, target uuid, request_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prior wishora_private.publication_requests;
begin
  if not exists(select from public.projects where id=target and owner_id=actor)
    then raise insufficient_privilege; end if;
  select * into prior from wishora_private.publication_requests r
    where r.project_id=target and r.request_id=$3;
  if found then return jsonb_build_object('prior',prior.command,'receipt',prior.receipt); end if;
  return coalesce((select jsonb_build_object('slug',p.slug,'status',p.status,
    'generation',p.generation,'version',v.version_number,'revision',v.source_project_revision)
    from public.publications p left join public.publication_versions v on v.id=p.active_version_id
    where p.project_id=target), '{"generation":0,"status":"never"}'::jsonb);
end $$;

-- Lock in the same order as save_project and remove_unused_media. The caller
-- supplies only the server's projection and the exact assets it HEAD-checked.
create function public.change_publication(actor uuid, target uuid, request_id uuid,
  command jsonb, snapshot jsonb, approvals jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  draft public.projects;
  pub public.publications;
  prior wishora_private.publication_requests;
  canonical text := lower(btrim(command->>'slug') collate "C");
  next_id uuid := gen_random_uuid();
  seq integer;
  result jsonb;
  refs uuid[];
  approved_count integer;
begin
  select * into draft from public.projects where id=target and owner_id=actor for update;
  if not found then raise insufficient_privilege; end if;
  if request_id is null or canonical is null then raise invalid_parameter_value; end if;
  command := jsonb_set(command,'{slug}',to_jsonb(canonical));
  select * into prior from wishora_private.publication_requests r
    where r.project_id=target and r.request_id=$3;
  if found then
    if prior.command<>command then raise exception 'Request ID reused'; end if;
    return prior.receipt;
  end if;
  select * into pub from public.publications where project_id=target for update;
  if draft.revision is distinct from (command->>'expectedRevision')::integer
    or coalesce(pub.generation,0) is distinct from (command->>'expectedGeneration')::integer
    or (pub.id is not null and pub.slug<>canonical)
  then raise exception 'Publication conflict'; end if;

  if command->>'action'='unpublish' then
    if pub.status is distinct from 'published' then raise exception 'Not active'; end if;
    update public.publications set active_version_id=null,status='unpublished',
      unpublished_at=clock_timestamp(),updated_at=clock_timestamp(),generation=generation+1
      where id=pub.id;
  elsif command->>'action'='publish' then
    if draft.status<>'draft' or snapshot->'schemaVersion' is distinct from to_jsonb(draft.schema_version)
      or snapshot#>>'{metadata,id}' is distinct from draft.template_id
      or snapshot->>'occasion' is distinct from draft.config->>'occasion'
      or jsonb_typeof(approvals) is distinct from 'array'
      or jsonb_typeof(snapshot->'sections') is distinct from 'array'
      or snapshot ? 'content' or exists (select 1 from jsonb_path_query(snapshot,'$.sections[*].overrides.photos[*]') photo where photo->>'src' like 'local:%')
      or exists(select from jsonb_array_elements(snapshot->'sections') s where s->'visible' is distinct from 'true'::jsonb)
    then raise invalid_parameter_value; end if;

    -- Every private reference (even a hidden override) must be ready in this
    -- project. Only visible references will receive a guest handle.
    select coalesce(array_agg(distinct substring(src from 7)::uuid),'{}') into refs
    from (
      select x->>'src' src from jsonb_path_query(draft.config,'$.content.photos[*]') x
      union all
      select x->>'src' from jsonb_path_query(draft.config,'$.sections[*].overrides.photos[*]') x
    ) photos where src like 'local:%';
    perform 1 from public.media_assets m
      where m.project_id=target and m.owner_id=actor and m.reference_id=any(refs)
        and m.status='ready' order by m.id for update;
    get diagnostics approved_count = row_count;
    if approved_count<>cardinality(refs) then raise invalid_parameter_value; end if;

    if pub.id is null then
      insert into public.publications(project_id,slug,status,active_version_id,generation)
        values(target,canonical,'published',next_id,1) returning * into pub;
    else
      update public.publications set active_version_id=next_id,status='published',
        updated_at=clock_timestamp(),unpublished_at=null,generation=generation+1 where id=pub.id;
    end if;
    select coalesce(max(version_number),0)+1 into seq
      from public.publication_versions where publication_id=pub.id;
    insert into public.publication_versions(id,publication_id,source_project_revision,version_number,config,schema_version)
      values(next_id,pub.id,draft.revision,seq,snapshot,draft.schema_version);
    insert into public.publication_media(publication_version_id,media_asset_id,handle,mime_type,size_bytes)
      select next_id,m.id,a.handle,m.mime_type,m.size_bytes
      from jsonb_to_recordset(approvals) a(asset uuid,reference uuid,handle uuid)
      join public.media_assets m on m.id=a.asset and m.reference_id=a.reference
      where m.owner_id=actor and m.project_id=target and m.status='ready'
        and m.reference_id=any(refs);
    get diagnostics approved_count = row_count;
    if approved_count<>jsonb_array_length(approvals) or
      array(select distinct x->>'src' from jsonb_path_query(snapshot,'$.sections[*].overrides.photos[*]') x
        where x->>'src' like 'media:%' order by 1)
      <> array(select 'media:'||handle from public.publication_media
        where publication_version_id=next_id order by 1)
    then raise invalid_parameter_value; end if;
  else raise invalid_parameter_value;
  end if;
  select public.publication_state(actor,target) into result;
  insert into wishora_private.publication_requests values(target,request_id,command,result);
  return result;
end $$;

create function public.read_publication(requested_slug text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('config',v.config,'media',coalesce((
    select jsonb_agg(jsonb_build_object('handle',m.handle,'mimeType',m.mime_type,
      'sizeBytes',m.size_bytes) order by m.handle)
    from public.publication_media m where m.publication_version_id=v.id
  ),'[]'::jsonb))
  from public.publications p join public.publication_versions v
    on v.publication_id=p.id and v.id=p.active_version_id
  where p.slug=lower(btrim(requested_slug) collate "C") and p.status='published'
    and p.unpublished_at is null
$$;
revoke all on function public.change_publication(uuid,uuid,uuid,jsonb,jsonb,jsonb),
  public.publication_state(uuid,uuid,uuid),public.read_publication(text)
  from public,anon,authenticated,service_role;
grant execute on function public.change_publication(uuid,uuid,uuid,jsonb,jsonb,jsonb),
  public.publication_state(uuid,uuid,uuid),public.read_publication(text) to service_role;

-- Preserve references even after unpublishing or draft history pruning.
create or replace function public.remove_unused_media(actor uuid, target uuid, asset uuid)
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
  if exists(select from public.publication_media where media_asset_id=candidate.id)
    then return null; end if;
  delete from public.media_assets where id=candidate.id;
  return candidate.object_key;
end $$;
revoke all on function public.remove_unused_media(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.remove_unused_media(uuid,uuid,uuid) to service_role;
