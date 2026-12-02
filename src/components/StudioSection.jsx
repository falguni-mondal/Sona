"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Download, Loader2, Pause, Play, Volume2 } from "lucide-react";
import AudioWaveform from "@/components/AudioWaveform";
import CustomSlider from "@/components/CustomSlider";
import CustomSelect from "@/components/CustomSelect";
import CustomProgressBar from "@/components/CustomProgressBar";
import { StudioMicDoodleSVG } from "@/components/AcousticDoodles";
import { ALL_VOICES, SAMPLE_SCRIPTS } from "@/data/voices";

gsap.registerPlugin(ScrollTrigger, useGSAP);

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
  const [accentFilter, setAccentFilter] = useState("All");
  const [selectedPreset, setSelectedPreset] = useState("");

  const voicesForEngine = ALL_VOICES[tts.engine] || ALL_VOICES.local;

  const accentOptions = useMemo(() => {
    const unique = Array.from(new Set(voicesForEngine.map((v) => v.accent)));
    return [
      { value: "All", label: "All accents" },
      ...unique.map((acc) => ({ value: acc, label: acc })),
    ];
  }, [voicesForEngine]);

  const presetOptions = useMemo(
    () =>
      SAMPLE_SCRIPTS.map((item) => ({
        value: item.label,
        label: item.label,
      })),
    [],
  );

  const filteredVoices = useMemo(() => {
    if (accentFilter === "All") return voicesForEngine;
    return voicesForEngine.filter((v) => v.accent === accentFilter);
  }, [voicesForEngine, accentFilter]);

  const activeVoice =
    voicesForEngine.find((v) => v.id === selectedVoiceId) || voicesForEngine[0];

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
    if (nextEngine === tts.engine) return;
    tts.setEngine(nextEngine);
    tts.setError("");
    setAccentFilter("All");
    const firstVoice = ALL_VOICES[nextEngine]?.[0];
    if (firstVoice) setSelectedVoiceId(firstVoice.id);
  };

  const handleGenerate = async () => {
    await tts.synthesize({
      text,
      voice: activeVoice.id,
      speed,
      voiceLabel: activeVoice.name,
    });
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
              Write your script, choose a voice model, and export studio audio
              directly to your device.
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
            onClick={() => handleEngineSwitch("local")}
            className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition-[background-color,color] duration-200 ${
              tts.engine === "local"
                ? "bg-ivory text-void"
                : "text-titanium hover:text-ivory"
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
          {/* Left column: Script editor & controls */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="sona-script"
                  className="text-sm font-medium text-ivory"
                >
                  Script
                </label>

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
              </div>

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

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <p className="text-sm text-titanium">
                  {tts.engine === "local"
                    ? "Runs on your device and exports 24 kHz WAV."
                    : "Instant server synthesis with MP3 export."}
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
            </div>
          </div>

          {/* Right column: Custom scrollable voice selector */}
          <div className="flex flex-col p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-ivory">
                Voice models
              </h3>

              <CustomSelect
                ariaLabel="Filter voices by accent"
                value={accentFilter}
                options={accentOptions}
                onChange={setAccentFilter}
              />
            </div>

            <div
              role="radiogroup"
              aria-label="Choose a voice model"
              data-lenis-prevent
              className="sona-scroll studio-divide mt-4 max-h-[340px] divide-y overflow-y-auto pr-2"
            >
              {filteredVoices.map((voice) => {
                const selected = voice.id === activeVoice.id;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setSelectedVoiceId(voice.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left transition-[color] duration-150 ${
                      selected ? "text-ivory" : "text-titanium hover:text-ivory"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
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

                      <div>
                        <div className="text-base font-medium text-ivory">
                          {voice.name}
                        </div>
                        <div className="text-sm text-titanium">
                          {voice.accent} · {voice.tone}
                        </div>
                      </div>
                    </div>

                    <span className="text-sm text-titanium">
                      {voice.gender}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom bar: Live FFT Waveform + Custom Seek Slider + Download */}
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

            <button
              type="button"
              onClick={tts.downloadAudio}
              disabled={!tts.audioUrl}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium text-ivory transition-[background-color,border-color,opacity] duration-200 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-35"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
              }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download {tts.audioUrl ? `.${tts.audioExt}` : "audio"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
