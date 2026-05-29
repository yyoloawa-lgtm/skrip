"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { FileDown, Copy, BookOpen, Check, ChevronDown } from "lucide-react";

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

// Generate RIS format string for one or more journals
function generateRIS(items: JournalResult[]): string {
  return items
    .map((item) => {
      const lines: string[] = [];
      lines.push("TY  - JOUR");
      lines.push(`TI  - ${item.title}`);

      // Parse authors
      if (item.authors) {
        const authorList = item.authors.replace(/ et al\.?$/, "").split(", ");
        for (const author of authorList) {
          lines.push(`AU  - ${author.trim()}`);
        }
      }

      if (item.year) lines.push(`PY  - ${item.year}`);
      if (item.source) lines.push(`JO  - ${item.source}`);
      if (item.doi) {
        const cleanDoi = item.doi.replace("https://doi.org/", "");
        lines.push(`DO  - ${cleanDoi}`);
      }
      if (item.url) lines.push(`UR  - ${item.url}`);
      if (item.snippet && item.snippet !== "Abstrak tidak tersedia.") {
        lines.push(`AB  - ${item.snippet}`);
      }

      lines.push("ER  - ");
      return lines.join("\r\n");
    })
    .join("\r\n\r\n");
}

// Generate BibTeX format for a single journal
function generateBibTeX(item: JournalResult): string {
  const key = item.authors
    ? item.authors.split(",")[0].trim().split(" ").pop()?.toLowerCase() || "ref"
    : "ref";
  const citeKey = `${key}${item.year || ""}`;

  const lines: string[] = [];
  lines.push(`@article{${citeKey},`);
  lines.push(`  title = {${item.title}},`);

  if (item.authors) {
    const formatted = item.authors.replace(/ et al\.?$/, "").split(", ").join(" and ");
    lines.push(`  author = {${formatted}},`);
  }
  if (item.year) lines.push(`  year = {${item.year}},`);
  if (item.source) lines.push(`  journal = {${item.source}},`);
  if (item.doi) {
    const cleanDoi = item.doi.replace("https://doi.org/", "");
    lines.push(`  doi = {${cleanDoi}},`);
  }
  if (item.url) lines.push(`  url = {${item.url}},`);
  lines.push("}");
  return lines.join("\n");
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Single Item Export Button ──────────────────────────────────────────
export function CitationExport({ item }: { item: JournalResult }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dropdownAlign, setDropdownAlign] = useState<"left" | "right">("right");
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const handleRIS = () => {
    const ris = generateRIS([item]);
    const safeTitle = item.title.slice(0, 40).replace(/[^a-zA-Z0-9]/g, "_");
    downloadFile(ris, `${safeTitle}.ris`, "application/x-research-info-systems");
    setOpen(false);
  };

  const handleBibTeX = async () => {
    const bib = generateBibTeX(item);
    await navigator.clipboard.writeText(bib);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setOpen(false);
  };

  const handleMendeley = () => {
    // Mendeley Web Importer uses DOI when available, otherwise URL.
    // We use an anchor element with rel="noreferrer" instead of window.open()
    // so the Referer header is NOT sent — this fixes the issue where Mendeley
    // blocks requests coming from known external production domains (e.g. Vercel).
    let mendeleyUrl: string;
    if (item.doi) {
      const cleanDoi = item.doi.replace("https://doi.org/", "");
      mendeleyUrl = `https://www.mendeley.com/import/?doi=${encodeURIComponent(cleanDoi)}`;
    } else {
      mendeleyUrl = `https://www.mendeley.com/import/?url=${encodeURIComponent(item.url)}`;
    }

    const a = document.createElement("a");
    a.href = mendeleyUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setOpen(false);
  };

  const handleToggle = useCallback(() => {
    if (!open && btnRef.current) {
      // Compute whether the button is closer to left or right edge of viewport
      const rect = btnRef.current.getBoundingClientRect();
      const midpoint = window.innerWidth / 2;
      setDropdownAlign(rect.left < midpoint ? "left" : "right");
    }
    setOpen((prev) => !prev);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={btnRef}
        onClick={handleToggle}
        className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-transparent px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground gap-1.5"
        aria-label="Ekspor sitasi"
      >
        {copied ? (
          <Check className="h-4 w-4 text-green-500" />
        ) : (
          <FileDown className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">Ekspor</span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {open && (
        <div
          className={`absolute top-full z-50 mt-1.5 w-56 rounded-lg border border-border bg-popover p-1 shadow-lg animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 ${
            dropdownAlign === "left" ? "left-0" : "right-0"
          }`}
        >
          <button
            onClick={handleRIS}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-accent"
          >
            <FileDown className="h-4 w-4 text-muted-foreground" />
            <div className="text-left">
              <p className="font-medium">Download RIS</p>
              <p className="text-xs text-muted-foreground">Mendeley, Zotero, EndNote</p>
            </div>
          </button>

          <button
            onClick={handleBibTeX}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-accent"
          >
            <Copy className="h-4 w-4 text-muted-foreground" />
            <div className="text-left">
              <p className="font-medium">Copy BibTeX</p>
              <p className="text-xs text-muted-foreground">LaTeX & Overleaf</p>
            </div>
          </button>

          <div className="my-1 h-px bg-border" />

          <button
            onClick={handleMendeley}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-accent"
          >
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            <div className="text-left">
              <p className="font-medium">Import ke Mendeley</p>
              <p className="text-xs text-muted-foreground">Buka Mendeley Web Importer</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}

// ── Bulk Export Button (for bookmarks page) ────────────────────────────
export function BulkCitationExport({ items }: { items: JournalResult[] }) {
  const [done, setDone] = useState(false);

  const handleExportAll = () => {
    if (items.length === 0) return;
    const ris = generateRIS(items);
    downloadFile(ris, `jurnal_tersimpan_${items.length}.ris`, "application/x-research-info-systems");
    setDone(true);
    setTimeout(() => setDone(false), 2500);
  };

  return (
    <button
      onClick={handleExportAll}
      disabled={items.length === 0}
      className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-input bg-transparent px-3 text-xs sm:text-sm font-medium transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
    >
      {done ? (
        <>
          <Check className="h-3.5 w-3.5 text-green-500" />
          Terunduh!
        </>
      ) : (
        <>
          <FileDown className="h-3.5 w-3.5" />
          Ekspor Semua (.ris)
        </>
      )}
    </button>
  );
}
