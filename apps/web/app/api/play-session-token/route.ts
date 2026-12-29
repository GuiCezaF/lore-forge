import { NextResponse } from "next/server";

const PRIMARY_ACCESS_COOKIE = "lf_access";
const FALLBACK_ACCESS_COOKIE = "loreforge_access_token";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Vary: "Cookie",
} as const;

function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const entry of cookieHeader.split(";")) {
    const [rawKey, ...rawValue] = entry.split("=");
    if (rawKey?.trim() !== name) {
      continue;
    }

    const value = rawValue.join("=").trim();
    if (!value) {
      return null;
    }

    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return null;
}

// Exposes only the HttpOnly session token to the Socket.IO handshake; the token
// is never persisted in Web Storage on the client.
export function GET(request: Request): NextResponse {
  const cookieHeader = request.headers.get("cookie");
  const token =
    readCookie(cookieHeader, PRIMARY_ACCESS_COOKIE) ??
    readCookie(cookieHeader, FALLBACK_ACCESS_COOKIE);

  if (!token) {
    return NextResponse.json(
      { message: "Sessão não autenticada." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { token },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
