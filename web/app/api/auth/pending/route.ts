import { formatPhone } from "@/lib/phone.ts";
import { readOtpPhone } from "@/lib/session.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const phone = await readOtpPhone();
  if (!phone) {
    return Response.json({ error: "phone", message: "ابتدا شماره را وارد کنید." }, { status: 404 });
  }
  return Response.json({ phone: formatPhone(phone) });
}
