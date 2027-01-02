import { accountData, dashboardUser } from "../../../lib/supabase/dashboard";
import { AccountForm } from "../../(account)/AccountForm";
import { Storage } from "../Storage";
import { Settings } from "./Settings";
export default async function Page() {
  const user = await dashboardUser();
  const { displayName } = await accountData();
  return (
    <>
      <p className="dash-kicker">Your account</p>
      <h1>Account settings</h1>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="break-all">
          {user.email} · {user.email_confirmed_at ? "Verified" : "Unverified"}
        </p>
        <AccountForm mode="logout" />
      </div>
      <Storage />
      <Settings account={user.id} name={displayName} />
    </>
  );
}
