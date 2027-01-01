import { AccountForm } from "../AccountForm";
import { requireUser } from "../../../lib/supabase/account";
export default async function Page() {
  await requireUser();
  return <AccountForm mode="reset" />;
}
