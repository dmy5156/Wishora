import { AccountForm } from "../AccountForm";
export default async function Page({
  searchParams,
}: PageProps<"/forgot-password">) {
  return (
    <AccountForm mode="forgot" expired={(await searchParams).expired === "1"} />
  );
}
