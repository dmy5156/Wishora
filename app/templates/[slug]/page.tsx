import { occasions } from "../../../features/invitation/schemas/occasions";
import { notFound } from "next/navigation";
import { catalog } from "../../../lib/supabase/catalog";
import { readSupabaseEnv } from "../../../lib/supabase/env";
import { createClient } from "../../../lib/supabase/server";
import { Preview } from "./Preview";
async function lookup({ params }: PageProps<"/templates/[slug]">) {
  const { slug } = await params;
  const item = (await catalog()).find((i) => i.template.metadata.id === slug);
  if (!item) notFound();
  return {
    ...item,
    description:
      item.description?.trim() ||
      "Personalise the " +
        item.template.metadata.title +
        " " +
        occasions[item.template.occasion] +
        " invitation with your own details, date, venue and message.",
  };
}
export async function generateMetadata(props: PageProps<"/templates/[slug]">) {
  const { template, description } = await lookup(props);
  const title =
    template.metadata.title +
    " " +
    occasions[template.occasion] +
    " invitation | Wishora";
  return { title, description, openGraph: { title, description } };
}
export default async function Page(props: PageProps<"/templates/[slug]">) {
  const item = await lookup(props);
  const account = readSupabaseEnv()
    ? (await (await createClient()).auth.getUser()).data.user?.id
    : undefined;
  return <Preview {...item} account={account} />;
}
