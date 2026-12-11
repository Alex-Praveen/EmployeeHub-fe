import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (request.cookies.has("eh_access") || request.cookies.has("eh_refresh"))
    return NextResponse.next();
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  const response = NextResponse.redirect(login);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/overview/:path*",
    "/notifications/:path*",
    "/attendance/:path*",
    "/departments/:path*",
    "/employees/:path*",
    "/leave-requests/:path*",
    "/performance-reviews/:path*",
    "/projects/:path*",
    "/salaries/:path*",
  ],
};
