import { getSearchForUser, listReels } from "@/lib/db.ts";
import { presentSearch, remainingOf } from "@/lib/present.ts";
import { QUOTA_LIMIT } from "@/lib/constants.ts";
import { readSession } from "@/lib/session.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await readSession();
  if (!user) {
    return Response.json({ error: "auth", message: "وارد شوید." }, { status: 401 });
  }
  const { id } = await context.params;
  const row = getSearchForUser(id, user.id);
  if (!row) {
    return Response.json({ error: "missing", message: "این جستجو پیدا نشد." }, { status: 404 });
  }
  const reels = row.status === "succeeded" ? listReels(row.id) : [];
  return Response.json({
    ...presentSearch(row, reels),
    remaining: remainingOf(user),
    limit: QUOTA_LIMIT,
  });
}
