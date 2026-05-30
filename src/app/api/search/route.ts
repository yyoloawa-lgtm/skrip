import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { hfChat } from "@/lib/hf-client";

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

// In-memory cache for fast subsequent searches
const searchCache = new Map<string, { data: any; expiry: number }>();
const CACHE_TTL = 1000 * 60 * 10; // Cache for 10 minutes

async function translateQueryWithAI(rawQuery: string): Promise<string> {
  if (!process.env.HF_TOKEN) return rawQuery;
  try {
    const text = await hfChat([
      {
        role: "system",
        content:
          "Anda adalah asisten akademik. Ubah input pengguna menjadi 1-3 kata kunci akademis singkat dalam bahasa Indonesia untuk dicari di database jurnal. Abaikan bahasa gaul, kata sambung, angka bab, dan kata tanya. Balas HANYA dengan kata kunci, tanpa penjelasan.",
      },
      {
        role: "user",
        content: rawQuery,
      },
    ], { max_tokens: 60, temperature: 0.1 });
    return text.replace(/^[\"']|[\"']$/g, "").trim() || rawQuery;
  } catch (error) {
    console.error("HF AI Translation Error:", error);
    return rawQuery;
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  let query = searchParams.get("q");
  const page = searchParams.get("page") || "1";
  let startYear = searchParams.get("startYear");
  let endYear = searchParams.get("endYear");
  const searchType = searchParams.get("type") || "default"; // default | title | abstract
  const useAI = searchParams.get("ai") !== "false";

  // Sanitize year filters to ensure they are valid 4-digit years
  if (startYear && !/^\d{4}$/.test(startYear)) startYear = null;
  if (endYear && !/^\d{4}$/.test(endYear)) endYear = null;

  const pageParam = searchParams.get("page") || "1";
  const pageNum = Math.max(1, parseInt(pageParam, 10) || 1);

  if (!query) {
    return NextResponse.json({ error: "Query is required" }, { status: 400 });
  }

  // Check cache first
  const cacheKey = `${query}_${pageNum}_${startYear || ""}_${endYear || ""}_${searchType}_${useAI}`;
  const cachedResponse = searchCache.get(cacheKey);
  if (cachedResponse && Date.now() < cachedResponse.expiry) {
    return NextResponse.json(cachedResponse.data);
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
        page: pageNum,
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
      offset: (pageNum - 1) * 10,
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

    const responseData = {
      results: mergedResults,
      meta: {
        count: totalCount,
        page: pageNum,
        per_page: 20,
        originalQuery: originalQuery,
        actualQuery: query,
        translatedByAI: translatedByAI,
        requestedBab: requestedBab // We can pass this back to UI if needed
      },
    };

    // Clean up cache to prevent memory leaks if it gets too large
    if (searchCache.size > 500) {
      searchCache.clear();
    }

    // Save to cache
    searchCache.set(cacheKey, { data: responseData, expiry: Date.now() + CACHE_TTL });

    return NextResponse.json(responseData);
  } catch (error) {
    console.error("API Fetch Error:", error);
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}
