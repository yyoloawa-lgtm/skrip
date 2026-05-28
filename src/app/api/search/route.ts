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

// Initialize Gemini (Gemini 1.5 Flash has a very high free limit: 15 req/min, 1500 req/day)
const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

async function translateQueryWithAI(rawQuery: string): Promise<string> {
  if (!genAI) return rawQuery; // Fallback if no API key
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `Anda adalah asisten akademik. Pengguna mengetik kalimat ini di mesin pencari jurnal:
"${rawQuery}"

Tugas Anda:
Terjemahkan kalimat di atas menjadi 1-3 kata kunci akademis singkat (bahasa Indonesia) yang sangat akurat untuk dicari di database jurnal.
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

  // Cek apakah query mengandung "bab 1", "bab 2", dsb
  const babMatch = originalQuery.match(/(bab\s*\d+)/i);
  const requestedBab = babMatch ? babMatch[1].toLowerCase() : null;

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

    // --- Fetch OpenAlex ---
    const openAlexPromise = axios.get("https://api.openalex.org/works", {
      params: {
        filter: filterString,
        page,
        per_page: 10,
        sort: "relevance_score:desc",
      },
    }).then(res => res.data).catch(err => {
      console.error("OpenAlex Error:", err.message);
      return { results: [], meta: { count: 0 } };
    });

    // --- Fetch Crossref ---
    const crossrefParams: any = {
      rows: 10,
      offset: (parseInt(page as string) - 1) * 10,
      select: "DOI,title,author,published,container-title,URL,is-referenced-by-count,abstract"
    };

    if (searchType === "title") {
      crossrefParams["query.title"] = query;
    } else if (searchType === "abstract") {
      crossrefParams["query.abstract"] = query;
    } else {
      crossrefParams.query = query;
    }

    const crFilters = [];
    if (startYear) crFilters.push(`from-pub-date:${startYear}-01-01`);
    if (endYear) crFilters.push(`until-pub-date:${endYear}-12-31`);
    if (crFilters.length > 0) {
      crossrefParams.filter = crFilters.join(",");
    }

    const crossrefPromise = axios.get("https://api.crossref.org/works", {
      params: crossrefParams
    }).then(res => res.data.message).catch(err => {
      console.error("Crossref Error:", err.message);
      return { items: [], "total-results": 0 };
    });

    // Wait for both APIs
    const [openAlexData, crossrefData] = await Promise.all([openAlexPromise, crossrefPromise]);

    // Function to rewrite URL if a specific "bab" was requested
    const getFinalUrl = (originalUrl: string, title: string) => {
      if (requestedBab) {
        // Buat pencarian google spesifik untuk PDF file "bab X" dari jurnal tersebut
        return `https://www.google.com/search?q=filetype:pdf+"${requestedBab}"+"${encodeURIComponent(title)}"`;
      }
      return originalUrl;
    };

    // Format OpenAlex Results
    const oaResults = openAlexData.results.map((work: any) => {
      const title = work.title || "No Title";
      const rawUrl = work.primary_location?.landing_page_url || work.id;
      return {
        id: work.id,
        title,
        year: work.publication_year,
        source: work.primary_location?.source?.display_name || "Unknown Source",
        url: getFinalUrl(rawUrl, title),
        authors: work.authorships
          ?.slice(0, 5)
          .map((a: any) => a.author.display_name)
          .join(", ") + (work.authorships?.length > 5 ? " et al." : ""),
        snippet: decodeAbstract(work.abstract_inverted_index) || "Abstrak tidak tersedia.",
        citationCount: work.cited_by_count || 0,
        doi: work.doi || null,
        sourceName: "OpenAlex"
      };
    });

    // Format Crossref Results
    const crResults = (crossrefData.items || []).map((item: any) => {
      let year = null;
      if (item.published && item.published["date-parts"] && item.published["date-parts"][0]) {
        year = item.published["date-parts"][0][0];
      }
      let authors = "";
      if (item.author) {
        authors = item.author.slice(0, 5).map((a: any) => {
          return a.given ? `${a.given} ${a.family}` : a.family;
        }).join(", ") + (item.author.length > 5 ? " et al." : "");
      }

      let snippet = "Abstrak tidak tersedia.";
      if (item.abstract) {
        snippet = item.abstract.replace(/<[^>]+>/g, '').slice(0, 300);
      }

      const title = item.title ? item.title[0] : "No Title";
      const rawUrl = item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : "");

      return {
        id: item.URL || item.DOI || Math.random().toString(),
        title,
        year: year || 0,
        source: item["container-title"] ? item["container-title"][0] : "Crossref",
        url: getFinalUrl(rawUrl, title),
        authors: authors,
        snippet: snippet,
        citationCount: item["is-referenced-by-count"] || 0,
        doi: item.DOI ? `https://doi.org/${item.DOI}` : null,
        sourceName: "Crossref"
      };
    }).filter((r: any) => r.title !== "No Title");

    // Combine and interleave results
    const mergedResults = [];
    const maxLength = Math.max(oaResults.length, crResults.length);
    for (let i = 0; i < maxLength; i++) {
      if (oaResults[i]) mergedResults.push(oaResults[i]);
      if (crResults[i]) mergedResults.push(crResults[i]);
    }

    const totalCount = (openAlexData.meta?.count || 0) + (crossrefData["total-results"] || 0);

    return NextResponse.json({
      results: mergedResults,
      meta: {
        count: totalCount,
        page: parseInt(page as string),
        per_page: 20,
        originalQuery: originalQuery,
        actualQuery: query,
        translatedByAI: translatedByAI,
        requestedBab: requestedBab // We can pass this back to UI if needed
      },
    });
  } catch (error) {
    console.error("API Fetch Error:", error);
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}
