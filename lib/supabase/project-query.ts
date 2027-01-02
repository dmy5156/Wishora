import {
  occasions,
  type Occasion,
} from "../../features/invitation/schemas/occasions";
import { z } from "zod";

export const pageSize = 9;
export const projectQuery = z.object({
  q: z.string().trim().max(120).catch(""),
  status: z.enum(["draft", "archived", ""]).catch(""),
  occasion: z
    .enum([...(Object.keys(occasions) as Occasion[]), ""] as const)
    .catch(""),
  sort: z.enum(["updated_at", "created_at", "title"]).catch("updated_at"),
  display: z.enum(["grid", "list"]).catch("grid"),
  page: z.coerce.number().int().min(1).max(1000000).catch(1),
});
export type ProjectQuery = z.infer<typeof projectQuery>;
export function projectUrl(filters: ProjectQuery) {
  const params = new URLSearchParams();
  const defaults = projectQuery.parse({});
  for (const key of Object.keys(defaults) as (keyof ProjectQuery)[]) {
    if (filters[key] !== defaults[key]) params.set(key, String(filters[key]));
  }
  return "/dashboard/projects" + (params.size ? "?" + params : "");
}
