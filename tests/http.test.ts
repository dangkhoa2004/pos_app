import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, HttpClient, productImageUrl } from "@/api/http";

function client(token: string | null = "tok", onUnauthorized = vi.fn()) {
  return {
    http: new HttpClient("http://api.test/api/v1", () => token, onUnauthorized),
    onUnauthorized,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("HttpClient", () => {
  it("builds URLs without empty query values", () => {
    const { http } = client();
    expect(http.url("/products", { q: "cà", page: 2, categoryId: undefined, empty: "" })).toBe(
      "http://api.test/api/v1/products?q=c%C3%A0&page=2",
    );
  });

  it("sends the bearer token and JSON body", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ id: 1 }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const { http } = client();
    await expect(http.post("/categories", { name: "A" })).resolves.toEqual({ id: 1 });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok");
    expect(init.body).toBe('{"name":"A"}');
  });

  it("turns API errors into ApiError and signs out on 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: "unauthorized", message: "Bạn cần đăng nhập" } }),
          {
            status: 401,
          },
        ),
      ),
    );
    const { http, onUnauthorized } = client();
    const error = await http.get("/products").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Bạn cần đăng nhập");
    expect((error as ApiError).isUnauthorized).toBe(true);
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("reports a network failure in Vietnamese", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { http } = client();
    await expect(http.get("/health")).rejects.toMatchObject({ status: 0, code: "network" });
  });

  it("returns undefined for 204", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    const { http } = client();
    await expect(http.delete("/products/1")).resolves.toBeUndefined();
  });
});

describe("productImageUrl", () => {
  it("points at the API uploads folder", () => {
    expect(productImageUrl("caphe.png")).toBe("http://127.0.0.1:8080/uploads/products/caphe.png");
    expect(productImageUrl(null)).toBeNull();
    expect(productImageUrl("https://cdn.test/a.png")).toBe("https://cdn.test/a.png");
  });
});
