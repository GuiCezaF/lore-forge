import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "@/lib/auth-cookies";
import { proxy } from "./proxy";

function createRequest(path: string, withCookies = true): NextRequest {
  const headers = new Headers();
  if (withCookies) {
    headers.set(
      "cookie",
      `${ACCESS_TOKEN_COOKIE}=stale-access; ${REFRESH_TOKEN_COOKIE}=stale-refresh`,
    );
  }
  return new NextRequest(`http://localhost:3001${path}`, { headers });
}

describe("proxy auth redirects", () => {
  it("redirects authenticated / without auth query to /home", () => {
    const response = proxy(createRequest("/"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3001/home");
  });

  it("breaks redirect loop on /?auth=session and clears stale session cookies", () => {
    const response = proxy(createRequest("/?auth=session"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.cookies.get(ACCESS_TOKEN_COOKIE)?.value).toBe("");
    expect(response.cookies.get(ACCESS_TOKEN_COOKIE)?.maxAge).toBe(0);
    expect(response.cookies.get(REFRESH_TOKEN_COOKIE)?.value).toBe("");
    expect(response.cookies.get(REFRESH_TOKEN_COOKIE)?.maxAge).toBe(0);
  });

  it("does not redirect /?auth=forbidden to /home", () => {
    const response = proxy(createRequest("/?auth=forbidden"));
    expect(response.headers.get("location")).toBeNull();
  });
});
