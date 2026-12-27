import { requireAdmin } from "@/lib/admin.ts";
import { approveManualPurchase, rejectManualPurchase } from "@/lib/billing.ts";
import { billingErrorResponse, checkBillingOrigin } from "@/lib/billing-http.ts";
import { logApiError, logInfo } from "@/lib/logger.ts";

export const runtime = "nodejs";

export async function POST(request: Request, context: {params: Promise<{id: string}>}) {
  try {
    checkBillingOrigin(request);
    if (!await requireAdmin()) return Response.json({message: "پیدا نشد."}, {status: 404});
    const {id} = await context.params;
    const body = await request.json().catch(() => null);
    const action = String(body?.action ?? "");
    const purchase = action === "approve"
      ? approveManualPurchase(id, String(body?.reference ?? ""))
      : action === "reject"
        ? rejectManualPurchase(id)
        : null;
    if (!purchase) return Response.json({message: "عملیات معتبر نیست."}, {status: 422});
    logInfo("admin.purchase_updated", `Purchase ${id} ${action}`, { purchaseId: id, action, status: purchase.status });
    return Response.json({status: purchase.status});
  } catch (error) {
    logApiError("/api/admin/purchases/[id]", error);
    return billingErrorResponse(error);
  }
}
