import { test, expect } from "@playwright/test";
import { estimateUsd, schema, validate } from "../scripts/ai/cases";
import { registry } from "../features/invitation/templates/registry";

const base = registry.get("royal-heritage");
const sample = {
  ...base,
  content: { ...base.content, closing: "See you there" },
  sections: ["hero", "event", "message"].map((kind) => ({
    kind,
    id: kind,
    delayMs: 0,
    variant: "classic",
    visible: true,
  })),
};
test("evaluation accepts a complete local control and rejects unsafe output", () => {
  expect(validate("config", sample).metadata.id).toBe("royal-heritage");
  expect(schema("config").type).toBe("object");
  for (const invalid of [
    { media: { background: "https://example.com" } },
    { sections: [...sample.sections, sample.sections[0]] },
    { sections: sample.sections.map((s) => ({ ...s, visible: false })) },
    { content: { ...sample.content, message: "<script>alert(1)</script>" } },
    { extra: "unknown" },
  ])
    expect(() => validate("config", { ...sample, ...invalid })).toThrow();
  expect(() =>
    validate("content", { ...sample.content, date: "2028-02-31" }),
  ).toThrow();
});
test("operation estimates require known rates and sufficient usage", () => {
  const usage = { total_input_tokens: 1000, total_output_tokens: 1120 };
  expect(estimateUsd("unknown", usage)).toBeNull();
  expect(estimateUsd("gemini-nano-banana-3", usage)).toBeNull();
  expect(
    estimateUsd("gemini-nano-banana-3", {
      ...usage,
      output_tokens_by_modality: [{ modality: "image", tokens: 1120 }],
    }),
  ).toBeCloseTo(0.0351, 6);
});
