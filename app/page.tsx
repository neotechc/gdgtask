"use client";

import { useEffect, useRef, useState } from "react";
import MomentumChart from "@/components/MomentumChart";
import type { Insight, MatchState, MatchSummary } from "@/lib/types";

export default function Page() {
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [source, setSource] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [match, setMatch] = useState<MatchState | null>(null);
  const [insight, setInsight] = useState<Insight | null>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [loadingInsight, setLoadingInsight] = useState(false);

  // Load match list on mount; auto-select the first match.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/matches");
        const data = await res.json();
        setMatches(data.matches ?? []);
        setSource(data.source ?? "");
        const first = data.matches?.[0]?.id;
        if (first) setSelectedId(first);
      } catch {
        setMatches([]);
      }
    })();
  }, []);

  // Load detail + intelligence whenever the selection changes.
  useEffect(() => {
    if (!selectedId) return;
    let alive = true;
    (async () => {
      setLoadingMatch(true);
      setLoadingInsight(true);
      setMatch(null);
      setInsight(null);
      try {
        const mRes = await fetch(`/api/match/${selectedId}`);
        const mData = await mRes.json();
        if (!alive) return;
        const ms: MatchState = mData.match;
        setMatch(ms);
        setLoadingMatch(false);

        const iRes = await fetch("/api/intelligence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ match: ms }),
        });
        const iData = await iRes.json();
        if (!alive) return;
        setInsight(iData.insight);
      } catch {
        setLoadingMatch(false);
      } finally {
        if (alive) setLoadingInsight(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [selectedId]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Header source={source} />

      <section className="mt-8">
        <SectionLabel>Select a match</SectionLabel>
        <MatchSelector
          matches={matches}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <WinProbability
            match={match}
            insight={insight}
            loading={loadingMatch || loadingInsight}
          />
        </div>
        <div className="lg:col-span-3">
          <InsightCards insight={insight} loading={loadingInsight} />
        </div>
      </section>

      {match && <ScorecardStrip match={match} />}

      {match && <MilestoneTracker match={match} />}

      {match && (
        <section className="mt-8">
          <SectionLabel>Player comparison</SectionLabel>
          <PlayerComparison match={match} />
        </section>
      )}

      <section className="mt-8">
        <SectionLabel>Ask CricketIQ</SectionLabel>
        <AskBox match={match} />
      </section>

      <Footer />
    </main>
  );
}

/* ----------------------------------------------------------------------- */

function Header({ source }: { source: string }) {
  return (
    <header className="flex flex-col gap-2 border-b border-edge pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">
          CRICKET<span className="text-accent">IQ</span>
        </h1>
        <p className="mt-1 text-sm text-muted">
          Cricket data → fan intelligence.
        </p>
      </div>
      <SourceBadge source={source} />
    </header>
  );
}

function SourceBadge({ source }: { source: string }) {
  if (!source) return null;
  const live = source === "live";
  return (
    <span
      className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1 font-mono text-xs ${
        live
          ? "border-accent/40 bg-accent/10 text-accent"
          : "border-edge bg-panel text-muted"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${live ? "bg-accent" : "bg-muted"} ${
          live ? "animate-pulse" : ""
        }`}
      />
      {live ? "Live data" : "Demo data (mock)"}
    </span>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-muted">
      {children}
    </h2>
  );
}

/* ---- Match selector ---------------------------------------------------- */

function MatchSelector({
  matches,
  selectedId,
  onSelect,
}: {
  matches: MatchSummary[] | null;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  if (!matches) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-24 rounded-xl" />
        ))}
      </div>
    );
  }
  if (!matches.length) {
    return <p className="text-sm text-muted">No matches available.</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {matches.map((m, i) => {
        const active = m.id === selectedId;
        return (
          <button
            key={m.id}
            onClick={() => onSelect(m.id)}
            style={{ animationDelay: `${i * 70}ms` }}
            className={`animate-fade-up rounded-xl border p-4 text-left transition-colors ${
              active
                ? "border-accent bg-accent/10"
                : "border-edge bg-panel hover:border-accent/50 hover:bg-panel2"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{m.name}</span>
              {active && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
              )}
            </div>
            <p className="mt-1 truncate text-xs text-muted">{m.venue}</p>
            {m.scoreLine && (
              <p className="mt-2 font-mono text-xs text-accent/90">
                {m.scoreLine}
              </p>
            )}
            <p className="mt-2 text-xs text-muted">{m.status}</p>
          </button>
        );
      })}
    </div>
  );
}

/* ---- Win probability + momentum --------------------------------------- */

