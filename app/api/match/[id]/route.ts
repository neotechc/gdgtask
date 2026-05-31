// GET /api/match/[id]
// Cached match detail + scorecard (TTL 5 min). Live Highlightly when keyed,
// mock fallback otherwise or on any failure.

import { NextResponse } from "next/server";
import { withCache, TTL } from "@/lib/cache";
import { fetchMatchRaw, hasCricketKey } from "@/lib/highlightly";
import { normalizeMatch } from "@/lib/normalize";
import { mockMatch } from "@/lib/mock";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const { id } = params;

  try {
    const { source, match } = await withCache(
      `match:${id}`,
      TTL.match,
      async () => {
        // Mock ids are served straight from bundled data.
        if (hasCricketKey() && !id.startsWith("mock-")) {
          const raw = await fetchMatchRaw(id);
          if (raw) {
            const live = normalizeMatch(raw);
            if (live.teams.length) return { source: "live" as const, match: live };
          }
        }
        return { source: "mock" as const, match: mockMatch(id) };
      },
    );

    return NextResponse.json({ source, match });
  } catch (err) {
    console.warn(`[/api/match/${id}] falling back to mock:`, err);
    return NextResponse.json({ source: "mock", match: mockMatch(id) });
  }
}
