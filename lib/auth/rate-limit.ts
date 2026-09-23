import "server-only";

// Limitation de débit en mémoire (best-effort ; voir DECISIONS.md).
// Verrouillage : 5 échecs → blocage 15 minutes.

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

interface Entry {
  count: number;
  firstAt: number;
  lockedUntil: number | null;
}

const store = new Map<string, Entry>();

export type RateLimitResult = { allowed: true; remaining: number } | { allowed: false; lockSeconds: number };

function getEntry(ip: string): Entry {
  let e = store.get(ip);
  if (!e) {
    e = { count: 0, firstAt: Date.now(), lockedUntil: null };
    store.set(ip, e);
  }
  return e;
}

export function checkRateLimit(ip: string): RateLimitResult {
  const e = getEntry(ip);
  const now = Date.now();

  if (e.lockedUntil && now < e.lockedUntil) {
    return { allowed: false, lockSeconds: Math.ceil((e.lockedUntil - now) / 1000) };
  }
  if (e.lockedUntil && now >= e.lockedUntil) {
    e.lockedUntil = null;
    e.count = 0;
    e.firstAt = now;
  }

  if (e.firstAt + WINDOW_MS < now) {
    e.count = 0;
    e.firstAt = now;
  }

  return { allowed: true, remaining: Math.max(0, MAX_ATTEMPTS - e.count) };
}

export function registerFailure(ip: string) {
  const e = getEntry(ip);
  const now = Date.now();
  if (e.firstAt + WINDOW_MS < now) {
    e.count = 0;
    e.firstAt = now;
  }
  e.count += 1;
  if (e.count >= MAX_ATTEMPTS) {
    e.lockedUntil = now + LOCK_MS;
  }
}

export function resetRateLimit(ip: string) {
  store.delete(ip);
}

/** Récupère l'adresse IP du client, en gérant les en-têtes de proxy. */
export function getClientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = headers.get("x-real-ip");
  if (real) return real;
  return "inconnu";
}