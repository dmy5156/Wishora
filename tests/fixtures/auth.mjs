// Isolated Supabase Auth HTTP fixture for Playwright only.
import { readFileSync } from "node:fs";
const templates = ["20270101140100_registry", "20270102010000_occasions"]
  .flatMap((file) =>
    readFileSync("supabase/migrations/" + file + ".sql", "utf8")
      .split("\n")
      .filter((line) => line.startsWith("('")),
  )
  .map((line) => {
    const config = JSON.parse(
      line.slice(line.indexOf("{"), line.lastIndexOf("}") + 1),
    );
    const { id, title } = config.metadata;
    return {
      id,
      slug: id,
      name: title,
      occasion_type: config.occasion,
      schema_version: config.schemaVersion,
      default_config: config,
      is_premium: line.includes(", 1, true, true)"),
      description: null,
    };
  });
import { createServer } from "node:http";
const projects = new Map();
const releases = new Map();
const views = new Map();
const publications = new Map();
let libraryConfig;
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "guest@example.com",
  email_confirmed_at: "2025-01-01T00:00:00Z",
  aud: "authenticated",
  app_metadata: {},
  user_metadata: {},
};
const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const token = [
  encode({ alg: "HS256", typ: "JWT" }),
  encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
  encode("fixture"),
].join(".");
const session = {
  user,
  access_token: token,
  refresh_token: "fixture",
  expires_in: 3600,
  token_type: "bearer",
};
const dashboardSessions = new Map();
createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let raw = "";
  for await (const part of req) raw += part;
  const data = JSON.parse(raw || "{}");
  function send(body, status = 200) {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  }
  const account = dashboardSessions.get(req.headers.authorization);
  const valid = !!account || req.headers.authorization === "Bearer " + token;
  function collection(rows) {
    const start = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? rows.length);
    const result = rows.slice(start, start + limit);
    res.setHeader(
      "content-range",
      (result.length ? start + "-" + (start + result.length - 1) : "*") +
        "/" +
        rows.length,
    );
    return send(result);
  }
  const callback = "http://localhost:3100/auth/callback";
  switch (url.pathname) {
    case "/fixtures/release":
      releases.set(data.slug, data.release);
      return send({});
    case "/fixtures/views":
      return send(views.get(data.slug) ?? 0);
    case "/rest/v1/rpc/record_invitation_view":
      if (req.headers.apikey !== "sb_secret_test_only") break;
      if (releases.get(data.requested_slug))
        views.set(
          data.requested_slug,
          (views.get(data.requested_slug) ?? 0) + 1,
        );
      return send(null);
    case "/rest/v1/rpc/my_invitation_views":
      if (!valid) break;
      return send([]);
    case "/rest/v1/rpc/my_publications":
      if (!valid) break;
      return send(
        data.targets.flatMap((id) => {
          const release = publications.get(id);
          return release &&
            projects.get(id)?.owner_id === (account?.user.id ?? user.id)
            ? [
                {
                  project_id: id,
                  status: release.state.status,
                  revision: release.state.revision,
                },
              ]
            : [];
        }),
      );
    case "/rest/v1/rpc/publication_review":
    case "/rest/v1/rpc/publication_state":
    case "/rest/v1/rpc/change_publication": {
      const draft = projects.get(data.target);
      if (
        req.headers.apikey !== "sb_secret_test_only" ||
        !draft ||
        draft.owner_id !== data.actor
      )
        break;
      const release = publications.get(data.target) ?? {
        state: { status: "never", generation: 0 },
        history: [],
      };
      if (data.candidate)
        return send({
          available:
            data.candidate !== "admin" && !releases.has(data.candidate),
        });
      if (url.pathname.endsWith("_review")) return send(release);
      if (!data.command) return send(release.state);
      const { action, slug, expectedGeneration, expectedRevision } =
        data.command;
      if (
        expectedGeneration !== release.state.generation ||
        expectedRevision !== draft.revision ||
        (releases.has(slug) && release.state.slug !== slug)
      )
        return send({ code: "23505" }, 409);
      const live = action === "publish";
      if (live) {
        release.history.unshift({
          version: release.history.length + 1,
          revision: draft.revision,
          created: new Date().toISOString(),
        });
        releases.set(slug, { config: data.snapshot, media: [] });
      } else releases.set(slug, null);
      release.state = {
        slug,
        status: live ? "published" : "unpublished",
        generation: expectedGeneration + 1,
        version: live ? release.history.length : null,
        revision: live ? draft.revision : null,
      };
      publications.set(data.target, release);
      return send(release.state);
    }
    case "/rest/v1/rpc/read_publication":
      return send(releases.get(data.requested_slug) ?? null);
    case "/fixtures/library":
      libraryConfig = data;
      return send({});
    case "/rest/v1/templates":
      return send(templates);
    case "/rest/v1/profiles":
      if (!valid) break;
      if (
        req.method === "PATCH" &&
        account &&
        url.searchParams.get("id") === "eq." + account.user.id
      ) {
        account.name = data.display_name;
        return send({ id: account.user.id });
      }
      return send([
        {
          display_name: account ? (account.name ?? "Jamie") : null,
          storage_quota_bytes: account ? 20971520 : null,
        },
      ]);
    case "/rest/v1/media_assets":
      if (!valid) break;
      if (url.searchParams.has("id")) return collection([]);
      return collection(account?.assets ?? []);
    case "/rest/v1/projects": {
      if (account?.fail && req.method !== "HEAD") {
        account.fail = false;
        return send({ message: "Temporary failure" }, 400);
      }
      if (account?.slow && req.method !== "HEAD") {
        account.slow = false;
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
      if (!valid) break;
      const keyword = url.searchParams
        .get("title")
        ?.slice("imatch.***=".length)
        .toLowerCase();
      const occasion = url.searchParams.get("config->>occasion");
      const rows = [...projects.values()].filter(
        (row) =>
          row.owner_id === (account?.user.id ?? user.id) &&
          (!keyword || row.title.toLowerCase().includes(keyword)) &&
          (!occasion || occasion === "eq." + row.config.occasion) &&
          ["id", "revision", "owner_id", "status"].every(
            (key) =>
              !url.searchParams.has(key) ||
              url.searchParams.get(key) === "eq." + row[key],
          ),
      );
      if (req.method === "DELETE")
        for (const row of rows) projects.delete(row.id);
      const order = url.searchParams.get("order");
      if (order) {
        const [field, direction] = order.split(",")[0].split(".");
        rows.sort(
          (a, b) =>
            a[field].localeCompare(b[field]) * (direction === "asc" ? 1 : -1) ||
            a.id.localeCompare(b.id),
        );
      }
      return collection(rows);
    }
    case "/rest/v1/rpc/save_project": {
      if (
        req.headers.apikey !== "sb_secret_test_only" ||
        data.actor !== user.id
      )
        break;
      const old = projects.get(data.target_id);
      if (
        data.target_id &&
        (old?.owner_id !== data.actor ||
          old?.revision !== data.expected_revision)
      )
        return send({ code: "P0001", message: "Conflict" }, 400);
      const row = {
        id: data.target_id ?? crypto.randomUUID(),
        owner_id: data.actor,
        revision: data.expected_revision + 1,
        title: data.project_title,
        config: data.document,
        template_id: data.document.metadata.id,
        status: "draft",
        updated_at: new Date().toISOString(),
        created_at: old?.created_at ?? new Date().toISOString(),
      };
      projects.set(row.id, row);
      return send(row);
    }
    case "/":
      return send({});
    case "/auth/v1/signup":
      if (
        [callback, callback + "?template=amalfi-coast"].includes(
          url.searchParams.get("redirect_to"),
        ) &&
        data.code_challenge
      )
        return send(user);
      break;
    case "/auth/v1/recover":
      if (
        url.searchParams.get("redirect_to") === callback + "?flow=recovery" &&
        data.code_challenge
      )
        return send({});
      break;
    case "/auth/v1/token":
      if (
        data.password === "mock-password" &&
        [
          "empty@example.com",
          "outage@example.com",
          "library@example.com",
          "catalogue@example.com",
        ].includes(data.email)
      ) {
        const member = { ...user, id: crypto.randomUUID(), email: data.email };
        const access = [
          encode({ alg: "HS256", typ: "JWT" }),
          encode({ sub: member.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
          encode("fixture"),
        ].join(".");
        const library = data.email === "library@example.com";
        if (data.email === "catalogue@example.com") {
          for (let index = 1; index <= 11; index++) {
            const id = crypto.randomUUID();
            projects.set(id, {
              id,
              title: "Event " + String(index).padStart(2, "0"),
              status: index % 2 ? "draft" : "archived",
              owner_id: member.id,
              config: libraryConfig,
              template_id: libraryConfig.metadata.id,
              revision: 1,
              created_at: new Date(Date.UTC(2026, 0, index)).toISOString(),
              updated_at: new Date(Date.UTC(2026, 1, 12 - index)).toISOString(),
            });
          }
        }
        if (library) {
          for (const [title, status, updated_at] of [
            ["Dinner", "archived", "2025-01-01T00:00:00Z"],
            ["Garden party", "draft", "2025-02-01T00:00:00Z"],
          ]) {
            const id = crypto.randomUUID();
            projects.set(id, {
              id,
              title,
              status,
              updated_at,
              created_at: updated_at,
              owner_id: member.id,
              template_id: libraryConfig.metadata.id,
              config: libraryConfig,
              revision: 1,
            });
          }
        }
        dashboardSessions.set("Bearer " + access, {
          user: member,
          slow: true,
          fail: data.email === "outage@example.com",
          assets: library
            ? [
                { size_bytes: 3145728, status: "ready" },
                { size_bytes: 1048576, status: "pending" },
              ]
            : [],
        });
        if (library) {
          const project = [...projects.values()].find(
            (p) => p.owner_id === member.id,
          );
          for (const asset of dashboardSessions.get("Bearer " + access).assets)
            Object.assign(asset, {
              id: crypto.randomUUID(),
              project_id: project.id,
              projects: { title: project.title },
              reference_id: crypto.randomUUID(),
              mime_type: "image/png",
              original_filename: asset.status + ".png",
              created_at: "2025-01-01T00:00:00Z",
            });
        }
        return send({ ...session, user: member, access_token: access });
      }
      if (data.password === "mock-password" && data.email === user.email)
        return send(session);
      if (data.auth_code === "valid" && data.code_verifier)
        return send(session);
      break;
    case "/auth/v1/user":
      if (valid) return send(account?.user ?? user);
      break;
    case "/auth/v1/logout":
      if (valid) return send({});
      break;
  }
  send({ code: "invalid_credentials", message: "Rejected by fixture" }, 400);
}).listen(3142, "127.0.0.1");
