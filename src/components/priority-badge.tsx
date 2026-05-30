"use client";

import { type JournalResult } from "@/lib/bookmark-store";

// ── Priority Score Calculator (pure client-side, no API) ──────────────────────
export function calcPriorityScore(journal: JournalResult, query: string): number {
  const q = query.toLowerCase();
  const title = (journal.title || "").toLowerCase();
  const snippet = (journal.snippet || "").toLowerCase();

  // 1. Relevance (35%): keyword overlap with title + snippet
  const qWords = q.split(/\s+/).filter((w) => w.length > 2);
  const totalWords = qWords.length || 1;
  const titleMatches = qWords.filter((w) => title.includes(w)).length;
  const snippetMatches = qWords.filter((w) => snippet.includes(w)).length;
  const relevance = Math.min(100, ((titleMatches * 2 + snippetMatches) / (totalWords * 3)) * 100);

  // 2. Popularity (25%): log-normalized citation count
  const cit = journal.citationCount || 0;
  const popularity = cit === 0 ? 0 : Math.min(100, (Math.log10(cit + 1) / Math.log10(10001)) * 100);

  // 3. Recency (20%): linear 2000–2025
  const year = journal.year || 2000;
  const recency = Math.max(0, Math.min(100, ((year - 2000) / 25) * 100));

  // 4. Completeness (20%): has authors, snippet, doi
  let completeness = 0;
  if (journal.authors) completeness += 34;
  if (journal.snippet && journal.snippet !== "Abstrak tidak tersedia.") completeness += 33;
  if (journal.doi) completeness += 33;

  const score = relevance * 0.35 + popularity * 0.25 + recency * 0.2 + completeness * 0.2;
  return Math.round(Math.min(100, score));
}

interface BadgeConfig {
  emoji: string;
  label: string;
  bg: string;
  text: string;
  border: string;
}

function getBadgeConfig(score: number): BadgeConfig | null {
  if (score >= 95) return { emoji: "🔥", label: "Wajib Dibaca", bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/25" };
  if (score >= 85) return { emoji: "⭐", label: "Sangat Relevan", bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/25" };
  if (score >= 70) return { emoji: "📖", label: "Pendukung", bg: "bg-slate-500/10", text: "text-slate-400", border: "border-slate-500/20" };
  if (score >= 50) return { emoji: "📄", label: "Tambahan", bg: "bg-zinc-500/10", text: "text-zinc-500", border: "border-zinc-500/15" };
  return null;
}

interface PriorityBadgeProps {
  journal: JournalResult;
  query: string;
}

export function PriorityBadge({ journal, query }: PriorityBadgeProps) {
  const score = calcPriorityScore(journal, query);
  const config = getBadgeConfig(score);
  if (!config) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none ${config.bg} ${config.text} ${config.border}`}
      title={`Priority Score: ${score}/100`}
    >
      <span>{config.emoji}</span>
      <span>{config.label}</span>
      <span className="opacity-60">· {score}</span>
    </span>
  );
}
