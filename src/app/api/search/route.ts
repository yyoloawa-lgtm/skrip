import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Helper: decode OpenAlex inverted abstract to plain text
function decodeAbstract(invertedIndex: Record<string, number[]> | null): string {
  if (!invertedIndex) return "";
  const wordList: [string, number][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      wordList.push([word, pos]);
    }
  }
  wordList.sort((a, b) => a[1] - b[1]);
  return wordList
    .map((w) => w[0])
    .join(" ")
    .slice(0, 300);
}

// Initialize Gemini
const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

async function translateQueryWithAI(rawQuery: string): Promise<string> {
  if (!genAI) return rawQuery; // Fallback if no API key
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `Anda adalah asisten akademik. Pengguna mengetik kalimat ini di mesin pencari jurnal:
"${rawQuery}"

Tugas Anda:
Terjemahkan kalimat di atas menjadi 1-3 kata kunci akademis singkat (bahasa Indonesia atau Inggris) yang sangat akurat untuk dicari di database jurnal (seperti Google Scholar atau OpenAlex).
Abaikan bahasa gaul, kata sambung, angka bab (seperti "bab 3", "bab 2"), atau kata tanya.
Hanya balas dengan kata kunci tersebut. Jangan beri penjelasan apapun.

Contoh:
Input: "gimana cara ngurusin sampah plastik di desa"
Output: pengelolaan limbah plastik pedesaan

Input: "bab 3 tentang sampah"
Output: pengelolaan sampah OR metode penelitian sampah
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    // Bersihkan karakter aneh jika AI menambahkan quotes
    return text.replace(/^["']|["']$/g, '');
  } catch (error) {
    console.error("Gemini AI Translation Error:", error);
    return rawQuery; // Fallback to original
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  let query = searchParams.get("q");
  const page = searchParams.get("page") || "1";
  const startYear = searchParams.get("startYear");
  const endYear = searchParams.get("endYear");
  const searchType = searchParams.get("type") || "default"; // default | title | abstract
  const useAI = searchParams.get("ai") !== "false";

  if (!query) {
    return NextResponse.json({ error: "Query is required" }, { status: 400 });
  }

  let originalQuery = query;
  let translatedByAI = false;

  try {
    // 1. Jika mode AI diaktifkan, terjemahkan kueri
    if (useAI) {
      const aiTranslated = await translateQueryWithAI(query);
      if (aiTranslated && aiTranslated.toLowerCase() !== query.toLowerCase()) {
        query = aiTranslated;
        translatedByAI = true;
      }
    }

    const filters: string[] = [];

    // Choose search field based on searchType
    if (searchType === "title") {
      filters.push(`title.search:${query}`);
    } else if (searchType === "abstract") {
      filters.push(`abstract.search:${query}`);
    } else {
      // "default" = search in title + abstract
      filters.push(`default.search:${query}`);
    }

    // Add year range filter
    if (startYear || endYear) {
      filters.push(`publication_year:${startYear || ""}-${endYear || ""}`);
    }

    const filterString = filters.join(",");

    const response = await axios.get("https://api.openalex.org/works", {
      params: {
        filter: filterString,
        page,
        per_page: 10,
        sort: "relevance_score:desc",
      },
    });

    const data = response.data;

    // Format the response
    const formattedResults = data.results.map((work: any) => ({
      id: work.id,
      title: work.title,
      year: work.publication_year,
      source: work.primary_location?.source?.display_name || "Unknown Source",
      url: work.primary_location?.landing_page_url || work.id,
      authors: work.authorships
        ?.slice(0, 5)
        .map((a: any) => a.author.display_name)
        .join(", ") + (work.authorships?.length > 5 ? " et al." : ""),
      snippet: decodeAbstract(work.abstract_inverted_index) || "Abstrak tidak tersedia.",
      citationCount: work.cited_by_count || 0,
      doi: work.doi || null,
    }));

    return NextResponse.json({
      results: formattedResults,
      meta: {
        count: data.meta.count,
        page: data.meta.page,
        per_page: data.meta.per_page,
        originalQuery: originalQuery,
        actualQuery: query,
        translatedByAI: translatedByAI,
      },
    });
  } catch (error) {
    console.error("OpenAlex API Error:", error);
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}
