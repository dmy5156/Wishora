import { RecordView } from "./RecordView";
import { invitationUrl } from "../../../lib/publications/sharing";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { preload } from "react-dom";
import { Invitation } from "../../../features/invitation/engine/renderer";
import { PublishedMediaProvider } from "../../../features/invitation/media/MediaImage";
import { occasions } from "../../../features/invitation/schemas/occasions";
import { readPublication } from "../../../lib/publications/service";
import { slugSchema } from "../../../lib/publications/snapshot";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

// React cache is request-scoped. Metadata and HTML see the same release.
const lookup = cache(async (value: string) => {
  const slug = slugSchema.safeParse(value);
  if (!slug.success) notFound();
  const published = await readPublication(slug.data);
  if (!published) notFound();
  const config = published.config;
  const names = config.sections.find(
    (s) => s.kind === "hero" || s.kind === "names",
  )?.overrides;
  const hosts = [names?.first, names?.second].filter(Boolean).join(" & ");
  const occasion = occasions[config.occasion];
  const title = [hosts, occasion + " invitation"].filter(Boolean).join(" · ");
  return { slug: slug.data, config, title };
});

export async function generateMetadata({
  params,
}: PageProps<"/i/[slug]">): Promise<Metadata> {
  const { slug, config, title } = await lookup((await params).slug);
  const url = invitationUrl(process.env.SITE_URL ?? null, slug) ?? undefined;
  const description =
    "You’re invited. Open this " +
    occasions[config.occasion].toLowerCase() +
    " invitation for the celebration details.";
  return {
    title,
    description,
    referrer: "no-referrer",
    robots: {
      index: false,
      follow: false,
      noarchive: true,
      noimageindex: true,
    },
    alternates: url ? { canonical: url } : undefined,
    twitter: { card: "summary", title, description },
    openGraph: {
      url,
      title,
      description,
      type: "website",
      siteName: "Wishora",
    },
  };
}

export default async function Page({ params }: PageProps<"/i/[slug]">) {
  const { slug, config, title } = await lookup((await params).slug);
  preload(config.media.background, { as: "image", fetchPriority: "high" });
  // Published sections carry their own effective values. Never merge in a draft or seed.
  const content = { first: "", heading: "", date: "", venue: "", message: "" };
  return (
    <main className={styles.guest}>
      <RecordView key={slug} slug={slug} />
      <h1 className="sr-only">{title}</h1>
      <div className={styles.sheet}>
        <PublishedMediaProvider slug={slug}>
          <Invitation template={{ ...config, content }} animate />
        </PublishedMediaProvider>
      </div>
    </main>
  );
}
