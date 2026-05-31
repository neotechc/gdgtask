"use client";

import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MatchState } from "@/lib/types";

// Seed a momentum line from scorecard milestones (NOT per-ball). We synthesize a
// smooth run-rate / win-lean curve across the innings overs so the demo shows a
// believable trend without spending API calls on ball-by-ball data.
function buildSeries(match: MatchState, winPercent: number) {
  const innings = match.score;
  if (!innings.length) {
    return Array.from({ length: 6 }, (_, i) => ({
      label: `${i * 4}`,
      lean: 50,
    }));
  }

  const chase = innings[innings.length - 1];
  const totalOvers = Math.max(chase.overs, 1);
  const points = 8;
  const out: { label: string; lean: number }[] = [];
  for (let i = 0; i <= points; i++) {
    const over = (totalOvers / points) * i;
    // Ease from an even start (50) toward the current win lean.
    const t = i / points;
    const eased = t * t * (3 - 2 * t); // smoothstep
    const lean = Math.round(50 + (winPercent - 50) * eased);
    out.push({ label: over.toFixed(0), lean: Math.max(2, Math.min(98, lean)) });
  }
  return out;
}

export default function MomentumChart({
  match,
  winPercent,
  team,
}: {
  match: MatchState;
  winPercent: number;
  team: string;
}) {
  const data = buildSeries(match, winPercent);

  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="lean" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c55e" stopOpacity={0.5} />
              <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="label"
            stroke="#7e8aa3"
            tick={{ fontSize: 11, fontFamily: "monospace" }}
            tickLine={false}
            axisLine={{ stroke: "#1e2a44" }}
          />
          <YAxis
            domain={[0, 100]}
            stroke="#7e8aa3"
            tick={{ fontSize: 11, fontFamily: "monospace" }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            contentStyle={{
              background: "#0f1626",
              border: "1px solid #1e2a44",
              borderRadius: 8,
              fontSize: 12,
            }}
            labelStyle={{ color: "#7e8aa3" }}
            formatter={(v: number) => [`${v}%`, `${team} win lean`]}
            labelFormatter={(l) => `Over ${l}`}
          />
          <Area
            type="monotone"
            dataKey="lean"
            stroke="#22c55e"
            strokeWidth={2}
            fill="url(#lean)"
            isAnimationActive
            animationDuration={900}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
