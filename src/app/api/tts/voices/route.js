import { MsEdgeTTS } from "msedge-tts";
import { EDGE_VOICES } from "@/data/voices";

export const runtime = "nodejs";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
let cachedCatalog = null;
let cachedAt = 0;

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

const CURATED_ORDER = new Map(
  EDGE_VOICES.map((voice, idx) => [voice.id, { index: idx, meta: voice }])
);

function parseVoiceDisplay(shortName, locale) {
  const parts = String(locale || "").split("-");
  const langCode = (parts[0] || "en").toLowerCase();
  const regionCode = (parts[parts.length - 1] || "").toUpperCase();

  let language = langCode.toUpperCase();
  try {
    language = languageNames.of(langCode) || language;
  } catch {
    // Keep fallback code
  }

  let region = "";
  if (/^[A-Z]{2}\$/.test(regionCode)) {
    try {
      region = regionNames.of(regionCode) || regionCode;
    } catch {
      region = regionCode;
    }
  }

  const accent = region ? `${language} (${region})` : language;

  // Extract clean voice name from ShortName, e.g. "en-IN-NeerjaExpressiveNeural" -> "Neerja Expressive"
  const rawSegment = String(shortName || "").split("-").pop() || shortName;
  const cleanName = rawSegment
    .replace(/Neural\$/i, "")
    .replace(/([a-z])([A-Z])/g, "\$1 \$2")
    .trim();

  return {
    name: cleanName || shortName,
    languageCode: langCode,
    language,
    accent,
  };
}

function normalizeEdgeVoice(raw) {
  const id = raw?.ShortName;
  if (!id) return null;

  const curated = CURATED_ORDER.get(id);
  const locale = raw.Locale || id.split("-").slice(0, 2).join("-");
  const parsed = parseVoiceDisplay(id, locale);

  const personalities = Array.isArray(raw?.VoiceTag?.VoicePersonalities)
    ? raw.VoiceTag.VoicePersonalities.filter(Boolean).slice(0, 2)
    : [];
  const categories = Array.isArray(raw?.VoiceTag?.ContentCategories)
    ? raw.VoiceTag.ContentCategories.filter(Boolean).slice(0, 2)
    : [];

  const derivedTone =
    personalities.length > 0
      ? personalities.join(", ")
      : categories.length > 0
        ? categories.join(", ")
        : "Neural studio";

  return {
    id,
    name: curated?.meta?.name || parsed.name,
    locale,
    languageCode: parsed.languageCode,
    language: parsed.language,
    accent: curated?.meta?.accent || parsed.accent,
    gender: raw.Gender || curated?.meta?.gender || "Neutral",
    tone: curated?.meta?.tone || derivedTone,
    engine: "cloud",
  };
}

function getFallbackVoices() {
  return EDGE_VOICES.map((voice) => {
    const locale = voice.id.split("-").slice(0, 2).join("-");
    const parsed = parseVoiceDisplay(voice.id, locale);
    return {
      ...voice,
      locale,
      languageCode: parsed.languageCode,
      language: parsed.language,
    };
  });
}

export async function GET() {
  const now = Date.now();

  if (cachedCatalog && now - cachedAt < CACHE_TTL_MS) {
    return Response.json(
      {
        voices: cachedCatalog,
        count: cachedCatalog.length,
        source: "cache",
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
        },
      }
    );
  }

  try {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 10000 });
    const rawVoices = await tts.getVoices();

    const normalized = (Array.isArray(rawVoices) ? rawVoices : [])
      .map(normalizeEdgeVoice)
      .filter(Boolean);

    if (normalized.length === 0) {
      throw new Error("Voice catalog returned empty.");
    }

    normalized.sort((a, b) => {
      const aCurated = CURATED_ORDER.get(a.id);
      const bCurated = CURATED_ORDER.get(b.id);
      if (aCurated && bCurated) return aCurated.index - bCurated.index;
      if (aCurated) return -1;
      if (bCurated) return 1;

      const langCmp = a.language.localeCompare(b.language);
      if (langCmp !== 0) return langCmp;

      const accentCmp = a.accent.localeCompare(b.accent);
      if (accentCmp !== 0) return accentCmp;

      return a.name.localeCompare(b.name);
    });

    cachedCatalog = normalized;
    cachedAt = now;

    return Response.json(
      {
        voices: normalized,
        count: normalized.length,
        source: "live",
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
        },
      }
    );
  } catch {
    const fallback = getFallbackVoices();
    return Response.json(
      {
        voices: fallback,
        count: fallback.length,
        source: "fallback",
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=300",
        },
      }
    );
  }
}