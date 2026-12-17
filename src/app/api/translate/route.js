export const runtime = "nodejs";

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_ENTRIES = 300;
const responseCache = new Map();

const LANG_CODE_REGEX = /^(auto|[a-z]{2,3}(?:-[A-Za-z]{2,4})?)$/;

function getCached(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, timestamp: Date.now() });
}

function chunkText(text, maxLen = 1400) {
  if (text.length <= maxLen) return [text];

  const paragraphs = text.split(/(\n\n+)/);
  const chunks = [];
  let current = "";

  for (const part of paragraphs) {
    if (current.length + part.length <= maxLen) {
      current += part;
      continue;
    }

    if (current.trim()) {
      chunks.push(current);
      current = "";
    }

    if (part.length <= maxLen) {
      current = part;
      continue;
    }

    // Split long paragraph on sentence boundaries
    const sentences = part.split(/(?<=[.!?।。！？])\s+/);
    for (const sentence of sentences) {
      if (current.length + sentence.length + 1 <= maxLen) {
        current = current ? `${current} ${sentence}` : sentence;
      } else {
        if (current.trim()) chunks.push(current);
        if (sentence.length <= maxLen) {
          current = sentence;
        } else {
          // Hard split very long unbroken string
          for (let i = 0; i < sentence.length; i += maxLen) {
            chunks.push(sentence.slice(i, i + maxLen));
          }
          current = "";
        }
      }
    }
  }

  if (current.trim()) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

function guessScriptLang(text) {
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa";
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  if (/[\u0E00-\u0E7F]/.test(text)) return "th";
  if (/[\u0370-\u03FF]/.test(text)) return "el";
  if (/[\u0590-\u05FF]/.test(text)) return "he";
  return "en";
}

async function translateChunkGoogleGtx(chunk, sourceLang, targetLang) {
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", sourceLang);
  url.searchParams.set("tl", targetLang);
  url.searchParams.set("dt", "t");
  url.searchParams.set("q", chunk);

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      "User-Agent": "Mozilla/5.0",
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Google translate responded with ${res.status}`);
  }

  const data = await res.json();
  const segments = Array.isArray(data?.[0]) ? data[0] : [];
  const translated = segments
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
    .join("");

  if (!translated) {
    throw new Error("Empty translation returned from primary provider.");
  }

  const detectedSourceLang =
    typeof data?.[2] === "string" && data[2] ? data[2] : sourceLang;

  return { translated, detectedSourceLang };
}

async function translateChunkMyMemory(chunk, sourceLang, targetLang) {
  const resolvedSource =
    sourceLang === "auto" ? guessScriptLang(chunk) : sourceLang;

  if (resolvedSource.toLowerCase() === targetLang.toLowerCase()) {
    return { translated: chunk, detectedSourceLang: resolvedSource };
  }

  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", chunk);
  url.searchParams.set("langpair", `${resolvedSource}|${targetLang}`);

  const res = await fetch(url.toString(), {
    method: "GET",
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`MyMemory responded with ${res.status}`);
  }

  const data = await res.json();
  const translated = data?.responseData?.translatedText;

  if (!translated || data?.responseStatus === 429) {
    throw new Error("Fallback translation provider is rate-limited.");
  }

  return {
    translated,
    detectedSourceLang: resolvedSource,
  };
}

export async function POST(request) {
  try {
    const body = await request.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const rawSource =
      typeof body?.sourceLang === "string" ? body.sourceLang.trim() : "auto";
    const rawTarget =
      typeof body?.targetLang === "string" ? body.targetLang.trim() : "en";

    if (!text) {
      return Response.json(
        { error: "Enter text to translate." },
        { status: 400 }
      );
    }

    if (text.length > 4500) {
      return Response.json(
        { error: "Text must be 4,500 characters or fewer per translation." },
        { status: 400 }
      );
    }

    const sourceLang = LANG_CODE_REGEX.test(rawSource) ? rawSource : "auto";
    const targetLang =
      LANG_CODE_REGEX.test(rawTarget) && rawTarget !== "auto"
        ? rawTarget
        : "en";

    if (sourceLang !== "auto" && sourceLang.toLowerCase() === targetLang.toLowerCase()) {
      return Response.json({
        translatedText: text,
        detectedSourceLang: sourceLang,
        provider: "passthrough",
      });
    }

    const cacheKey = `${sourceLang}:${targetLang}:${text}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return Response.json({
        ...cached,
        provider: "cache",
      });
    }

    const chunks = chunkText(text, 1400);

    // Tier 2: Primary keyless Google gtx endpoint
    try {
      const translatedParts = [];
      let detected = sourceLang;

      for (const chunk of chunks) {
        const result = await translateChunkGoogleGtx(
          chunk,
          sourceLang,
          targetLang
        );
        translatedParts.push(result.translated);
        if (detected === "auto" && result.detectedSourceLang) {
          detected = result.detectedSourceLang;
        }
      }

      const payload = {
        translatedText: translatedParts.join(""),
        detectedSourceLang: detected === "auto" ? guessScriptLang(text) : detected,
        provider: "google-gtx",
      };
      setCached(cacheKey, payload);
      return Response.json(payload);
    } catch {
      // Fall through cleanly to Tier 3
    }

    // Tier 3: Automatic keyless MyMemory fallback (smaller 450-char chunks per MyMemory limit)
    const mmChunks = chunkText(text, 450);
    const fallbackParts = [];
    let detected = sourceLang;

    for (const chunk of mmChunks) {
      const result = await translateChunkMyMemory(
        chunk,
        sourceLang,
        targetLang
      );
      fallbackParts.push(result.translated);
      if (detected === "auto" && result.detectedSourceLang) {
        detected = result.detectedSourceLang;
      }
    }

    const payload = {
      translatedText: fallbackParts.join(" "),
      detectedSourceLang: detected === "auto" ? guessScriptLang(text) : detected,
      provider: "mymemory",
    };
    setCached(cacheKey, payload);
    return Response.json(payload);
  } catch (err) {
    return Response.json(
      {
        error:
          err?.message ||
          "Translation service is temporarily unavailable. Please try again.",
      },
      { status: 502 }
    );
  }
}