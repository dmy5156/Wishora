import { test, expect } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
import {
  guestResponse,
  projectSnapshot,
  change,
  slugSchema,
} from "../lib/publications/snapshot";

test("guest projection strips hidden content, private IDs, unused defaults and overridden data", () => {
  const template = structuredClone(registry.get("evergreen"));
  const reference = crypto.randomUUID();
  template.metadata.title = "Private title";
  template.content.message = "Private message";
  template.content.address = "Private address";
  template.sections = [
    {
      id: "private-id",
      kind: "message",
      overrides: { message: "Welcome", address: "Private override" },
      visible: true,
      variant: "classic",
      delayMs: 0,
    },
    {
      id: "hidden",
      kind: "timeline",
      visible: false,
      variant: "classic",
      delayMs: 0,
    },
    {
      id: "album",
      kind: "gallery",
      overrides: { photos: [{ src: "local:" + reference, alt: "Garden" }] },
      visible: true,
      variant: "classic",
      delayMs: 0,
    },
  ];
  const { config, handles } = projectSnapshot(template);
  const guest = guestResponse.parse({
    config,
    media: [
      { handle: handles.get(reference), mimeType: "image/png", sizeBytes: 100 },
    ],
  });
  expect(JSON.stringify(guest)).not.toMatch(/private|hidden|local:|Olivia/i);
  expect(JSON.stringify(guest)).not.toContain(reference);
  expect(guest.config.sections[0].overrides).toEqual({ message: "Welcome" });
  expect(guestResponse.safeParse({ config, media: [] }).success).toBe(false);
  expect(guestResponse.safeParse({ ...guest, owner: "leak" }).success).toBe(
    false,
  );
});
test("all registered designs produce valid versioned guest data", () => {
  for (const t of registry.templates) {
    const { config } = projectSnapshot(t);
    expect(
      guestResponse
        .parse({ config, media: [] })
        .config.sections.map((s) => s.kind),
    ).toEqual(t.sections.filter((s) => s.visible).map((s) => s.kind));
  }
  expect(slugSchema.parse(" Garden-Party ")).toBe("garden-party");
  for (const value of [
    "../../x",
    "x--y",
    "a/b",
    "💐",
    "abc.html",
    "x".repeat(65),
  ])
    expect(slugSchema.safeParse(value).success).toBe(false);
  const input = {
    account: crypto.randomUUID(),
    projectId: crypto.randomUUID(),
    requestId: crypto.randomUUID(),
    action: "publish",
    slug: "rose",
    expectedRevision: 1,
    expectedGeneration: 0,
  };
  expect(change.safeParse(input).success).toBe(true);
  expect(change.safeParse({ ...input, config: {} }).success).toBe(false);
  expect(change.safeParse({ ...input, expectedGeneration: -1 }).success).toBe(
    false,
  );
});
test("anonymous requests cannot inspect or publish and invalid guest slugs stay private", async ({
  request,
}) => {
  const projectId = crypto.randomUUID();
  expect(
    (await request.get("/api/publications?projectId=" + projectId)).status(),
  ).toBe(401);
  const response = await request.post("/api/publications", {
    headers: { "X-Wishora": "studio" },
    data: {
      account: crypto.randomUUID(),
      projectId,
      action: "publish",
      requestId: crypto.randomUUID(),
      slug: "garden",
      expectedRevision: 1,
      expectedGeneration: 0,
    },
  });
  expect(response.status()).toBe(401);
  const missing = await request.get("/api/publications/bad--slug");
  expect(missing.status()).toBe(404);
  expect(missing.headers()["cache-control"]).toContain("no-store");
});
