import { handleStaticDemoFallback } from "./demo-fallback";

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ?? "";
export const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  code: string;
  status: number;
  details: Record<string, unknown>;

  constructor(code: string, message: string, status: number, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch (networkErr) {
    // Only use static demo fallback when no external backend URL is configured
    if (!API_ORIGIN && !import.meta.env.VITEST) {
      const fallback = handleStaticDemoFallback(path, init);
      if (fallback === null) {
        throw new ApiError("UNAUTHORIZED", "Authentication required.", 401);
      }
      return fallback as T;
    }
    throw networkErr;
  }

  if (!res.ok) {
    const contentType = res.headers?.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");

    // On static hosts (e.g. Vercel without VITE_API_BASE_URL), /api/v1/* returns 404/405 HTML
    if (!isJson && (res.status === 404 || res.status === 405) && !API_ORIGIN && !import.meta.env.VITEST) {
      const fallback = handleStaticDemoFallback(path, init);
      if (fallback === null) {
        throw new ApiError("UNAUTHORIZED", "Authentication required.", 401);
      }
      return fallback as T;
    }

    let code = `HTTP_${res.status}`;
    let message = res.statusText || `Request failed (HTTP ${res.status})`;
    let details: Record<string, unknown> = {};
    try {
      const body = await res.json();
      if (body?.error) {
        code = body.error.code ?? code;
        message = body.error.message ?? message;
        details = body.error.details ?? {};
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new ApiError(code, message, res.status, details);
  }

  return res.json() as Promise<T>;
}
