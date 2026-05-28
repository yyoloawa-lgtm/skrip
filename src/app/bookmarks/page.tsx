"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkX, ExternalLink, Quote } from "lucide-react";
import { CitationExport, BulkCitationExport } from "@/components/citation-export";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

interface JournalResult {
  id: string;
  title: string;
  year: number;
  source: string;
  url: string;
  authors: string;
  snippet: string;
  citationCount: number;
  doi: string | null;
}

export default function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState<JournalResult[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("jf_bookmarks_data");
    if (saved) setBookmarks(JSON.parse(saved));
  }, []);

  const removeBookmark = (id: string) => {
    const next = bookmarks.filter((r) => r.id !== id);
    setBookmarks(next);
    localStorage.setItem("jf_bookmarks_data", JSON.stringify(next));
    localStorage.setItem("jf_bookmarks", JSON.stringify(next.map((r) => r.id)));
  };

  if (!mounted) return null;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8">
        <div className="flex flex-row items-center justify-between gap-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Jurnal Tersimpan</h1>
          <div className="flex items-center gap-2">
            <BulkCitationExport items={bookmarks} />
            <Link
              href="/"
              className="shrink-0 inline-flex h-8 items-center justify-center rounded-md border border-input bg-transparent px-3 text-xs sm:text-sm font-medium transition-colors hover:bg-accent"
            >
              ← Kembali Cari
            </Link>
          </div>
        </div>
        <p className="mt-1 text-sm sm:text-base text-muted-foreground">
          {bookmarks.length} jurnal tersimpan di perangkat ini.
        </p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Bookmark className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-xl font-medium">Belum ada jurnal tersimpan</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Simpan jurnal dari halaman pencarian dengan menekan tombol "Simpan".
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Mulai Mencari
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {bookmarks.map((result, index) => (
              <motion.article
                key={result.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: index * 0.04, duration: 0.25 }}
                className="group rounded-xl border border-border bg-card p-6 transition-all duration-200 hover:border-primary/40 hover:shadow-md"
              >
                <h3 className="text-lg font-bold leading-snug group-hover:text-primary transition-colors">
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

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Buka Jurnal
                  </a>

                  <button
                    onClick={() => removeBookmark(result.id)}
                    className="inline-flex h-9 items-center justify-center rounded-md border border-destructive/40 bg-transparent px-4 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <BookmarkX className="mr-2 h-4 w-4" />
                    Hapus
                  </button>

                  <CitationExport item={result} />
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
