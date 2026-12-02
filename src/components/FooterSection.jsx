"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUp } from "lucide-react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export default function FooterSection() {
  const footerRef = useRef(null);
  const { scrollTo } = useSmoothScroll();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".footer-stagger", {
          y: 28,
          opacity: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 88%",
            toggleActions: "play none none reverse",
          },
        });
      });
    },
    { scope: footerRef }
  );

  return (
    <footer
      ref={footerRef}
      className="relative mx-auto w-full max-w-6xl border-t px-4 pt-12 pb-16 sm:px-6 lg:px-10 xl:max-w-7xl 2xl:max-w-[1400px]"
      style={{ borderColor: "var(--border-hairline)" }}
    >
      <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <div className="footer-stagger">
          <span className="block font-display text-4xl font-bold tracking-[-0.04em] text-ivory sm:text-5xl md:text-6xl">
            SONA
          </span>
          <p className="mt-2 max-w-md text-sm text-titanium">
            Powered by Apache-2.0 Kokoro-82M neural weights, WebGPU/WASM
            synthesis, and WebGL2 acoustic shaders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => scrollTo(0)}
          className="footer-stagger inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border px-5 py-2 text-sm font-medium text-ivory transition-[border-color,background-color] duration-200 hover:border-cyan-harmonic/60"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-hairline)",
          }}
        >
          Back to top
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </footer>
  );
}