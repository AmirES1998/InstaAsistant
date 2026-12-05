import { readSession } from "@/lib/session.ts";
import { createPurchase } from "@/lib/billing.ts";
import { billingErrorResponse, checkBillingOrigin } from "@/lib/billing-http.ts";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    checkBillingOrigin(request);
    const user = await readSession();
    if (!user) return Response.json({message: "وارد شوید."}, {status: 401});
    const body = await request.json().catch(() => null);
    const promoCode = typeof body?.promoCode === "string" ? body.promoCode : "";
    const purchase = createPurchase(user.id, String(body?.planId ?? ""), request.headers.get("idempotency-key") ?? "", promoCode);
    return Response.json({id: purchase.id});
  } catch (error) { return billingErrorResponse(error); }
}
