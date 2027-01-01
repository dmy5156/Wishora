import { Projects } from "../../../components/projects/Projects";
import { createClient } from "../../../lib/supabase/server";
import { requireUser } from "../../../lib/supabase/account";
import { AccountForm } from "../AccountForm";
export default async function Dashboard({
  searchParams,
}: PageProps<"/dashboard">) {
  const user = await requireUser();
  const db = await createClient();
  const { data: rows } = await db
    .from("projects")
    .select("id,title,revision")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false });
  return (
    <>
      <h1 className="text-5xl font-semibold">Your dashboard</h1>
      {(await searchParams).updated === "1" && (
        <p role="status">Password updated.</p>
      )}
      <p className="my-6 break-words">Signed in as {user.email}</p>
      <Projects account={user.id} rows={rows} />
      <AccountForm mode="logout" />
    </>
  );
}
