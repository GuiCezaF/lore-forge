import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearSessionCookieOptions,
} from "@/lib/auth-cookies";

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  const isAuth = !!(accessToken || refreshToken);

  const protectedRoutes = [
    "/home",
    "/mestre",
    "/jogador",
    "/campaigns",
    "/characters",
    "/monsters",
    "/items",
    "/profile",
  ];
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route),
  );

  if (isProtectedRoute && !isAuth) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (pathname === "/" && isAuth) {
    const authParam = searchParams.get("auth");
    if (authParam !== null) {
      const response = NextResponse.next();
      if (authParam === "session") {
        const clearOptions = clearSessionCookieOptions();
        response.cookies.set(ACCESS_TOKEN_COOKIE, "", clearOptions);
        response.cookies.set(REFRESH_TOKEN_COOKIE, "", clearOptions);
      }
      return response;
    }
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|favicon.gif|apple-touch-icon.png|auth/callback).*)",
  ],
};
