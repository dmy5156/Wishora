import { catalog } from "../../lib/supabase/catalog";
import { Gallery } from "./Gallery";
export const metadata = {
  title: "Invitation templates | Wishora",
  description:
    "Browse digital invitations, preview each design and personalise it in Wishora Studio.",
};
export default async function Page() {
  return (
    <>
      <div className="text-center">
        <p className="uppercase tracking-[.25em] text-xs">
          The Wishora collection
        </p>
        <h1 className="text-5xl md:text-7xl my-5">Invitation templates</h1>
      </div>
      <Gallery items={await catalog()} />
    </>
  );
}
