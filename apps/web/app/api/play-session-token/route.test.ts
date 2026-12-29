import { describe, expect, it } from "vitest";
import { GET } from "./route";

function createRequest(cookie?: string): Request {
  return new Request("http://localhost/api/play-session-token", {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("GET /api/play-session-token", () => {
  it("returns access token with no-store headers", async () => {
    const response = await GET(createRequest("lf_access=token-abc"));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
    expect(await response.json()).toEqual({ token: "token-abc" });
  });

  it("accepts the API access cookie fallback", async () => {
    const response = await GET(
      createRequest("theme=dark; loreforge_access_token=token-api"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ token: "token-api" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
  });

  it("returns 401 without a token when the cookie is absent", async () => {
    const response = await GET(createRequest());

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).not.toHaveProperty("token");
  });
});
