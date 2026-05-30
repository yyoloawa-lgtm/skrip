"use client";

import { useState, useEffect } from "react";
import { Mail, MailOpen, Lock, X, Heart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  SURPRISE_LETTERS,
  getReadLetterIds,
  markLetterAsRead,
  type SurpriseLetter,
} from "@/lib/bookmark-store";

interface SurpriseModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookmarksCount: number;
  onLetterRead: () => void;
}

export function SurpriseModal({ isOpen, onClose, bookmarksCount, onLetterRead }: SurpriseModalProps) {
  const [readIds, setReadIds] = useState<string[]>([]);
  const [selectedLetter, setSelectedLetter] = useState<SurpriseLetter | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReadIds(getReadLetterIds());
    }
  }, [isOpen]);

  const handleOpenLetter = (letter: SurpriseLetter) => {
    markLetterAsRead(letter.id);
    setSelectedLetter(letter);
    setReadIds((prev) => (prev.includes(letter.id) ? prev : [...prev, letter.id]));
    onLetterRead();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => (selectedLetter ? setSelectedLetter(null) : onClose())}
          className="fixed inset-0 bg-background/80 backdrop-blur-sm -z-10"
        />

        {/* Modal Content */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-2xl transition-all"
        >
          {/* Close Button */}
          <button
            onClick={() => (selectedLetter ? setSelectedLetter(null) : onClose())}
            className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="h-4.5 w-4.5" />
          </button>

          {!selectedLetter ? (
            <div>
              <div className="mb-4 flex items-center gap-2">
                <Heart className="h-5 w-5 text-primary fill-primary animate-pulse" />
                <h3 className="text-lg font-bold tracking-tight">Kotak Surat Mega 🌸</h3>
              </div>
              <p className="mb-6 text-sm text-muted-foreground">
                Kumpulkan jurnal ilmiah sebanyak-banyaknya untuk membuka pesan rahasia dan penyemangat dari Mas.
              </p>

              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                {SURPRISE_LETTERS.map((letter) => {
                  const isUnlocked = bookmarksCount >= letter.targetCount;
                  const isRead = readIds.includes(letter.id);

                  return (
                    <button
                      key={letter.id}
                      disabled={!isUnlocked}
                      onClick={() => handleOpenLetter(letter)}
                      className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-all ${
                        isUnlocked
                          ? "border-primary/20 bg-primary/5 hover:bg-primary/10 cursor-pointer"
                          : "border-border bg-muted/30 opacity-60 cursor-not-allowed"
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background border shadow-sm">
                        {!isUnlocked ? (
                          <Lock className="h-4 w-4 text-muted-foreground" />
                        ) : isRead ? (
                          <MailOpen className="h-4.5 w-4.5 text-muted-foreground" />
                        ) : (
                          <Mail className="h-4.5 w-4.5 text-primary fill-primary/10 animate-bounce" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-sm">
                            {isUnlocked ? letter.title : "Surat Terkunci"}
                          </span>
                          {!isUnlocked && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {letter.targetCount} Jurnal
                            </span>
                          )}
                          {isUnlocked && !isRead && (
                            <span className="h-2 w-2 rounded-full bg-primary" />
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground mt-0.5">
                          {isUnlocked
                            ? "Klik untuk membuka surat penyemangat..."
                            : `Simpan minimal ${letter.targetCount} jurnal untuk membuka surat ini.`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            // Individual Letter View
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center py-6 text-center"
            >
              <div className="text-5xl mb-4 select-none animate-bounce">{selectedLetter.sticker}</div>
              <h4 className="text-xl font-bold mb-3 text-primary">{selectedLetter.title}</h4>
              
              <div className="relative my-4 max-w-sm rounded-xl border border-primary/20 bg-primary/5 p-5 text-sm leading-relaxed text-foreground italic shadow-inner">
                <span className="absolute -left-2 -top-2 text-3xl text-primary/30 select-none">“</span>
                <p className="relative z-10 px-2">{selectedLetter.message}</p>
                <span className="absolute -right-2 -bottom-2 text-3xl text-primary/30 select-none">”</span>
              </div>

              <button
                onClick={() => setSelectedLetter(null)}
                className="mt-6 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-lg hover:bg-primary/90 transition-all active:scale-95"
              >
                Kembali ke Kotak Surat
              </button>
            </motion.div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
