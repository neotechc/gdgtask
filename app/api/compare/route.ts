// POST /api/compare
// Body: { match: MatchState, playerA: string, playerB: string }.
// Returns a 2-4 sentence context-adjusted verdict. Groq when keyed; a grounded
// heuristic otherwise — so the comparison card always answers.

import { NextResponse } from "next/server";
import { llm, hasGroqKey } from "@/lib/llm";
import {
  compareSystemPrompt,
  compareUserPrompt,
  heuristicCompare,
} from "@/lib/insight";
import type { MatchState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let match: MatchState | undefined;
  let playerA = "";
  let playerB = "";
  try {
    ({ match, playerA, playerB } = await req.json());
  } catch {
    return NextResponse.json({ verdict: "Couldn't read the comparison." }, { status: 400 });
  }

  if (!match || !playerA?.trim() || !playerB?.trim()) {
    return NextResponse.json({ verdict: "Pick two players to compare." });
  }
  if (playerA === playerB) {
    return NextResponse.json({ verdict: "Pick two different players." });
  }

  if (!hasGroqKey()) {
    return NextResponse.json({
      source: "heuristic",
      verdict: heuristicCompare(match, playerA, playerB),
    });
  }

  try {
    const verdict = await llm(
      compareSystemPrompt(),
      compareUserPrompt(match, playerA, playerB),
      false,
    );
    return NextResponse.json({ source: "llm", verdict: verdict.trim() });
  } catch (err) {
    console.warn("[/api/compare] LLM failed, using heuristic:", err);
    return NextResponse.json({
      source: "heuristic",
      verdict: heuristicCompare(match, playerA, playerB),
    });
  }
}
