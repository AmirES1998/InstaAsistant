import { readSession } from "@/lib/session.ts";
import { saveReceipt } from "@/lib/billing.ts";
import { billingErrorResponse, checkBillingOrigin } from "@/lib/billing-http.ts";

export const runtime = "nodejs";

export async function POST(request: Request, context: {params: Promise<{id: string}>}) {
  try {
    checkBillingOrigin(request);
    const user = await readSession();
    if (!user) return Response.json({message: "وارد شوید."}, {status: 401});
    const {id} = await context.params;
    const form = await request.formData();
    const file = form.get("receipt");
    if (!(file instanceof File) || file.size === 0) return Response.json({message: "تصویر فیش را انتخاب کن."}, {status: 422});
    if (file.size > 4 * 1024 * 1024) return Response.json({message: "حجم فیش باید کمتر از ۴ مگابایت باشد."}, {status: 422});
    const purchase = saveReceipt(id, user.id, Buffer.from(await file.arrayBuffer()));
    return Response.json({status: purchase.status});
  } catch (error) { return billingErrorResponse(error); }
}
