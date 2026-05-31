// Map Highlightly's real Cricket API shape into our internal MatchState /
// MatchSummary. Confirmed shapes (free tier):
//
//   match = {
//     id, format, startTime, league:{name}, country:{name},
//     homeTeam:{name,abbreviation}, awayTeam:{name,abbreviation},
//     venue:{name,city,country},                       // often null on free tier
//     state:{ description, report,
//             teams:{ home:{info,score}, away:{info,score} } },
//     bestBatsmen:[{team,players:[{name,statistics:{runs,...}}]}],   // season form
//     bestBowlers:[{team,players:[{name,statistics:{wickets,...}}]}], // season form
//   }
//
//   score = "45/5"            (runs/wickets string; "180" => all-out style)
//   info  = "7/7 ov, T:43"    (overs + optional target "T:n")
//
// The detail endpoint returns an ARRAY [ {match} ]; highlightly.ts unwraps it.
// Treat every field as possibly-missing and coerce defensively.

import type { MatchState, MatchSummary, Inning, Batter, Bowler } from "./types";

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : fallback;
};

const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" && v.length ? v : fallback;

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function teamName(t: any): string {
  return str(t?.name ?? t?.abbreviation);
}

// "45/5" -> {runs:45, wickets:5}; "180" -> {runs:180, wickets:10? } we keep 0.
function parseScore(score: unknown): { runs: number; wickets: number } | null {
  const s = str(score);
  if (!s) return null;
  const m = s.match(/(\d+)\s*\/\s*(\d+)/);
  if (m) return { runs: num(m[1]), wickets: num(m[2]) };
  const only = s.match(/(\d+)/);
  if (only) return { runs: num(only[1]), wickets: 0 };
  return null;
}

// "7/7 ov, T:43" -> {overs, target}; "19.4 ov" -> {overs}
function parseInfo(info: unknown): { overs: number; target?: number } {
  const s = str(info);
  const out: { overs: number; target?: number } = { overs: 0 };
  const ov = s.match(/([\d.]+)\s*ov/i);
  if (ov) out.overs = num(ov[1]);
  const t = s.match(/T:\s*(\d+)/i);
  if (t) out.target = num(t[1]);
  return out;
}

function buildStatus(raw: any): string {
  const desc = str(raw?.state?.description);
  const report = str(raw?.state?.report);
  if (desc && report && report !== desc) return `${desc} — ${report}`;
  return desc || report || str(raw?.format, "Match");
}

function buildVenue(raw: any): string {
  const v = raw?.venue ?? {};
  const parts = [str(v?.name), str(v?.city), str(v?.country)].filter(Boolean);
  if (parts.length) return Array.from(new Set(parts)).join(", ");
  return str(raw?.league?.name ?? raw?.country?.name, "Venue TBC");
}

function buildInnings(raw: any): { innings: Inning[]; target?: number } {
  const teams = raw?.state?.teams ?? {};
  const sides: Array<["home" | "away", any]> = [
    ["home", raw?.homeTeam],
    ["away", raw?.awayTeam],
  ];
  const innings: Inning[] = [];
  let target: number | undefined;
  for (const [side, teamMeta] of sides) {
    const sc = teams?.[side];
    const parsed = parseScore(sc?.score);
    const info = parseInfo(sc?.info);
    if (info.target) target = info.target;
    if (parsed) {
      innings.push({
        inning: teamName(teamMeta) || side,
        runs: parsed.runs,
        wickets: parsed.wickets,
        overs: info.overs,
      });
    }
  }
  return { innings, target };
}

// bestBatsmen/bestBowlers are season-form leaders grouped by team. We surface the
// top names so the LLM (and comparison/fantasy cards) have concrete, real players.
function buildBatting(raw: any): Batter[] {
  const groups = arr(raw?.bestBatsmen);
  const out: Batter[] = [];
  for (const g of groups) {
    for (const p of arr(g?.players).slice(0, 2)) {
      const name = str(p?.name);
      if (!name) continue;
      const stat = p?.statistics ?? {};
      out.push({ name, runs: num(stat?.runs), balls: num(stat?.innings) });
    }
  }
  return out.slice(0, 4);
}

function buildBowling(raw: any): Bowler[] {
  const groups = arr(raw?.bestBowlers);
  const out: Bowler[] = [];
  for (const g of groups) {
    for (const p of arr(g?.players).slice(0, 2)) {
      const name = str(p?.name);
      if (!name) continue;
      const stat = p?.statistics ?? {};
      out.push({
        name,
        overs: Math.round(num(stat?.balls) / 6),
        runs: num(stat?.concededRuns),
        wickets: num(stat?.wickets),
      });
    }
  }
  return out.slice(0, 4);
}

export function normalizeMatch(raw: any): MatchState {
  const teams = [teamName(raw?.homeTeam), teamName(raw?.awayTeam)].filter(Boolean);
  const { innings, target } = buildInnings(raw);
  return {
    id: str(raw?.id ?? raw?.matchId, "unknown"),
    name: teams.join(" vs ") || str(raw?.league?.name, "Match"),
    venue: buildVenue(raw),
    status: buildStatus(raw),
    teams,
    score: innings,
    target,
    requiredRunRate: undefined,
    batting: buildBatting(raw),
    bowling: buildBowling(raw),
  };
}

export function normalizeSummary(raw: any): MatchSummary {
  const teams = [teamName(raw?.homeTeam), teamName(raw?.awayTeam)].filter(Boolean);
  const { innings } = buildInnings(raw);
  const scoreLine = innings.length
    ? innings.map((i) => `${i.runs}/${i.wickets}${i.overs ? ` (${i.overs})` : ""}`).join(" · ")
    : undefined;
  return {
    id: str(raw?.id ?? raw?.matchId, "unknown"),
    name: teams.join(" vs ") || str(raw?.league?.name, "Match"),
    venue: buildVenue(raw),
    status: buildStatus(raw),
    teams,
    scoreLine,
  };
}

export function normalizeMatches(raw: any): MatchSummary[] {
  const list = arr(raw?.data ?? raw?.matches ?? raw?.results ?? raw);
  return list.map(normalizeSummary).filter((m) => m.teams.length > 0);
}
