import { AccountForm } from "../AccountForm";
export default async function Page({ searchParams }: PageProps<"/login">) {
  return (
    <AccountForm mode="login" expired={(await searchParams).expired === "1"} />
  );
}
