/** Every request goes to the API on the same origin (next.config.ts rewrites /api/*) with the CSRF header. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code = "error", public offline = false) {
    super(message);
  }
}

// Set for 5 s after the service answers 429 (rate limit), so the connection banner can say it is busy.
let busyUntil = 0;
const busySubs = new Set<() => void>();
export const busySignal = {
  subscribe(fn: () => void) { busySubs.add(fn); return () => { busySubs.delete(fn); }; },
  snapshot: () => Date.now() < busyUntil,
};
function markBusy() {
  busyUntil = Date.now() + 5000;
  busySubs.forEach((fn) => fn());
  setTimeout(() => busySubs.forEach((fn) => fn()), 5100);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Requested-With", "gridlens");
  if (init.body) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "The GridLens service could not be reached.", "offline", true);
  }
  const type = res.headers.get("content-type") ?? "";
  const body = type.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    if (res.status === 429) markBusy();
    const detail = typeof body === "object" && body && "detail" in body
      ? String((body as { detail: unknown }).detail) : res.statusText;
    throw new ApiError(res.status, detail, res.status === 403 ? "forbidden" : res.status === 401 ? "signed_out" : "error");
  }
  return body as T;
}

export const post = <T,>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