function WinProbability({
  match,
  insight,
  loading,
}: {
  match: MatchState | null;
  insight: Insight | null;
  loading: boolean;
}) {
  const [animPct, setAnimPct] = useState(0);

  useEffect(() => {
    if (insight) {
      const target = insight.winPercent;
      setAnimPct(0);
      const t = setTimeout(() => setAnimPct(target), 80);
      return () => clearTimeout(t);
    }
  }, [insight]);

  return (
    <div className="rounded-2xl border border-edge bg-panel p-5">
      <SectionLabel>Win probability</SectionLabel>
      {loading || !insight || !match ? (
        <div className="space-y-4">
          <div className="skeleton h-12 w-40 rounded-lg" />
          <div className="skeleton h-3 w-full rounded-full" />
          <div className="skeleton h-40 w-full rounded-lg" />
        </div>
      ) : (
        <>
          <div className="flex items-end justify-between">
            <div>
              <div className="font-mono text-5xl font-bold text-accent">
                {insight.winPercent}
                <span className="text-2xl">%</span>
              </div>
              <p className="mt-1 text-sm text-muted">
                <span className="text-foreground font-semibold text-white">
                  {insight.winTeam}
                </span>{" "}
                to win
              </p>
            </div>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-panel2">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accentDim to-accent transition-[width] duration-[1200ms] ease-out"
              style={{ width: `${animPct}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
            <span>{match.teams[0]}</span>
            <span>{match.teams[1]}</span>
          </div>

          <div className="mt-5">
            <SectionLabel>Momentum across innings</SectionLabel>
            <MomentumChart
              match={match}
              winPercent={insight.winPercent}
              team={insight.winTeam}
            />
          </div>
        </>
      )}
    </div>
  );
}

/* ---- Insight cards ----------------------------------------------------- */

function InsightCards({
  insight,
  loading,
}: {
  insight: Insight | null;
  loading: boolean;
}) {
  const cards = [
    { label: "Key read", icon: "◎", value: insight?.keyInsight },
    { label: "Momentum", icon: "⟂", value: insight?.momentum },
    { label: "Matchup", icon: "⚔", value: insight?.comparison },
    { label: "Milestone", icon: "★", value: insight?.milestone },
    { label: "Fantasy edge", icon: "✦", value: insight?.fantasyTip },
  ];

  if (loading || !insight) {
    return (
      <div className="grid h-full gap-3 sm:grid-cols-2">
        {cards.map((_, i) => (
          <div key={i} className="skeleton h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map((c, i) => (
        <div
          key={c.label}
          style={{ animationDelay: `${i * 80}ms` }}
          className="animate-fade-up rounded-xl border border-edge bg-panel p-4"
        >
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted">
            <span className="text-accent">{c.icon}</span>
            {c.label}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-white/90">
            {c.value}
          </p>
        </div>
      ))}
    </div>
  );
}

/* ---- Scorecard strip --------------------------------------------------- */

function ScorecardStrip({ match }: { match: MatchState }) {
  if (!match.score.length && !match.batting.length) return null;
  return (
    <section className="mt-6 rounded-2xl border border-edge bg-panel p-5">
      <SectionLabel>Scorecard · {match.venue}</SectionLabel>
      <div className="grid gap-5 md:grid-cols-3">
        <div>
          <p className="mb-2 text-xs uppercase tracking-wider text-muted">
            Score
          </p>
          {match.score.length ? (
            match.score.map((s) => (
              <p key={s.inning} className="font-mono text-sm">
                <span className="text-white">{s.inning}</span>{" "}
                <span className="text-accent">
                  {s.runs}/{s.wickets}
                </span>{" "}
                <span className="text-muted">({s.overs})</span>
              </p>
            ))
          ) : (
            <p className="text-sm text-muted">Not started.</p>
          )}
          {match.target ? (
            <p className="mt-2 font-mono text-xs text-muted">
              Target {match.target}
              {match.requiredRunRate ? ` · RRR ${match.requiredRunRate}` : ""}
            </p>
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-xs uppercase tracking-wider text-muted">
            Top batting
          </p>
          {match.batting.slice(0, 4).map((b) => (
            <p key={b.name} className="font-mono text-sm">
              <span className="text-white">{b.name}</span>{" "}
              <span className="text-accent">{b.runs}</span>
              <span className="text-muted"> ({b.balls})</span>
            </p>
          ))}
          {!match.batting.length && (
            <p className="text-sm text-muted">—</p>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs uppercase tracking-wider text-muted">
            Top bowling
          </p>
          {match.bowling.slice(0, 4).map((b) => (
            <p key={b.name} className="font-mono text-sm">
              <span className="text-white">{b.name}</span>{" "}
              <span className="text-accent">
                {b.wickets}/{b.runs}
              </span>
              <span className="text-muted"> ({b.overs})</span>
            </p>
          ))}
          {!match.bowling.length && (
            <p className="text-sm text-muted">—</p>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---- Ask CricketIQ ----------------------------------------------------- */

function AskBox({ match }: { match: MatchState | null }) {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = [
    "Who's winning and why?",
    "Should I captain the top scorer?",
    "What turns this match?",
  ];

  async function ask(question: string) {
    if (!question.trim() || !match) return;
    setLoading(true);
    setAnswer("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ match, question }),
      });
      const data = await res.json();
      setAnswer(data.answer ?? "No answer.");
    } catch {
      setAnswer("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-edge bg-panel p-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex gap-2"
      >
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={
            match ? "Ask anything about this match…" : "Select a match first…"
          }
          disabled={!match}
          className="flex-1 rounded-lg border border-edge bg-base px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!match || loading || !q.trim()}
          className="rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-base transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => {
              setQ(s);
              ask(s);
            }}
            disabled={!match}
            className="rounded-full border border-edge bg-panel2 px-3 py-1 text-xs text-muted transition-colors hover:border-accent/50 hover:text-white disabled:opacity-40"
          >
            {s}
          </button>
        ))}
      </div>

      {(loading || answer) && (
        <div className="mt-4 border-l-2 border-accent bg-panel2/60 px-4 py-3">
          {loading ? (
            <div className="space-y-2">
              <div className="skeleton h-3 w-3/4 rounded" />
              <div className="skeleton h-3 w-2/3 rounded" />
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-white/90">{answer}</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---- Milestone tracker (step 6) --------------------------------------- */

function MilestoneTracker({ match }: { match: MatchState }) {
  // Deterministic milestones in reach, derived from the scorecard (NOT per-ball).
  const items: { who: string; text: string; pct: number }[] = [];

  for (const b of match.batting.slice(0, 3)) {
    if (b.runs <= 0) continue;
    const next = b.runs < 50 ? 50 : b.runs < 100 ? 100 : 150;
    const prev = next - 50;
    items.push({
      who: b.name,
      text: `${next - b.runs} from ${next}`,
      pct: Math.min(100, Math.round(((b.runs - prev) / 50) * 100)),
    });
  }

  for (const s of match.score) {
    if (s.runs <= 0) continue;
    const next = Math.ceil((s.runs + 1) / 50) * 50;
    items.push({
      who: s.inning,
      text: `${next - s.runs} to ${next}`,
      pct: Math.round(((s.runs % 50) / 50) * 100),
    });
  }

  if (!items.length) return null;

  return (
    <section className="mt-6 rounded-2xl border border-edge bg-panel p-5">
      <SectionLabel>Milestones in reach</SectionLabel>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.slice(0, 6).map((m, i) => (
          <div
            key={`${m.who}-${i}`}
            style={{ animationDelay: `${i * 60}ms` }}
            className="animate-fade-up rounded-xl border border-edge bg-panel2 p-3"
          >
            <div className="flex items-baseline justify-between">
              <span className="truncate text-sm font-semibold text-white">
                {m.who}
              </span>
              <span className="font-mono text-xs text-accent">{m.text}</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-base">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-out"
                style={{ width: `${m.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---- Player comparison (step 7) --------------------------------------- */

function PlayerComparison({ match }: { match: MatchState }) {
  const players = Array.from(
    new Set([
      ...match.batting.map((b) => b.name),
      ...match.bowling.map((b) => b.name),
    ]),
  ).filter(Boolean);

  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [verdict, setVerdict] = useState("");
  const [loading, setLoading] = useState(false);

  // Seed sensible defaults whenever the match (and its player list) changes.
  useEffect(() => {
    setA(players[0] ?? "");
    setB(players[1] ?? "");
    setVerdict("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id]);

  async function compare() {
    if (!a || !b || a === b) return;
    setLoading(true);
    setVerdict("");
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ match, playerA: a, playerB: b }),
      });
      const data = await res.json();
      setVerdict(data.verdict ?? "No verdict.");
    } catch {
      setVerdict("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (players.length < 2) {
    return (
      <div className="rounded-2xl border border-edge bg-panel p-5 text-sm text-muted">
        Not enough player data for this match to compare.
      </div>
    );
  }

  const selectCls =
    "flex-1 rounded-lg border border-edge bg-base px-3 py-2.5 text-sm outline-none focus:border-accent";

  return (
    <div className="rounded-2xl border border-edge bg-panel p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select value={a} onChange={(e) => setA(e.target.value)} className={selectCls}>
          {players.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <span className="text-center font-mono text-xs text-muted">vs</span>
        <select value={b} onChange={(e) => setB(e.target.value)} className={selectCls}>
          {players.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button
          onClick={compare}
          disabled={loading || a === b}
          className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-base transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {loading ? "Analyzing…" : "Compare"}
        </button>
      </div>

      {a === b && (
        <p className="mt-2 text-xs text-muted">Pick two different players.</p>
      )}

      {(loading || verdict) && (
        <div className="mt-4 border-l-2 border-accent bg-panel2/60 px-4 py-3">
          {loading ? (
            <div className="space-y-2">
              <div className="skeleton h-3 w-3/4 rounded" />
              <div className="skeleton h-3 w-2/3 rounded" />
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-white/90">{verdict}</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---- Footer ------------------------------------------------------------ */

function Footer() {
  return (
    <footer className="mt-12 border-t border-edge pt-6 text-center font-mono text-xs text-muted">
      Powered by Groq · GDG Hackathon
    </footer>
  );
}
