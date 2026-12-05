import { BillingError } from "./billing.ts";

export function checkBillingOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    || request.headers.get("host")
    || url.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
    || url.protocol.replace(":", "");
  if (!origin || origin !== `${proto}://${host}`) {
    throw new BillingError(403, "مبدأ درخواست معتبر نیست.");
  }
}

export function billingErrorResponse(error: unknown) {
  if (error instanceof BillingError) return Response.json({message: error.message}, {status: error.status});
  return Response.json({message: "عملیات پرداخت انجام نشد. دوباره تلاش کنید."}, {status: 500});
}
