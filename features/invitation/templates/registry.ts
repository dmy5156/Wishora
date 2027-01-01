import blush from "./blush-garden";
import evergreen from "./evergreen";
import amalfi from "./amalfi-coast";
import { templateSchema, type Template } from "../schemas/template";

export function createRegistry(inputs: readonly unknown[]) {
  const byId = new Map<string, Template>();
  for (const input of inputs) {
    const template = templateSchema.parse(input);
    const { id } = template.metadata;
    if (byId.has(id)) throw new Error("Duplicate template ID: " + id);
    byId.set(id, template);
  }
  return {
    templates: Array.from(byId.values()),
    get(id: string) {
      const template = byId.get(id);
      if (!template) throw new Error("Unknown template ID: " + id);
      return template;
    },
  };
}

export const registry = createRegistry([blush, evergreen, amalfi]);
