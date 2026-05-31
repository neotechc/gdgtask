// Highlightly Cricket API client. All live calls live here (step 5). Every call
// costs 1 of 100 daily requests — callers MUST go through the cache layer.
// Returns null on any failure so route handlers fall back to mock cleanly.
//
// NOTE: exact endpoint paths + response shapes are confirmed at signup. The
// normalizers in lib/normalize.ts tolerate several plausible shapes, so wiring
// these up in step 5 is low-risk. Until a key is present, these no-op to null.

const BASE = "https://cricket.highlightly.net";

function headers(): Record<string, string> | null {
  const key = process.env.CRICKET_API_KEY;
  if (!key) return null;
  return {
    "x-rapidapi-key": key,
    "x-rapidapi-host": "cricket-highlights-api.p.rapidapi.com",
  };
}

export function hasCricketKey(): boolean {
  return Boolean(process.env.CRICKET_API_KEY);
}

async function get(path: string): Promise<any | null> {
  const h = headers();
  if (!h) return null;
  try {
    const res = await fetch(`${BASE}${path}`, { headers: h, cache: "no-store" });
    const remaining = res.headers.get("x-ratelimit-requests-remaining");
    if (remaining) console.log(`[highlightly] requests remaining: ${remaining}`);
    if (!res.ok) {
      console.warn(`[highlightly] ${res.status} on ${path}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn(`[highlightly] fetch failed on ${path}:`, err);
    return null;
  }
}

export async function fetchMatchesRaw(date: string): Promise<any | null> {
  return get(`/matches?date=${encodeURIComponent(date)}`);
}

export async function fetchMatchRaw(id: string): Promise<any | null> {
  return get(`/matches/${encodeURIComponent(id)}`);
}
