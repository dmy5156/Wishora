import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { registry } from "../features/invitation/templates/registry";
import { projectInput } from "../lib/supabase/project-input";

test("seed snapshots match all validated registry configurations", () => {
  const sql =
    readFileSync("supabase/migrations/20270101140100_registry.sql", "utf8") +
    readFileSync("supabase/migrations/20270102010000_occasions.sql", "utf8");
  for (const config of registry.templates) {
    expect(sql).toContain(JSON.stringify(config).replaceAll("'", "''"));
    expect(
      projectInput.parse({ title: "Wedding", config, expectedRevision: 0 })
        .config,
    ).toEqual(config);
  }
});
test("project writes reject forged owners, invalid content and missing revisions", () => {
  const config = registry.templates[0];
  const create = { title: "Wedding", config, expectedRevision: 0 };
  const projectId = "11111111-1111-4111-8111-111111111111";
  expect(
    projectInput.safeParse({ ...create, projectId, expectedRevision: 1 })
      .success,
  ).toBe(true);
  for (const changes of [
    { owner_id: projectId },
    { projectId },
    { expectedRevision: 1 },
    { title: " " },
    { config: { ...config, metadata: { ...config.metadata, id: "unknown" } } },
    {
      config: {
        ...config,
        content: { ...config.content, message: "<script>" },
      },
    },
  ]) {
    expect(projectInput.safeParse({ ...create, ...changes }).success).toBe(
      false,
    );
  }
});
