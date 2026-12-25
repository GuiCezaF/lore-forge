import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("GET /api/backend/[...path]", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("forwards private clue image cache headers and If-None-Match", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: {
          "content-type": "image/jpeg",
          "content-length": "3",
          "cache-control": "private, no-cache",
          vary: "Cookie, Authorization",
          etag: '"abc123"',
        },
      }),
    );

    const request = new NextRequest(
      "http://localhost:3001/api/backend/campaigns/camp-1/clue-board/clue-1/image",
      {
        headers: {
          cookie: "loreforge_access_token=jwt-123",
          "if-none-match": '"old"',
        },
      },
    );

    const response = await GET(request, {
      params: Promise.resolve({
        path: ["campaigns", "camp-1", "clue-board", "clue-1", "image"],
      }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("content-length")).toBe("3");
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    expect(response.headers.get("vary")).toBe("Cookie, Authorization");
    expect(response.headers.get("etag")).toBe('"abc123"');

    const forwardedInit = fetchSpy.mock.calls[0]?.[1];
    const forwardedHeaders = new Headers(forwardedInit?.headers);
    expect(forwardedHeaders.get("cookie")).toBe(
      "loreforge_access_token=jwt-123",
    );
    expect(forwardedHeaders.get("if-none-match")).toBe('"old"');
  });

  it("preserves 304 Not Modified with empty body and default private headers", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, {
        status: 304,
        headers: {
          etag: '"abc123"',
        },
      }),
    );

    const request = new NextRequest(
      "http://localhost:3001/api/backend/characters/char-1/inventory/clues/clue-1/image",
      {
        headers: {
          cookie: "loreforge_access_token=jwt-123",
          "if-none-match": '"abc123"',
        },
      },
    );

    const response = await GET(request, {
      params: Promise.resolve({
        path: ["characters", "char-1", "inventory", "clues", "clue-1", "image"],
      }),
    });

    expect(response.status).toBe(304);
    expect(response.body).toBeNull();
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    expect(response.headers.get("vary")).toBe("Cookie, Authorization");
    expect(response.headers.get("etag")).toBe('"abc123"');
  });
});
