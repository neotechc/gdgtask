# CLAUDE.md — CricketIQ

Project context for Claude Code. Read fully before writing code. Build in the **priority order** (section 7) so the app is demoable even if time runs out.

> **What we're building:** CricketIQ — a web app that turns raw cricket data into plain-English "fan intelligence": win probability, momentum, player/team comparisons, milestone tracking, and fantasy picks. Built for a hackathon. **Optimize for a clean, working demo over feature breadth.**

---

## 1. Golden rules (non-negotiable)

1. **No live polling.** The Highlightly free tier is **100 requests/day**. Fetch once, cache, layer the LLM on top. Read `x-ratelimit-requests-remaining` from response headers.
2. **All keys server-side only.** Highlightly + Groq calls happen in Next.js Route Handlers. Keys live in `.env.local` (gitignored). Never expose a key to the browser — verify in the Network tab.
3. **Mock fallback is mandatory and built first.** If the API limit is hit, no match is live, or a fetch fails, the app falls back to bundled mock JSON so the demo never breaks.
4. **Win% / momentum are DERIVED** by the LLM reasoning over scorecard + Highlightly's free predictions — not a betting model. Frame honestly.

---

## 2. Stack layer

| Layer | Choice |
|---|---|
| Framework | Next.js 14+ (App Router), TypeScript |
| Styling | Tailwind CSS — dark sports-tech theme: bg `#0a0f1a`, accent green `#22c55e`, mono font for data/numbers |
| Charts | Recharts (win-probability / momentum line) |
| Data layer | Highlightly Cricket API (REST/JSON) |
| Intelligence layer | Groq API (OpenAI-compatible REST), model `llama-3.3-70b-versatile`, plain `fetch` (no SDK) |
| Cache | In-memory `Map` with TTL — no database |

### `.env.local` (create this; do NOT commit)
```
CRICKET_API_KEY=your_highlightly_key
GROQ_API_KEY=your_groq_key
```

---

## 3. Data layer — Highlightly Cricket API

- Base URL: `https://cricket.highlightly.net`
- **Mandatory headers on EVERY request** (missing them → 403 "Missing mandatory HTTP Headers"):
  ```
  x-rapidapi-key: ${CRICKET_API_KEY}
  x-rapidapi-host: cricket-highlights-api.p.rapidapi.com
  ```
- The key and base URL must be from the same platform (we use Highlightly direct).
- Free-tier coverage maps onto our deliverables: matches/fixtures, live scores, **scorecards**, **player stats**, **predictions**, odds, highlights.

| Need | Resource |
|---|---|
| Matches for a date (live/recent/fixtures) | matches endpoint (`?date=YYYY-MM-DD`) |
| Match detail + scorecard | match-by-id / scorecard endpoint |
| Player stats (comparisons) | players endpoint |
| Win-probability seed | predictions endpoint |

> After signup, confirm exact endpoint paths + response shapes in the Highlightly cricket docs, then put all calls in `lib/highlightly.ts`. Treat every field as possibly-missing and normalize defensively. Each call costs 1 of 100 daily requests — cache everything.

**Backup provider (if Highlightly fails):** RapidAPI "Cricket Live Scores" — 2,500 free req/day. Same architecture; only `lib/highlightly.ts` + headers change.

---

## 4. Intelligence layer — Groq

`lib/llm.ts` — single helper, server-side only:

```ts
export async function llm(system: string, user: string, json = false) {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      ...(json && { response_format: { type: "json_object" } }),
    }),
  });
  const data = await res.json();
  return data.choices[0].message.content as string;
}
```

Read the result from `data.choices[0].message.content`. For structured output use `json = true` and keep the word "json" in the prompt.

---

## 5. Architecture

```
Browser (UI)  ──►  Next.js Route Handlers  ──►  Highlightly API   (cached)
                          │
                          └──────────────────►  Groq API  (intelligence layer)
```

