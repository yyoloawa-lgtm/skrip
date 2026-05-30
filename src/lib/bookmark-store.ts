// ─────────────────────────────────────────────────────────────────────────────
// bookmark-store.ts
// Centralized localStorage helper for bookmarks, folders, and personal notes.
// All functions are safe to call only on the client (not during SSR).
// ─────────────────────────────────────────────────────────────────────────────

export interface JournalResult {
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

export type FolderColor =
  | "blue"
  | "green"
  | "purple"
  | "orange"
  | "rose"
  | "teal";

export interface Folder {
  id: string;
  name: string;
  color: FolderColor;
  createdAt: number;
}

// ── Storage keys ──────────────────────────────────────────
const KEY_IDS        = "jf_bookmarks";
const KEY_DATA       = "jf_bookmarks_data";
const KEY_NOTES      = "jf_notes";
const KEY_FOLDERS    = "jf_folders";
const KEY_FOLDER_MAP = "jf_folder_map"; // { [journalId]: folderId }

// ── Color definitions (full class names for Tailwind v4 purge safety) ─────────
export const FOLDER_COLORS: Record<
  FolderColor,
  { dot: string; badge: string; text: string; ring: string }
> = {
  blue:   { dot: "bg-blue-500",   badge: "bg-blue-500/15",   text: "text-blue-500",   ring: "ring-blue-500"   },
  green:  { dot: "bg-green-500",  badge: "bg-green-500/15",  text: "text-green-500",  ring: "ring-green-500"  },
  purple: { dot: "bg-purple-500", badge: "bg-purple-500/15", text: "text-purple-500", ring: "ring-purple-500" },
  orange: { dot: "bg-orange-500", badge: "bg-orange-500/15", text: "text-orange-500", ring: "ring-orange-500" },
  rose:   { dot: "bg-rose-500",   badge: "bg-rose-500/15",   text: "text-rose-500",   ring: "ring-rose-500"   },
  teal:   { dot: "bg-teal-500",   badge: "bg-teal-500/15",   text: "text-teal-500",   ring: "ring-teal-500"   },
};

export const FOLDER_COLOR_LIST: FolderColor[] = [
  "blue", "green", "purple", "orange", "rose", "teal",
];

// ── Internal helpers ──────────────────────────────────────
function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("jf_bookmarks_updated"));
    }
  } catch {
    // storage quota exceeded — fail silently
  }
}

// ── Bookmarks ─────────────────────────────────────────────
export function getBookmarkIds(): string[] {
  return read<string[]>(KEY_IDS, []);
}

export function getBookmarks(): JournalResult[] {
  return read<JournalResult[]>(KEY_DATA, []);
}

export function isBookmarked(id: string): boolean {
  return getBookmarkIds().includes(id);
}

/** Save a journal. Optionally assign to a folder. */
export function saveBookmark(
  journal: JournalResult,
  folderId: string | null = null
): void {
  const ids  = getBookmarkIds();
  const data = getBookmarks();

  if (!ids.includes(journal.id)) {
    write(KEY_IDS,  [...ids, journal.id]);
    write(KEY_DATA, [...data, journal]);
  }

  const map = getFolderMap();
  if (folderId !== null) {
    map[journal.id] = folderId;
  } else {
    delete map[journal.id];
  }
  write(KEY_FOLDER_MAP, map);
}

/** Remove a journal bookmark and all associated data. */
export function removeBookmark(id: string): void {
  write(KEY_IDS,  getBookmarkIds().filter((i) => i !== id));
  write(KEY_DATA, getBookmarks().filter((j) => j.id !== id));

  const map = getFolderMap();
  delete map[id];
  write(KEY_FOLDER_MAP, map);

  const notes = getNotes();
  delete notes[id];
  write(KEY_NOTES, notes);
}

// ── Folders ───────────────────────────────────────────────
export function getFolders(): Folder[] {
  return read<Folder[]>(KEY_FOLDERS, []);
}

export function createFolder(
  name: string,
  color: FolderColor = "blue"
): Folder {
  const folder: Folder = {
    id: uid(),
    name: name.trim(),
    color,
    createdAt: Date.now(),
  };
  write(KEY_FOLDERS, [...getFolders(), folder]);
  return folder;
}

export function renameFolder(folderId: string, newName: string): void {
  write(
    KEY_FOLDERS,
    getFolders().map((f) =>
      f.id === folderId ? { ...f, name: newName.trim() } : f
    )
  );
}

export function deleteFolder(folderId: string): void {
  write(KEY_FOLDERS, getFolders().filter((f) => f.id !== folderId));

  // Move all journals in this folder to "no folder"
  const map = getFolderMap();
  for (const jid of Object.keys(map)) {
    if (map[jid] === folderId) delete map[jid];
  }
  write(KEY_FOLDER_MAP, map);
}

// ── Folder map ────────────────────────────────────────────
export function getFolderMap(): Record<string, string> {
  return read<Record<string, string>>(KEY_FOLDER_MAP, {});
}

/** Move a journal to a folder. Pass null to un-assign. */
export function moveToFolder(
  journalId: string,
  folderId: string | null
): void {
  const map = getFolderMap();
  if (folderId === null) {
    delete map[journalId];
  } else {
    map[journalId] = folderId;
  }
  write(KEY_FOLDER_MAP, map);
}

