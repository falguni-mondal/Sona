"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Languages,
  Loader2,
  Volume2,
} from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import {
  TRANSLATE_LANGUAGES,
  getLanguageLabel,
  translateText,
} from "@/lib/translator";

function formatProviderBadge(provider) {
  if (provider === "browser-ai") return "On-device AI";
  if (provider === "mymemory") return "Fallback translate";
  if (provider === "cache") return "Cached translate";
  if (provider === "passthrough") return "Same language";
  return "Instant translate";
}

export default function TranslatorPanel({
  sourceText,
  setSourceText,
  onSpeakPane,
  onSendToStudio,
  isGenerating,
  speakingSide,
}) {
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("bn");
  const [translatedText, setTranslatedText] = useState("");
  const [detectedLang, setDetectedLang] = useState("");
  const [provider, setProvider] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState("");
  const [copied, setCopied] = useState(false);

  const sourceOptions = useMemo(
    () => [
      { value: "auto", label: "Auto-detect" },
      ...TRANSLATE_LANGUAGES.map((lang) => ({
        value: lang.code,
        label: lang.label,
      })),
    ],
    []
  );

  const targetOptions = useMemo(
    () =>
      TRANSLATE_LANGUAGES.map((lang) => ({
        value: lang.code,
        label: lang.label,
      })),
    []
  );

  const effectiveSourceLang =
    sourceLang === "auto" ? detectedLang || "en" : sourceLang;

  const handleTranslate = async () => {
    const clean = (sourceText || "").trim();
    if (!clean || isTranslating) return;

    setTranslateError("");
    setIsTranslating(true);

    try {
      const result = await translateText({
        text: clean,
        sourceLang,
        targetLang,
      });
      setTranslatedText(result.translatedText);
      setDetectedLang(result.detectedSourceLang || "");
      setProvider(result.provider || "");
    } catch (err) {
      setTranslateError(err?.message || "Could not translate text.");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSwap = () => {
    const nextSource = targetLang;
    const nextTarget =
      sourceLang !== "auto"
        ? sourceLang
        : detectedLang && detectedLang !== targetLang
          ? detectedLang
          : "en";

    setSourceLang(nextSource);
    setTargetLang(nextTarget);
    setDetectedLang("");
    setTranslateError("");

    if (translatedText.trim()) {
      const prevSource = sourceText;
      setSourceText(translatedText);
      setTranslatedText(prevSource);
    }
  };

  const handleCopyTranslated = async () => {
    if (!translatedText.trim()) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-4">
      {/* Language bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            ariaLabel="Source language"
            value={sourceLang}
            options={sourceOptions}
            onChange={(val) => {
              setSourceLang(val);
              setDetectedLang("");
            }}
          />

          <button
            type="button"
            onClick={handleSwap}
            title="Swap source and target languages"
            aria-label="Swap languages"
            className="inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-xl border text-titanium transition-[border-color,color] duration-150 hover:border-cyan-harmonic/60 hover:text-ivory"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-hairline)",
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <CustomSelect
            ariaLabel="Target language"
            value={targetLang}
            options={targetOptions}
            onChange={setTargetLang}
          />
        </div>

        <button
          type="button"
          onClick={handleTranslate}
          disabled={isTranslating || !sourceText.trim()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ivory px-4 py-1.5 text-sm font-semibold text-void transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isTranslating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Translating...
            </>
          ) : (
            <>
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              Translate
            </>
          )}
        </button>
      </div>

      {/* Dual-pane Source & Translated workspace */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {/* Source pane */}
        <div
          className="flex flex-col rounded-2xl border p-3.5"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-hairline)",
          }}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-titanium">
              Source
              {sourceLang === "auto" && detectedLang
                ? ` · ${getLanguageLabel(detectedLang)}`
                : ""}
            </span>
            <span className="text-xs text-titanium tabular-nums">
              {sourceText.length} / 4500
            </span>
          </div>

          <textarea
            data-lenis-prevent
            rows={5}
            maxLength={4500}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleTranslate();
              }
            }}
            placeholder="Type or paste source text... (Ctrl+Enter to translate)"
            className="sona-scroll w-full flex-1 resize-none bg-transparent text-sm leading-relaxed text-ivory placeholder:text-titanium/60 focus:outline-none"
          />

          <div
            className="mt-2.5 flex items-center justify-end border-t pt-2.5"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <button
              type="button"
              disabled={isGenerating || !sourceText.trim()}
              onClick={() =>
                onSpeakPane({
                  side: "source",
                  text: sourceText,
                  langCode: effectiveSourceLang,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium text-ivory transition-[border-color,opacity] duration-150 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
              }}
            >
              {isGenerating && speakingSide === "source" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Speaking...
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Speak source
                </>
              )}
            </button>
          </div>
        </div>

        {/* Translated pane */}
        <div
          className="flex flex-col rounded-2xl border p-3.5"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-hairline)",
          }}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-titanium">
              {getLanguageLabel(targetLang)}
            </span>

            <div className="flex items-center gap-2">
              {provider && (
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-medium text-cyan-harmonic"
                  style={{ backgroundColor: "var(--bg-elevated)" }}
                >
                  {formatProviderBadge(provider)}
                </span>
              )}

              <button
                type="button"
                disabled={!translatedText.trim()}
                onClick={handleCopyTranslated}
                aria-label="Copy translation"
                title="Copy translation"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full p-1 text-titanium transition-[color] duration-150 hover:text-ivory disabled:cursor-not-allowed disabled:opacity-35"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-cyan-harmonic" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <textarea
            data-lenis-prevent
            rows={5}
            maxLength={4500}
            value={translatedText}
            onChange={(e) => setTranslatedText(e.target.value)}
            placeholder="Translation appears here. You can edit it before speaking..."
            className="sona-scroll w-full flex-1 resize-none bg-transparent text-sm leading-relaxed text-ivory placeholder:text-titanium/60 focus:outline-none"
          />

          <div
            className="mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <button
              type="button"
              disabled={!translatedText.trim()}
              onClick={() => onSendToStudio(translatedText, targetLang)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-titanium transition-[color] duration-150 hover:text-ivory disabled:cursor-not-allowed disabled:opacity-35"
            >
              Use in script
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={isGenerating || !translatedText.trim()}
              onClick={() =>
                onSpeakPane({
                  side: "target",
                  text: translatedText,
                  langCode: targetLang,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-pulse px-4 py-1.5 text-xs font-semibold text-accent-ink transition-[filter,transform,opacity] duration-150 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isGenerating && speakingSide === "target" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Speaking...
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Speak translated
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {translateError && (
        <p role="alert" className="text-sm text-amber-pulse">
          {translateError}
        </p>
      )}
    </div>
  );
}