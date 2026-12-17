export const TRANSLATE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "bn", label: "Bangla (Bengali)" },
  { code: "hi", label: "Hindi" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "zh-CN", label: "Chinese (Simplified)" },
  { code: "zh-TW", label: "Chinese (Traditional)" },
  { code: "ar", label: "Arabic" },
  { code: "pt", label: "Portuguese" },
  { code: "ru", label: "Russian" },
  { code: "it", label: "Italian" },
  { code: "nl", label: "Dutch" },
  { code: "tr", label: "Turkish" },
  { code: "pl", label: "Polish" },
  { code: "vi", label: "Vietnamese" },
  { code: "th", label: "Thai" },
  { code: "id", label: "Indonesian" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "mr", label: "Marathi" },
  { code: "gu", label: "Gujarati" },
  { code: "kn", label: "Kannada" },
  { code: "ml", label: "Malayalam" },
  { code: "pa", label: "Punjabi" },
  { code: "ur", label: "Urdu" },
  { code: "ne", label: "Nepali" },
  { code: "sv", label: "Swedish" },
  { code: "no", label: "Norwegian" },
  { code: "da", label: "Danish" },
  { code: "fi", label: "Finnish" },
  { code: "el", label: "Greek" },
  { code: "he", label: "Hebrew" },
  { code: "cs", label: "Czech" },
  { code: "uk", label: "Ukrainian" },
  { code: "fil", label: "Filipino" },
];

export function getLanguageLabel(code) {
  if (!code || code === "auto") return "Auto-detect";
  const normalized = String(code).toLowerCase();
  const exact = TRANSLATE_LANGUAGES.find(
    (item) => item.code.toLowerCase() === normalized
  );
  if (exact) return exact.label;

  const base = normalized.split("-")[0];
  const baseMatch = TRANSLATE_LANGUAGES.find(
    (item) => item.code.toLowerCase().split("-")[0] === base
  );
  if (baseMatch) return baseMatch.label;

  try {
    const display = new Intl.DisplayNames(["en"], { type: "language" });
    return display.of(base) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

async function tryBrowserBuiltInTranslate({ text, sourceLang, targetLang }) {
  if (typeof window === "undefined" || !("Translator" in window)) {
    return null;
  }

  try {
    let resolvedSource = sourceLang;

    if (resolvedSource === "auto") {
      if (!("LanguageDetector" in window)) return null;
      const detectorAvailability = await window.LanguageDetector.availability();
      if (detectorAvailability !== "available" && detectorAvailability !== "readily") {
        return null;
      }
      const detector = await window.LanguageDetector.create();
      const detections = await detector.detect(text);
      const top = detections?.[0];
      if (!top?.detectedLanguage || (top.confidence || 0) < 0.45) {
        return null;
      }
      resolvedSource = top.detectedLanguage;
    }

    const srcBase = resolvedSource.toLowerCase().split("-")[0];
    const tgtBase = targetLang.toLowerCase().split("-")[0];

    if (srcBase === tgtBase) {
      return {
        translatedText: text,
        detectedSourceLang: resolvedSource,
        provider: "browser-ai",
      };
    }

    const availability = await window.Translator.availability({
      sourceLanguage: srcBase,
      targetLanguage: tgtBase,
    });

    // Only use on-device AI when already downloaded and instant
    if (availability !== "available" && availability !== "readily") {
      return null;
    }

    const translator = await window.Translator.create({
      sourceLanguage: srcBase,
      targetLanguage: tgtBase,
    });
    const translatedText = await translator.translate(text);

    if (!translatedText) return null;

    return {
      translatedText,
      detectedSourceLang: resolvedSource,
      provider: "browser-ai",
    };
  } catch {
    return null;
  }
}

export async function translateText({ text, sourceLang = "auto", targetLang = "bn" }) {
  const cleanText = String(text || "").trim();
  if (!cleanText) {
    throw new Error("Enter text to translate.");
  }

  // Tier 1: Chrome 138+ / Edge 148+ / Opera 122+ on-device Translator API
  const localResult = await tryBrowserBuiltInTranslate({
    text: cleanText,
    sourceLang,
    targetLang,
  });
  if (localResult) return localResult;

  // Tier 2 & 3: Server route (Google gtx primary + MyMemory automatic fallback)
  const res = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: cleanText,
      sourceLang,
      targetLang,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Could not translate text.");
  }

  return {
    translatedText: data.translatedText || "",
    detectedSourceLang: data.detectedSourceLang || sourceLang,
    provider: data.provider || "google-gtx",
  };
}

export function pickBestVoiceForLanguage({
  langCode,
  cloudVoices = [],
  localVoices = [],
  canUseLocal = false,
  preferredEngine = "cloud",
  currentVoiceId = "",
}) {
  const raw = String(langCode || "en").toLowerCase();
  const base = raw.split("-")[0];

  // Keep local Kokoro on PC when speaking English in local mode
  if (base === "en" && canUseLocal && preferredEngine === "local" && localVoices.length > 0) {
    const existingLocal = localVoices.find((v) => v.id === currentVoiceId);
    if (existingLocal) return { engine: "local", voice: existingLocal };
    return { engine: "local", voice: localVoices[0] };
  }

  // Prefer exact locale match first (e.g. zh-TW -> zh-TW, bn -> bn-IN)
  if (raw.includes("-")) {
    const exactLocale = cloudVoices.find(
      (v) => String(v.locale || "").toLowerCase() === raw
    );
    if (exactLocale) return { engine: "cloud", voice: exactLocale };
  }

  // If the currently selected cloud voice already speaks this language, keep it
  const currentCloud = cloudVoices.find(
    (v) =>
      v.id === currentVoiceId &&
      String(v.languageCode || v.id.split("-")[0]).toLowerCase() === base
  );
  if (currentCloud) return { engine: "cloud", voice: currentCloud };

  // Prefer Indian locale for Bengali/Hindi/English when available, else first native match
  const nativeMatches = cloudVoices.filter(
    (v) => String(v.languageCode || v.id.split("-")[0]).toLowerCase() === base
  );

  if (nativeMatches.length > 0) {
    if (base === "bn" || base === "hi") {
      const indianMatch = nativeMatches.find((v) =>
        String(v.locale || v.id).toLowerCase().startsWith(`${base}-in`)
      );
      if (indianMatch) return { engine: "cloud", voice: indianMatch };
    }
    return { engine: "cloud", voice: nativeMatches[0] };
  }

  // Fallback to a Multilingual neural voice if no native locale matched
  const multilingualVoice = cloudVoices.find((v) =>
    /multilingual/i.test(v.id || "")
  );
  if (multilingualVoice) return { engine: "cloud", voice: multilingualVoice };

  return cloudVoices[0]
    ? { engine: "cloud", voice: cloudVoices[0] }
    : { engine: "local", voice: localVoices[0] };
}