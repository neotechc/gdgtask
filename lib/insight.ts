// Insight prompts + a deterministic heuristic fallback. The fallback keeps the
// demo's "wow" cards populated even with no Groq key (or on an LLM error), so
// the dashboard never shows a blank intelligence panel.

import type { Insight, MatchState } from "./types";

export const INSIGHT_SYSTEM = `You are CricketIQ, a sharp, honest cricket analyst.
You turn raw scorecard data into plain-English fan intelligence.
Win probability and momentum are your DERIVED reasoning over the scorecard and any
predictions provided — NOT a betting model. Be confident but grounded in the numbers.
Always respond as a single JSON object, no prose outside it.`;

// Data-provenance note. The free data tier has NO ball-by-ball feed; the player
// batting/bowling figures may be recent tournament form rather than this single
// innings. The innings SCORE, OVERS, TARGET and STATUS are the definitive live
// state — anchor win%/momentum on those, and never present a season aggregate as
// a this-innings number.
const DATA_NOTE = `Note on data: this is aggregate scorecard data, not ball-by-ball.
The "score", "overs", "target" and "status" fields are the definitive live state — base
win% and momentum on them. Player "batting"/"bowling" figures may reflect recent tournament
form rather than this single innings, so do NOT describe them as this-innings scores; use them
only as a read on player quality/form.`;

export function insightUserPrompt(m: MatchState): string {
  return `${DATA_NOTE}

Analyze this match state and return JSON with exactly these keys:
winTeam (string), winPercent (number 0-100), momentum (one sentence),
keyInsight (1-2 sentences), comparison (a context-adjusted player/matchup read relevant now),
milestone (nearest meaningful milestone in reach and how close),
fantasyTip (one actionable captaincy/value pick with a reason).

Match state:
${JSON.stringify(m, null, 2)}

Return ONLY the json object.`;
}

export function askSystemPrompt(): string {
  return `You are CricketIQ, a knowledgeable, friendly cricket analyst.
Answer the user's question about the given match in 2-4 plain-English sentences.
Ground every claim in the provided scorecard. Be specific with names and numbers.
No markdown, no bullet points — just a tight, confident answer.`;
}

export function askUserPrompt(m: MatchState, question: string): string {
  return `${DATA_NOTE}

Match state:
${JSON.stringify(m, null, 2)}

Fan's question: ${question}`;
}

// ---- Player comparison (step 7) --------------------------------------------

export function compareSystemPrompt(): string {
  return `You are CricketIQ, a sharp cricket analyst. Compare two players in the
CONTEXT of the given match — match situation, role, and form — NOT just raw averages.
Give a clear verdict on who matters more right now and why, in 2-4 plain-English
sentences. Be specific with names and numbers. No markdown, no bullet points.
Remember: figures may be tournament form, not this-innings scores.`;
}

export function compareUserPrompt(
  m: MatchState,
  a: string,
  b: string,
): string {
  return `${DATA_NOTE}

Match state:
${JSON.stringify(m, null, 2)}

Compare these two players in this match context: "${a}" vs "${b}".
Who has the bigger influence on the outcome right now, and why?`;
}

export function heuristicCompare(m: MatchState, a: string, b: string): string {
  const find = (name: string) => {
    const bat = m.batting.find((x) => x.name === name);
    const bowl = m.bowling.find((x) => x.name === name);
    return { bat, bowl };
  };
  const pa = find(a);
  const pb = find(b);
  const line = (name: string, p: ReturnType<typeof find>) =>
    p.bat
      ? `${name} (${p.bat.runs} runs${p.bat.balls ? `, ${p.bat.balls} inns/balls` : ""})`
      : p.bowl
        ? `${name} (${p.bowl.wickets} wkts, ${p.bowl.runs} runs)`
        : name;
  const aScore = (pa.bat?.runs ?? 0) + (pa.bowl?.wickets ?? 0) * 20;
  const bScore = (pb.bat?.runs ?? 0) + (pb.bowl?.wickets ?? 0) * 20;
  const edge = aScore >= bScore ? a : b;
  return `${line(a, pa)} vs ${line(b, pb)}. On the figures available, ${edge} looks the more influential right now in this ${m.status.toLowerCase()} situation. (Add a GROQ_API_KEY for a fuller, context-adjusted verdict.)`;
}

