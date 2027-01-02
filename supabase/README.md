# Local schema

Use Node 22 or later, Supabase CLI 3.8.0 and Docker. Run these commands in the repository root.

```sh
npx supabase@3.8.0 db start
npx supabase@3.8.0 migration up
npx supabase@3.8.0 gen types typescript --schema public > lib/supabase/database.types.ts.tmp && mv lib/supabase/database.types.ts.tmp lib/supabase/database.types.ts
npx supabase@3.8.0 stop
```

The foundation migration only establishes version history. It creates no application objects. For future changes, use `npx supabase@3.8.0 migration new <name>` and commit the migration with regenerated public schema types. Keep CLI state and credentials out of Git.

## Project schema and isolation tests

Use a disposable migrated local database. Before stopping it, set
`TEST_DATABASE_URL` to the local PostgreSQL connection string for the
postgres role and run the assertions with a PostgreSQL client.

```sh
psql "$TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/tests/ownership.sql
```

The script runs in a transaction, switches between Supabase roles, sets the
request subject for each test user and rolls back all fixtures. It temporarily
deactivates a template, so run it only on an isolated test database. The
registry migration contains the three versioned JSON snapshots. When designs
change, add a new migration and update the registry snapshot test.

## Project writes

`lib/supabase/projects.ts` is an internal server module. It validates the
session with Supabase Auth, rejects caller-supplied ownership fields and parses
the complete invitation with the renderer's Zod schema. Configure a server-only
`SUPABASE_SECRET_KEY` for this writer. The local editor does not invoke it.

Use `expectedRevision: 0` without a project ID for creation. Updates require
the existing project ID and current revision. The service-only RPC checks
the owner and revision in the same update. It creates an immutable
checkpoint on creation, design switches and the first save after ten minutes
since the previous checkpoint. Only the latest 20 checkpoints are retained.
A stale or inaccessible project returns P0001.
Reload and resolve conflicts before retrying. Never grant the RPC to browser
roles because it trusts the verified actor supplied by the server.

