// Run with pg 8 available against a disposable local database only.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
const { Client } = createRequire(import.meta.url)("pg");
const connectionString = process.env.TEST_DATABASE_URL;
assert(
  connectionString &&
    ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(connectionString).hostname,
    ),
);
const clients = Array.from(
  { length: 3 },
  () => new Client({ connectionString }),
);
const [admin, first, second] = clients;
const slug = "claim-" + crypto.randomUUID();
const actors = [crypto.randomUUID(), crypto.randomUUID()];
const projects = [];
try {
  await Promise.all(clients.map((c) => c.connect()));
  const {
    rows: [{ default_config: source }],
  } = await admin.query(
    "select default_config from public.templates where id='evergreen'",
  );
  const snapshot = {
    schemaVersion: 1,
    metadata: source.metadata,
    occasion: source.occasion,
    theme: source.theme,
    media: source.media,
    animation: source.animation,
    sections: [
      {
        kind: "message",
        id: "section-1",
        visible: true,
        variant: "classic",
        delayMs: 0,
        overrides: { message: "Welcome" },
      },
    ],
  };
  for (const actor of actors) {
    await admin.query("insert into auth.users(id) values ($1)", [actor]);
    const {
      rows: [{ id }],
    } = await admin.query(
      "select id from public.save_project($1,'Slug test',$2,0)",
      [actor, source],
    );
    projects.push(id);
  }
  for (const c of [first, second])
    await c.query(
      "begin;set local role service_role;set local statement_timeout='10s'",
    );
  const claim = (client, i) =>
    client.query("select public.change_publication($1,$2,$3,$4,$5,'[]')", [
      actors[i],
      projects[i],
      crypto.randomUUID(),
      {
        action: "publish",
        slug: i ? slug.toUpperCase() : slug,
        expectedGeneration: 0,
        expectedRevision: 1,
      },
      snapshot,
    ]);
  await claim(first, 0);
  const contender = claim(second, 1).then(
    () => null,
    (error) => error.code,
  );
  // Verify a real overlap on the unique index before committing the winner.
  let blocked = false;
  for (let i = 0; i < 100 && !blocked; i++) {
    const {
      rows: [row],
    } = await admin.query("select $1 = any(pg_blocking_pids($2)) as blocked", [
      first.processID,
      second.processID,
    ]);
    blocked = row.blocked;
    if (!blocked) await delay(20);
  }
  assert(blocked);
  await first.query("commit");
  assert.equal(await contender, "23505");
  await second.query("rollback");
  const { rows } = await admin.query(
    "select p.project_id from public.publications p join public.publication_versions v on v.publication_id=p.id where p.project_id=any($1::uuid[])",
    [projects],
  );
  assert.deepEqual(rows, [{ project_id: projects[0] }]);
  console.log(
    "Concurrent case-insensitive slug claim: one winner, one conflict, no partial version",
  );
  // Hold the first insert uncommitted so the second writer must wait on it.
  for (const client of [first, second])
    await client.query(
      "begin; set local role service_role; set local statement_timeout='10s'",
    );
  const record = (client) =>
    client.query("select public.record_invitation_view($1)", [slug]);
  await record(first);
  const waiting = record(second);
  blocked = false;
  for (let i = 0; i < 100 && !blocked; i++) {
    const result = await admin.query(
      "select $1=any(pg_blocking_pids($2)) as blocked",
      [first.processID, second.processID],
    );
    blocked = result.rows[0].blocked;
    if (!blocked) await delay(20);
  }
  assert(blocked);
  await first.query("commit");
  await waiting;
  await second.query("commit");
  const counts = await admin.query(
    "select sum(d.views)::int as total from wishora_private.invitation_views d join public.publications p on p.id=d.publication_id where p.slug=$1",
    [slug],
  );
  assert.equal(counts.rows[0].total, 2);
  console.log("Two overlapping invitation view writes counted exactly twice");
} finally {
  await Promise.allSettled([first.end(), second.end()]);
  try {
    await admin.query(
      "delete from public.publications where project_id=any($1::uuid[])",
      [projects],
    );
    await admin.query("delete from auth.users where id=any($1::uuid[])", [
      actors,
    ]);
  } finally {
    await admin.end();
  }
}
