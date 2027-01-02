import { Workspace } from "../Workspace";
import { projectQuery } from "../../../lib/supabase/project-query";
export default async function ProjectsPage({
  searchParams,
}: PageProps<"/dashboard/projects">) {
  return (
    <Workspace
      view="projects"
      filters={projectQuery.parse(await searchParams)}
    />
  );
}
