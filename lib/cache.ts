// Module-level in-memory cache with TTL. Checked before any Highlightly fetch
// to keep us under the 100-requests/day free-tier budget.

type Entry<T> = { data: T; expires: number };

const store = new Map<string, Entry<unknown>>();

export function getCached<T>(key: string): T | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    store.delete(key);
    return null;
  }
  return hit.data as T;
}

export function setCached<T>(key: string, data: T, ttlMs: number): void {
  store.set(key, { data, expires: Date.now() + ttlMs });
}

// Convenience wrapper: return cached value or compute + store it.
export async function withCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>,
): Promise<T> {
  const cached = getCached<T>(key);
  if (cached !== null) return cached;
  const fresh = await compute();
  setCached(key, fresh, ttlMs);
  return fresh;
}

export const TTL = {
  matches: 5 * 60 * 1000, // 5 min
  match: 5 * 60 * 1000,
};
