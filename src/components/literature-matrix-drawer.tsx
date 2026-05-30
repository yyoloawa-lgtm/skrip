"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Loader2, AlertCircle, Copy, Download, Sparkles,
  ChevronRight, BookOpen, Target, Lightbulb, AlertTriangle
} from "lucide-react";
import { type JournalResult } from "@/lib/bookmark-store";

// ── Types ─────────────────────────────────────────────────────────────────────
interface MatrixRow {
  index: number;
  authors: string;
  year: number;
  method: string;
  dataset: string;
  result: string;
}

interface GapItem {
  type: "gap" | "opportunity" | "novelty";
  content: string;
  confidence: number;
}

interface Recommendation {
  title: string;
  reason: string;
  category: "must" | "support" | "novelty";
}

// ── Session cache ─────────────────────────────────────────────────────────────
const matrixCache = new Map<string, { rows: MatrixRow[]; expiry: number }>();
const gapCache = new Map<string, { gaps: GapItem[]; recommendations: Recommendation[]; expiry: number }>();
const TTL = 1000 * 60 * 60 * 24;

// ── Helper: copy text to clipboard ───────────────────────────────────────────
function rowsToText(journals: JournalResult[], rows: MatrixRow[]): string {
  const header = "No\tPenulis\tTahun\tMetode\tDataset\tHasil";
  const body = rows.map((r, i) =>
    `${i + 1}\t${r.authors}\t${r.year}\t${r.method}\t${r.dataset}\t${r.result}`
  ).join("\n");
  return `${header}\n${body}`;
}

