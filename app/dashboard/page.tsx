import { Workspace } from "./Workspace";
export default async function Dashboard({
  searchParams,
}: PageProps<"/dashboard">) {
  return (
    <Workspace view="overview" updated={(await searchParams).updated === "1"} />
  );
}
