import {
  changePublication,
  ownerState,
  reply,
  failure,
} from "../../../lib/publications/service";

export async function GET(request: Request) {
  try {
    return reply(
      await ownerState(
        new URL(request.url).searchParams.get("projectId") ?? "",
      ),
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
