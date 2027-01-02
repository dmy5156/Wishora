import { z } from "zod";
import { templateSchema } from "../../features/invitation/schemas/template";
import { registry } from "../../features/invitation/templates/registry";

export const projectInput = z
  .strictObject({
    title: z.string().trim().min(1).max(120),
    config: templateSchema.refine(
      (config) =>
        registry.templates.some(
          ({ metadata, occasion }) =>
            metadata.id === config.metadata.id && occasion === config.occasion,
        ),
      "Unknown template",
    ),
    projectId: z.uuid().optional(),
    expectedRevision: z.int().min(0).max(2147483646),
  })
  .refine(
    ({ projectId, expectedRevision }) =>
      projectId ? expectedRevision > 0 : expectedRevision === 0,
    "New projects start at revision zero. Updates require the current revision.",
  );
