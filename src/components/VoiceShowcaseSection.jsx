"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight, Loader2, Play, Square } from "lucide-react";
import { EDGE_VOICES, KOKORO_VOICES } from "@/data/voices";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const DESKTOP_FEATURED_VOICES = [
  KOKORO_VOICES[0],
  KOKORO_VOICES[4],
  KOKORO_VOICES[6],
  KOKORO_VOICES[7],
  EDGE_VOICES[4],
  EDGE_VOICES[5],
];

const MOBILE_FEATURED_VOICES = EDGE_VOICES.slice(0, 6);

export default function VoiceShowcaseSection({
  tts,
  speed,
  setSelectedVoiceId,
  setText,
}) {
  const sectionRef = useRef(null);
  const { scrollTo } = useSmoothScroll();
  const [auditioningId, setAuditioningId] = useState(null);

  const featuredVoices = useMemo(
    () => (tts.canUseLocal ? DESKTOP_FEATURED_VOICES : MOBILE_FEATURED_VOICES),
    [tts.canUseLocal]
  );

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".voices-head-stagger", {
          y: 30,
          opacity: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        });

        gsap.from(".voice-row", {
          y: 28,
          opacity: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: ".voices-list",
            start: "top 82%",
            toggleActions: "play none none reverse",
          },
        });
      });
    },
    { scope: sectionRef }
  );

  const handleAudition = async (voice) => {
    if (auditioningId === voice.id && tts.isPlaying) {
      tts.stop();
      setAuditioningId(null);
      return;
    }

    setAuditioningId(voice.id);
    tts.setEngine(voice.engine);
    setSelectedVoiceId(voice.id);
    setText(voice.sample);

    const ok = await tts.synthesize({
      text: voice.sample,
      voice: voice.id,
      speed,
      engineOverride: voice.engine,
      voiceLabel: voice.name,
    });

    if (!ok) setAuditioningId(null);
  };

  const handleUseInStudio = (voice) => {
    tts.setEngine(voice.engine);
    setSelectedVoiceId(voice.id);
    scrollTo("#studio");
  };

  return (
    <section
      id="voices"
      ref={sectionRef}
      className="relative mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 md:py-24 lg:px-10 xl:max-w-7xl 2xl:max-w-[1400px] 2xl:py-32"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
        <div>
          <h2 className="voices-head-stagger font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] text-ivory md:text-[2.25rem]">
            Curated voice models
          </h2>
          <p className="voices-head-stagger mt-2 max-w-xl text-base text-titanium">
            {tts.canUseLocal
              ? "Audition expressive local and cloud voices directly on this page, then load any voice into the studio."
              : "Audition expressive cloud neural voices directly on this page, then load any voice into the studio."}
          </p>
        </div>

        <p className="voices-head-stagger text-sm text-titanium">
          {tts.canUseLocal
            ? "Local neural voices download once and cache offline."
            : "Instant cloud voices stream on mobile with zero model download."}
        </p>
      </div>

      <div
        className="voices-list studio-divide mt-10 divide-y border-y sm:mt-12"
        style={{ borderColor: "var(--border-hairline)" }}
      >
        {featuredVoices.map((voice) => {
          const isLoadingThis = tts.isGenerating && auditioningId === voice.id;
          const isPlayingThis = tts.isPlaying && auditioningId === voice.id;

          return (
            <div key={voice.id} className="voice-row py-5 sm:py-6">
              {/* Mobile & Tablet (< md): compact 2-row thumb-friendly layout */}
              <div className="flex flex-col gap-3.5 md:hidden">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-ivory">
                      {voice.name}
                    </h3>
                    <p className="mt-0.5 text-sm text-titanium">
                      {voice.accent} · {voice.gender}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAudition(voice)}
                    disabled={tts.isGenerating && auditioningId !== voice.id}
                    className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium text-ivory transition-[background-color,border-color,opacity] duration-200 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: isPlayingThis
                        ? "var(--accent-secondary)"
                        : "var(--border-strong)",
                    }}
                  >
                    {isLoadingThis ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Wait
                      </>
                    ) : isPlayingThis ? (
                      <>
                        <Square
                          className="h-3.5 w-3.5 fill-current"
                          aria-hidden="true"
                        />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play
                          className="h-3.5 w-3.5 fill-current"
                          aria-hidden="true"
                        />
                        Audition
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <p className="min-w-0 text-sm text-titanium">
                    <span className="text-ivory/90">{voice.tone}</span>
                    {" · "}
                    {voice.engine === "local" ? "Local" : "Cloud"}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleUseInStudio(voice)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 py-1 text-sm font-medium text-amber-pulse transition-[opacity] duration-200 hover:opacity-80"
                  >
                    Use
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Desktop (md -> 2xl): crisp 12-column editorial studio directory */}
              <div className="hidden md:grid md:grid-cols-12 md:items-center md:gap-6">
                <div className="md:col-span-3">
                  <h3 className="text-base font-semibold text-ivory">
                    {voice.name}
                  </h3>
                  <p className="mt-1 text-sm text-titanium">
                    {voice.accent} · {voice.gender}
                  </p>
                </div>

                <div className="md:col-span-5">
                  <p className="text-base text-ivory/90">{voice.tone}</p>
                  <p className="mt-1 text-sm text-titanium">
                    {voice.engine === "local"
                      ? "Local neural (MP3 / WAV / OGG / M4A)"
                      : "Instant cloud (MP3 / WAV / OGG / M4A)"}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-5 md:col-span-4">
                  <button
                    type="button"
                    onClick={() => handleUseInStudio(voice)}
                    className="cursor-pointer py-2 text-sm font-medium text-titanium transition-[color] duration-200 hover:text-ivory"
                  >
                    Use in studio
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAudition(voice)}
                    disabled={tts.isGenerating && auditioningId !== voice.id}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium text-ivory transition-[background-color,border-color,opacity] duration-200 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: isPlayingThis
                        ? "var(--accent-secondary)"
                        : "var(--border-strong)",
                    }}
                  >
                    {isLoadingThis ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Generating
                      </>
                    ) : isPlayingThis ? (
                      <>
                        <Square
                          className="h-3.5 w-3.5 fill-current"
                          aria-hidden="true"
                        />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play
                          className="h-3.5 w-3.5 fill-current"
                          aria-hidden="true"
                        />
                        Audition
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}