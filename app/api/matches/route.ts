// GET /api/matches?date=YYYY-MM-DD
// Cached matches for a date (TTL 5 min). Live Highlightly when a key is set,
// mock fallback otherwise or on any failure — the demo never breaks.

import { NextResponse } from "next/server";
import { withCache, TTL } from "@/lib/cache";
import { fetchMatchesRaw, hasCricketKey } from "@/lib/highlightly";
import { normalizeMatches } from "@/lib/normalize";
import { mockMatches } from "@/lib/mock";

export const dynamic = "force-dynamic";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date") || today();

  try {
    const { source, matches } = await withCache(
      `matches:${date}`,
      TTL.matches,
      async () => {
        if (hasCricketKey()) {
          const raw = await fetchMatchesRaw(date);
          const live = raw ? normalizeMatches(raw) : [];
          if (live.length) return { source: "live" as const, matches: live };
        }
        return { source: "mock" as const, matches: mockMatches() };
      },
    );

    return NextResponse.json({ source, date, matches });
  } catch (err) {
    console.warn("[/api/matches] falling back to mock:", err);
    return NextResponse.json({
      source: "mock",
      date,
      matches: mockMatches(),
    });
  }
}
