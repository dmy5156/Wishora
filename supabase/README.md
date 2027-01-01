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
