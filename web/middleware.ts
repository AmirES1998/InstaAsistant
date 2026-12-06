import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "./lib/constants.ts";

// request.url is the bind address (127.0.0.1:3000). Next then rewrites that to localhost and sends it to the browser.
export function redirectTarget(request: NextRequest, pathname: string) {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = forwarded === "http" || forwarded === "https" ? forwarded : request.nextUrl.protocol.replace(":", "");
  const host = request.headers.get("host") || request.nextUrl.host;
  return new URL(pathname, `${proto}://${host}`);
}

export function middleware(request: NextRequest) {
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/studio") && !session) return NextResponse.redirect(redirectTarget(request, "/login"));
  if ((pathname === "/login" || pathname.startsWith("/login/")) && session) return NextResponse.redirect(redirectTarget(request, "/studio"));
  return NextResponse.next();
}

export const config = {
  matcher: ["/studio", "/studio/:path*", "/login", "/login/:path*"],
};
