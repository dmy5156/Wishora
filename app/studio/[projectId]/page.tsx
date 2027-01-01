import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "../../../lib/supabase/account";
import { createClient } from "../../../lib/supabase/server";
import { cloudProject } from "../../../lib/supabase/cloud";
import { CloudStudio } from "../../../components/projects/CloudStudio";
import Studio from "../page";

export default async function ProjectPage({
  params,
}: PageProps<"/studio/[projectId]">) {
  const user = await requireUser();
  const { projectId } = await params;
  if (!z.uuid().safeParse(projectId).success) notFound();
  const db = await createClient();
  const { data, error } = await db
    .from("projects")
    .select("id,title,revision,config")
    .eq("id", projectId)
    .eq("owner_id", user.id);
  if (!error && !data.length) notFound();
  const project = cloudProject.safeParse(data?.[0]);
  return (
    <CloudStudio
      key={user.id + projectId}
      account={user.id}
      id={projectId}
      project={project.success ? project.data : null}
    >
      <Studio />
    </CloudStudio>
  );
}
