import fs from "node:fs";
import { requireAdmin } from "@/lib/admin.ts";
import { getDb } from "@/lib/db.ts";
import { receiptFile, type Purchase } from "@/lib/billing.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: {params: Promise<{id: string}>}) {
  if (!await requireAdmin()) return Response.json({message: "پیدا نشد."}, {status: 404});
  const {id} = await context.params;
  const purchase = getDb().prepare("SELECT * FROM purchases WHERE id = ?").get(id) as Purchase | undefined;
  const located = purchase?.provider === "manual" ? receiptFile(purchase.receipt_name) : null;
  if (!located || !fs.existsSync(located.file)) {
    return Response.json({message: "فیش پیدا نشد."}, {status: 404});
  }
  const bytes = fs.readFileSync(located.file);
  return new Response(bytes, {headers: {
    "Content-Type": located.type,
    "Content-Disposition": `inline; filename="${purchase!.receipt_name}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  }});
}
