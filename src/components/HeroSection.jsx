"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowDown } from "lucide-react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { triggerDemoPulse } from "@/lib/audioBus";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export default function HeroSection() {
  const sectionRef = useRef(null);
  const { scrollTo } = useSmoothScroll();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const intro = gsap.timeline({ defaults: { ease: "power3.out" } });

        intro
          .from(".hero-line", {
            yPercent: 108,
            duration: 0.95,
            stagger: 0.1,
          })
          .from(
            ".hero-fade",
            {
              y: 22,
              opacity: 0,
              duration: 0.75,
              stagger: 0.1,
              clearProps: "transform,opacity",
            },
            "-=0.55"
          )
          .from(
            ".hero-visual-frame",
            {
              y: 44,
              opacity: 0,
              scale: 0.96,
              duration: 1.0,
              clearProps: "transform,opacity",
            },
            "-=0.55"
          );

        gsap.fromTo(
          ".hero-visual-img",
          { scale: 1.08, yPercent: -4 },
          {
            scale: 1.0,
            yPercent: 5,
            ease: "none",
            scrollTrigger: {
              trigger: ".hero-visual-frame",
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

  const handleOpenStudio = () => {
    triggerDemoPulse(1.0);
    scrollTo("#studio");
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative w-full overflow-x-clip"
    >
      {/* Full-bleed theme-aware acoustic spectrum gradient bleeding to y = 0 */}
      <div
        aria-hidden="true"
        className="hero-acoustic-mesh pointer-events-none absolute inset-x-0 top-0 -z-10 h-[92vh] min-h-[640px] max-h-[1080px]"
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 pt-28 pb-16 text-center sm:px-6 sm:pt-36 md:pb-24 lg:px-10 lg:pt-40 xl:max-w-7xl 2xl:max-w-[1400px] 2xl:pb-28">
        <div className="mx-auto max-w-4xl">
          <h1 className="font-display text-[clamp(2.9rem,8vw,6.75rem)] leading-[0.94] font-semibold tracking-[-0.045em] text-ivory">
            <span className="block overflow-hidden pb-1">
              <span className="hero-line block">Turn text into</span>
            </span>
            <span className="block overflow-hidden pb-2">
              <span className="hero-line block">natural speech</span>
            </span>
          </h1>

          <p className="hero-fade mx-auto mt-6 max-w-xl text-base leading-relaxed text-titanium">
            Free neural voices running right in your browser, paired with
            real-time acoustics and instant audio downloads.
          </p>

          <div className="hero-fade mt-8 flex justify-center">
            <button
              type="button"
              onClick={handleOpenStudio}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full bg-amber-pulse px-7 py-3.5 text-base font-semibold text-accent-ink transition-[transform,filter] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 active:scale-[0.98]"
            >
              Open the studio
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Framed architectural visual stage */}
        <div
          className="hero-visual-frame relative mt-12 w-full overflow-hidden rounded-2xl border shadow-2xl sm:mt-16 sm:rounded-3xl"
          style={{ borderColor: "var(--border-hairline)" }}
        >
          <div className="aspect-[16/10] w-full overflow-hidden bg-[#0a0c10] sm:aspect-[16/9]">
            <img
              src="/images/hero-monolith.webp"
              alt="Sculptural frosted glass and anodized aluminum acoustic monolith illuminated by amber and cyan rim light"
              className="hero-visual-img h-full w-full object-cover will-change-transform"
            />
          </div>
        </div>
      </div>
    </section>
  );
}