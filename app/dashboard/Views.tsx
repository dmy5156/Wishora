import { z } from "zod";
import { createClient } from "../../lib/supabase/server";
import styles from "./views.module.css";

const count = z.int().nonnegative();
const time = z.iso.datetime({ offset: true }).nullable();
const report = z.array(
  z.object({
    slug: z.string(),
    total: count,
    week: count,
    month: count,
    first_seen: time,
    last_seen: time,
  }),
);
async function load() {
  try {
    const db = await createClient();
    const { data, error } = await db
      .rpc("my_invitation_views")
      .abortSignal(AbortSignal.timeout(3000));
    if (error) return null;
    return report.safeParse(data).data ?? null;
  } catch {
    return null;
  }
}
function timestamp(value: string | null) {
  if (!value) return "—";
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      })}
    </time>
  );
}
export async function Views() {
  const rows = await load();
  if (!rows)
    return (
      <p className="dash-alert">
        Page views unavailable. <a href="/dashboard">Try again</a>
      </p>
    );
  const total = (field: "total" | "week" | "month") =>
    rows.reduce((sum, row) => sum + row[field], 0).toLocaleString("en-US");
  return (
    <section className={styles.panel} aria-label="Invitation page views">
      <div className={styles.summary}>
        <div>
          <h2>Invitation views</h2>
          <p>Approximate page views. Repeat visits count. All dates are UTC.</p>
        </div>
        <dl>
          <div>
            <dt>Last 7 days</dt>
            <dd>{total("week")}</dd>
          </div>
          <div>
            <dt>Last 30 days</dt>
            <dd>{total("month")}</dd>
          </div>
          <div>
            <dt>All time</dt>
            <dd>{total("total")}</dd>
          </div>
        </dl>
      </div>
      {rows.length > 0 && (
        <details>
          <summary>Views by invitation</summary>
          {rows.map((row) => (
            <div className={styles.row} key={row.slug}>
              <b>/i/{row.slug}</b>
              <p>
                7 days · {row.week} &nbsp; 30 days · {row.month} &nbsp; All time
                · {row.total}
              </p>
              <p>First visit · {timestamp(row.first_seen)}</p>
              <p>Latest visit · {timestamp(row.last_seen)}</p>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
