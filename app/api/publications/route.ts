import {
  changePublication,
  ownerState,
  publicationReview,
  reply,
  failure,
} from "../../../lib/publications/service";

export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams;
    const id = query.get("projectId") ?? "";
    return reply(
      query.has("review")
        ? await publicationReview(id, query.get("candidate"))
        : await ownerState(id),
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  if (
    request.headers.get("x-wishora") !== "studio" ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply({ error: 403 }, 403);
  try {
    return reply(
      await changePublication(await request.json().catch(() => null)),
    );
  } catch (error) {
    return failure(error);
  }
}
