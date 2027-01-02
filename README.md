# Wishora
Wishora

## Invitation countdowns

A date-only configuration such as `{"date":"2027-06-12"}` targets
**00:00 UTC** on that date for every guest. The invitation still displays
only the calendar date.

For a timed event, include both `time` (24-hour HH:mm) and `timeZone`
(an IANA zone name) alongside `date` in the template's `content` object.

```json
{
  "date": "2027-06-12",
  "time": "18:30",
  "timeZone": "Europe/Rome"
}
```

This example targets 16:30 UTC. The displayed time stays in the event's
timezone. Validation rejects numeric offsets, incomplete schedules and local
times skipped or repeated during daylight-saving transitions. Choose a unique
local time in the event zone.

## Local drafts and gallery images

Wishora autosaves one versioned draft per browser origin in localStorage after
400 ms without changes. It also attempts to flush pending changes when the page
is hidden. The title, selected section, current configuration and other template
layouts are restored on reload. Undo history lasts for the current session.
If recovery fails, the stored draft is left alone until you confirm replacement.

In Studio, open Sections and add a Photo gallery. Choose JPEG, PNG or WebP
images up to 5 MiB each, with up to 24 images per gallery. IndexedDB stores
blobs under stable local IDs. Removing a photo from the gallery keeps the blob
available for undo and earlier JSON exports in the same browser.

Export JSON and Import JSON are under Sections. JSON contains the current
template configuration, including local IDs. It excludes image bytes, project
title, history and other layouts. Keep the original images to replace missing
files on a different device. Clearing site storage deletes local drafts and local images.

The gallery uses MediaImage and the MediaResolver contract in
features/invitation/media. Cloud projects resolve those same IDs to private
images, with IndexedDB fallback. Anonymous invitations only use local storage.

## Optional Supabase connection

Use Node.js 22 or later. The anonymous editor, local draft and IndexedDB images
work with no environment file. To configure a project, copy `.env.example` to
`.env.local` and set both variables before starting or building Next.js.

- `NEXT_PUBLIC_SUPABASE_URL` is the HTTPS project URL. Local development also accepts HTTP on loopback.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` must be a public `sb_publishable_` key.

Next.js embeds public values in browser bundles. Never put a service-role key,
secret key, database password or access token there. Local editing and sign-in work
without privileged credentials. Only the server-side project writer requires
`SUPABASE_SECRET_KEY`. Never prefix this variable with `NEXT_PUBLIC_` or
provide it to a browser client.

Import `createClient` from `lib/supabase/browser` for browser use or await
`createClient()` from `lib/supabase/server` in a Server Component. These
factories require configured credentials. Next.js Proxy refreshes session
cookies without gating public pages. Future protected operations must verify
identity on the server with `auth.getClaims()` or `auth.getUser()` and enforce
authorization separately. See [local schema instructions](supabase/README.md).

## Email authentication

Enable email sign-in and **Confirm email** in Supabase Auth. Set the project's
Site URL and the server variable `SITE_URL` to the application origin
(`http://localhost:3000` for local development, HTTPS in production).
Allow both redirect URLs for that origin in Supabase Auth, for example

- `http://localhost:3000/auth/callback`
- `http://localhost:3000/auth/callback?flow=recovery`

Use the default confirmation and recovery templates with `{{ .ConfirmationURL }}`.
Open links in the browser that requested them so the server can exchange
the code using the PKCE verifier cookie. Sign-out ends the current session.
Local drafts and photos remain on the device, including on shared browsers.

Playwright starts a local mock Auth endpoint on port 3142 and overrides the
test server's Supabase settings. These tests do not send emails or contact
a Supabase project. To check real delivery, run the app separately with a
test project and a mailbox you control.

## Cloud invitations

Apply all [Supabase migrations](supabase/README.md) and set the server-only
`SUPABASE_SECRET_KEY` for the same project as the public URL. Restart Next.js
after configuration. Sign in and open `/dashboard` to create a project or
explicitly copy the current local invitation. The original draft stays in
this browser. Rename an invitation by editing the project title in Studio.

The account-scoped editor at `/studio/[projectId]` saves the active design
and title after 750 ms of inactivity. It records unsaved edits locally by
account, project and tab. Reopen the project after reconnecting to recover
a pending draft. On a revision conflict, save a separate copy or confirm
discarding local edits to load the cloud version. The app does not support
opening a fresh authenticated page while fully offline.

