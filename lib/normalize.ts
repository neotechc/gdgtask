// Map Highlightly's (possibly-messy, possibly-missing) shape into our internal
// MatchState / MatchSummary. Treat every field as optional and coerce defensively.
// The exact Highlightly response shape is confirmed at signup (step 5); these
// normalizers tolerate several plausible field names so live wiring is low-risk.

import type { MatchState, MatchSummary, Inning, Batter, Bowler } from "./types";

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : fallback;
};

const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" && v.length ? v : fallback;

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

// Pull a team-name list from whatever shape Highlightly returns.
function readTeams(raw: any): string[] {
  if (Array.isArray(raw?.teams)) {
    return raw.teams.map((t: any) => str(t?.name ?? t)).filter(Boolean);
  }
  const home = str(raw?.homeTeam?.name ?? raw?.home?.name ?? raw?.localTeam?.name);
  const away = str(raw?.awayTeam?.name ?? raw?.away?.name ?? raw?.visitorTeam?.name);
  return [home, away].filter(Boolean);
}

function readInnings(raw: any): Inning[] {
  const src = arr(raw?.innings ?? raw?.scores ?? raw?.score);
  return src.map((s: any) => ({
    inning: str(s?.inning ?? s?.team ?? s?.name, "Innings"),
    runs: num(s?.runs ?? s?.r ?? s?.total),
    wickets: num(s?.wickets ?? s?.w ?? s?.wkts),
    overs: num(s?.overs ?? s?.o),
  }));
}

function readBatting(raw: any): Batter[] {
  const src = arr(raw?.batting ?? raw?.batsmen ?? raw?.batting_scorecard);
  return src
    .map((b: any) => ({
      name: str(b?.name ?? b?.player ?? b?.batsman),
      runs: num(b?.runs ?? b?.r),
      balls: num(b?.balls ?? b?.b),
    }))
    .filter((b) => b.name);
}

function readBowling(raw: any): Bowler[] {
  const src = arr(raw?.bowling ?? raw?.bowlers ?? raw?.bowling_scorecard);
  return src
    .map((b: any) => ({
      name: str(b?.name ?? b?.player ?? b?.bowler),
      overs: num(b?.overs ?? b?.o),
      runs: num(b?.runs ?? b?.r),
      wickets: num(b?.wickets ?? b?.w),
    }))
    .filter((b) => b.name);
}

export function normalizeMatch(raw: any): MatchState {
  const teams = readTeams(raw);
  return {
    id: str(raw?.id ?? raw?.matchId ?? raw?.fixtureId, "unknown"),
    name: str(raw?.name ?? raw?.title, teams.join(" vs ")),
    venue: str(raw?.venue?.name ?? raw?.venue ?? raw?.ground, "Venue TBC"),
    status: str(raw?.status ?? raw?.state ?? raw?.matchStatus, "Status unknown"),
    teams,
    score: readInnings(raw),
    target: raw?.target != null ? num(raw.target) : undefined,
    requiredRunRate:
      raw?.requiredRunRate != null ? num(raw.requiredRunRate) : undefined,
    batting: readBatting(raw),
    bowling: readBowling(raw),
  };
}

export function normalizeSummary(raw: any): MatchSummary {
  const teams = readTeams(raw);
  const innings = readInnings(raw);
  const scoreLine = innings.length
    ? innings
        .map((i) => `${i.runs}/${i.wickets} (${i.overs})`)
        .join(" · ")
    : undefined;
  return {
    id: str(raw?.id ?? raw?.matchId ?? raw?.fixtureId, "unknown"),
    name: str(raw?.name ?? raw?.title, teams.join(" vs ")),
    venue: str(raw?.venue?.name ?? raw?.venue ?? raw?.ground, "Venue TBC"),
    status: str(raw?.status ?? raw?.state ?? raw?.matchStatus, "Status unknown"),
    teams,
    scoreLine,
  };
}

export function normalizeMatches(raw: any): MatchSummary[] {
  const list = arr(raw?.data ?? raw?.matches ?? raw?.results ?? raw);
  return list.map(normalizeSummary).filter((m) => m.teams.length > 0);
}
