import { cookies } from "next/headers";
import { listSearches, purchasedCredits } from "@/lib/db.ts";
import { presentSearch, remainingOf } from "@/lib/present.ts";
import { formatPhone } from "@/lib/phone.ts";
import { QUOTA_LIMIT, SESSION_COOKIE } from "@/lib/constants.ts";
import { isAdminPhone } from "@/lib/admin.ts";
import { cookieOptions, readSession } from "@/lib/session.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await readSession();
  if (!user) {
    const jar = await cookies();
    if (jar.get(SESSION_COOKIE)) jar.set(SESSION_COOKIE, "", cookieOptions(0, request));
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