Copying a local draft preserves image IDs. In the cloud project, open
**Sections → Invitation files → Upload local photos** on the original device.
New gallery uploads in cloud projects start automatically. Keep the tab open
until each photo is ready. Saving the project configuration and uploading
photo bytes are independent. Failed uploads can be retried without reselecting
files. Duplicates exclude private and device photos. Bundled artwork stays.
Anonymous `/studio` continues to use the original local draft.

## Private Cloudflare R2 storage

1. Use a dedicated private bucket. Disable public development URLs (r2.dev)
   and public custom domains. Do not attach a public Worker. Use separate
   buckets for development and production.
2. Apply the Supabase migrations. Set the server variables in `.env.example`,
   including `SUPABASE_SECRET_KEY`, `R2_BUCKET`, `R2_ENDPOINT` (the S3 endpoint
   `https://<account-id>.r2.cloudflarestorage.com` without a bucket path),
   `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`. Give the application
   object read/write access to this bucket only. Never use NEXT_PUBLIC_ for
   storage settings. Plain HTTP loopback is supported for local S3 tests only.
3. Set `SITE_URL` to the exact browser origin without a trailing slash.
   Preview the CORS rules below. The second command replaces this bucket's CORS
   configuration. Run it separately with bucket configuration privileges.
   Keep management credentials out of the deployed app.

   ```sh
   node --env-file=.env.local scripts/r2-cors.mjs
   node --env-file=.env.local scripts/r2-cors.mjs --apply
   ```

   Only GET and PUT from the specified origin and the Content-Type request
   header are allowed. CORS does not grant access. Signed URLs are bearer
   credentials for 120 seconds. Keep them out of logs and configuration JSON.
4. Set a bucket lifecycle rule expiring only the `pending/` prefix after one
   day. Leave permanent keys outside all expiry rules. Restart the app.

The default allowance is 100 MiB per user. Set `R2_USER_QUOTA_BYTES` to change
it or have a database administrator set `profiles.storage_quota_bytes` for one
user (null inherits, zero blocks uploads). Ready files and pending reservations
count against quota. Failed attempts release their reservation. Abandoned
attempts expire on the next reservation after 15 minutes.

Only static JPEG, PNG and WebP images up to 5 MiB and 40 megapixels are
accepted. The browser uploads to a staging key. The server checks metadata,
reads the matching ETag, decodes the raster and writes verified bytes to a
different private key. The browser never receives a permanent write URL.

### Customer library and settings

Apply migrations through `20270103000000_library.sql` before deploying.
The authenticated library at `/dashboard/media` reads safe metadata under
RLS. Preview requests recheck ownership and stream verified images through
the app. The server renews expired read signatures once. A failed upload
can be retried from the browser holding the original IndexedDB blob.
A fresh reservation enforces quota and file verification.

Explicit removal locks the project and checks both live and retained JSON
before releasing an object. Pending attempts and the first 24 hours are
protected. Offline edits cannot be checked. After the database removes a
row, the application deletes its unique object. If storage is unavailable
during that step, reconcile the reported asset ID using the procedure below.

At `/dashboard/settings`, Supabase verifies the current password before a
change. Profile edits use the signed-in account’s existing update policy.

### Orphan cleanup

Removing a gallery entry only changes the configuration. Undo, other sections
and retained versions may still need the object. Bulk orphan cleanup remains manual. Use a privileged maintenance window with writes paused.
Back up the database and inventory the dedicated bucket. Exclude pending
attempts and recent objects, allowing at least 24 hours for delayed operations.
For every candidate match `media_assets.object_key` to the inventory and check
the corresponding project and all its `project_versions.config` snapshots
for `local:<reference_id>` in both content and section overrides. Keep all
referenced assets, including hidden sections. Allow additional time for
offline edits and local backups that the database cannot inspect.

Review a dry-run list first. Recheck the references and exact keys immediately
before deleting. For confirmed orphans remove the object, then remove the
unused metadata as database administrator. Project deletion cascades database
rows, so also reconcile inventory keys missing a row against project IDs and
retained backups. Never apply a blanket prefix deletion to a live project.

### Verification status

**Live Cloudflare R2 verification is pending.** The local S3 emulator can
exercise the application workflow, but cannot establish Cloudflare's signature
enforcement, bucket permissions, CORS behavior or lifecycle cleanup. Before
deployment, use a separate private test bucket and test credentials. Verify
browser PUT and GET from the allowed origin, denial from an unrelated origin,
unsigned and expired URL rejection, isolation between accounts, invalid upload
cleanup and removal of all test objects. Do not use production for this check.
