"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDebouncedCallback } from "use-debounce";

export function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [startYear, setStartYear] = useState(searchParams.get("startYear") || "");
  const [endYear, setEndYear] = useState(searchParams.get("endYear") || "");
  const [searchType, setSearchType] = useState(searchParams.get("type") || "default");
  const [useAI, setUseAI] = useState(searchParams.get("ai") !== "false");

  const handleSearch = useDebouncedCallback((term: string, start: string, end: string, type: string, ai: boolean) => {
    const params = new URLSearchParams(searchParams.toString());

    if (term) params.set("q", term);
    else params.delete("q");

    if (start) params.set("startYear", start);
    else params.delete("startYear");

    if (end) params.set("endYear", end);
    else params.delete("endYear");

    if (type && type !== "default") params.set("type", type);
    else params.delete("type");

    if (!ai) params.set("ai", "false");
    else params.delete("ai");

    params.set("page", "1"); // Reset pagination

    router.push(`/search?${params.toString()}`);
  }, 500);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query) {
      handleSearch(query, startYear, endYear, searchType, useAI);
      handleSearch.flush();
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <form onSubmit={onSubmit} className="flex flex-col w-full max-w-3xl gap-3">
      {/* Search row: stacks on mobile, side by side on sm+ */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          className="h-12 sm:h-14 w-full sm:w-1/4 rounded-full border border-input bg-background px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          value={searchType}
          onChange={(e) => {
            setSearchType(e.target.value);
            handleSearch(query, startYear, endYear, e.target.value, useAI);
          }}
        >
          <option value="default">Semua Bidang</option>
          <option value="title">Hanya Judul</option>
          <option value="abstract">Hanya Abstrak</option>
        </select>

        <div className="relative flex items-center w-full sm:w-3/4">
          <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Ketik topik penelitian..."
            className="h-12 sm:h-14 w-full rounded-full border border-input bg-background pl-12 pr-24 text-sm sm:text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              handleSearch(e.target.value, startYear, endYear, searchType, useAI);
            }}
          />
          <button
            type="submit"
            className="absolute right-2 h-9 sm:h-10 rounded-full bg-primary px-4 sm:px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Cari
          </button>
        </div>
      </div>

      {/* Filter row: wraps cleanly on mobile */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Filter:</span>
          <input
            type="number"
            min="1900"
            max={currentYear}
            placeholder="Dari"
            className="h-9 w-20 sm:w-28 rounded-md border border-input bg-transparent px-2 sm:px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={startYear}
            onChange={(e) => {
              setStartYear(e.target.value);
              handleSearch(query, e.target.value, endYear, searchType, useAI);
            }}
          />
          <span>-</span>
          <input
            type="number"
            min="1900"
            max={currentYear}
            placeholder="Sampai"
            className="h-9 w-20 sm:w-28 rounded-md border border-input bg-transparent px-2 sm:px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={endYear}
            onChange={(e) => {
              setEndYear(e.target.value);
              handleSearch(query, startYear, e.target.value, searchType, useAI);
            }}
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-foreground hover:text-primary transition-colors">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input accent-primary"
            checked={useAI}
            onChange={(e) => {
              setUseAI(e.target.checked);
              handleSearch(query, startYear, endYear, searchType, e.target.checked);
            }}
          />
          AI Smart Search
        </label>
      </div>
    </form>
  );
}

