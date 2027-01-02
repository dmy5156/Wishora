import "server-only";
import { pageSize, type ProjectQuery } from "./project-query";
import { cache } from "react";
import { requireUser } from "./account";
import { createClient } from "./server";
import { quotaBytes } from "../media/quota";
import type { Database } from "./database.types";

export const dashboardUser = cache(requireUser);
export type Summary = Pick<
  Database["public"]["Tables"]["projects"]["Row"],
  "id" | "title" | "revision" | "status" | "updated_at" | "template_id"
>;
type Media = Pick<
  Database["public"]["Tables"]["media_assets"]["Row"],
  "size_bytes" | "status"
>;

// PostgREST caps response sizes. Stop only after fetching the exact count,
// and never report partial totals when an intermediate page fails.
async function collect<T>(
  fetchPage: (
    offset: number,
  ) => PromiseLike<{ data: T[] | null; count: number | null }>,
) {
  const rows: T[] = [];
  for (;;) {
    const { data, count } = await fetchPage(rows.length);
    if (!data || count === null) return null;
    rows.push(...data);
    if (rows.length === count) return rows;
    if (!data.length || rows.length > count) return null;
  }
}
export async function dashboardData(filters?: ProjectQuery) {
  const user = await dashboardUser();
  const db = await createClient();
  const summaries = () =>
    db
      .from("projects")
      .select("id,title,revision,status,updated_at,template_id", {
        count: "exact",
      })
      .eq("owner_id", user.id);
  const count = () =>
    db
      .from("projects")
      .select("id", { head: true, count: "exact" })
      .eq("owner_id", user.id);

  async function projects() {
    if (!filters) {
      const rows = await collect<Summary>((offset) =>
        summaries()
          .order("updated_at", { ascending: false })
          .order("id")
          .range(offset, offset + 499),
      );
      return {
        rows,
        total: rows?.length,
        drafts: rows?.filter((row) => row.status === "draft").length,
        matches: null,
      };
    }
    const { q, status, occasion, sort, page } = filters;
    let query = summaries();
    // PostgreSQL's literal regex mode treats punctuation and wildcards as text.
    if (q) query = query.regexIMatch("title", "***=" + q);
    if (status) query = query.eq("status", status);
    if (occasion) query = query.eq("config->>occasion", occasion);
    const offset = (page - 1) * pageSize;
    const [result, all, drafts] = await Promise.all([
      query
        .order(sort, { ascending: sort === "title" })
        .order("id")
        .range(offset, offset + pageSize - 1),
      count(),
      count().eq("status", "draft"),
    ]);
    // A deleted final item can leave a stale page beyond PostgREST's range.
    const outside = result.status === 416 && page > 1;
    return {
      rows: outside ? [] : result.data,
      total: all.count,
      drafts: drafts.count,
      matches: outside ? 0 : result.count,
    };
  }
  const [library, account] = await Promise.all([projects(), accountData()]);
  return { ...library, ...account };
}
export const accountData = cache(async () => {
  const user = await dashboardUser();
  const db = await createClient();
  const [assets, profile] = await Promise.all([
    collect<Media>((offset) =>
      db
        .from("media_assets")
        .select("size_bytes,status", { count: "exact" })
        .eq("owner_id", user.id)
        .in("status", ["ready", "pending"])
        .order("id")
        .range(offset, offset + 499),
    ),
    db
      .from("profiles")
      .select("display_name,storage_quota_bytes")
      .eq("id", user.id)
      .maybeSingle(),
  ]);
  const defaults = quotaBytes.safeParse(process.env.R2_USER_QUOTA_BYTES);
  const quota = profile.data?.storage_quota_bytes ?? defaults.data;
  const storage =
    assets && profile.data && quota !== undefined
      ? {
          quota,
          used: assets.reduce(
            (sum, a) => sum + (a.status === "ready" ? a.size_bytes : 0),
            0,
          ),
          pending: assets.reduce(
            (sum, a) => sum + (a.status === "pending" ? a.size_bytes : 0),
            0,
          ),
        }
      : null;
  return {
    account: user.id,
    name: profile.data?.display_name?.trim() || user.email?.split("@")[0],
    displayName: profile.data?.display_name ?? "",
    storage,
  };
});

export type LibraryAsset = Pick<
  Database["public"]["Tables"]["media_assets"]["Row"],
  | "id"
  | "project_id"
  | "original_filename"
  | "size_bytes"
  | "status"
  | "reference_id"
  | "created_at"
  | "mime_type"
> & { projects: { title: string } };
export async function mediaLibrary() {
  const user = await dashboardUser();
  const db = await createClient();
  return collect<LibraryAsset>((offset) =>
    db
      .from("media_assets")
      .select(
        "id,project_id,original_filename,size_bytes,status,reference_id,created_at,mime_type,projects!inner(title)",
        { count: "exact" },
      )
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 499),
  );
}
