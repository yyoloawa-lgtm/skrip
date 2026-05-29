"use client";

import Link from "next/link";
import { BookOpen, Bookmark, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function Navbar() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [bookmarkCount, setBookmarkCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("jf_bookmarks");
    if (saved) {
      const arr = JSON.parse(saved);
      setBookmarkCount(Array.isArray(arr) ? arr.length : 0);
    }
    // Listen for storage changes (when user saves/removes bookmark)
    const onStorage = () => {
      const s = localStorage.getItem("jf_bookmarks");
      setBookmarkCount(s ? JSON.parse(s).length : 0);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-lg">
          <BookOpen className="h-5 w-5 text-primary" />
          <span>JurnalFinder</span>
        </Link>

        <div className="flex items-center gap-2">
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
  );
}
