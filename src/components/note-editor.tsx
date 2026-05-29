"use client";

import { useState, useRef, useEffect } from "react";
import { StickyNote, ChevronDown, ChevronUp, Check } from "lucide-react";
import { getNote, setNote } from "@/lib/bookmark-store";

interface NoteEditorProps {
  journalId: string;
  /** Called after a note is saved, so parent can re-render if needed */
  onSave?: (note: string) => void;
}

export function NoteEditor({ journalId, onSave }: NoteEditorProps) {
  const [open, setOpen]     = useState(false);
  const [note, setNoteState]  = useState("");
  const [saved, setSaved]     = useState(false);
  const textareaRef           = useRef<HTMLTextAreaElement>(null);

  // Load from store on mount or when journalId changes
  useEffect(() => {
    setNoteState(getNote(journalId));
    setOpen(false);
  }, [journalId]);

  // Auto-focus textarea when expanded
  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open]);

  const handleBlur = () => {
    setNote(journalId, note);
    onSave?.(note);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const preview = note.trim().slice(0, 60) + (note.trim().length > 60 ? "…" : "");
  const hasNote = note.trim().length > 0;

  return (
    <div className="mt-3 border-t border-border pt-3">
      {/* Toggle button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 text-left text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <StickyNote className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">
          {hasNote && !open ? (
            <span className="italic text-foreground/70">{preview}</span>
          ) : hasNote ? (
            "Edit Catatan"
          ) : (
            "Tambah Catatan Pribadi"
          )}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 opacity-50" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        )}
      </button>

      {/* Editor */}
      {open && (
        <div className="mt-2 space-y-1.5">
          <textarea
            ref={textareaRef}
            value={note}
            onChange={(e) => setNoteState(e.target.value)}
            onBlur={handleBlur}
            placeholder="Tulis catatan pribadi untuk jurnal ini... (mis: relevan untuk bab 3, metodologi kuantitatif)"
            rows={3}
            className="w-full resize-none rounded-lg border border-input bg-muted/40 px-3 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/50 focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-colors"
          />
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground/60">
              Otomatis tersimpan saat klik di luar
            </p>
            {saved && (
              <span className="flex items-center gap-1 text-xs text-green-500">
                <Check className="h-3 w-3" /> Tersimpan
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
