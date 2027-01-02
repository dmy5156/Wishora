import { occasions } from "../../features/invitation/schemas/occasions";
import Form from "next/form";
import Link from "next/link";
import {
  pageSize,
  projectUrl,
  type ProjectQuery,
} from "../../lib/supabase/project-query";
import { DashIcon } from "../../app/dashboard/icons";

export function LibraryTools({ filters }: { filters: ProjectQuery }) {
  const { display, q, status, occasion, sort } = filters;
  return (
    <div className="library-tools">
      <Form
        key={projectUrl(filters)}
        action="/dashboard/projects"
        role="search"
        aria-label="Filter invitations"
      >
        <input name="display" value={display} type="hidden" />
        <label>
          Project title
          <input
            type="search"
            name="q"
            placeholder="Search invitations"
            defaultValue={q}
            maxLength={120}
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={status}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label>
          Occasion
          <select name="occasion" defaultValue={occasion}>
            <option value="">All occasions</option>
            {Object.entries(occasions).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select name="sort" defaultValue={sort}>
            <option value="updated_at">Last edited</option>
            <option value="created_at">Newest created</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
        <button className="primary">Apply</button>
        <Link
          href={projectUrl({
            ...filters,
            q: "",
            status: "",
            occasion: "",
            page: 1,
            sort: "updated_at",
          })}
        >
          Clear
        </Link>
      </Form>
      <div className="library-mode" role="group" aria-label="Project view">
        {(["grid", "list"] as const).map((mode) => (
          <Link
            key={mode}
            href={projectUrl({ ...filters, display: mode })}
            scroll={false}
            aria-current={mode === display ? "true" : undefined}
          >
            <DashIcon name={mode} />
            {mode === "grid" ? "Grid" : "List"}
          </Link>
        ))}
      </div>
    </div>
  );
}
export function Pagination({
  filters,
  count,
}: {
  filters: ProjectQuery;
  count: number;
}) {
  const pages = Math.ceil(count / pageSize);
  if (pages < 2) return null;
  return (
    <nav className="library-pages" aria-label="Project pages">
      {filters.page > 1 && (
        <Link href={projectUrl({ ...filters, page: filters.page - 1 })}>
          ← Previous
        </Link>
      )}
      <span>
        Page {filters.page} of {pages}
      </span>
      {filters.page < pages && (
        <Link href={projectUrl({ ...filters, page: filters.page + 1 })}>
          Next →
        </Link>
      )}
    </nav>
  );
}
