import { NextRequest, NextResponse } from "next/server";
import { hfChat, extractJSON } from "@/lib/hf-client";

const cache = new Map<string, { data: any; expiry: number }>();
const TTL = 1000 * 60 * 60 * 24;

export async function POST(req: NextRequest) {
  try {
    const { journals, matrixRows } = await req.json();
    if (!journals || journals.length < 2) {
      return NextResponse.json({ error: "Minimal 2 jurnal" }, { status: 400 });
    }

    const ids = journals.map((j: any) => j.id).sort().join(",");
    const cacheKey = `gap_${ids}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return NextResponse.json(cached.data);
    }

    const methodList = (matrixRows || []).map((r: any) => r.method).filter(Boolean).join(", ");
    const journalSummaries = journals.map((j: any) =>
      `- ${j.title} (${j.year}): ${(j.snippet || "").slice(0, 150)}`
    ).join("\n");

    const prompt = `Kamu adalah peneliti akademik senior. Analisis kumpulan jurnal berikut dan temukan research gap serta peluang penelitian baru.

Jurnal yang dianalisis:
${journalSummaries}

Metode yang dominan digunakan: ${methodList || "Beragam"}

Berikan analisis mendalam. Balas HANYA dengan JSON berikut:
{
  "gaps": [
    {
      "type": "gap",
      "content": "Deskripsi research gap yang ditemukan",
      "confidence": 85
    },
    {
      "type": "opportunity",
      "content": "Peluang penelitian yang bisa dimanfaatkan",
      "confidence": 78
    },
    {
      "type": "novelty",
      "content": "Saran novelty atau kontribusi baru yang bisa dibuat",
      "confidence": 90
    }
  ],
  "recommendations": [
    {
      "title": "Judul penelitian yang direkomendasikan",
      "reason": "Alasan mengapa penelitian ini penting",
      "category": "must"
    },
    {
      "title": "Judul penelitian pendukung",
      "reason": "Alasan pentingnya",
      "category": "support"
    },
    {
      "title": "Penelitian berpotensi novelty tinggi",
      "reason": "Mengapa ini berpotensi novel",
      "category": "novelty"
    }
  ]
}

Pastikan: gaps berisi 2-4 item (campuran gap/opportunity/novelty), recommendations berisi 3-5 item. confidence adalah angka 60-99.`;

    const raw = await hfChat(
      [{ role: "user", content: prompt }],
      { max_tokens: 1200, temperature: 0.4 }
    );

    let data: any;
    try {
      data = JSON.parse(extractJSON(raw));
      if (!data.gaps || !data.recommendations) throw new Error("Invalid structure");
    } catch {
      data = {
        gaps: [
          { type: "gap", content: "Analisis sedang diproses. Coba lagi.", confidence: 70 },
        ],
        recommendations: [],
      };
    }

    if (cache.size > 100) cache.clear();
    cache.set(cacheKey, { data, expiry: Date.now() + TTL });

    return NextResponse.json(data);
  } catch (err) {
    console.error("Gap analysis error:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
