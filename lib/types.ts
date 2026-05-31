// Shared internal types — the single shape the UI + LLM both read.

export type Inning = {
  inning: string;
  runs: number;
  wickets: number;
  overs: number;
};

export type Batter = {
  name: string;
  runs: number;
  balls: number;
};

export type Bowler = {
  name: string;
  overs: number;
  runs: number;
  wickets: number;
};

export type MatchState = {
  id: string;
  name: string;
  venue: string;
  status: string;
  teams: string[];
  score: Inning[];
  target?: number;
  requiredRunRate?: number;
  batting: Batter[];
  bowling: Bowler[];
};

// Lightweight card shown in the match selector list.
export type MatchSummary = {
  id: string;
  name: string;
  venue: string;
  status: string;
  teams: string[];
  // short score line e.g. "182/4 (18.2)"
  scoreLine?: string;
};

// /api/intelligence output contract.
export type Insight = {
  winTeam: string;
  winPercent: number;
  momentum: string;
  keyInsight: string;
  comparison: string;
  milestone: string;
  fantasyTip: string;
};
