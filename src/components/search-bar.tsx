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
          className="h-10 sm:h-12 w-full sm:w-1/4 rounded-lg border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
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
          <Search className="absolute left-3.5 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Ketik topik penelitian..."
            className="h-10 sm:h-12 w-full rounded-lg border border-input bg-background pl-10 pr-20 text-sm sm:text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              handleSearch(e.target.value, startYear, endYear, searchType, useAI);
            }}
          />
          <button
            type="submit"
            className="absolute right-1.5 h-7 sm:h-9 rounded-md bg-primary px-3 sm:px-5 text-xs sm:text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Cari
          </button>
        </div>
      </div>

      {/* Filter row: single line */}
      <div className="flex items-center justify-between gap-2 px-1 overflow-x-auto whitespace-nowrap w-full scrollbar-hide">
        <div className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Filter:</span>
          <input
            type="number"
            min="1900"
            max={currentYear}
            placeholder="Dari"
            className="h-8 w-16 sm:h-9 sm:w-28 rounded-md border border-input bg-transparent px-1 sm:px-3 py-1 text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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
            className="h-8 w-16 sm:h-9 sm:w-28 rounded-md border border-input bg-transparent px-1 sm:px-3 py-1 text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={endYear}
            onChange={(e) => {
              setEndYear(e.target.value);
              handleSearch(query, startYear, e.target.value, searchType, useAI);
            }}
          />
        </div>

        <label className="flex items-center gap-1 sm:gap-2 cursor-pointer text-xs sm:text-sm font-medium text-foreground hover:text-primary transition-colors shrink-0">
          <input
            type="checkbox"
            className="h-3 w-3 sm:h-4 sm:w-4 rounded border-input accent-primary"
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

