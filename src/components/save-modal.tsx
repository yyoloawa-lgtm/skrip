"use client";

import { useState, useEffect, useRef } from "react";
import { FolderPlus, Folder as FolderIcon, X, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  getFolders,
  createFolder,
  FOLDER_COLORS,
  FOLDER_COLOR_LIST,
  type Folder,
  type FolderColor,
  type JournalResult,
} from "@/lib/bookmark-store";

interface SaveModalProps {
  journal: JournalResult;
  onConfirm: (folderId: string | null) => void;
  onClose: () => void;
}

export function SaveModal({ journal, onConfirm, onClose }: SaveModalProps) {
  const [folders, setFolders]         = useState<Folder[]>([]);
  const [selected, setSelected]       = useState<string | null>(null); // null = no folder
  const [creating, setCreating]       = useState(false);
  const [newName, setNewName]         = useState("");
  const [newColor, setNewColor]       = useState<FolderColor>("blue");
  const nameInputRef                  = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFolders(getFolders());
  }, []);

  // Auto-focus name input when creating
  useEffect(() => {
    if (creating) nameInputRef.current?.focus();
  }, [creating]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const handleCreateFolder = () => {
    if (!newName.trim()) return;
    const folder = createFolder(newName.trim(), newColor);
    setFolders((prev) => [...prev, folder]);
    setSelected(folder.id);
    setCreating(false);
    setNewName("");
  };

  const handleConfirm = () => {
    onConfirm(selected);
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="fixed inset-x-4 top-1/2 z-50 -translate-y-1/2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md"
        >
          <div className="rounded-2xl border border-border bg-card shadow-2xl">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">Simpan ke Folder</h2>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {journal.title}
                </p>
              </div>
              <button
                onClick={onClose}
                className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Folder list */}
            <div className="max-h-64 overflow-y-auto px-3 py-3 space-y-1">
              {/* No folder option */}
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent">
                <input
                  type="radio"
                  name="folder"
                  checked={selected === null}
                  onChange={() => setSelected(null)}
                  className="accent-primary"
                />
                <FolderIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Tanpa Folder</span>
              </label>

              {/* Existing folders */}
              {folders.map((f) => {
                const c = FOLDER_COLORS[f.color];
                return (
                  <label
                    key={f.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent"
                  >
                    <input
                      type="radio"
                      name="folder"
                      checked={selected === f.id}
                      onChange={() => setSelected(f.id)}
                      className="accent-primary"
                    />
                    <span className={`h-3 w-3 shrink-0 rounded-full ${c.dot}`} />
                    <span className="text-sm font-medium">{f.name}</span>
                  </label>
                );
              })}

              {/* Create new folder inline */}
              {creating ? (
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2.5">
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
                    placeholder="Nama folder baru..."
                    className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  {/* Color picker */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Warna:</span>
                    <div className="flex gap-1.5">
                      {FOLDER_COLOR_LIST.map((color) => (
                        <button
                          key={color}
                          onClick={() => setNewColor(color)}
                          className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${FOLDER_COLORS[color].dot} ${
                            newColor === color
                              ? "ring-2 ring-offset-2 ring-offset-card ring-current scale-110"
                              : ""
                          }`}
                          aria-label={color}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleCreateFolder}
                      disabled={!newName.trim()}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
                    >
                      <Check className="h-3.5 w-3.5" /> Buat
                    </button>
                    <button
                      onClick={() => { setCreating(false); setNewName(""); }}
                      className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-transparent px-3 text-xs font-medium transition-colors hover:bg-accent"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-primary transition-colors hover:bg-primary/10"
                >
                  <FolderPlus className="h-4 w-4" />
                  Buat Folder Baru
                </button>
              )}
            </div>

            {/* Footer */}
            <div className="flex gap-2 border-t border-border px-5 py-4">
              <button
                onClick={onClose}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-md border border-input bg-transparent text-sm font-medium transition-colors hover:bg-accent"
              >
                Batal
              </button>
              <button
                onClick={handleConfirm}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Simpan
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
