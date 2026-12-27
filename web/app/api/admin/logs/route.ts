import { requireAdmin } from "@/lib/admin.ts";
import { readLogsSnapshot } from "@/lib/logs.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await requireAdmin())) {
    return Response.json({ message: "پیدا نشد." }, { status: 404 });
  }

  const url = new URL(request.url);
  const service = url.searchParams.get("service") ?? "";
  const level = url.searchParams.get("level") ?? "";
  const q = url.searchParams.get("q") ?? "";
  const limit = Number(url.searchParams.get("limit") ?? "200");

  const snapshot = readLogsSnapshot({ service, level, q, limit });

  if (url.searchParams.get("format") === "jsonl") {
    const body = snapshot.logs.map((entry) => JSON.stringify(entry)).join("\n") + (snapshot.logs.length ? "\n" : "");
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Content-Disposition": `attachment; filename="reelsgram-logs-${new Date().toISOString().slice(0, 10)}.jsonl"`,
      },
    });
  }

  return Response.json(snapshot);
}
