// POST /api/ask
// Body: { match: MatchState, question: string }. Returns a 2-4 sentence
// plain-English answer. Groq when keyed; a grounded heuristic answer otherwise.

import { NextResponse } from "next/server";
import { llm, hasGroqKey } from "@/lib/llm";
import { askSystemPrompt, askUserPrompt } from "@/lib/insight";
import type { MatchState } from "@/lib/types";

export const dynamic = "force-dynamic";

function heuristicAnswer(m: MatchState, q: string): string {
  const bat = [...m.batting].sort((a, b) => b.runs - a.runs)[0];
  const bowl = [...m.bowling].sort((a, b) => b.wickets - a.wickets)[0];
  const scoreLine = m.score
    .map((s) => `${s.inning} ${s.runs}/${s.wickets} (${s.overs})`)
    .join(", ");
  return `${m.name} at ${m.venue} — ${m.status}. ${
    scoreLine ? `Current state: ${scoreLine}. ` : ""
  }${bat ? `${bat.name} leads the bat with ${bat.runs} (${bat.balls}). ` : ""}${
    bowl ? `${bowl.name} is the pick of the bowlers (${bowl.wickets}/${bowl.runs}). ` : ""
  }(Add a GROQ_API_KEY for a fully conversational answer to "${q.slice(0, 80)}".)`;
}

export async function POST(req: Request) {
  let match: MatchState | undefined;
  let question = "";
  try {
    ({ match, question } = await req.json());
  } catch {
    return NextResponse.json({ answer: "Sorry, I couldn't read that question." }, { status: 400 });
  }

  if (!match || !question?.trim()) {
    return NextResponse.json({ answer: "Ask me anything about the selected match." });
  }

  if (!hasGroqKey()) {
    return NextResponse.json({ source: "heuristic", answer: heuristicAnswer(match, question) });
  }

  try {
    const answer = await llm(askSystemPrompt(), askUserPrompt(match, question), false);
    return NextResponse.json({ source: "llm", answer: answer.trim() });
  } catch (err) {
    console.warn("[/api/ask] LLM failed, using heuristic:", err);
    return NextResponse.json({ source: "heuristic", answer: heuristicAnswer(match, question) });
  }
}