// ---- Heuristic fallback (no LLM) -------------------------------------------

const topScorer = (m: MatchState) =>
  [...m.batting].sort((a, b) => b.runs - a.runs)[0];

const topBowler = (m: MatchState) =>
  [...m.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

export function heuristicInsight(m: MatchState): Insight {
  const finished = /complete|won|result/i.test(m.status);
  const upcoming = m.score.length === 0;
  const bat = topScorer(m);
  const bowl = topBowler(m);

  if (upcoming) {
    return {
      winTeam: m.teams[0] ?? "TBC",
      winPercent: 50,
      momentum: "Match hasn't started — it's evenly poised on paper.",
      keyInsight: `${m.teams.join(" and ")} meet at ${m.venue}. Toss and conditions will set the early tone.`,
      comparison: `Watch the new-ball battle — early wickets here usually decide the platform.`,
      milestone: "First powerplay will signal who controls the tempo.",
      fantasyTip: `Captain a top-order anchor from ${m.teams[0]} for floor + ceiling.`,
    };
  }

  // Win% heuristic from the chase, if any.
  let winTeam = m.teams[0] ?? "Team A";
  let winPercent = 50;
  if (finished) {
    const won = m.status.match(/([A-Za-z ]+?)\s+won/);
    winTeam = won ? won[1].trim() : winTeam;
    winPercent = 100;
  } else if (m.target && m.score.length >= 2) {
    const chasing = m.score[1];
    const need = m.target - chasing.runs;
    const ballsLeft = Math.max(1, Math.round((20 - chasing.overs) * 6));
    const rrr = (need / ballsLeft) * 6;
    // Lower required rate + wickets in hand => higher chase chance.
    const wktsLeft = 10 - chasing.wickets;
    let p = 50 + (8 - rrr) * 6 + (wktsLeft - 5) * 4;
    p = Math.max(8, Math.min(92, Math.round(p)));
    winPercent = p;
    winTeam = chasing.inning;
  }

  return {
    winTeam,
    winPercent,
    momentum: bat
      ? `${bat.name} (${bat.runs} off ${bat.balls}) is dictating tempo and tilting momentum.`
      : `Bowlers are squeezing — momentum is with the fielding side.`,
    keyInsight: finished
      ? `${winTeam} closed it out — ${bat ? `${bat.name}'s ${bat.runs} was the difference.` : "a complete team effort."}`
      : `${m.target ? `Chase of ${m.target}; ` : ""}${bat ? `${bat.name} at the crease is the man to remove.` : "set batters are the key wicket."}`,
    comparison: bat && bowl
      ? `${bat.name}'s strike play vs ${bowl.name} (${bowl.wickets}/${bowl.runs}) is the matchup that decides this passage.`
      : `Top order vs the frontline seamers is the contest to watch.`,
    milestone: bat
      ? bat.runs >= 50
        ? `${bat.name} is ${100 - bat.runs} from a hundred.`
        : `${bat.name} is ${50 - bat.runs} from a half-century.`
      : "Next partnership milestone is the fifty stand.",
    fantasyTip: bat
      ? `Captain ${bat.name} — in rhythm at ${bat.balls ? Math.round((bat.runs / bat.balls) * 100) : 0} SR.`
      : `Back ${bowl?.name ?? "the lead bowler"} for wicket points.`,
  };
}

export const SAFE_INSIGHT: Insight = {
  winTeam: "—",
  winPercent: 50,
  momentum: "Momentum is balanced.",
  keyInsight: "Match data is loading.",
  comparison: "Comparison unavailable.",
  milestone: "No milestone in immediate reach.",
  fantasyTip: "Back an in-form top-order batter.",
};