function downloadCSV(journals: JournalResult[], rows: MatrixRow[]) {
  const header = "No,Penulis,Tahun,Metode,Dataset,Hasil\n";
  const body = rows.map((r, i) =>
    `${i + 1},"${r.authors}",${r.year},"${r.method}","${r.dataset}","${r.result}"`
  ).join("\n");
  const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "literature-matrix.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// ── Gap card configs ──────────────────────────────────────────────────────────
const GAP_CONFIG = {
  gap: { icon: AlertTriangle, label: "Research Gap", color: "text-amber-400", bg: "bg-amber-500/8", border: "border-amber-500/20" },
  opportunity: { icon: Lightbulb, label: "Peluang Penelitian", color: "text-blue-400", bg: "bg-blue-500/8", border: "border-blue-500/20" },
  novelty: { icon: Target, label: "Novelty Suggestion", color: "text-emerald-400", bg: "bg-emerald-500/8", border: "border-emerald-500/20" },
};

const REC_CONFIG = {
  must: { emoji: "🔥", label: "Wajib Dibaca Selanjutnya", color: "text-amber-400" },
  support: { emoji: "📚", label: "Pendukung", color: "text-slate-400" },
  novelty: { emoji: "🎯", label: "Potensi Novelty Tinggi", color: "text-emerald-400" },
};

// ── Main Component ────────────────────────────────────────────────────────────
interface LiteratureMatrixDrawerProps {
  journals: JournalResult[];
  onClose: () => void;
}

export function LiteratureMatrixDrawer({ journals, onClose }: LiteratureMatrixDrawerProps) {
  const [matrixStatus, setMatrixStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [matrixRows, setMatrixRows] = useState<MatrixRow[]>([]);
  const [gapStatus, setGapStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [gaps, setGaps] = useState<GapItem[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [copied, setCopied] = useState(false);

  const cacheKey = journals.map((j) => j.id).sort().join(",");

  // Generate matrix
  async function handleGenerateMatrix() {
    const cached = matrixCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      setMatrixRows(cached.rows);
      setMatrixStatus("done");
      return;
    }

    setMatrixStatus("loading");
    try {
      const res = await fetch("/api/ai/matrix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ journals }),
      });
      if (!res.ok) throw new Error();
      const d = await res.json();
      const rows: MatrixRow[] = d.rows || [];
      matrixCache.set(cacheKey, { rows, expiry: Date.now() + TTL });
      setMatrixRows(rows);
      setMatrixStatus("done");
    } catch {
      setMatrixStatus("error");
    }
  }

  // Analyze gap
  async function handleAnalyzeGap() {
    const cached = gapCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      setGaps(cached.gaps);
      setRecommendations(cached.recommendations);
      setGapStatus("done");
      return;
    }

    setGapStatus("loading");
    try {
      const res = await fetch("/api/ai/gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ journals, matrixRows }),
      });
      if (!res.ok) throw new Error();
      const d = await res.json();
      gapCache.set(cacheKey, { gaps: d.gaps || [], recommendations: d.recommendations || [], expiry: Date.now() + TTL });
      setGaps(d.gaps || []);
      setRecommendations(d.recommendations || []);
      setGapStatus("done");
    } catch {
      setGapStatus("error");
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(rowsToText(journals, matrixRows)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-[150] bg-black/50"
      />

      {/* Drawer */}
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="fixed right-0 top-0 z-[160] flex h-full w-full max-w-[480px] flex-col border-l border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Literature Matrix</h2>
            <p className="text-xs text-muted-foreground">{journals.length} jurnal dipilih</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">

          {/* Step 1: Generate Matrix */}
          {matrixStatus === "idle" && (
            <div className="rounded-xl border border-dashed border-border p-6 text-center">
              <BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
              <p className="mb-1 text-sm font-medium">Siap membuat literature matrix</p>
              <p className="mb-4 text-xs text-muted-foreground">
                AI akan mengekstrak metode, dataset, dan hasil dari {journals.length} jurnal pilihan
              </p>
              <button
                onClick={handleGenerateMatrix}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-98"
              >
                <Sparkles className="h-4 w-4" />
                Generate Matrix
              </button>
            </div>
          )}

          {matrixStatus === "loading" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Menganalisis {journals.length} jurnal…</span>
              </div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-lg border border-border p-3">
                  <div className="mb-2 h-3 w-3/4 rounded bg-muted" />
                  <div className="h-3 w-1/2 rounded bg-muted" />
                </div>
              ))}
            </div>
          )}

          {matrixStatus === "error" && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>Gagal memuat matrix.</span>
              <button onClick={() => setMatrixStatus("idle")} className="ml-auto text-xs underline">Coba lagi</button>
            </div>
          )}

          {matrixStatus === "done" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
              {/* Matrix Table */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Tabel Matriks</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent transition-colors"
                    >
                      <Copy className="h-3 w-3" />
                      {copied ? "Tersalin!" : "Salin"}
                    </button>
                    <button
                      onClick={() => downloadCSV(journals, matrixRows)}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent transition-colors"
                    >
                      <Download className="h-3 w-3" />
                      CSV
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="min-w-full text-xs">
                    <thead className="border-b border-border bg-muted/40">
                      <tr>
                        {["No", "Penulis", "Tahun", "Metode", "Dataset", "Hasil"].map((h) => (
                          <th key={h} className="px-3 py-2 text-left font-semibold text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrixRows.map((row, i) => (
                        <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/20">
                          <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                          <td className="px-3 py-2 font-medium">{row.authors}</td>
                          <td className="px-3 py-2 text-muted-foreground">{row.year}</td>
                          <td className="px-3 py-2 text-muted-foreground">{row.method}</td>
                          <td className="px-3 py-2 text-muted-foreground">{row.dataset}</td>
                          <td className="px-3 py-2 text-muted-foreground max-w-[180px] truncate" title={row.result}>{row.result}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Divider + Gap Button */}
              {gapStatus === "idle" && (
                <div className="mt-6 rounded-xl border border-dashed border-border p-5 text-center">
                  <p className="mb-1 text-sm font-medium">Analisis Research Gap</p>
                  <p className="mb-4 text-xs text-muted-foreground">
                    AI akan mencari celah penelitian & peluang novelty dari jurnal-jurnal ini
                  </p>
                  <button
                    onClick={handleAnalyzeGap}
                    className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-5 py-2 text-sm font-semibold text-primary transition-all hover:bg-primary/15 active:scale-98"
                  >
                    <Target className="h-4 w-4" />
                    Analyze Research Gap
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {/* Gap Loading */}
          {gapStatus === "loading" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Menganalisis research gap…</span>
              </div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-xl border border-border p-4">
                  <div className="mb-2 h-3 w-1/3 rounded bg-muted" />
                  <div className="mb-1.5 h-3 w-full rounded bg-muted" />
                  <div className="h-3 w-4/5 rounded bg-muted" />
                </div>
              ))}
            </div>
          )}

          {/* Gap Error */}
          {gapStatus === "error" && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>Gagal menganalisis gap.</span>
              <button onClick={() => setGapStatus("idle")} className="ml-auto text-xs underline">Coba lagi</button>
            </div>
          )}

          {/* Gap Results */}
          {gapStatus === "done" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="space-y-6">
              {/* Gap Cards */}
              {gaps.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold">Temuan Analisis</h3>
                  {gaps.map((gap, i) => {
                    const cfg = GAP_CONFIG[gap.type];
                    const Icon = cfg.icon;
                    return (
                      <div key={i} className={`rounded-xl border p-4 ${cfg.bg} ${cfg.border}`}>
                        <div className="mb-2 flex items-center justify-between">
                          <div className={`flex items-center gap-1.5 text-xs font-semibold ${cfg.color}`}>
                            <Icon className="h-3.5 w-3.5" />
                            {cfg.label}
                          </div>
                          <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {gap.confidence}% confidence
                          </span>
                        </div>
                        <p className="text-sm text-foreground/90 leading-relaxed">{gap.content}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Recommendations */}
              {recommendations.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold">Smart Recommendation</h3>
                  {recommendations.map((rec, i) => {
                    const cfg = REC_CONFIG[rec.category];
                    return (
                      <div key={i} className="rounded-xl border border-border bg-muted/20 p-4">
                        <div className={`mb-1 flex items-center gap-1.5 text-xs font-semibold ${cfg.color}`}>
                          <span>{cfg.emoji}</span>
                          {cfg.label}
                        </div>
                        <p className="text-sm font-medium leading-snug text-foreground">{rec.title}</p>
                        <p className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                          <ChevronRight className="mt-0.5 h-3 w-3 flex-shrink-0" />
                          {rec.reason}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </motion.div>
    </>
  );
}
