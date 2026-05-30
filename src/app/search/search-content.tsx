"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { SearchBar } from "@/components/search-bar";
import { Bookmark, BookmarkCheck, ExternalLink, Quote, ChevronLeft, ChevronRight, SquareCheckBig, Square } from "lucide-react";
import { CitationExport } from "@/components/citation-export";
import { addToSearchHistory } from "@/components/search-history";
import { SaveModal } from "@/components/save-modal";
import { PriorityBadge } from "@/components/priority-badge";
import { AIInsightPanel } from "@/components/ai-insight-panel";
import { LiteratureMatrixDrawer } from "@/components/literature-matrix-drawer";
import {
  getBookmarkIds,
  saveBookmark,
  removeBookmark,
  type JournalResult,
} from "@/lib/bookmark-store";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-border bg-card p-6">
      <div className="mb-3 h-6 w-3/4 rounded-lg bg-muted"></div>
      <div className="mb-2 h-4 w-1/3 rounded-lg bg-muted"></div>
      <div className="mb-4 h-4 w-1/2 rounded-lg bg-muted"></div>
      <div className="space-y-2">
        <div className="h-3 w-full rounded bg-muted"></div>
        <div className="h-3 w-5/6 rounded bg-muted"></div>
        <div className="h-3 w-4/6 rounded bg-muted"></div>
      </div>
      <div className="mt-5 flex gap-3">
        <div className="h-9 w-32 rounded-md bg-muted"></div>
        <div className="h-9 w-24 rounded-md bg-muted"></div>
      </div>
    </div>
  );
}

