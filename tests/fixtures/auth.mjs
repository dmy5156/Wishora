// Isolated Supabase Auth HTTP fixture for Playwright only.
import { createServer } from "node:http";
const projects = new Map();
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "guest@example.com",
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
createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let raw = "";
  for await (const part of req) raw += part;
  const data = JSON.parse(raw || "{}");
  function send(body, status = 200) {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  }
  const valid = req.headers.authorization === "Bearer " + token;
  const callback = "http://localhost:3100/auth/callback";
  switch (url.pathname) {
    case "/rest/v1/projects": {
      if (!valid) break;
      const rows = [...projects.values()].filter(
        (row) =>
          row.owner_id === user.id &&
          ["id", "revision", "owner_id"].every(
            (key) =>
              !url.searchParams.has(key) ||
              url.searchParams.get(key) === "eq." + row[key],
          ),
      );
      if (req.method === "DELETE")
        for (const row of rows) projects.delete(row.id);
      return send(rows);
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
      };
      projects.set(row.id, row);
      return send(row);
    }
    case "/":
      return send({});
    case "/auth/v1/signup":
      if (
        url.searchParams.get("redirect_to") === callback &&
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
      if (data.password === "mock-password" && data.email === user.email)
        return send(session);
      if (data.auth_code === "valid" && data.code_verifier)
        return send(session);
      break;
    case "/auth/v1/user":
      if (valid) return send(user);
      break;
    case "/auth/v1/logout":
      if (valid) return send({});
      break;
  }
  send({ code: "invalid_credentials", message: "Rejected by fixture" }, 400);
}).listen(3142, "127.0.0.1");
