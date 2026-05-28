"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, X, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export interface SearchHistoryItem {
  query: string;
  timestamp: number;
  type?: string;
}

const STORAGE_KEY = "jf_search_history";
const MAX_HISTORY = 10;

// ── Utility: add to history ──────────────────────────────────────────
export function addToSearchHistory(query: string, type?: string) {
  if (!query || query.trim().length === 0) return;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    let history: SearchHistoryItem[] = saved ? JSON.parse(saved) : [];

    // Remove duplicate
    history = history.filter(
      (h) => h.query.toLowerCase() !== query.trim().toLowerCase()
    );

    // Add to front
    history.unshift({
      query: query.trim(),
      timestamp: Date.now(),
      type: type || "default",
    });

    // Limit
    if (history.length > MAX_HISTORY) {
      history = history.slice(0, MAX_HISTORY);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // silently fail
  }
}

// ── Component ────────────────────────────────────────────────────────
export function SearchHistory() {
  const router = useRouter();
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch {
        setHistory([]);
      }
    }
  }, []);

  const removeItem = (query: string) => {
    const next = history.filter(
      (h) => h.query.toLowerCase() !== query.toLowerCase()
    );
    setHistory(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const clearAll = () => {
    setHistory([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleClick = (item: SearchHistoryItem) => {
    const params = new URLSearchParams();
    params.set("q", item.query);
    if (item.type && item.type !== "default") params.set("type", item.type);
    params.set("page", "1");
    router.push(`/search?${params.toString()}`);
  };

  if (!mounted || history.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.5 }}
      className="w-full max-w-3xl mt-6"
    >
      <div className="flex items-center justify-between mb-2.5 px-1">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span className="font-medium">Pencarian terakhir</span>
        </div>
        <button
          onClick={clearAll}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
        >
          <Trash2 className="h-3 w-3" />
          <span className="hidden sm:inline">Hapus semua</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <AnimatePresence>
          {history.map((item) => (
            <motion.div
              key={item.query}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="group relative"
            >
              <button
                onClick={() => handleClick(item)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs sm:text-sm text-foreground transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-sm"
              >
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span className="max-w-[160px] sm:max-w-[200px] truncate">{item.query}</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeItem(item.query);
                }}
                className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-muted-foreground/20 text-foreground transition-colors hover:bg-destructive hover:text-white group-hover:flex"
                aria-label={`Hapus "${item.query}" dari riwayat`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
