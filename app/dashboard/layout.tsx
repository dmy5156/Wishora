import { dashboardUser } from "../../lib/supabase/dashboard";
import { AccountForm } from "../(account)/AccountForm";
import { Navigation } from "./Navigation";
import "./dashboard.css";

export const metadata = { title: "Dashboard | Wishora" };
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await dashboardUser();
  return (
    <div className="dash">
      <a className="dash-skip" href="#workspace">
        Skip to content
      </a>
      <Navigation email={user.email}>
        <AccountForm mode="logout" />
      </Navigation>
      <main id="workspace" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
