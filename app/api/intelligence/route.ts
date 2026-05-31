// POST /api/intelligence
// Body: { match: MatchState }. Returns the structured Insight contract.
// Uses Groq when keyed; otherwise (or on any LLM/parse failure) returns a
// deterministic heuristic insight so the cards always populate.

import { NextResponse } from "next/server";
import { llm, parseJsonLoose, hasGroqKey } from "@/lib/llm";
import {
  INSIGHT_SYSTEM,
  insightUserPrompt,
  heuristicInsight,
  SAFE_INSIGHT,
} from "@/lib/insight";
import type { Insight, MatchState } from "@/lib/types";

export const dynamic = "force-dynamic";

// Merge LLM output over the heuristic so any missing key still has a value.
function coerce(partial: Partial<Insight> | null, base: Insight): Insight {
  if (!partial) return base;
  const winPercent = Number(partial.winPercent);
  return {
    winTeam: partial.winTeam || base.winTeam,
    winPercent: Number.isFinite(winPercent)
      ? Math.max(0, Math.min(100, Math.round(winPercent)))
      : base.winPercent,
    momentum: partial.momentum || base.momentum,
    keyInsight: partial.keyInsight || base.keyInsight,
    comparison: partial.comparison || base.comparison,
    milestone: partial.milestone || base.milestone,
    fantasyTip: partial.fantasyTip || base.fantasyTip,
  };
}

export async function POST(req: Request) {
  let match: MatchState | undefined;
  try {
    ({ match } = await req.json());
  } catch {
    return NextResponse.json(
      { source: "error", insight: SAFE_INSIGHT },
      { status: 400 },
    );
  }

  if (!match) {
    return NextResponse.json({ source: "error", insight: SAFE_INSIGHT });
  }

  const base = heuristicInsight(match);

  if (!hasGroqKey()) {
    return NextResponse.json({ source: "heuristic", insight: base });
  }

  try {
    const raw = await llm(INSIGHT_SYSTEM, insightUserPrompt(match), true);
    const parsed = parseJsonLoose<Partial<Insight>>(raw);
    return NextResponse.json({ source: "llm", insight: coerce(parsed, base) });
  } catch (err) {
    console.warn("[/api/intelligence] LLM failed, using heuristic:", err);
    return NextResponse.json({ source: "heuristic", insight: base });
  }
}
