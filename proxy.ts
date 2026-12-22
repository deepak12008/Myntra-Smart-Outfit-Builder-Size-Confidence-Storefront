import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  const pathname = request.nextUrl.pathname;
  const view = pathname === "/lookbook" ? "lookbook" : pathname === "/shop" ? "shop" : pathname === "/new-in" ? "new-in" : "home";
  requestHeaders.set("x-storefront-view", view);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/", "/shop", "/lookbook", "/new-in"],
};
