"use client";

import Link from "next/link";
import { BookOpen, Bookmark, Moon, Sun, Mail } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState, useCallback } from "react";
import { getUnreadLettersCount, getBookmarkIds } from "@/lib/bookmark-store";
import { SurpriseModal } from "@/components/surprise-modal";

export function Navbar() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [unreadLetters, setUnreadLetters] = useState(0);
  const [isSurpriseOpen, setIsSurpriseOpen] = useState(false);

  const updateStats = useCallback(() => {
    const ids = getBookmarkIds();
    const count = ids.length;
    setBookmarkCount(count);
    setUnreadLetters(getUnreadLettersCount(count));
  }, []);

  useEffect(() => {
    setMounted(true);
    updateStats();

    const handleUpdate = () => {
      updateStats();
    };

    window.addEventListener("storage", handleUpdate);
    window.addEventListener("jf_bookmarks_updated", handleUpdate);
    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("jf_bookmarks_updated", handleUpdate);
    };
  }, [updateStats]);

  return (
    <>
      <nav className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-lg">
            <BookOpen className="h-5 w-5 text-primary" />
            <span>JurnalFinder</span>
          </Link>

          <div className="flex items-center gap-2">
            {/* Surprise Letters Button */}
            {mounted && (
              <button
                onClick={() => setIsSurpriseOpen(true)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent hover:bg-accent hover:text-accent-foreground transition-colors"
                aria-label="Kotak Surat"
              >
                <Mail className="h-4 w-4" />
                {unreadLetters > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-primary animate-pulse" />
                )}
              </button>
            )}

            <Link
              href="/bookmarks"
              className="relative inline-flex h-9 items-center justify-center gap-2 rounded-md border border-input bg-transparent px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Bookmark className="h-4 w-4" />
              <span className="hidden sm:inline">Tersimpan</span>
              {mounted && bookmarkCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {bookmarkCount > 9 ? "9+" : bookmarkCount}
                </span>
              )}
            </Link>

            <button
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent hover:bg-accent hover:text-accent-foreground transition-colors"
              aria-label="Toggle theme"
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </nav>

      <SurpriseModal
        isOpen={isSurpriseOpen}
        onClose={() => setIsSurpriseOpen(false)}
        bookmarksCount={bookmarkCount}
        onLetterRead={updateStats}
      />
    </>
  );
}
