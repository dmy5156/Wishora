import { AccountForm } from "../AccountForm";
import { selection } from "../../../lib/supabase/selection";
export default async function Page({ searchParams }: PageProps<"/register">) {
  return (
    <AccountForm
      mode="register"
      template={selection((await searchParams).template)}
    />
  );
}