/** Get journals in a specific folder, or all, or unassigned. */
export function getJournalsByFolder(
  folderId: string | "all" | "none"
): JournalResult[] {
  const map = getFolderMap();
  const all = getBookmarks();
  if (folderId === "all")  return all;
  if (folderId === "none") return all.filter((j) => !map[j.id]);
  return all.filter((j) => map[j.id] === folderId);
}

/** Count journals per folder. */
export function getFolderCounts(): Record<string, number> {
  const map = getFolderMap();
  const all = getBookmarks();
  const counts: Record<string, number> = { all: all.length, none: 0 };
  for (const j of all) {
    const fid = map[j.id];
    if (fid) {
      counts[fid] = (counts[fid] ?? 0) + 1;
    } else {
      counts.none++;
    }
  }
  return counts;
}

// ── Notes ─────────────────────────────────────────────────
export function getNotes(): Record<string, string> {
  return read<Record<string, string>>(KEY_NOTES, {});
}

export function getNote(journalId: string): string {
  return getNotes()[journalId] ?? "";
}

export function setNote(journalId: string, note: string): void {
  const notes = getNotes();
  if (note.trim() === "") {
    delete notes[journalId];
  } else {
    notes[journalId] = note;
  }
  write(KEY_NOTES, notes);
}

// ── Research Grid / Board Columns ─────────────────────────
const KEY_RESEARCH_GRID = "jf_research_grid"; // { [journalId]: 'teori' | 'metode' | 'pembanding' }

export type GridCategory = "unread" | "teori" | "metode" | "pembanding";

export const GRID_CATEGORIES: Record<GridCategory, { label: string; color: string; desc: string }> = {
  unread: {
    label: "Belum Dibaca",
    color: "border-t-slate-400 bg-slate-500/5",
    desc: "Referensi baru yang belum dibaca mendalam"
  },
  teori: {
    label: "Teori Utama",
    color: "border-t-blue-500 bg-blue-500/5",
    desc: "Bahan untuk landasan teori di Bab 2"
  },
  metode: {
    label: "Metode Serupa",
    color: "border-t-purple-500 bg-purple-500/5",
    desc: "Referensi metodologi untuk Bab 3"
  },
  pembanding: {
    label: "Hasil Pembanding",
    color: "border-t-emerald-500 bg-emerald-500/5",
    desc: "Data pendukung pembahasan di Bab 4"
  }
};

export function getResearchGridMap(): Record<string, GridCategory> {
  return read<Record<string, GridCategory>>(KEY_RESEARCH_GRID, {});
}

export function classifyJournal(journalId: string, category: GridCategory): void {
  const map = getResearchGridMap();
  map[journalId] = category;
  write(KEY_RESEARCH_GRID, map);
}

// ── Surprise Letters (Kotak Surat Mega) ────────────────────
const KEY_READ_LETTERS = "jf_read_letters";

export interface SurpriseLetter {
  id: string;
  targetCount: number;
  title: string;
  message: string;
  sticker: string;
}

export const SURPRISE_LETTERS: SurpriseLetter[] = [
  {
    id: "letter-1",
    targetCount: 1,
    title: "Langkah Awal 🌸",
    message: "Hore! Referensi pertama berhasil disimpan. Langkah kecil ini adalah awal dari selesainya skripsimu. Mas bangga sama sayang, semangat ya!",
    sticker: "🌱"
  },
  {
    id: "letter-2",
    targetCount: 3,
    title: "Makin Dekat 📚",
    message: "Tiga jurnal tersimpan! Sayang keren banget, fokusnya luar biasa hari ini. Jangan lupa minum air putih dan istirahatkan mata sejenak ya. Mas selalu dukung sayang.",
    sticker: "☕"
  },
  {
    id: "letter-3",
    targetCount: 5,
    title: "Setengah Jalan Bab 2 ✨",
    message: "Sudah ada 5 bahan bacaan! Kumpulan teori ini bakal bikin Bab 2 sayang makin kokoh dan mantap saat bimbingan nanti. Semangat terus sayangku!",
    sticker: "💖"
  },
  {
    id: "letter-4",
    targetCount: 8,
    title: "Pejuang Skripsi Hebat 🎓",
    message: "8 jurnal! Mega hebat sekali. Mas tahu menulis skripsi itu kadang bikin lelah dan pusing, tapi mas yakin Mega pasti bisa menyelesaikannya dengan sangat baik.",
    sticker: "🌟"
  },
  {
    id: "letter-5",
    targetCount: 12,
    title: "Master Referensi 🏆",
    message: "Wow, 12 referensi! Sayang sudah mengumpulkan pustaka yang lengkap banget. Tinggal dirangkai pelan-pelan ya. Setelah ini kita cari makan enak yuk, biar sayang gak stres!",
    sticker: "🍕"
  }
];

export function getReadLetterIds(): string[] {
  return read<string[]>(KEY_READ_LETTERS, []);
}

export function markLetterAsRead(id: string): void {
  const readIds = getReadLetterIds();
  if (!readIds.includes(id)) {
    write(KEY_READ_LETTERS, [...readIds, id]);
  }
}

export function getUnlockedLettersCount(bookmarksCount: number): number {
  return SURPRISE_LETTERS.filter((letter) => bookmarksCount >= letter.targetCount).length;
}

export function getUnreadLettersCount(bookmarksCount: number): number {
  const readIds = getReadLetterIds();
  const unlocked = SURPRISE_LETTERS.filter((letter) => bookmarksCount >= letter.targetCount);
  return unlocked.filter((l) => !readIds.includes(l.id)).length;
}

