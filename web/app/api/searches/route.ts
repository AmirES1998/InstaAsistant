import { reserveSearch } from "@/lib/db.ts";
import { logError, logInfo, logWarn } from "@/lib/logger.ts";
import { cleanTopic } from "@/lib/phone.ts";
import { readSession } from "@/lib/session.ts";
import { startWorker } from "@/lib/worker.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await readSession();
  if (!user) {
    return Response.json({ error: "auth", message: "وارد شوید." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { topic?: string } | null;
  const topic = cleanTopic(String(body?.topic ?? ""));
  if (!topic) {
    return Response.json(
      { error: "topic", message: "موضوع را بین ۳ تا ۱۲۰ حرف بنویسید." },
      { status: 422 },
    );
  }

  const key = request.headers.get("idempotency-key") ?? "";
  if (!/^[A-Za-z0-9-]{8,80}$/.test(key)) {
    return Response.json({ error: "key", message: "درخواست شناسه تکرار ندارد." }, { status: 400 });
  }

  const result = reserveSearch(user.id, topic, key);
  if (!result.ok && result.error === "quota") {
    logWarn("search.quota_exceeded", "Search blocked by quota", { userId: user.id, topic });
    return Response.json(
      { error: "quota", message: "اعتبار جستجوی شما تمام شده است. برای ادامه، یک پلن بخرید." },
      { status: 402 },
    );
  }
  if (!result.ok && result.error === "active") {
    return Response.json(
      {
        error: "active",
        message: "یک جستجو هنوز در حال پردازش است.",
        searchId: result.searchId,
      },
      { status: 409 },
    );
  }
  if (!result.ok) {
    logError("search.reserve_failed", "Failed to reserve search", { userId: user.id, topic });
    return Response.json({ error: "search", message: "جستجو ثبت نشد." }, { status: 500 });
  }

  if (result.created || result.search.status === "queued") startWorker(result.search.id);
  logInfo("search.created", `Search ${result.search.id} reserved`, {
    searchId: result.search.id,
    userId: user.id,
    topic,
    created: result.created,
  });
  return Response.json({ id: result.search.id }, { status: result.created ? 201 : 200 });
}
