import { listSearches, purchasedCredits } from "@/lib/db.ts";
import { presentSearch, remainingOf } from "@/lib/present.ts";
import { formatPhone } from "@/lib/phone.ts";
import { QUOTA_LIMIT } from "@/lib/constants.ts";
import { isAdminPhone } from "@/lib/admin.ts";
import { readSession } from "@/lib/session.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await readSession();
  if (!user) {
    return Response.json({ error: "auth", message: "وارد شوید." }, { status: 401 });
  }
  return Response.json({
    phone: formatPhone(user.phone),
    admin: isAdminPhone(user.phone),
    remaining: remainingOf(user),
    limit: QUOTA_LIMIT + purchasedCredits(user.id),
    freeCredits: QUOTA_LIMIT,
    purchasedCredits: purchasedCredits(user.id),
    searches: listSearches(user.id).map((row) => presentSearch(row)),
  });
}
