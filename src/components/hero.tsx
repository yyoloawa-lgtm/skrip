"use client";

import { Suspense } from "react";
import { motion } from "framer-motion";
import { SearchBar } from "./search-bar";
import { SearchHistory } from "./search-history";
import { Heart, BookOpen } from "lucide-react";

function SearchBarFallback() {
  return (
    <div className="h-14 w-full max-w-3xl animate-pulse rounded-full border border-input bg-muted" />
  );
}

export function Hero() {
  return (
    <section className="relative flex flex-col items-center justify-center py-14 px-4 text-center md:py-32">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center">
        <div className="h-[400px] w-[600px] md:h-[500px] md:w-[800px] rounded-[100%] bg-primary/10 blur-[100px] md:blur-[140px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="max-w-3xl space-y-5"
      >
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-3 py-1.5 text-xs sm:text-sm text-muted-foreground max-w-full overflow-hidden"
        >
          <Heart className="h-3.5 w-3.5 shrink-0 text-primary fill-primary" />
          <span className="truncate">Dibuat khusus untuk Mega Pratiwi &nbsp;🌸</span>
        </motion.div>

        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
          Halo, Sayang~{" "}
          <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            Mau cari apa hari ini?
          </span>
        </h1>

        <p className="mx-auto max-w-[600px] text-sm text-muted-foreground sm:text-base md:text-lg">
          Ini tempat khusus buat sayang untuk cari jurnal & referensi ilmiah
          dengan mudah. Semangat skripsiannya ya, mas bakalan selalu support.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.25 }}
        className="mt-10 w-full max-w-3xl"
      >
        <Suspense fallback={<SearchBarFallback />}>
          <SearchBar />
        </Suspense>
      </motion.div>

      {/* Search History */}
      <Suspense fallback={null}>
        <SearchHistory />
      </Suspense>

      {/* Soft personal stats */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.45 }}
        className="mt-10 flex w-full overflow-x-auto pb-2 gap-x-6 gap-y-3 justify-center flex-wrap items-center text-sm text-muted-foreground"
      >
        {[
          { label: "Jurnal tersedia", value: "250M+", icon: "📚" },
          { label: "Gratis selamanya", value: "100%", icon: "🎁" },
          { label: "Dibuat dengan", value: "Cinta", icon: "❤️" },
          { label: "Khusus untuk", value: "Mega Pratiwi", icon: "🌸" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center gap-0.5">
            <span className="text-lg">{stat.icon}</span>
            <span className="text-lg font-bold text-foreground">{stat.value}</span>
            <span className="text-xs">{stat.label}</span>
          </div>
        ))}
      </motion.div>
    </section>
  );
}
