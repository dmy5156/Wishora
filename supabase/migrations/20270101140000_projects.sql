create schema if not exists wishora_private;
revoke all on schema wishora_private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (length(btrim(display_name)) between 1 and 100),
  avatar_url text check (avatar_url ~ '^https://[^[:space:]]+$' and length(avatar_url) <= 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Structural guards complement the full Zod validation on the server.
create function wishora_private.valid_config(doc jsonb, version integer)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(version = 1 and doc->'schemaVersion' = to_jsonb(version)
    and doc->>'occasion' = 'wedding'
    and jsonb_typeof(doc->'metadata'->'id') = 'string'
    and jsonb_typeof(doc->'content') = 'object'
    and jsonb_typeof(doc->'theme') = 'object'
    and jsonb_typeof(doc->'animation') = 'object'
    and jsonb_typeof(doc->'media') = 'object'
    and jsonb_array_length(doc->'sections') between 1 and 50, false)
$$;

create table public.templates (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  occasion_type text not null check (occasion_type = 'wedding'),
  description text,
  thumbnail_url text,
  default_config jsonb not null,
  schema_version integer not null,
  is_premium boolean not null default false,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (wishora_private.valid_config(default_config, schema_version)
         and default_config #>> '{metadata,id}' = id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  template_id text not null references public.templates(id),
  title text not null check (length(btrim(title)) between 1 and 120),
  config jsonb not null,
  schema_version integer not null,
  revision integer not null default 1 check (revision > 0),
  status text not null default 'draft' check (status in ('draft','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  check (wishora_private.valid_config(config, schema_version)
         and config #>> '{metadata,id}' = template_id)
);
create index projects_owner_recent on public.projects (owner_id, updated_at desc);
create index projects_template on public.projects (template_id);

create table public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  config jsonb not null,
  schema_version integer not null,
  created_at timestamptz not null default now(),
  unique (project_id, version_number),
  check (wishora_private.valid_config(config, schema_version))
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  owner_id uuid not null,
  object_key text not null unique,
  original_filename text not null check (length(btrim(original_filename)) between 1 and 255),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  size_bytes bigint not null check (size_bytes > 0),
  status text not null default 'pending' check (status in ('pending','ready','failed')),
  created_at timestamptz not null default now(),
  foreign key (project_id, owner_id) references public.projects(id, owner_id) on delete cascade,
  check (object_key ~ ('^' || owner_id || '/' || project_id || '/[a-zA-Z0-9_-]+([.][a-zA-Z0-9]+)?$'))
);
create index media_project on public.media_assets(project_id, owner_id);
create index media_owner on public.media_assets(owner_id);

alter table public.profiles enable row level security;
alter table public.templates enable row level security;
alter table public.projects enable row level security;
alter table public.project_versions enable row level security;
alter table public.media_assets enable row level security;

-- Replace Supabase's default grants, including TRUNCATE and REFERENCES.
revoke all on public.profiles, public.templates, public.projects, public.project_versions,
  public.media_assets from public, anon, authenticated, service_role;
grant select on public.templates to anon, authenticated;
grant select on public.profiles, public.projects, public.project_versions, public.media_assets to authenticated;
grant update(display_name, avatar_url) on public.profiles to authenticated;
grant delete on public.projects, public.media_assets to authenticated;
grant insert(project_id,owner_id,object_key,original_filename,mime_type,size_bytes)
  on public.media_assets to authenticated;
grant select, insert, update, delete on public.templates to service_role;
grant select on public.profiles, public.projects, public.project_versions, public.media_assets to service_role;
grant update(status) on public.media_assets to service_role;

create policy active_templates on public.templates for select to anon, authenticated using (is_active);
create policy own_profile on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy edit_profile on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_projects on public.projects for select to authenticated using (owner_id = (select auth.uid()));
create policy delete_projects on public.projects for delete to authenticated using (owner_id = (select auth.uid()));
create policy own_versions on public.project_versions for select to authenticated using (
  exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
);
create policy own_media on public.media_assets for select to authenticated using (owner_id = (select auth.uid()));
create policy delete_media on public.media_assets for delete to authenticated using (owner_id = (select auth.uid()));
create policy add_media on public.media_assets for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

create function wishora_private.initialize_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
revoke all on function wishora_private.initialize_profile() from public, anon, authenticated;
create trigger initialize_profile after insert on auth.users
  for each row execute function wishora_private.initialize_profile();
insert into public.profiles(id) select id from auth.users on conflict (id) do nothing;

create function wishora_private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger touch_profile before update on public.profiles for each row execute function wishora_private.touch_updated_at();
create trigger touch_template before update on public.templates for each row execute function wishora_private.touch_updated_at();
create trigger touch_project before update on public.projects for each row execute function wishora_private.touch_updated_at();

-- Only the validated server writer may supply an actor. No direct project writes.
create function public.save_project(
  actor uuid, project_title text, document jsonb, expected_revision integer,
  target_id uuid default null
) returns public.projects
language plpgsql security definer set search_path = '' as $$
declare
  saved public.projects;
  design text := document #>> '{metadata,id}';
  version integer := (document->>'schemaVersion')::integer;
begin
  perform 1 from public.templates where id = design and is_active for share;
  if not found then raise exception 'Unavailable template' using errcode = '22023'; end if;
  if target_id is null and expected_revision = 0 then
    insert into public.projects(owner_id,template_id,title,config,schema_version)
      values (actor,design,project_title,document,version) returning * into saved;
  else
    update public.projects set title = project_title, template_id = design,
      config = document, schema_version = version, revision = revision + 1
      where id = target_id and owner_id = actor and revision = expected_revision
      returning * into saved;
    if not found then raise exception 'Project unavailable or revision conflict' using errcode = 'P0001'; end if;
  end if;
  insert into public.project_versions(project_id,version_number,config,schema_version)
    values (saved.id,saved.revision,saved.config,saved.schema_version);
  return saved;
end $$;
revoke all on function public.save_project(uuid,text,jsonb,integer,uuid) from public, anon, authenticated;
grant execute on function public.save_project(uuid,text,jsonb,integer,uuid) to service_role;
