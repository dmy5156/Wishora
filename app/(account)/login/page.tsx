import { selection } from "../../../lib/supabase/selection";
import { AccountForm } from "../AccountForm";
export default async function Page({ searchParams }: PageProps<"/login">) {
  return (
    <AccountForm
      mode="login"
      template={selection((await searchParams).template)}
      expired={(await searchParams).expired === "1"}
    />
  );
}
