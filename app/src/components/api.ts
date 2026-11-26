// Client-side fetch helpers for the routes in docs/api.md.
// Every call resolves (never throws) so components can render an error state.

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; body: unknown };

function fallbackMessage(status: number): string {
  if (status === 401) return "Please sign in again.";
  if (status === 404) return "Not found.";
  if (status === 409) return "That was just taken. Please pick another option.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status === 503) return "Assistant offline, please use the booking form.";
  return "Something went wrong. Please try again.";
}

async function request<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      credentials: "same-origin",
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (res.ok) return { ok: true, status: res.status, data: body as T };
    const error =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : fallbackMessage(res.status);
    return { ok: false, status: res.status, error, body };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "Can't reach the hospital system. Check your connection.",
      body: null,
    };
  }
}

export function getJSON<T>(url: string) {
  return request<T>(url);
}

export function postJSON<T>(url: string, body: unknown) {
  return request<T>(url, { method: "POST", body: JSON.stringify(body) });
}
