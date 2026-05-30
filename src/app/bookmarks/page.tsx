"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Bookmark,
  BookmarkX,
  ExternalLink,
  Quote,
  FolderPlus,
  Folder as FolderIcon,
  FolderOpen,
  Pencil,
  Trash2,
  Check,
  X,
  ChevronRight,
  MoveRight,
  LayoutGrid,
  Columns,
  FileText,
} from "lucide-react";
import { CitationExport, BulkCitationExport } from "@/components/citation-export";
import { NoteEditor } from "@/components/note-editor";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  getBookmarks,
  getBookmarkIds,
  getFolders,
  getFolderMap,
  getFolderCounts,
  getJournalsByFolder,
  removeBookmark,
  createFolder,
  deleteFolder,
  renameFolder,
  moveToFolder,
  FOLDER_COLORS,
  FOLDER_COLOR_LIST,
  getResearchGridMap,
  classifyJournal,
  GRID_CATEGORIES,
  getNote,
  type GridCategory,
  type Folder,
  type FolderColor,
  type JournalResult,
} from "@/lib/bookmark-store";

// ── Utility ───────────────────────────────────────────────
type ActiveFolder = "all" | "none" | string; // string = folder id

// ── Sub-components ────────────────────────────────────────

function FolderSidebarItem({
  label,
  count,
  active,
  icon,
  color,
  onClick,
  onRename,
  onDelete,
}: {
  label: string;
  count: number;
  active: boolean;
  icon?: React.ReactNode;
  color?: FolderColor;
  onClick: () => void;
  onRename?: (name: string) => void;
  onDelete?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(label);

  const c = color ? FOLDER_COLORS[color] : null;

  const commitRename = () => {
    if (editVal.trim() && onRename) onRename(editVal.trim());
    setEditing(false);
  };

  return (
    <div
      className={`group flex items-center gap-2 rounded-lg px-3 py-2 transition-colors cursor-pointer ${
        active ? "bg-primary/10 text-primary" : "hover:bg-accent"
      }`}
      onClick={!editing ? onClick : undefined}
    >
      {/* Color dot or icon */}
      {c ? (
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
      ) : (
        <span className="shrink-0 text-muted-foreground">{icon}</span>
      )}

      {/* Label or edit input */}
      {editing ? (
        <input
          autoFocus
          value={editVal}
          onChange={(e) => setEditVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitRename();
            if (e.key === "Escape") setEditing(false);
          }}
          onBlur={commitRename}
          onClick={(e) => e.stopPropagation()}
          className="min-w-0 flex-1 rounded border border-input bg-transparent px-1 py-0.5 text-sm focus:outline-none"
        />
      ) : (
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
      )}

      {/* Count badge */}
      <span
        className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-xs font-medium ${
          active ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
        }`}
      >
        {count}
      </span>

      {/* Actions (only on named folders) */}
      {onRename && onDelete && !editing && (
        <div
          className="hidden shrink-0 items-center gap-0.5 group-hover:flex"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => { setEditVal(label); setEditing(true); }}
            className="rounded p-0.5 text-muted-foreground hover:text-foreground"
            aria-label="Rename folder"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            onClick={onDelete}
            className="rounded p-0.5 text-muted-foreground hover:text-destructive"
            aria-label="Delete folder"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

// ── Move folder dropdown ──────────────────────────────────
function MoveFolderDropdown({
  journalId,
  currentFolderId,
  folders,
  onMove,
}: {
  journalId: string;
  currentFolderId: string | undefined;
  folders: Folder[];
  onMove: () => void;
}) {
  const [open, setOpen] = useState(false);

  const handleMove = (folderId: string | null) => {
    moveToFolder(journalId, folderId);
    setOpen(false);
    onMove();
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-input bg-transparent px-3 text-sm font-medium transition-colors hover:bg-accent"
      >
        <MoveRight className="h-4 w-4" />
        <span className="hidden sm:inline">Pindah</span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 4 }}
              transition={{ duration: 0.12 }}
              className="absolute left-0 top-full z-50 mt-1.5 w-52 rounded-lg border border-border bg-popover p-1 shadow-lg"
            >
              <p className="px-3 py-1 text-xs font-medium text-muted-foreground">
                Pindah ke folder:
              </p>
              {/* No folder */}
              <button
                onClick={() => handleMove(null)}
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${
                  !currentFolderId ? "text-primary font-medium" : ""
                }`}
              >
                <FolderIcon className="h-3.5 w-3.5 text-muted-foreground" />
                Tanpa Folder
                {!currentFolderId && <Check className="ml-auto h-3.5 w-3.5" />}
              </button>
              {folders.map((f) => {
                const c = FOLDER_COLORS[f.color];
                const isCurrent = currentFolderId === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => handleMove(f.id)}
                    className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${
                      isCurrent ? "text-primary font-medium" : ""
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
                    <span className="flex-1 truncate">{f.name}</span>
                    {isCurrent && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Create folder panel ───────────────────────────────────
function CreateFolderPanel({ onCreated }: { onCreated: (f: Folder) => void }) {
  const [name, setName]       = useState("");
  const [color, setColor]     = useState<FolderColor>("blue");
  const [open, setOpen]       = useState(false);

  const handleCreate = () => {
    if (!name.trim()) return;
    const folder = createFolder(name.trim(), color);
    onCreated(folder);
    setName("");
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
      >
        <FolderPlus className="h-4 w-4" />
        Buat Folder Baru
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
      <input
        autoFocus
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleCreate()}
        placeholder="Nama folder..."
        className="w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
      />
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Warna:</span>
        <div className="flex gap-1.5">
          {FOLDER_COLOR_LIST.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${
                FOLDER_COLORS[c].dot
              } ${color === c ? "ring-2 ring-offset-1 ring-offset-card scale-110" : ""}`}
            />
          ))}
        </div>
      </div>
      <div className="flex gap-1.5">
        <button
          onClick={handleCreate}
          disabled={!name.trim()}
          className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground disabled:opacity-40"
        >
          <Check className="h-3 w-3" /> Buat
        </button>
        <button
          onClick={() => { setOpen(false); setName(""); }}
          className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-transparent px-2 text-xs font-medium hover:bg-accent"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

// ── Custom Dropdown for Research Grid ─────────────────────
function GridClassDropdown({
  journalId,
  currentCategory,
  onChange,
}: {
  journalId: string;
  currentCategory: GridCategory;
  onChange: (category: GridCategory) => void;
}) {
  const [open, setOpen] = useState(false);

  const categoriesList: { id: GridCategory; label: string; dot: string }[] = [
    { id: "unread", label: "Belum Dibaca", dot: "bg-slate-400" },
    { id: "teori", label: "Teori Utama (Bab 2)", dot: "bg-blue-500" },
    { id: "metode", label: "Metode (Bab 3)", dot: "bg-purple-500" },
    { id: "pembanding", label: "Hasil Pembanding (Bab 4)", dot: "bg-emerald-500" },
  ];

  const activeCat = categoriesList.find((c) => c.id === currentCategory) || categoriesList[0];

  return (
    <div className="relative flex-1">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-1.5 rounded border border-input bg-card px-2 py-1 text-[10px] font-medium shadow-sm hover:bg-accent text-left h-7 cursor-pointer text-foreground"
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${activeCat.dot}`} />
        <span className="flex-1 truncate">{activeCat.label}</span>
        <span className="text-[7px] text-muted-foreground">▼</span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 4 }}
              transition={{ duration: 0.1 }}
              className="absolute left-0 bottom-full z-50 mb-1.5 w-44 rounded-md border border-border bg-popover p-1 shadow-lg"
            >
              {categoriesList.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    onChange(cat.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-[10px] text-left transition-colors hover:bg-accent cursor-pointer ${
                    currentCategory === cat.id ? "text-primary font-semibold bg-primary/5" : "text-foreground"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cat.dot}`} />
                  <span className="flex-1 truncate">{cat.label}</span>
                  {currentCategory === cat.id && <span className="text-primary text-[8px] ml-auto">✓</span>}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────
export default function BookmarksPage() {
  const [bookmarks, setBookmarks]         = useState<JournalResult[]>([]);
  const [folders, setFolders]             = useState<Folder[]>([]);
  const [folderMap, setFolderMap]         = useState<Record<string, string>>({});
  const [counts, setCounts]               = useState<Record<string, number>>({});
  const [activeFolder, setActiveFolder]   = useState<ActiveFolder>("all");
  const [viewMode, setViewMode]           = useState<"folders" | "grid">("folders");
  const [gridMap, setGridMap]             = useState<Record<string, GridCategory>>({});
  const [mounted, setMounted]             = useState(false);

  const refresh = useCallback(() => {
    setBookmarks(getBookmarks());
    setFolders(getFolders());
    setFolderMap(getFolderMap());
    setCounts(getFolderCounts());
    setGridMap(getResearchGridMap());
  }, []);

  useEffect(() => {
    setMounted(true);
    refresh();
  }, [refresh]);

  if (!mounted) return null;

  const visibleJournals = getJournalsByFolder(activeFolder);
  const allFolderIds = new Set(folders.map((f) => f.id));

  const handleRemove = (id: string) => {
    removeBookmark(id);
    refresh();
    // If active folder now empty, go to "all"
    if (activeFolder !== "all" && getJournalsByFolder(activeFolder).length === 0) {
      setActiveFolder("all");
    }
  };

  const handleDeleteFolder = (folderId: string) => {
    deleteFolder(folderId);
    if (activeFolder === folderId) setActiveFolder("all");
    refresh();
  };

  const handleRenameFolder = (folderId: string, name: string) => {
    renameFolder(folderId, name);
    refresh();
  };

  const handleFolderCreated = (folder: Folder) => {
    refresh();
    setActiveFolder(folder.id);
  };

  const handleMoved = () => {
    refresh();
  };

  // ── Sidebar ──
  const sidebar = (
    <nav className="space-y-0.5">
      <FolderSidebarItem
        label="Semua Jurnal"
        count={counts.all ?? 0}
        active={activeFolder === "all"}
        icon={<FolderOpen className="h-4 w-4" />}
        onClick={() => setActiveFolder("all")}
      />
      {(counts.none ?? 0) > 0 && (
        <FolderSidebarItem
          label="Tanpa Folder"
          count={counts.none ?? 0}
          active={activeFolder === "none"}
          icon={<FolderIcon className="h-4 w-4" />}
          onClick={() => setActiveFolder("none")}
        />
      )}
      {folders.length > 0 && (
        <div className="my-1 h-px bg-border" />
      )}
      {folders.map((f) => (
        <FolderSidebarItem
          key={f.id}
          label={f.name}
          count={counts[f.id] ?? 0}
          active={activeFolder === f.id}
          color={f.color}
          onClick={() => setActiveFolder(f.id)}
          onRename={(name) => handleRenameFolder(f.id, name)}
          onDelete={() => handleDeleteFolder(f.id)}
        />
      ))}
      <div className="pt-1">
        <CreateFolderPanel onCreated={handleFolderCreated} />
      </div>
    </nav>
  );

  // ── Folder display name ──
  const activeFolderName =
    activeFolder === "all"
      ? "Semua Jurnal"
      : activeFolder === "none"
      ? "Tanpa Folder"
      : (folders.find((f) => f.id === activeFolder)?.name ?? "");

  const activeFolderColor =
    activeFolder !== "all" && activeFolder !== "none"
      ? folders.find((f) => f.id === activeFolder)?.color
      : undefined;

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      {/* ── Page header ── */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Bookmark className="h-7 w-7 text-primary" />
            Jurnal Tersimpan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {bookmarks.length} jurnal · {folders.length} folder
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          {bookmarks.length > 0 && (
            <div className="flex rounded-lg border border-border p-1 bg-muted/40 mr-2">
              <button
                onClick={() => setViewMode("folders")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  viewMode === "folders"
                    ? "bg-background shadow text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Folder
              </button>
              <button
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-background shadow text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Columns className="h-3.5 w-3.5" /> Papan Penelitian
              </button>
            </div>
          )}
          
          <BulkCitationExport items={visibleJournals} />
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-transparent px-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            ← Kembali Cari
          </Link>
        </div>
      </div>

      {bookmarks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Bookmark className="mb-4 h-14 w-14 text-muted-foreground/30" />
          <p className="text-xl font-semibold">Belum ada jurnal tersimpan</p>
          <p className="mt-2 text-sm text-muted-foreground max-w-sm">
            Simpan jurnal dari halaman pencarian dan kelompokkan ke dalam folder.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Mulai Mencari
          </Link>
        </div>
      ) : viewMode === "grid" ? (
        // ── Kanban Research Grid View ──
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {(["unread", "teori", "metode", "pembanding"] as GridCategory[]).map((colId) => {
            const colInfo = GRID_CATEGORIES[colId];
            const colJournals = bookmarks.filter((j) => (gridMap[j.id] || "unread") === colId);

            return (
              <div
                key={colId}
                className={`flex flex-col rounded-xl border-t-4 border border-border p-4 shadow-sm ${colInfo.color} min-h-[450px]`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-bold text-sm text-foreground">{colInfo.label}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                    {colJournals.length}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-4 leading-relaxed">{colInfo.desc}</p>

                <div className="flex-1 space-y-3">
                  {colJournals.length === 0 ? (
                    <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-border/60 text-center p-3 bg-card/20">
                      <span className="text-xs text-muted-foreground/60">Kosong</span>
                    </div>
                  ) : (
                    colJournals.map((journal) => (
                      <div
                        key={journal.id}
                        className="rounded-lg border border-border bg-card p-3.5 shadow-sm hover:border-primary/30 transition-all space-y-2.5"
                      >
                        <h4 className="text-xs font-bold leading-snug line-clamp-2 hover:text-primary transition-colors">
                          <a href={journal.url} target="_blank" rel="noreferrer">
                            {journal.title}
                          </a>
                        </h4>
                        
                        <div className="flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
                          <span className="truncate max-w-[90px] font-medium">{journal.source}</span>
                          <span>{journal.year > 0 ? journal.year : ""}</span>
                        </div>

                        {/* Note preview if exists */}
                        {getNote(journal.id) && (
                          <div className="rounded bg-primary/5 p-2 text-[10px] text-muted-foreground italic line-clamp-2 border border-primary/10">
                            "{getNote(journal.id)}"
                          </div>
                        )}

                        <div className="pt-1 flex items-center gap-1.5">
                          <GridClassDropdown
                            journalId={journal.id}
                            currentCategory={colId}
                            onChange={(category) => {
                              classifyJournal(journal.id, category);
                              refresh();
                            }}
                          />

                          <button
                            onClick={() => handleRemove(journal.id)}
                            className="p-1 rounded border border-border text-muted-foreground hover:text-destructive hover:bg-destructive/5 cursor-pointer"
                            title="Hapus bookmark"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        // ── Default Folder Sidebar/Cards View ──
        <div className="flex gap-6">
          {/* ── Desktop sidebar ── */}
          <aside className="hidden md:block w-56 shrink-0">
            <div className="sticky top-6 rounded-xl border border-border bg-card p-3">
              {sidebar}
            </div>
          </aside>

          {/* ── Main content ── */}
          <div className="min-w-0 flex-1">
            {/* Mobile: horizontal folder tabs */}
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
              {[
                { id: "all" as ActiveFolder,  label: "Semua", count: counts.all ?? 0 },
                ...(counts.none > 0 ? [{ id: "none" as ActiveFolder, label: "Tanpa Folder", count: counts.none }] : []),
                ...folders.map((f) => ({
                  id: f.id as ActiveFolder,
                  label: f.name,
                  count: counts[f.id] ?? 0,
                  color: f.color,
                })),
              ].map((tab) => {
                const isActive = activeFolder === tab.id;
                const c = "color" in tab && tab.color ? FOLDER_COLORS[tab.color as FolderColor] : null;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveFolder(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card hover:bg-accent"
                    }`}
                  >
                    {c && <span className={`h-2 w-2 rounded-full ${c.dot}`} />}
                    {tab.label}
                    <span
                      className={`rounded-full px-1 py-0.5 text-xs ${
                        isActive ? "bg-white/20" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Mobile: create folder */}
            <div className="mb-4 md:hidden">
              <CreateFolderPanel onCreated={handleFolderCreated} />
            </div>

            {/* Active folder heading */}
            <div className="mb-4 flex items-center gap-2">
              {activeFolderColor && (
                <span
                  className={`h-3 w-3 rounded-full ${FOLDER_COLORS[activeFolderColor].dot}`}
                />
              )}
              <h2 className="text-lg font-bold">{activeFolderName}</h2>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {visibleJournals.length} jurnal
              </span>
            </div>

            {/* Journal cards */}
            {visibleJournals.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border border-dashed border-border">
                <FolderIcon className="mb-3 h-10 w-10 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  Belum ada jurnal di folder ini.
                </p>
              </div>
            ) : (
              <AnimatePresence>
                <div className="space-y-4">
                  {visibleJournals.map((result, index) => {
                    const fid = folderMap[result.id];
                    const folder = fid ? folders.find((f) => f.id === fid) : undefined;
                    const c = folder ? FOLDER_COLORS[folder.color] : null;

                    return (
                      <motion.article
                        key={result.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ delay: index * 0.04, duration: 0.22 }}
                        className="group rounded-xl border border-border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-md"
                      >
                        {/* Folder badge */}
                        {folder && c && (
                          <div className="mb-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${c.badge} ${c.text}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
                              {folder.name}
                            </span>
                          </div>
                        )}

                        <h3 className="text-base sm:text-lg font-bold leading-snug group-hover:text-primary transition-colors">
                          <a href={result.url} target="_blank" rel="noreferrer">
                            {result.title}
                          </a>
                        </h3>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          <span className="font-medium text-foreground">{result.source}</span>
                          {result.year > 0 && <><span>•</span><span>{result.year}</span></>}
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
                          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                            {result.snippet}…
                          </p>
                        )}

                        {/* Note editor */}
                        <NoteEditor journalId={result.id} />

                        {/* Action row */}
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <a
                            href={result.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                          >
                            <ExternalLink className="mr-2 h-4 w-4" />
                            Buka Jurnal
                          </a>

                          <MoveFolderDropdown
                            journalId={result.id}
                            currentFolderId={fid}
                            folders={folders}
                            onMove={handleMoved}
                          />

                          <CitationExport item={result} />

                          <button
                            onClick={() => handleRemove(result.id)}
                            className="inline-flex h-9 items-center justify-center rounded-md border border-destructive/40 bg-transparent px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                          >
                            <BookmarkX className="mr-1.5 h-4 w-4" />
                            Hapus
                          </button>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </AnimatePresence>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
