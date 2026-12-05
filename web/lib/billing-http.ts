import { BillingError } from "./billing.ts";

export function checkBillingOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new BillingError(403, "مبدأ درخواست معتبر نیست.");
  }
}

export function billingErrorResponse(error: unknown) {
  if (error instanceof BillingError) return Response.json({message: error.message}, {status: error.status});
  return Response.json({message: "عملیات پرداخت انجام نشد. دوباره تلاش کنید."}, {status: 500});
}
