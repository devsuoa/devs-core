import { devToken } from "./devLogin";

/**
 * All data goes through the API; Supabase is only used to log in. In dev, Vite proxies /api to
 * the API on localhost:8080 (see vite.config.ts), so the base URL can stay empty.
 */
const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
    public emails?: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
};

async function authHeader(path: string): Promise<Record<string, string>> {
  // Only these need a login (see SecurityConfig). Skipping the rest keeps Supabase out of the
  // download for public pages.
  if (!/^\/api\/(admin\/|me(\?|$))/.test(path)) return {};
  if (import.meta.env.DEV) {
    const local = devToken();
    if (local) return { Authorization: `Bearer ${local}` };
  }
  const { supabase } = await import("./supabase");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function send(
  path: string,
  { method = "GET", body, form }: RequestOptions,
): Promise<Response> {
  const headers = await authHeader(path);
  let payload: BodyInit | undefined;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_URL}${path}`, { method, headers, body: payload });
  if (!res.ok) {
    let problem: {
      code?: string;
      detail?: string;
      fields?: Record<string, string>;
      emails?: unknown;
    } = {};
    try {
      problem = await res.json();
    } catch {
      // Not JSON (e.g. a proxy error page).
    }
    throw new ApiError(
      res.status,
      problem.code ?? "error",
      problem.detail ?? `Request failed (${res.status})`,
      problem.fields,
      Array.isArray(problem.emails) ? problem.emails.map(String) : undefined,
    );
  }
  return res;
}

export async function api<T = void>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await send(path, options);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function apiFileUrl(path: string): Promise<string> {
  const res = await send(path, {});
  return URL.createObjectURL(await res.blob());
}

/** A JSON part for multipart requests, so the API reads it as JSON rather than text. */
export function jsonPart(value: unknown): Blob {
  return new Blob([JSON.stringify(value)], { type: "application/json" });
}

export type Me = {
  id: string;
  email: string | null;
  username: string | null;
  role: string;
  team: string | null;
  is_superuser: boolean;
};

export function fetchMe(): Promise<Me> {
  return api<Me>("/api/me");
}
