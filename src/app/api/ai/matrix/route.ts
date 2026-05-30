import { NextRequest, NextResponse } from "next/server";
import { hfChat, extractJSON } from "@/lib/hf-client";

const cache = new Map<string, { data: any; expiry: number }>();
const TTL = 1000 * 60 * 60 * 24;

export async function POST(req: NextRequest) {
  try {
    const { journals } = await req.json();
    if (!journals || journals.length < 2) {
      return NextResponse.json({ error: "Minimal 2 jurnal" }, { status: 400 });
    }

    const ids = journals.map((j: any) => j.id).sort().join(",");
    const cacheKey = `matrix_${ids}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return NextResponse.json(cached.data);
    }

    const journalList = journals.map((j: any, i: number) =>
      `${i + 1}. Judul: ${j.title} | Tahun: ${j.year} | Penulis: ${j.authors || "-"} | Abstrak: ${(j.snippet || "").slice(0, 200)}`
    ).join("\n");

    const prompt = `Buat literature matrix untuk jurnal-jurnal berikut. Ekstrak informasi dari abstrak dengan cermat.

${journalList}

Balas HANYA dengan JSON array berikut (tidak ada teks lain):
[
  {
    "index": 1,
    "authors": "Nama penulis singkat (Lastname, Year)",
    "year": 2023,
    "method": "Metode penelitian yang digunakan",
    "dataset": "Dataset atau sampel yang digunakan",
    "result": "Hasil utama penelitian dalam 1 kalimat singkat"
  }
]

Buat ${journals.length} entri, satu per jurnal. Jika informasi tidak tersedia, isi dengan "-".`;

    const raw = await hfChat(
      [{ role: "user", content: prompt }],
      { max_tokens: 1024, temperature: 0.2 }
    );

    let rows: any[];
    try {
      rows = JSON.parse(extractJSON(raw));
      if (!Array.isArray(rows)) throw new Error("Not array");
    } catch {
      rows = journals.map((j: any, i: number) => ({
        index: i + 1,
        authors: j.authors?.split(",")[0] || "Unknown",
        year: j.year,
        method: "-",
        dataset: "-",
        result: j.snippet?.slice(0, 80) || "-",
      }));
    }

    const data = { rows };
    if (cache.size > 100) cache.clear();
    cache.set(cacheKey, { data, expiry: Date.now() + TTL });

    return NextResponse.json(data);
  } catch (err) {
    console.error("Matrix error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