export default function SearchContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q");
  const startYear = searchParams.get("startYear");
  const endYear = searchParams.get("endYear");
  const searchType = searchParams.get("type") || "default";
  const pageParam = parseInt(searchParams.get("page") || "1");

  const [results, setResults] = useState<JournalResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(pageParam);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [savingJournal, setSavingJournal] = useState<JournalResult | null>(null);

  // ── AI features state ──────────────────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showMatrixDrawer, setShowMatrixDrawer] = useState(false);

  const [translatedMeta, setTranslatedMeta] = useState<{
    originalQuery: string;
    actualQuery: string;
    translatedByAI: boolean;
  } | null>(null);

  const PER_PAGE = 20;
  const totalPages = Math.min(Math.ceil(totalCount / PER_PAGE), 100);

  useEffect(() => { setBookmarks(getBookmarkIds()); }, []);
  useEffect(() => { setCurrentPage(pageParam); }, [query, searchType, startYear, endYear, pageParam]);

  // Reset selection when results change
  useEffect(() => { setSelectedIds(new Set()); }, [query, currentPage]);

  const fetchResults = useCallback(async (page: number) => {
    if (!query) return;
    setLoading(true);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      const params = new URLSearchParams({ q: query, page: String(page) });
      if (startYear) params.set("startYear", startYear);
      if (endYear) params.set("endYear", endYear);
      if (searchType !== "default") params.set("type", searchType);
      const useAI = searchParams.get("ai") !== "false";
      if (!useAI) params.set("ai", "false");

      const res = await axios.get(`/api/search?${params.toString()}`);
      setResults(res.data.results);
      setTotalCount(res.data.meta.count);
      setTranslatedMeta({
        originalQuery: res.data.meta.originalQuery,
        actualQuery: res.data.meta.actualQuery,
        translatedByAI: res.data.meta.translatedByAI,
      });
      addToSearchHistory(query, searchType !== "default" ? searchType : undefined);
    } catch (err) {
      setError("Gagal memuat hasil pencarian. Coba lagi beberapa saat.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [query, startYear, endYear, searchType, searchParams]);

  useEffect(() => { fetchResults(currentPage); }, [fetchResults, currentPage]);

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    const url = new URL(window.location.href);
    url.searchParams.set("page", String(page));
    window.history.pushState({}, "", url.toString());
  };

  const handleSaveClick = (result: JournalResult) => {
    if (bookmarks.includes(result.id)) {
      removeBookmark(result.id);
      setBookmarks((prev) => prev.filter((id) => id !== result.id));
    } else {
      setSavingJournal(result);
    }
  };

  const handleSaveConfirm = (folderId: string | null) => {
    if (!savingJournal) return;
    saveBookmark(savingJournal, folderId);
    setBookmarks((prev) => [...prev, savingJournal.id]);
    setSavingJournal(null);
  };

  // ── Multi-select ────────────────────────────────────────────────────────────
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedJournals = results.filter((r) => selectedIds.has(r.id));

  const searchTypeLabel: Record<string, string> = {
    default: "semua bidang",
    title: "judul",
    abstract: "abstrak",
  };

  const getPageNumbers = () => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="container mx-auto max-w-4xl px-3 sm:px-4 py-5 sm:py-8">
      {/* Search Bar */}
      <div className="mb-8">
        <SearchBar />
      </div>

      {!query ? (
        <div className="text-center py-20">
          <p className="text-muted-foreground">Silakan masukkan kata kunci untuk mulai mencari.</p>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive">
          {error}
        </div>
      ) : results.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-xl font-medium">Tidak ada hasil ditemukan</p>
          {translatedMeta?.translatedByAI ? (
            <div className="mt-2 text-muted-foreground">
              <p>Tidak ada jurnal untuk <strong className="text-foreground">"{translatedMeta.actualQuery}"</strong> di {searchTypeLabel[searchType]}.</p>
              <p className="text-sm mt-1 bg-primary/10 text-primary py-1 px-3 rounded-md inline-block">
                Diterjemahkan oleh AI dari: "{translatedMeta.originalQuery}"
              </p>
            </div>
          ) : (
            <p className="mt-2 text-muted-foreground">
              Tidak ada jurnal untuk <strong className="text-foreground">"{query}"</strong> di {searchTypeLabel[searchType]}.
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">Coba ubah kata kunci atau ganti metode pencarian.</p>
        </div>
      ) : (
        <div>
          {/* Result count info */}
          <div className="mb-6">
            <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-1">
              Ditemukan <span className="font-semibold text-foreground">{totalCount.toLocaleString()}</span> hasil
              {" "}untuk
              {translatedMeta?.translatedByAI ? (
                <>&quot;<span className="font-semibold text-foreground">{translatedMeta.actualQuery}</span>&quot;</>
              ) : (
                <>&quot;<span className="font-semibold text-foreground">{query}</span>&quot;</>
              )}
              {" "}di <span className="font-semibold text-foreground">{searchTypeLabel[searchType]}</span>
              {(startYear || endYear) && (
                <span> • tahun <span className="font-semibold text-foreground">{startYear || "~"} – {endYear || "sekarang"}</span></span>
              )}
            </p>

            {translatedMeta?.translatedByAI && (
              <p className="mt-2 text-xs font-medium text-primary bg-primary/10 inline-flex items-center px-2 py-1 rounded">
                Diterjemahkan oleh AI dari: &quot;{translatedMeta.originalQuery}&quot;
              </p>
            )}

            {/* Multi-select hint */}
            {results.length >= 3 && (
              <p className="mt-2 text-xs text-muted-foreground/60">
                Centang 3+ jurnal untuk membuat Literature Matrix
              </p>
            )}
          </div>

          {/* Results */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${query}-${currentPage}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {results.map((result, index) => {
                const isSelected = selectedIds.has(result.id);
                return (
                  <motion.article
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04, duration: 0.25 }}
                    key={result.id}
                    className={`group relative rounded-xl border bg-card p-4 sm:p-6 transition-all duration-200 hover:border-primary/40 hover:shadow-md ${
                      isSelected ? "border-primary/50 bg-primary/[0.02]" : "border-border"
                    }`}
                  >
                    {/* Top row: Priority Badge + Checkbox */}
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <PriorityBadge journal={result} query={query || ""} />
                      <button
                        onClick={() => toggleSelect(result.id)}
                        className={`flex-shrink-0 transition-colors ${isSelected ? "text-primary" : "text-muted-foreground/30 hover:text-muted-foreground"}`}
                        title={isSelected ? "Batalkan pilihan" : "Pilih untuk matrix"}
                        aria-label={isSelected ? "Batalkan pilihan" : "Pilih jurnal"}
                      >
                        {isSelected
                          ? <SquareCheckBig className="h-4 w-4" />
                          : <Square className="h-4 w-4" />
                        }
                      </button>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold leading-snug group-hover:text-primary transition-colors">
                      <a href={result.url} target="_blank" rel="noreferrer">
                        {result.title}
                      </a>
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{result.source}</span>
                      {result.year && <><span>•</span><span>{result.year}</span></>}
                      {result.citationCount > 0 && (
                        <><span>•</span>
                          <span className="flex items-center gap-1">
                            <Quote className="h-3 w-3" /> {result.citationCount.toLocaleString()} sitasi
                          </span></>
                      )}
                    </div>

                    {result.authors && (
                      <p className="mt-1 text-sm text-muted-foreground">{result.authors}</p>
                    )}

                    {result.snippet && result.snippet !== "Abstrak tidak tersedia." && (
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                        {result.snippet}…
                      </p>
                    )}

                    {/* Action buttons */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
                      <a
                        href={result.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Buka Jurnal
                      </a>

                      {result.doi && (
                        <a
                          href={`https://doi.org/${result.doi.replace("https://doi.org/", "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-transparent px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          DOI
                        </a>
                      )}

                      <button
                        onClick={() => handleSaveClick(result)}
                        className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-transparent px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
                        aria-label={bookmarks.includes(result.id) ? "Hapus bookmark" : "Simpan bookmark"}
                      >
                        {bookmarks.includes(result.id) ? (
                          <><BookmarkCheck className="mr-2 h-4 w-4 text-primary" /> Tersimpan</>
                        ) : (
                          <><Bookmark className="mr-2 h-4 w-4" /> Simpan</>
                        )}
                      </button>

                      <CitationExport item={result} />
                    </div>

                    {/* AI Insight (full width below buttons) */}
                    <div className="mt-3">
                      <AIInsightPanel journal={result} query={query || ""} />
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          </AnimatePresence>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-8 sm:mt-10 flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
              <button
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {getPageNumbers().map((p, i) =>
                p === "..." ? (
                  <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">…</span>
                ) : (
                  <button
                    key={p}
                    onClick={() => goToPage(p as number)}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-md border text-sm font-medium transition-colors ${
                      currentPage === p
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-transparent hover:bg-accent"
                    }`}
                  >
                    {p}
                  </button>
                )
              )}

              <button
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Save to folder modal */}
      <AnimatePresence>
        {savingJournal && (
          <SaveModal
            journal={savingJournal}
            onConfirm={handleSaveConfirm}
            onClose={() => setSavingJournal(null)}
          />
        )}
      </AnimatePresence>

      {/* ── Matrix FAB ────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedIds.size >= 3 && !showMatrixDrawer && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed bottom-6 right-6 z-[100]"
          >
            <button
              onClick={() => setShowMatrixDrawer(true)}
              className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-card px-5 py-3 text-sm font-semibold text-primary shadow-lg shadow-black/30 transition-all hover:bg-primary hover:text-primary-foreground hover:shadow-primary/20 active:scale-95"
            >
              <span>📊</span>
              Generate Matrix ({selectedIds.size})
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Literature Matrix Drawer ──────────────────────────────────────── */}
      <AnimatePresence>
        {showMatrixDrawer && (
          <LiteratureMatrixDrawer
            journals={selectedJournals}
            onClose={() => setShowMatrixDrawer(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
