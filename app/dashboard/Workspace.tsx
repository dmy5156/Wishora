import { Views } from "./Views";
import { Suspense } from "react";
import { createClient } from "../../lib/supabase/server";
import { redirect } from "next/navigation";
import {
  projectUrl,
  pageSize,
  type ProjectQuery,
} from "../../lib/supabase/project-query";
import { dashboardData } from "../../lib/supabase/dashboard";
import { Projects } from "../../components/projects/Projects";
import Link from "next/link";
import { DashIcon } from "./icons";

import { bytes } from "../../lib/media/bytes";
export async function Workspace({
  view,
  updated,
  filters,
}: {
  view: "overview" | "projects" | "drafts";
  updated?: boolean;
  filters?: ProjectQuery;
}) {
  const {
    account,
    rows,
    storage,
    name,
    total,
    drafts: draftCount,
    matches,
  } = await dashboardData(filters);
  if (filters && matches !== null && filters.page > 1 && !rows?.length && rows)
    redirect(
      projectUrl({
        ...filters,
        page: Math.max(1, Math.ceil(matches / pageSize)),
      }),
    );
  const drafts = rows?.filter((r) => r.status === "draft") ?? null;
  const visible =
    view === "overview"
      ? (rows?.slice(0, 6) ?? null)
      : view === "drafts"
        ? drafts
        : rows;
  const states = visible?.length
    ? (
        await (
          await createClient()
        ).rpc("my_publications", { targets: visible.map((row) => row.id) })
      ).data
    : [];
  return (
    <>
      {updated && <p role="status">Password updated.</p>}
      <Projects
        account={account}
        rows={visible}
        publications={states ?? []}
        view={view}
        name={name}
        filters={filters}
        matches={matches}
      >
        <section aria-label="Account summary" className="dash-stats">
          <Link href="/dashboard/projects">
            <i>
              <DashIcon name="mail" />
            </i>
            <div>
              Invitations<strong>{total ?? "—"}</strong>
            </div>
          </Link>
          <Link href="/dashboard/drafts">
            <i>
              <DashIcon name="file" />
            </i>
            <div>
              Drafts<strong>{draftCount ?? "—"}</strong>
            </div>
          </Link>
          <div>
            <i>
              <DashIcon name="cloud" />
            </i>
            <div>
              Media storage
              {storage ? (
                <>
                  <p>
                    <b>{bytes(storage.used)}</b> of {bytes(storage.quota)}
                    {storage.pending > 0 &&
                      " · " + bytes(storage.pending) + " reserved"}
                  </p>
                  <progress
                    aria-label="Storage used including reservations"
                    max={storage.quota || 1}
                    value={Math.min(
                      storage.used + storage.pending,
                      storage.quota || 1,
                    )}
                  />
                </>
              ) : (
                <p role="alert">
                  Unavailable. <a href="">Retry</a>
                </p>
              )}
            </div>
          </div>
        </section>
        {view === "overview" && (
          <Suspense fallback={<p>Loading page views…</p>}>
            <Views />
          </Suspense>
        )}
      </Projects>
    </>
  );
}
