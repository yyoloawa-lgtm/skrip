"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { SearchBar } from "@/components/search-bar";
import { Bookmark, BookmarkCheck, ExternalLink, Quote, ChevronLeft, ChevronRight } from "lucide-react";
import { CitationExport } from "@/components/citation-export";
import { addToSearchHistory } from "@/components/search-history";
import { SaveModal } from "@/components/save-modal";
import {
  getBookmarkIds,
  saveBookmark,
  removeBookmark,
  type JournalResult,
} from "@/lib/bookmark-store";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";

// JournalResult is imported from @/lib/bookmark-store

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
  const [bookmarks, setBookmarks]       = useState<string[]>([]);
  const [savingJournal, setSavingJournal] = useState<JournalResult | null>(null);

  const [translatedMeta, setTranslatedMeta] = useState<{
    originalQuery: string;
    actualQuery: string;
    translatedByAI: boolean;
  } | null>(null);

  const PER_PAGE = 20;
  const totalPages = Math.min(Math.ceil(totalCount / PER_PAGE), 100); // Max pages

  // Load bookmarks from store
  useEffect(() => {
    setBookmarks(getBookmarkIds());
  }, []);

  // Sync current page when query changes
  useEffect(() => {
    setCurrentPage(pageParam);
  }, [query, searchType, startYear, endYear, pageParam]);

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

      // Save to search history
      addToSearchHistory(query, searchType !== "default" ? searchType : undefined);
    } catch (err) {
      setError("Gagal memuat hasil pencarian. Coba lagi beberapa saat.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [query, startYear, endYear, searchType, searchParams]);

  useEffect(() => {
    fetchResults(currentPage);
  }, [fetchResults, currentPage]);

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    // Update URL without navigation
    const url = new URL(window.location.href);
    url.searchParams.set("page", String(page));
    window.history.pushState({}, "", url.toString());
  };

  const handleSaveClick = (result: JournalResult) => {
    if (bookmarks.includes(result.id)) {
      // Already saved — remove directly
      removeBookmark(result.id);
      setBookmarks((prev) => prev.filter((id) => id !== result.id));
    } else {
      // Open folder picker modal
      setSavingJournal(result);
    }
  };

  const handleSaveConfirm = (folderId: string | null) => {
    if (!savingJournal) return;
    saveBookmark(savingJournal, folderId);
    setBookmarks((prev) => [...prev, savingJournal.id]);
    setSavingJournal(null);
  };

  const searchTypeLabel: Record<string, string> = {
    default: "semua bidang",
    title: "judul",
    abstract: "abstrak",
  };

  // Pagination page numbers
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
              <p>
                Tidak ada jurnal untuk <strong className="text-foreground">"{translatedMeta.actualQuery}"</strong> di {searchTypeLabel[searchType]}.
              </p>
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
                <>
                  &quot;<span className="font-semibold text-foreground">{translatedMeta.actualQuery}</span>&quot;
                </>
              ) : (
                <>
                  &quot;<span className="font-semibold text-foreground">{query}</span>&quot;
                </>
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
              {results.map((result, index) => (
                <motion.article
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04, duration: 0.25 }}
                  key={result.id}
                  className="group rounded-xl border border-border bg-card p-4 sm:p-6 transition-all duration-200 hover:border-primary/40 hover:shadow-md"
                >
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
                </motion.article>
              ))}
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
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-md border text-sm font-medium transition-colors ${currentPage === p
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
      {savingJournal && (
        <SaveModal
          journal={savingJournal}
          onConfirm={handleSaveConfirm}
          onClose={() => setSavingJournal(null)}
        />
      )}
    </div>
  );
}
