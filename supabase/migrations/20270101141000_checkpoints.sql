create or replace function public.save_project(
  actor uuid, project_title text, document jsonb, expected_revision integer,
  target_id uuid default null
) returns public.projects
language plpgsql security definer set search_path = '' as $$
declare
  saved public.projects;
  previous_design text;
  design text := document #>> '{metadata,id}';
  version integer := (document->>'schemaVersion')::integer;
begin
  perform 1 from public.templates where id = design and is_active for share;
  if not found then raise exception 'Unavailable template' using errcode = '22023'; end if;
  if target_id is null and expected_revision = 0 then
    insert into public.projects(owner_id,template_id,title,config,schema_version)
      values (actor,design,project_title,document,version) returning * into saved;
  else
    select template_id into previous_design from public.projects
      where id = target_id and owner_id = actor and revision = expected_revision for update;
    update public.projects set title = project_title, template_id = design,
      config = document, schema_version = version, revision = revision + 1
      where id = target_id and owner_id = actor and revision = expected_revision
      returning * into saved;
    if not found then raise exception 'Project unavailable or revision conflict' using errcode = 'P0001'; end if;
  end if;
  -- Revision numbers count every save. History records selected checkpoints.
  if previous_design is distinct from design or not exists (
    select 1 from public.project_versions where project_id = saved.id
      and created_at > now() - interval '10 minutes'
  ) then
    insert into public.project_versions(project_id,version_number,config,schema_version)
      values (saved.id,saved.revision,saved.config,saved.schema_version);
  end if;
  delete from public.project_versions where project_id = saved.id
    and version_number <= (select version_number from public.project_versions
      where project_id = saved.id order by version_number desc offset 20 limit 1);
  return saved;
end $$;
revoke all on function public.save_project(uuid,text,jsonb,integer,uuid) from public, anon, authenticated;
grant execute on function public.save_project(uuid,text,jsonb,integer,uuid) to service_role;
