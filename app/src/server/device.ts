// Anonymous device id: a random value in an httpOnly cookie, set by src/proxy.ts on first visit.
// Used only as the per-visitor rate-limit key off Vercel; it identifies no one.
export const DEVICE_COOKIE = "qm_device";
const DEVICE_ID = /^[A-Za-z0-9_-]{16,64}$/;

export function isDeviceId(value: string | undefined): value is string {
  return value !== undefined && DEVICE_ID.test(value);
}

export function newDeviceId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}
