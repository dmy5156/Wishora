import { mediaLibrary, dashboardUser } from "../../../lib/supabase/dashboard";
import { Storage } from "../Storage";
import { Library } from "./Library";
export default async function Page() {
  const [user, assets] = await Promise.all([dashboardUser(), mediaLibrary()]);
  return (
    <>
      <p className="dash-kicker">Private collection</p>
      <h1>Media library</h1>
      <Storage />
      {assets ? (
        <Library assets={assets} account={user.id} />
      ) : (
        <p role="alert">
          Unable to load photos. <a href="">Retry</a>
        </p>
      )}
    </>
  );
}
