/** Base address of the REST API. The desktop app starts the API itself on this port. */
export const API_ORIGIN: string =
  (import.meta.env["VITE_API_URL"] as string | undefined) ?? "http://127.0.0.1:8080";

/** An error answer from the API (`{ error: { code, message } }`) or a network failure. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  query?: object;
  body?: unknown;
  form?: FormData;
}

/**
 * Thin fetch wrapper: JSON in and out, bearer token, API errors as `ApiError`.
 * One instance is shared by every resource class.
 */
export class HttpClient {
  constructor(
    private readonly baseUrl: string,
    private readonly getToken: () => string | null,
    private readonly onUnauthorized: () => void,
  ) {}

  url(path: string, query?: object): string {
    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries((query ?? {}) as Record<string, QueryValue>)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {};
    const token = this.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (options.form) {
      body = options.form;
    } else if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await fetch(this.url(path, options.query), { method, headers, body });
    } catch {
      throw new ApiError(
        "Không kết nối được máy chủ API. Hãy kiểm tra XAMPP (MySQL) và máy chủ POS đang chạy.",
        0,
        "network",
      );
    }

    if (response.status === 204) return undefined as T;
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = (data as { error?: { code?: string; message?: string } } | null)?.error;
      if (response.status === 401) this.onUnauthorized();
      throw new ApiError(
        error?.message ?? `Lỗi máy chủ (${response.status})`,
        response.status,
        error?.code ?? "unknown",
      );
    }
    return data as T;
  }

  get<T>(path: string, query?: object): Promise<T> {
    return this.request<T>("GET", path, { query });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, { body });
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("PUT", path, { body });
  }

  delete<T = void>(path: string, query?: object): Promise<T> {
    return this.request<T>("DELETE", path, { query });
  }

  upload<T>(path: string, form: FormData): Promise<T> {
    return this.request<T>("POST", path, { form });
  }
}

/** Address of an uploaded product image, or null when the product has none. */
export function productImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  if (/^https?:\/\//.test(imagePath)) return imagePath;
  return `${API_ORIGIN}/uploads/products/${encodeURIComponent(imagePath)}`;
}
