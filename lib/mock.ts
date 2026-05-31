// Bundled mock data — the demo's safety net. Renders a full experience with
// zero live data, zero API keys. Two realistic matches: one in-play chase,
// one finished, plus a fixture.

import type { MatchState, MatchSummary } from "./types";

export const MOCK_MATCHES: MatchSummary[] = [
  {
    id: "mock-ind-aus",
    name: "India vs Australia",
    venue: "Wankhede Stadium, Mumbai",
    status: "Live — India need 41 off 30",
    teams: ["India", "Australia"],
    scoreLine: "IND 178/4 (15.0) · AUS 218/6",
  },
  {
    id: "mock-eng-sa",
    name: "England vs South Africa",
    venue: "Lord's, London",
    status: "Completed — South Africa won by 5 wickets",
    teams: ["England", "South Africa"],
    scoreLine: "SA 246/5 (48.2) · ENG 244/9",
  },
  {
    id: "mock-pak-nz",
    name: "Pakistan vs New Zealand",
    venue: "Gaddafi Stadium, Lahore",
    status: "Upcoming — starts 19:00 local",
    teams: ["Pakistan", "New Zealand"],
    scoreLine: undefined,
  },
];

const MATCH_DETAILS: Record<string, MatchState> = {
  "mock-ind-aus": {
    id: "mock-ind-aus",
    name: "India vs Australia",
    venue: "Wankhede Stadium, Mumbai",
    status: "Live — India need 41 off 30 balls",
    teams: ["India", "Australia"],
    score: [
      { inning: "Australia", runs: 218, wickets: 6, overs: 20 },
      { inning: "India", runs: 178, wickets: 4, overs: 15 },
    ],
    target: 219,
    requiredRunRate: 8.2,
    batting: [
      { name: "Virat Kohli", runs: 71, balls: 44 },
      { name: "Suryakumar Yadav", runs: 38, balls: 19 },
      { name: "Rohit Sharma", runs: 29, balls: 21 },
      { name: "Shubman Gill", runs: 22, balls: 18 },
    ],
    bowling: [
      { name: "Mitchell Starc", overs: 3, runs: 31, wickets: 2 },
      { name: "Pat Cummins", overs: 3, runs: 28, wickets: 1 },
      { name: "Adam Zampa", overs: 3, runs: 34, wickets: 1 },
      { name: "Josh Hazlewood", overs: 3, runs: 41, wickets: 0 },
    ],
  },
  "mock-eng-sa": {
    id: "mock-eng-sa",
    name: "England vs South Africa",
    venue: "Lord's, London",
    status: "Completed — South Africa won by 5 wickets",
    teams: ["England", "South Africa"],
    score: [
      { inning: "England", runs: 244, wickets: 9, overs: 50 },
      { inning: "South Africa", runs: 246, wickets: 5, overs: 48.2 },
    ],
    target: 245,
    requiredRunRate: 0,
    batting: [
      { name: "Aiden Markram", runs: 88, balls: 96 },
      { name: "Heinrich Klaasen", runs: 64, balls: 51 },
      { name: "Temba Bavuma", runs: 41, balls: 58 },
      { name: "David Miller", runs: 24, balls: 19 },
    ],
    bowling: [
      { name: "Jofra Archer", overs: 10, runs: 48, wickets: 2 },
      { name: "Adil Rashid", overs: 10, runs: 52, wickets: 2 },
      { name: "Chris Woakes", overs: 9, runs: 55, wickets: 1 },
      { name: "Mark Wood", overs: 9.2, runs: 61, wickets: 0 },
    ],
  },
  "mock-pak-nz": {
    id: "mock-pak-nz",
    name: "Pakistan vs New Zealand",
    venue: "Gaddafi Stadium, Lahore",
    status: "Upcoming — starts 19:00 local",
    teams: ["Pakistan", "New Zealand"],
    score: [],
    batting: [],
    bowling: [],
  },
};

export function mockMatches(): MatchSummary[] {
  return MOCK_MATCHES;
}

export function mockMatch(id: string): MatchState {
  return MATCH_DETAILS[id] ?? MATCH_DETAILS["mock-ind-aus"];
}
