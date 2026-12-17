"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  BookOpen,
  Languages,
  Loader2,
  Pause,
  Play,
  Search,
  Star,
  Volume2,
  X,
} from "lucide-react";
import AudioWaveform from "@/components/AudioWaveform";
import CustomSlider from "@/components/CustomSlider";
import CustomSelect from "@/components/CustomSelect";
import CustomProgressBar from "@/components/CustomProgressBar";
import ExportAudioMenu from "@/components/ExportAudioMenu";
import TranslatorPanel from "@/components/TranslatorPanel";
import GlossaryDrawer from "@/components/GlossaryDrawer";
import { StudioMicDoodleSVG } from "@/components/AcousticDoodles";
import { ALL_VOICES, SAMPLE_SCRIPTS } from "@/data/voices";
import { pickBestVoiceForLanguage } from "@/lib/translator";
import {
  applyPronunciationGlossary,
  loadGlossaryRules,
  saveGlossaryRules,
} from "@/lib/pronunciationGlossary";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const FAVORITES_STORAGE_KEY = "sona_favorite_voices_v1";

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function StudioSection({
  tts,
  text,
  setText,
  selectedVoiceId,
  setSelectedVoiceId,
  speed,
  setSpeed,
}) {
  const sectionRef = useRef(null);
  const [studioMode, setStudioMode] = useState("script"); // "script" | "translate"
  const [speakingSide, setSpeakingSide] = useState("");
  const [lastSpokenText, setLastSpokenText] = useState("");
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossaryRules, setGlossaryRules] = useState([]);
  const [accentFilter, setAccentFilter] = useState("All");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [voiceQuery, setVoiceQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [cloudVoices, setCloudVoices] = useState(ALL_VOICES.cloud);
  const [cloudCatalogLoading, setCloudCatalogLoading] = useState(false);
  const catalogFetchedRef = useRef(false);

  // Hydrate saved favorites and pronunciation glossary from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.filter((id) => typeof id === "string"));
        }
      }
    } catch {
      // Ignore storage errors in private browsing
    }

    setGlossaryRules(loadGlossaryRules());
  }, []);

  // Load 300+ global Microsoft Neural voices when Cloud engine OR Translate & Dub mode is active
  useEffect(() => {
    if (
      (tts.engine !== "cloud" && studioMode !== "translate") ||
      catalogFetchedRef.current
    ) {
      return;
    }
    catalogFetchedRef.current = true;

    let cancelled = false;
    setCloudCatalogLoading(true);

    fetch("/api/tts/voices")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.voices) && data.voices.length > 0) {
          setCloudVoices(data.voices);
        }
      })
      .catch(() => {
        // Retain curated fallback voices already loaded
      })
      .finally(() => {
        if (!cancelled) setCloudCatalogLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tts.engine, studioMode]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const activeGlossaryCount = useMemo(
    () => glossaryRules.filter((r) => r.enabled !== false).length,
    [glossaryRules],
  );

  const voicesForEngine = useMemo(
    () => (tts.engine === "cloud" ? cloudVoices : ALL_VOICES.local),
    [tts.engine, cloudVoices],
  );

  // Keep selectedVoiceId aligned when switching engines or on mobile Cloud lock
  useEffect(() => {
    const existsInCurrent = voicesForEngine.some(
      (v) => v.id === selectedVoiceId,
    );
    if (!existsInCurrent && voicesForEngine[0]) {
      setSelectedVoiceId(voicesForEngine[0].id);
      setAccentFilter("All");
    }
  }, [voicesForEngine, selectedVoiceId, setSelectedVoiceId]);

  const filterOptions = useMemo(() => {
    if (tts.engine === "cloud") {
      const uniqueLanguages = Array.from(
        new Set(voicesForEngine.map((v) => v.language || v.accent)),
      ).sort((a, b) => a.localeCompare(b));
      return [
        { value: "All", label: "All languages" },
        ...uniqueLanguages.map((lang) => ({ value: lang, label: lang })),
      ];
    }

    const uniqueAccents = Array.from(
      new Set(voicesForEngine.map((v) => v.accent)),
    );
    return [
      { value: "All", label: "All accents" },
      ...uniqueAccents.map((acc) => ({ value: acc, label: acc })),
    ];
  }, [tts.engine, voicesForEngine]);

  const presetOptions = useMemo(
    () =>
      SAMPLE_SCRIPTS.map((item) => ({
        value: item.label,
        label: item.label,
      })),
    [],
  );

  const filteredVoices = useMemo(() => {
    const q = voiceQuery.trim().toLowerCase();

    return voicesForEngine.filter((voice) => {
      if (favoritesOnly && !favoriteSet.has(voice.id)) return false;

      if (accentFilter !== "All") {
        const key =
          tts.engine === "cloud"
            ? voice.language || voice.accent
            : voice.accent;
        if (key !== accentFilter) return false;
      }

      if (!q) return true;

      const haystack = [
        voice.name,
        voice.accent,
        voice.language,
        voice.locale,
        voice.tone,
        voice.gender,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [
    voicesForEngine,
    favoritesOnly,
    favoriteSet,
    accentFilter,
    tts.engine,
    voiceQuery,
  ]);

  const favoriteCountInEngine = useMemo(
    () => voicesForEngine.filter((v) => favoriteSet.has(v.id)).length,
    [voicesForEngine, favoriteSet],
  );

  const activeVoice =
    voicesForEngine.find((v) => v.id === selectedVoiceId) || voicesForEngine[0];

  const toggleFavorite = (voiceId) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(voiceId)
        ? prev.filter((id) => id !== voiceId)
        : [voiceId, ...prev];
      try {
        window.localStorage.setItem(
          FAVORITES_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleAddGlossaryRule = ({ term, pronunciation }) => {
    setGlossaryRules((prev) => {
      const next = [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          term,
          pronunciation,
          enabled: true,
        },
        ...prev,
      ];
      saveGlossaryRules(next);
      return next;
    });
  };

  const handleToggleGlossaryRule = (ruleId) => {
    setGlossaryRules((prev) => {
      const next = prev.map((rule) =>
        rule.id === ruleId ? { ...rule, enabled: rule.enabled === false } : rule,
      );
      saveGlossaryRules(next);
      return next;
    });
  };

  const handleDeleteGlossaryRule = (ruleId) => {
    setGlossaryRules((prev) => {
      const next = prev.filter((rule) => rule.id !== ruleId);
      saveGlossaryRules(next);
      return next;
    });
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Masked header + mic doodle stroke draw on scroll
        const headTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 78%",
            toggleActions: "play none none reverse",
          },
        });

        headTl
          .from(".studio-title-line", {
            yPercent: 105,
            duration: 0.85,
            ease: "power3.out",
          })
          .from(
            ".studio-head-fade",
            {
              y: 20,
              opacity: 0,
              duration: 0.65,
              stagger: 0.08,
              ease: "power3.out",
              clearProps: "transform,opacity",
            },
            "-=0.55",
          )
          .fromTo(
            ".studio-mic .draw-path",
            { strokeDasharray: 1, strokeDashoffset: 1 },
            {
              strokeDashoffset: 0,
              duration: 1.1,
              stagger: 0.06,
              ease: "power2.out",
            },
            "-=0.7",
          );

        // Scrubbed physical arrival of the workbench console
        gsap.fromTo(
          ".studio-console",
          { y: 64, scale: 0.96, opacity: 0.35 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: ".studio-console",
              start: "top 92%",
              end: "top 42%",
              scrub: 1,
            },
          },
        );
      });
    },
    { scope: sectionRef },
  );

  const handleEngineSwitch = (nextEngine) => {
    if (nextEngine === "local" && !tts.canUseLocal) return;
    if (nextEngine === tts.engine) return;
    tts.setEngine(nextEngine);
    tts.setError("");
    setAccentFilter("All");
    setVoiceQuery("");
    setFavoritesOnly(false);
    const nextList = nextEngine === "cloud" ? cloudVoices : ALL_VOICES.local;
    if (nextList[0]) setSelectedVoiceId(nextList[0].id);
  };

  const handleGenerate = async () => {
    setSpeakingSide("");
    const spokenPayload = applyPronunciationGlossary(text, glossaryRules);
    const ok = await tts.synthesize({
      text: spokenPayload,
      voice: activeVoice.id,
      speed,
      voiceLabel: activeVoice.name,
    });
    if (ok) {
      setLastSpokenText(text);
    }
  };

  const handleSpeakTranslatorPane = async ({ side, text: paneText, langCode }) => {
    const clean = (paneText || "").trim();
    if (!clean) return;

    const picked = pickBestVoiceForLanguage({
      langCode,
      cloudVoices,
      localVoices: ALL_VOICES.local,
      canUseLocal: tts.canUseLocal,
      preferredEngine: tts.engine,
      currentVoiceId: selectedVoiceId,
    });

    if (!picked?.voice) return;

    setSpeakingSide(side);
    if (picked.engine !== tts.engine) {
      tts.setEngine(picked.engine);
    }
    setSelectedVoiceId(picked.voice.id);

    try {
      const spokenPayload = applyPronunciationGlossary(clean, glossaryRules);
      const ok = await tts.synthesize({
        text: spokenPayload,
        voice: picked.voice.id,
        speed,
        engineOverride: picked.engine,
        voiceLabel: picked.voice.name,
      });
      if (ok) {
        setLastSpokenText(clean);
      }
    } finally {
      setSpeakingSide("");
    }
  };

  const handleSendTranslatedToStudio = (translatedText, targetLang) => {
    setText(translatedText);
    const picked = pickBestVoiceForLanguage({
      langCode: targetLang,
      cloudVoices,
      localVoices: ALL_VOICES.local,
      canUseLocal: tts.canUseLocal,
      preferredEngine: tts.engine,
      currentVoiceId: selectedVoiceId,
    });
    if (picked?.voice) {
      if (picked.engine !== tts.engine) tts.setEngine(picked.engine);
      setSelectedVoiceId(picked.voice.id);
    }
    setStudioMode("script");
  };

  return (
    <section
      id="studio"
      ref={sectionRef}
      className="relative mx-auto w-full max-w-6xl px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex items-end gap-5">
          <div className="studio-mic hidden w-20 shrink-0 sm:block">
            <StudioMicDoodleSVG
              isPlaying={tts.isPlaying}
              className="h-auto w-full"
            />
          </div>

          <div>
            <h2 className="overflow-hidden font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] text-ivory md:text-[2.25rem]">
              <span className="studio-title-line block">Speech studio</span>
            </h2>
            <p className="studio-head-fade mt-2 max-w-xl text-base text-titanium">
              Write or translate your script, choose a voice model, and export
              studio audio directly to your device.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Synthesis engine"
          className="studio-head-fade inline-flex self-start rounded-full border p-1 md:self-auto"
          style={{
            backgroundColor: "var(--bg-surface-strong)",
            borderColor: "var(--border-hairline)",
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tts.engine === "local"}
            aria-disabled={!tts.canUseLocal}
            disabled={!tts.canUseLocal}
            title={
              tts.canUseLocal
                ? "Run Kokoro-82M locally on your desktop"
                : "Local neural runs on desktop browsers"
            }
            onClick={() => handleEngineSwitch("local")}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-[background-color,color,opacity] duration-200 ${
              !tts.canUseLocal
                ? "cursor-not-allowed text-titanium/45"
                : tts.engine === "local"
                  ? "cursor-pointer bg-ivory text-void"
                  : "cursor-pointer text-titanium hover:text-ivory"
            }`}
          >
            Local neural
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tts.engine === "cloud"}
            onClick={() => handleEngineSwitch("cloud")}
            className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition-[background-color,color] duration-200 ${
              tts.engine === "cloud"
                ? "bg-ivory text-void"
                : "text-titanium hover:text-ivory"
            }`}
          >
            Instant cloud
          </button>
        </div>
      </div>

      <div className="studio-console studio-glass mt-10 overflow-hidden rounded-3xl will-change-transform">
        <div className="studio-divide grid grid-cols-1 divide-y lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left column: Script editor or Translate & Dub workspace */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="tablist"
                    aria-label="Studio workspace mode"
                    className="inline-flex rounded-full border p-0.5"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      borderColor: "var(--border-hairline)",
                    }}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={studioMode === "script"}
                      onClick={() => setStudioMode("script")}
                      className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-[background-color,color] duration-150 ${
                        studioMode === "script"
                          ? "bg-ivory text-void"
                          : "text-titanium hover:text-ivory"
                      }`}
                    >
                      Script
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={studioMode === "translate"}
                      onClick={() => setStudioMode("translate")}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium transition-[background-color,color] duration-150 ${
                        studioMode === "translate"
                          ? "bg-ivory text-void"
                          : "text-titanium hover:text-ivory"
                      }`}
                    >
                      <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                      Translate &amp; dub
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-expanded={glossaryOpen}
                    onClick={() => setGlossaryOpen((prev) => !prev)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-[border-color,color] duration-150 ${
                      glossaryOpen || activeGlossaryCount > 0
                        ? "text-cyan-harmonic"
                        : "text-titanium hover:text-ivory"
                    }`}
                    style={{
                      backgroundColor: "var(--bg-input)",
                      borderColor: glossaryOpen
                        ? "var(--accent-secondary)"
                        : "var(--border-hairline)",
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Glossary
                    {activeGlossaryCount > 0 && (
                      <span className="tabular-nums">
                        · {activeGlossaryCount}
                      </span>
                    )}
                  </button>
                </div>

                {studioMode === "script" && (
                  <div className="flex items-center gap-3">
                    <CustomSelect
                      ariaLabel="Load sample script"
                      placeholder="Sample scripts"
                      value={selectedPreset}
                      options={presetOptions}
                      onChange={(val) => {
                        setSelectedPreset(val);
                        const chosen = SAMPLE_SCRIPTS.find(
                          (s) => s.label === val,
                        );
                        if (chosen) setText(chosen.text);
                      }}
                    />

                    <span className="text-sm text-titanium tabular-nums">
                      {text.length} / 4500
                    </span>
                  </div>
                )}
              </div>

              {glossaryOpen && (
                <GlossaryDrawer
                  rules={glossaryRules}
                  onAddRule={handleAddGlossaryRule}
                  onToggleRule={handleToggleGlossaryRule}
                  onDeleteRule={handleDeleteGlossaryRule}
                  onClose={() => setGlossaryOpen(false)}
                />
              )}

              {studioMode === "script" ? (
                <textarea
                  id="sona-script"
                  data-lenis-prevent
                  rows={7}
                  maxLength={4500}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type or paste what you want SONA to speak..."
                  className="sona-scroll mt-4 w-full resize-none rounded-2xl border p-4 text-base leading-relaxed text-ivory placeholder:text-titanium/60 transition-[border-color] duration-200 focus:border-cyan-harmonic/70 focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-hairline)",
                  }}
                />
              ) : (
                <div className="mt-4">
                  <TranslatorPanel
                    sourceText={text}
                    setSourceText={setText}
                    onSpeakPane={handleSpeakTranslatorPane}
                    onSendToStudio={handleSendTranslatedToStudio}
                    isGenerating={tts.isGenerating}
                    speakingSide={speakingSide}
                  />
                </div>
              )}
            </div>

            <div className="mt-6 space-y-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-medium text-titanium">
                  Speaking pace
                </span>
                <div className="flex items-center gap-4 sm:w-64">
                  <CustomSlider
                    ariaLabel="Speaking pace"
                    min={0.75}
                    max={1.5}
                    step={0.05}
                    value={speed}
                    onChange={setSpeed}
                  />
                  <span className="w-12 text-right text-sm font-medium text-ivory tabular-nums">
                    {speed.toFixed(2)}x
                  </span>
                </div>
              </div>

              {tts.engine === "local" && tts.modelStatus === "loading" && (
                <CustomProgressBar
                  label={`Downloading Kokoro-82M (${tts.loadFile || "weights"})`}
                  percent={tts.loadProgress}
                />
              )}

              {tts.engine === "local" &&
                tts.isGenerating &&
                tts.modelStatus === "ready" &&
                tts.synthLabel && (
                  <CustomProgressBar
                    label={tts.synthLabel}
                    percent={tts.synthProgress}
                  />
                )}

              {tts.error && (
                <p role="alert" className="text-sm text-amber-pulse">
                  {tts.error}
                </p>
              )}

              {studioMode === "script" && (
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <p className="text-sm text-titanium">
                    {!tts.canUseLocal
                      ? tts.localRestrictionReason
                      : tts.engine === "local"
                        ? "Runs on your device. Export mastered audio or subtitles."
                        : "Instant server synthesis. Export mastered audio or subtitles."}
                  </p>

                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={tts.isGenerating || !text.trim()}
                    className="inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-amber-pulse px-6 py-3 text-base font-semibold text-accent-ink transition-[transform,filter,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {tts.isGenerating ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        {tts.modelStatus === "loading"
                          ? "Loading model..."
                          : "Synthesizing..."}
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        Generate speech
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right column: Smart searchable voice selector */}
          <div className="flex flex-col p-6 sm:p-8 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-ivory">
                  Voice models
                </h3>
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-medium text-titanium tabular-nums"
                  style={{ backgroundColor: "var(--bg-elevated)" }}
                >
                  {cloudCatalogLoading ? "..." : filteredVoices.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={favoritesOnly}
                  title="Show favorite voices only"
                  onClick={() => setFavoritesOnly((prev) => !prev)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-[background-color,border-color,color] duration-150 ${
                    favoritesOnly
                      ? "border-amber-pulse/60 text-amber-pulse"
                      : "text-titanium hover:text-ivory"
                  }`}
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: favoritesOnly
                      ? "var(--accent-primary)"
                      : "var(--border-hairline)",
                  }}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${favoritesOnly ? "fill-current" : ""}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">{favoriteCountInEngine}</span>
                </button>

                <CustomSelect
                  ariaLabel={
                    tts.engine === "cloud"
                      ? "Filter voices by language"
                      : "Filter voices by accent"
                  }
                  value={accentFilter}
                  options={filterOptions}
                  onChange={setAccentFilter}
                />
              </div>
            </div>

            {/* Instant search box */}
            <div className="relative mt-3.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-titanium/70"
                aria-hidden="true"
              />
              <input
                type="text"
                value={voiceQuery}
                onChange={(e) => setVoiceQuery(e.target.value)}
                aria-label="Search voice models"
                placeholder={
                  tts.engine === "cloud"
                    ? "Search 300+ voices, languages, accents..."
                    : "Search voices or tones..."
                }
                className="w-full rounded-xl border py-2 pr-9 pl-10 text-sm text-ivory placeholder:text-titanium/60 transition-[border-color] duration-200 focus:border-cyan-harmonic/70 focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-hairline)",
                }}
              />
              {voiceQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setVoiceQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-titanium transition-[color] duration-150 hover:text-ivory"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="radiogroup"
              aria-label="Choose a voice model"
              data-lenis-prevent
              className="sona-scroll studio-divide mt-3 max-h-[300px] divide-y overflow-y-auto pr-2"
            >
              {filteredVoices.length === 0 ? (
                <div className="py-10 text-center text-sm text-titanium">
                  No voices match your current filter.
                </div>
              ) : (
                filteredVoices.map((voice) => {
                  const selected = voice.id === activeVoice?.id;
                  const isFavorite = favoriteSet.has(voice.id);

                  return (
                    <div
                      key={voice.id}
                      className="flex items-center justify-between gap-2 py-3"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setSelectedVoiceId(voice.id)}
                        className={`flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left transition-[color] duration-150 ${
                          selected
                            ? "text-ivory"
                            : "text-titanium hover:text-ivory"
                        }`}
                      >
                        <span
                          className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-[border-color] duration-150"
                          style={{
                            borderColor: selected
                              ? "var(--accent-secondary)"
                              : "var(--border-strong)",
                          }}
                        >
                          <span
                            className={`h-2 w-2 rounded-full bg-cyan-harmonic transition-[transform,opacity] duration-150 ${
                              selected
                                ? "scale-100 opacity-100"
                                : "scale-0 opacity-0"
                            }`}
                          />
                        </span>

                        <div className="min-w-0">
                          <div className="truncate text-base font-medium text-ivory">
                            {voice.name}
                          </div>
                          <div className="truncate text-sm text-titanium">
                            {voice.accent} · {voice.tone}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="text-xs text-titanium">
                          {voice.gender}
                        </span>
                        <button
                          type="button"
                          aria-label={
                            isFavorite
                              ? `Remove ${voice.name} from favorites`
                              : `Add ${voice.name} to favorites`
                          }
                          aria-pressed={isFavorite}
                          onClick={() => toggleFavorite(voice.id)}
                          className={`cursor-pointer rounded-full p-1.5 transition-[color,transform] duration-150 hover:scale-105 ${
                            isFavorite
                              ? "text-amber-pulse"
                              : "text-titanium/55 hover:text-ivory"
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${isFavorite ? "fill-current" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Bottom bar: Live FFT Waveform + Custom Seek Slider + Mastering & Export */}
        <div
          className="border-t px-6 py-5 sm:px-8"
          style={{
            backgroundColor: "var(--bg-input)",
            borderColor: "var(--border-hairline)",
          }}
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
            <button
              type="button"
              onClick={tts.togglePlay}
              disabled={!tts.audioUrl}
              aria-label={tts.isPlaying ? "Pause audio" : "Play audio"}
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ivory text-void transition-[transform,opacity] duration-200 hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {tts.isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="flex-1 space-y-2">
              <AudioWaveform isPlaying={tts.isPlaying} />

              <div className="flex items-center gap-3">
                <span className="w-10 text-sm text-titanium tabular-nums">
                  {formatTime(tts.currentTime)}
                </span>

                <div className="flex-1">
                  <CustomSlider
                    ariaLabel="Seek audio position"
                    accent="cyan"
                    min={0}
                    max={tts.duration || 1}
                    step={0.05}
                    value={Math.min(tts.currentTime, tts.duration || 1)}
                    disabled={!tts.audioUrl}
                    onChange={tts.seek}
                  />
                </div>

                <span className="w-10 text-right text-sm text-titanium tabular-nums">
                  {formatTime(tts.duration)}
                </span>
              </div>
            </div>

            <ExportAudioMenu
              audioBlob={tts.audioBlob}
              sourceExt={tts.audioExt}
              voiceLabel={tts.lastVoiceName}
              spokenText={lastSpokenText || text}
              duration={tts.duration}
              disabled={!tts.audioUrl || !tts.audioBlob}
            />
          </div>
        </div>
      </div>
    </section>
  );
}