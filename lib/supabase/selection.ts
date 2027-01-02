import { registry } from "../../features/invitation/templates/registry";
export function selection(value: unknown) {
  return registry.templates.find((t) => t.metadata.id === value)?.metadata.id;
}
