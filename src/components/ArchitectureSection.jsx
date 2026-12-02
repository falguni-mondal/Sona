"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const PILLARS = [
  {
    title: "Private synthesis on your own hardware",
    body: "Kokoro-82M runs inside an isolated browser Web Worker using WebGPU with automatic WebAssembly fallback. Your scripts stay on your machine with zero per-character fees or account limits.",
  },
  {
    title: "Instant cloud fallback when you need speed",
    body: "Switch to Instant cloud anytime to synthesize US, UK, and Indian English voices in under a second without waiting for model weights to download.",
  },
  {
    title: "Real-time acoustic response and studio exports",
    body: "Every spoken frame feeds directly into a Web Audio frequency analyzer that drives the WebGL shader field while keeping the exact audio buffer ready for one-click WAV or MP3 download.",
  },
];

export default function ArchitectureSection() {
  const sectionRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".arch-head", {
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

        gsap.from(".arch-pillar", {
          y: 34,
          opacity: 0,
          duration: 0.75,
          stagger: 0.14,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: ".arch-pillars",
            start: "top 82%",
            toggleActions: "play none none reverse",
          },
        });

        gsap.fromTo(
          ".arch-photo-img",
          { scale: 1.1, yPercent: -5 },
          {
            scale: 1.0,
            yPercent: 5,
            ease: "none",
            scrollTrigger: {
              trigger: ".arch-photo-frame",
              start: "top bottom",
              end: "bottom top",
              scrub: 1,
            },
          }
        );
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      id="architecture"
      ref={sectionRef}
      className="relative mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 md:py-24 lg:px-10 xl:max-w-7xl 2xl:max-w-[1400px] 2xl:py-32"
    >
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="space-y-8 lg:col-span-5">
          <div>
            <h2 className="arch-head font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] text-ivory md:text-[2.25rem]">
              Built for natural sound without paywalls
            </h2>
            <p className="arch-head mt-4 max-w-md text-base leading-relaxed text-titanium">
              Standard browser speech engines rely on dated operating system
              voices and lock audio away from export. SONA pairs open-weight
              neural speech with direct audio file creation.
            </p>
          </div>

          <div
            className="arch-head arch-photo-frame overflow-hidden rounded-3xl border shadow-xl"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#0c0e13]">
              <img
                src="/images/studio-hardware.webp"
                alt="Precision machined dark aluminum rotary dial and smoked glass acoustic prism"
                className="arch-photo-img h-full w-full object-cover will-change-transform"
              />
            </div>
          </div>
        </div>

        <div
          className="arch-pillars studio-divide divide-y border-t lg:col-span-7 lg:border-t-0"
          style={{ borderColor: "var(--border-hairline)" }}
        >
          {PILLARS.map((item) => (
            <article
              key={item.title}
              className="arch-pillar py-7 first:pt-7 lg:first:pt-0"
            >
              <h3 className="text-base font-semibold text-ivory">
                {item.title}
              </h3>
              <p className="mt-2.5 max-w-[60ch] text-base leading-relaxed text-titanium">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}