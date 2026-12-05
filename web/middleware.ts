import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "./lib/constants.ts";

export function middleware(request: NextRequest) {
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/studio") && !session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (pathname === "/login" || pathname.startsWith("/login/")) {
    if (session) return NextResponse.redirect(new URL("/studio", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/studio", "/studio/:path*", "/login", "/login/:path*"],
};
