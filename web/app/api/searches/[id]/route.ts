import { confirmHashtags, getSearchForUser, listReels } from "@/lib/db.ts";
import { cleanHashtags } from "@/lib/hashtags.ts";
import { presentSearch, remainingOf } from "@/lib/present.ts";
import { QUOTA_LIMIT } from "@/lib/constants.ts";
import { readSession } from "@/lib/session.ts";
import { startWorker } from "@/lib/worker.ts";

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

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await readSession();
  if (!user) {
    return Response.json({ error: "auth", message: "وارد شوید." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { hashtags?: unknown } | null;
  const hashtags = cleanHashtags(body?.hashtags);
  if (!hashtags) {
    return Response.json(
      { error: "hashtags", message: "هر هشتگ ۲ تا ۴۰ حرف است، بدون فاصله، و بین ۱ تا ۵ هشتگ." },
      { status: 422 },
    );
  }
  const { id } = await context.params;
  const result = confirmHashtags(id, user.id, hashtags);
  if (!result.ok && result.error === "missing") {
    return Response.json({ error: "missing", message: "این جستجو پیدا نشد." }, { status: 404 });
  }
  if (!result.ok) {
    return Response.json(
      { error: "state", message: "این جستجو دیگر در مرحله ویرایش هشتگ نیست." },
      { status: 409 },
    );
  }
  if (result.search.status === "queued") startWorker(result.search.id);
  return Response.json({ id: result.search.id });
}
