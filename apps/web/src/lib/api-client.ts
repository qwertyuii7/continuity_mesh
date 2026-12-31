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

function runFallback<T>(path: string, init?: RequestInit): T {
  const fallback = handleStaticDemoFallback(path, init);
  if (fallback === null) {
    throw new ApiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  return fallback as T;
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
    if (!API_ORIGIN && !import.meta.env.VITEST) {
      return runFallback<T>(path, init);
    }
    throw networkErr;
  }

  const contentType = res.headers?.get("content-type") ?? "";
  const isHtml = contentType.includes("text/html");
  const isJson = contentType.includes("application/json");

  // On static hosts (e.g. Vercel without VITE_API_BASE_URL), SPA rewrites return 200 OK text/html
  // (index.html) or 404/405 non-JSON for /api/v1/* routes.
  if (!API_ORIGIN && !import.meta.env.VITEST && (isHtml || (!res.ok && !isJson && (res.status === 404 || res.status === 405)))) {
    return runFallback<T>(path, init);
  }

  if (!res.ok) {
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

  try {
    return (await res.json()) as T;
  } catch (parseErr) {
    if (!API_ORIGIN && !import.meta.env.VITEST) {
      return runFallback<T>(path, init);
    }
    throw parseErr;
  }
}
