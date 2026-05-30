import { NextRequest, NextResponse } from "next/server";
import { hfChat, extractJSON } from "@/lib/hf-client";

// In-memory cache: key → { data, expiry }
const cache = new Map<string, { data: any; expiry: number }>();
const TTL = 1000 * 60 * 60 * 24; // 24 hours

export async function POST(req: NextRequest) {
  try {
    const { journal, query } = await req.json();
    if (!journal) return NextResponse.json({ error: "journal required" }, { status: 400 });

    const cacheKey = `insight_${journal.id}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return NextResponse.json(cached.data);
    }

    const prompt = `Analisis jurnal ilmiah berikut dan berikan insight singkat dalam Bahasa Indonesia.

Judul: ${journal.title}
Tahun: ${journal.year}
Sumber: ${journal.source}
Penulis: ${journal.authors}
Sitasi: ${journal.citationCount}
Kata kunci pencarian: ${query || ""}
Abstrak: ${journal.snippet}

Balas HANYA dengan JSON berikut (tidak ada teks lain):
{
  "reasons": ["alasan 1", "alasan 2", "alasan 3"],
  "keywords": ["kata kunci 1", "kata kunci 2", "kata kunci 3"],
  "method": "metode penelitian utama yang digunakan",
  "strengths": "kelebihan utama penelitian ini dalam 1-2 kalimat",
  "limitations": "keterbatasan utama penelitian ini dalam 1-2 kalimat"
}`;

    const raw = await hfChat(
      [{ role: "user", content: prompt }],
      { max_tokens: 512, temperature: 0.3 }
    );

    let data: any;
    try {
      data = JSON.parse(extractJSON(raw));
    } catch {
      data = {
        reasons: ["Relevan dengan topik pencarian", "Diterbitkan di sumber terpercaya"],
        keywords: [],
        method: "Tidak terdeteksi",
        strengths: "Tidak dapat dianalisis saat ini.",
        limitations: "Tidak dapat dianalisis saat ini.",
      };
    }

    // Clean up cache if too large
    if (cache.size > 200) cache.clear();
    cache.set(cacheKey, { data, expiry: Date.now() + TTL });

    return NextResponse.json(data);
  } catch (err) {
    console.error("AI Insight error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