**Route handlers**
- `GET /api/matches` → cached matches for a date (TTL 5 min). Mock fallback.
- `GET /api/match/[id]` → cached match detail + scorecard (+ predictions if available). Mock fallback.
- `POST /api/intelligence` → takes normalized `MatchState`, calls `llm(..., true)`, returns structured insight JSON.
- `POST /api/ask` → takes `MatchState` + free-text question, returns 2–4 sentence plain-English answer.

**`lib/cache.ts`** — module-level `Map<string,{data,expires}>`, checked before any Highlightly fetch. Keeps you under 100/day.

**`lib/normalize.ts`** — map Highlightly's shape into one internal type the UI + LLM share:
```ts
type MatchState = {
  id: string; name: string; venue: string; status: string;
  teams: string[];
  score: { inning: string; runs: number; wickets: number; overs: number }[];
  target?: number; requiredRunRate?: number;
  batting: { name: string; runs: number; balls: number }[];
  bowling: { name: string; overs: number; runs: number; wickets: number }[];
};
```

**`lib/mock.ts`** — one realistic finished/in-play match in `MatchState` shape for fallback + offline demo.

### `/api/intelligence` output contract
```json
{
  "winTeam": "string",
  "winPercent": 0,
  "momentum": "one sentence: who has momentum and why",
  "keyInsight": "the single most important read, 1-2 sentences",
  "comparison": "a context-adjusted player/matchup comparison relevant now",
  "milestone": "nearest meaningful milestone in reach and how close",
  "fantasyTip": "one actionable captaincy/value pick with a reason"
}
```
Parse defensively: strip ```` ```json ```` fences, `JSON.parse` in try/catch, fall back to a safe default object.

---

## 6. UI / screens (single-page dashboard, dark theme)

1. **Header** — `CRICKETIQ`, tagline "Cricket data → fan intelligence."
2. **Match selector** — cards/dropdown from `/api/matches`. Selecting one loads `/api/match/[id]` then `/api/intelligence`.
3. **Win Probability + Momentum** — big % number, animated bar, Recharts line across the innings (seed from scorecard milestones; not per-ball).
4. **Insight cards** — Key Read · Matchup · Milestone · Fantasy Edge (map to JSON keys).
5. **Player comparison** — pick two players, LLM gives a context-adjusted verdict (not raw averages).
6. **Ask CricketIQ** — free-text box → `/api/ask`, answer with green left-border quote style.
7. Footer: "Powered by Groq · GDG Hackathon."

Loading skeletons everywhere, never a blank screen. Animate the win-prob bar; stagger card reveals on load.

---

## 7. Build priority order (ship even if time runs out)

1. Scaffold Next.js + Tailwind + env + dark shell. *(looks real)*
2. `lib/mock.ts` + `lib/normalize.ts` + `/api/matches` + `/api/match/[id]` with mock fallback. *(demo works with zero live data)*
3. `lib/llm.ts` + `/api/intelligence` + insight cards + win-prob bar. *(the wow)*
4. `/api/ask` conversational box. *(judge interaction)*
5. Wire real Highlightly behind the cache; swap mock for live where available. *(real-data story)*
6. Momentum Recharts line + milestone tracker. *(polish)*
7. Player comparison module. *(stretch)*

---

## 8. Run & test locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

- With **no keys**, the app must render a full demo from mock data.
- With keys in `.env.local`, selecting a match pulls live Highlightly data and Groq-generated insight.
- Restart `npm run dev` after editing `.env.local`.

### Acceptance criteria
- [ ] `npm run dev` runs; full demo visible with no keys (mock fallback).
- [ ] Selecting a match shows win%, momentum, key read, comparison, milestone, fantasy tip — all LLM-generated.
- [ ] "Ask CricketIQ" answers a free-typed question contextually.
- [ ] With keys set, real current match loads and stays under the 100-request budget (cache works).
- [ ] No API key visible in the browser Network tab.
- [ ] Polished on a projector: dark theme, readable, no console errors.
