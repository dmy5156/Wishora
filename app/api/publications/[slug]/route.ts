import {
  readPublication,
  reply,
  failure,
} from "../../../../lib/publications/service";
import { slugSchema } from "../../../../lib/publications/snapshot";

export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/publications/[slug]">,
) {
  try {
    const slug = slugSchema.safeParse((await params).slug);
    const result = slug.success ? await readPublication(slug.data) : null;
    return result ? reply(result) : reply({ error: 404 }, 404);
  } catch (error) {
    return failure(error);
  }
}