Private image operations use the authenticated media endpoint. Browser roles
have read-only access to their own asset metadata. Only the server can reserve
space, generate keys and finalize uploads. See the [storage and maintenance
guide](../README.md#private-cloudflare-r2-storage).

## Publication foundation

Apply `20270104000000_publications.sql` after the media library migration. Restart or refresh PostgREST's schema cache after applying migrations. Keep the bucket private. Publishing requires the existing server secret and, for uploaded photos, working R2 credentials. The public HTTP reader calls a server-only RPC. Neither browser role can access the publication tables or invoke the publishing RPCs. After the media delivery migration, apply `20270106000000_publishing_controls.sql`. The dashboard uses `my_publications` with the signed-in user's session. This function exposes only the caller's project IDs, publication states and live revision numbers.

Studio waits for cloud autosave and photo verification. The dashboard publishes the listed saved revision and checks for pending recovery on this device. Unsaved edits on another device are outside this check. Open Publish to review saved revision, address and version history. Anonymous users must sign in and copy their local draft to the cloud. Device photos must also be uploaded.

The owner-only review at `GET /api/publications?review=1&projectId=<uuid>` returns readiness, current state and version metadata without historical content. Adding `&candidate=<slug>` checks availability only. An available address is never reserved by checking it. The publishing transaction still checks ownership, revision, generation, media membership and slug uniqueness. Unpublishing preserves the address and release history.

### Owner contract

Use an authenticated session for `GET /api/publications?projectId=<uuid>`. A project without a publication returns generation zero and status `never`. Save all changes and wait for media verification before publishing.

Send JSON to `POST /api/publications` with the existing `X-Wishora: studio` header. Use the authenticated user's UUID for account binding. The server independently verifies the user, ownership and saved configuration. The client cannot supply a snapshot, manifest, asset keys or the privileged actor.

| Field | Meaning |
|---|---|
| action | `publish` for first publish or republish, `unpublish` for revocation |
| account, projectId | Current account and owned project UUIDs |
| slug | Stable across subsequent operations. 3–64 ASCII letters, digits and single internal hyphens. Trimmed and lowercased. System names are reserved. |
| expectedRevision | Current saved draft revision |
| expectedGeneration | Latest owner state generation, including after revocation |
| requestId | Fresh UUID for each intended action. Retry the same request with the same UUID. |

Success returns a receipt with slug, status, generation, active version and source revision. Replaying a request returns its original receipt even after revocation. Fetch owner state for current status. A stale revision, conflicting slug, generation mismatch or changed request using the same key returns 409. Invalid input or unavailable media references return 422. A failed external storage check leaves the current release unchanged. Use the same request ID when retrying after a transport failure. The authorization boundary in `lib/publications/service.ts` is the integration point for future publish entitlements. Never require a purchase to unpublish.

### Guest contract and retention

`GET /api/publications/<slug>` returns only the active configuration and approved manifest. Unknown and unpublished slugs return 404. The guest page at `/i/<slug>` reads the same validated snapshot on every request. Anyone with the link can open it. A guessable slug, the envelope and noindex directives provide no password protection. Shared previews can retain published names and the occasion after unpublishing. Responses specify private no-store, no-referrer and noindex. A recipient can keep a copy of already downloaded data.

The guest configuration has no shared draft content. Each visible section has an allowlisted set of effective fields under `overrides`. Uploaded photo sources use `media:<opaque UUID>` handles tied to one release, never device references. Wrap the guest renderer with `PublishedMediaProvider` from `features/invitation/media/MediaImage.tsx` and pass the canonical lowercase slug. Uploaded photos then use credential-free requests with loading, missing-image and retry states. They never fall back to the editor or IndexedDB. Public bundled artwork remains available by its local path.

All device references in the saved configuration, including hidden overrides, must resolve to verified ready assets in the same project. The server checks object metadata before publication. The database locks and rechecks the exact approved IDs in the publication transaction. External storage and PostgreSQL do not share a transaction. External deletion can still break a photo after validation.

Publication versions are independent of the latest 20 draft checkpoints. Retained versions, including unpublished ones, pin their approved assets and continue to count toward storage. Include publication_media in every maintenance inventory. An active project must be unpublished before deletion. Explicit deletion of an unpublished project cascades its history, manifest and receipts and releases its slug. Storage orphan reconciliation still applies. No automatic release pruning is performed.

### Guest image delivery and revocation

Apply `20270105000000_publication_delivery.sql` after the publications migration. Keep R2 private with public bucket access disabled. The only new server permission is a service-role RPC. Never expose its result to a browser.

`GET /api/publications/<slug>/media/<handle>` takes the UUID from the active manifest. A single database query checks the active version, project, ready asset and approved metadata on every request. Invalid or inactive associations return an empty 404. Infrastructure failures return an empty 503. The server checks storage metadata and produces an auto-oriented WebP up to 2048 pixels on the longest edge with embedded metadata removed. Manifest size and MIME type describe the approved source. Delivery buffers up to 5 MiB of input and incurs decoding and encoding costs on each request.

All image responses use private no-store. Next image optimization is disabled to prevent cached derivatives. Do not cache this path in a reverse proxy or service worker. Unpublishing blocks new authorizations after commit. Republish rotates handles even for reused photos. Refresh the manifest to obtain new handles. Retrying an old URL cannot restore access. Requests already authorized may finish and previously displayed images, downloads and screenshots cannot be recalled. Image controls do not hide identifying details visible in photos.

### Local verification

On a disposable local database, execute every SQL file under `supabase/tests` with stop-on-error, including `library.sql` and `publications.sql`. Run the concurrency test with the PostgreSQL `pg` 8 driver available to Node. This test uses two independent service-role transactions and a third connection to confirm lock contention. It creates and removes its own fixtures.

```sh
for suite in supabase/tests/*.sql; do
  psql "$TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$suite" || exit 1
done
npm install --prefix /tmp/wishora-db-tests pg@8
NODE_PATH=/tmp/wishora-db-tests/node_modules node supabase/tests/slug-race.mjs
```

### Invitation sharing

Set `SITE_URL` to the canonical HTTPS origin without a path, credentials or query. Local testing allows HTTP on loopback. The server supplies this origin for public links, social metadata and QR codes. Sharing is unavailable with missing or invalid configuration. The dashboard and Studio offer sharing only for an active publication. Message edits are temporary and never update the published snapshot. Opening WhatsApp passes the selected text and link to WhatsApp for review. Native sharing opens the device chooser. Neither sends automatically. QR downloads are generated in the browser. Existing codes point to the same slug after republishing and stop opening a live page while unpublished.

### Invitation page views

Apply `20270107000000_invitation_views.sql` after the publishing controls migration. The dashboard shows approximate page views. These are **not unique guest counts**. A reload or an owner opening the public URL can count again. The seven-day and thirty-day windows include the current UTC calendar day and the preceding six or twenty-nine days.

Only the visible public page makes a best-effort same-origin POST. Studio, marketplace previews, media, metadata and API reads do not record visits. No tracking scripts, cookies, IP addresses, fingerprints, referrers or guest identifiers are needed for analytics. The app keeps one private row per publication per UTC day with a counter, first and last timestamps and the current minute's count. Republish and unpublish preserve totals. Deleting the unpublished project cascades to its counters. Only the authenticated owner's dashboard can read summaries. Review hosting access log retention separately.

The browser omits credentials and sends no payload. The route requires same-origin fetch metadata and a custom header and always responds with an empty 204. Each worker admits up to 120 requests per slug and 2,400 overall per minute. PostgreSQL caps increments at 120 per publication per UTC minute across workers. These anonymous limits can undercount busy periods. Automated clients can still simulate visits. Blocked JavaScript, missing browser headers and failed requests can also lower counts. Writes never block rendering and failed requests are not retried.
