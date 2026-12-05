import { readSession } from "@/lib/session.ts";
import { simulatePayment } from "@/lib/billing.ts";
import { billingErrorResponse, checkBillingOrigin } from "@/lib/billing-http.ts";

export const runtime = "nodejs";

export async function POST(request: Request, context: {params: Promise<{id: string}>}) {
  try {
    checkBillingOrigin(request);
    const user = await readSession();
    if (!user) return Response.json({message: "وارد شوید."}, {status: 401});
    const {id} = await context.params;
    const body = await request.json().catch(() => null);
    const purchase = simulatePayment(id, user.id, String(body?.outcome ?? ""));
    return Response.json({status: purchase.status});
  } catch (error) { return billingErrorResponse(error); }
}
