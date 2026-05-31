import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CricketIQ — Cricket data → fan intelligence",
  description:
    "Turn raw cricket data into plain-English fan intelligence: win probability, momentum, comparisons, milestones and fantasy picks.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
