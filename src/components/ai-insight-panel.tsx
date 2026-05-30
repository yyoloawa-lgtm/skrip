"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Loader2, ChevronDown, ChevronUp, AlertCircle } from "lucide-react";
import { type JournalResult } from "@/lib/bookmark-store";

interface InsightData {
  reasons: string[];
  keywords: string[];
  method: string;
  strengths: string;
  limitations: string;
}

// Session-level cache (per browser tab)
const insightCache = new Map<string, { data: InsightData; expiry: number }>();
const TTL = 1000 * 60 * 60 * 24;

interface AIInsightPanelProps {
  journal: JournalResult;
  query: string;
}

export function AIInsightPanel({ journal, query }: AIInsightPanelProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [data, setData] = useState<InsightData | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const fetchedRef = useRef(false);

  async function handleToggle() {
    if (open) { setOpen(false); return; }
    setOpen(true);

    // Return cached if available
    const cached = insightCache.get(journal.id);
    if (cached && Date.now() < cached.expiry) {
      setData(cached.data);
      setStatus("done");
      fetchedRef.current = true;
      return;
    }

    if (fetchedRef.current) return;
    fetchedRef.current = true;
    setStatus("loading");

    try {
      const res = await fetch("/api/ai/insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ journal, query }),
      });
      if (!res.ok) throw new Error("API error");
      const d: InsightData = await res.json();
      insightCache.set(journal.id, { data: d, expiry: Date.now() + TTL });
      setData(d);
      setStatus("done");
    } catch (e) {
      setErrorMsg("Gagal memuat insight. Coba lagi.");
      setStatus("error");
      fetchedRef.current = false;
    }
  }

  return (
    <div className="w-full">
      {/* Trigger Button */}
      <button
        onClick={handleToggle}
        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-all duration-150 ${
          open
            ? "border-blue-400/40 bg-blue-500/10 text-blue-400"
            : "border-input bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>AI Insight</span>
        {open ? <ChevronUp className="h-3 w-3 opacity-60" /> : <ChevronDown className="h-3 w-3 opacity-60" />}
      </button>

      {/* Expandable Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-lg border border-blue-500/15 bg-blue-500/[0.04] p-4">
              {status === "loading" && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
                    <span>Menganalisis jurnal…</span>
                  </div>
                  {[70, 50, 85].map((w, i) => (
                    <div key={i} className="animate-pulse">
                      <div className={`h-3 rounded bg-muted`} style={{ width: `${w}%` }} />
                    </div>
                  ))}
                  <div className="animate-pulse space-y-2 pt-1">
                    <div className="h-3 w-full rounded bg-muted" />
                    <div className="h-3 w-4/5 rounded bg-muted" />
                  </div>
                </div>
              )}

              {status === "error" && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                  <button
                    onClick={() => { fetchedRef.current = false; setStatus("idle"); handleToggle(); }}
                    className="ml-auto text-xs underline"
                  >
                    Coba lagi
                  </button>
                </div>
              )}

              {status === "done" && data && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4 text-sm"
                >
                  {/* Why important */}
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-blue-400/80">
                      Mengapa jurnal ini penting?
                    </p>
                    <ul className="space-y-1">
                      {data.reasons.map((r, i) => (
                        <li key={i} className="flex items-start gap-2 text-muted-foreground">
                          <span className="mt-0.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-blue-400/60" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Keywords + Method */}
                  <div className="grid grid-cols-2 gap-3">
                    {data.keywords.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Keyword Utama</p>
                        <div className="flex flex-wrap gap-1">
                          {data.keywords.slice(0, 4).map((k, i) => (
                            <span key={i} className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                              {k}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {data.method && data.method !== "-" && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Metode Utama</p>
                        <p className="text-xs text-muted-foreground">{data.method}</p>
                      </div>
                    )}
                  </div>

                  {/* Strengths & Limitations */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-md border border-green-500/15 bg-green-500/[0.04] p-2.5">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-green-500/70">Kelebihan</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{data.strengths}</p>
                    </div>
                    <div className="rounded-md border border-orange-500/15 bg-orange-500/[0.04] p-2.5">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-orange-500/70">Keterbatasan</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{data.limitations}</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
