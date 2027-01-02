import { cloudProject, type Command } from "../../lib/supabase/cloud";
export class ProjectError extends Error {
  constructor(readonly status: number) {
    super(
      status === 423
        ? "Unpublish the invitation before deleting this project."
        : status === 409
          ? "This project changed or was deleted."
          : status === 401 || status === 403
            ? "Sign in again with the original account."
            : status === 400
              ? "Check the title and invitation settings."
              : "Cloud request failed. Please retry.",
    );
  }
}
export async function requestProject(account: string, command: Command) {
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Wishora": "studio" },
    body: JSON.stringify({ account, command }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new ProjectError(response.status);
  if (command.action === "delete") return null;
  return cloudProject.parse(await response.json());
}
