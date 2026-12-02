"use client";

/*
 * ANIMATION TIMELINE (Driven by GSAP ScrollTrigger + ambient CSS/GSAP)
 * - Every stroke path uses pathLength="1" with class "draw-path" so GSAP
 *   ScrollTrigger animates strokeDashoffset from 1 -> 0 cleanly on scroll.
 * - Local pivots use transform-box: fill-box for cross-browser SVG accuracy.
 */

export function HeroWaveRibbonSVG({ className = "" }) {
  return (
    <svg
      viewBox="0 0 640 84"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="sona-hero-grad" x1="0" y1="0" x2="640" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.15" />
          <stop offset="30%" stopColor="var(--accent-primary)" stopOpacity="0.95" />
          <stop offset="70%" stopColor="var(--accent-secondary)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {/* Primary harmonic wave ribbon */}
      <path
        className="draw-path"
        pathLength="1"
        d="M 16 42 C 74 42, 92 14, 148 42 C 204 70, 232 10, 296 42 C 360 74, 392 12, 456 42 C 520 72, 554 22, 624 42"
        stroke="url(#sona-hero-grad)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Counter-phase delicate overtone */}
      <path
        className="draw-path"
        pathLength="1"
        d="M 48 42 C 110 66, 152 18, 224 42 C 296 66, 344 18, 416 42 C 488 66, 534 24, 592 42"
        stroke="var(--text-muted)"
        strokeOpacity="0.38"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeDasharray="3 6"
      />

      {/* Minimalist editorial spark nodes along the wave */}
      <g className="svg-node" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        <circle cx="148" cy="42" r="3.5" fill="var(--accent-primary)" />
      </g>
      <g className="svg-node" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        <circle cx="296" cy="42" r="4.5" fill="var(--bg-canvas)" stroke="var(--accent-secondary)" strokeWidth="2" />
      </g>
      <g className="svg-node" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        <circle cx="456" cy="42" r="3.5" fill="var(--accent-secondary)" />
      </g>
    </svg>
  );
}

export function StudioMicDoodleSVG({ isPlaying = false, className = "" }) {
  return (
    <svg
      viewBox="0 0 140 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Left acoustic arcs */}
      <path
        className={`draw-path transition-[opacity] duration-300 ${isPlaying ? "opacity-100" : "opacity-55"}`}
        pathLength="1"
        d="M 38 36 C 26 46, 26 66, 38 76"
        stroke="var(--accent-primary)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        className={`draw-path transition-[opacity] duration-300 ${isPlaying ? "opacity-90" : "opacity-30"}`}
        pathLength="1"
        d="M 24 26 C 8 42, 8 70, 24 86"
        stroke="var(--accent-primary)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Right acoustic arcs */}
      <path
        className={`draw-path transition-[opacity] duration-300 ${isPlaying ? "opacity-100" : "opacity-55"}`}
        pathLength="1"
        d="M 102 36 C 114 46, 114 66, 102 76"
        stroke="var(--accent-secondary)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        className={`draw-path transition-[opacity] duration-300 ${isPlaying ? "opacity-90" : "opacity-30"}`}
        pathLength="1"
        d="M 116 26 C 132 42, 132 70, 116 86"
        stroke="var(--accent-secondary)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Studio condenser capsule */}
      <rect
        className="draw-path"
        pathLength="1"
        x="55"
        y="20"
        width="30"
        height="48"
        rx="15"
        stroke="var(--text-primary)"
        strokeWidth="1.8"
      />
      {/* Capsule grille lines */}
      <path
        className="draw-path"
        pathLength="1"
        d="M 62 34 H 78 M 60 44 H 80 M 62 54 H 78"
        stroke="var(--text-muted)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Shock-mount cradle & stand */}
      <path
        className="draw-path"
        pathLength="1"
        d="M 45 54 C 45 72, 56 82, 70 82 C 84 82, 95 72, 95 54"
        stroke="var(--text-primary)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        className="draw-path"
        pathLength="1"
        d="M 70 82 V 102 M 54 102 H 86"
        stroke="var(--text-primary)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function VoiceTuningForkSVG({ className = "" }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Concentric resonance rings */}
      <circle
        className="draw-path"
        pathLength="1"
        cx="60"
        cy="42"
        r="34"
        stroke="var(--accent-secondary)"
        strokeOpacity="0.35"
        strokeWidth="1.25"
        strokeDasharray="4 6"
      />
      <circle
        className="draw-path"
        pathLength="1"
        cx="60"
        cy="42"
        r="22"
        stroke="var(--accent-primary)"
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />

      {/* Minimalist tuning fork */}
      <g className="fork-prongs" style={{ transformBox: "fill-box", transformOrigin: "50% 80%" }}>
        <path
          className="draw-path"
          pathLength="1"
          d="M 48 18 V 48 C 48 56, 53 62, 60 62 C 67 62, 72 56, 72 48 V 18"
          stroke="var(--text-primary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          className="draw-path"
          pathLength="1"
          d="M 60 62 V 96"
          stroke="var(--text-primary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle
          className="draw-path"
          pathLength="1"
          cx="60"
          cy="100"
          r="4.5"
          stroke="var(--accent-primary)"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}

export function PillarGlyphSVG({ variant = "local", className = "" }) {
  if (variant === "local") {
    return (
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <rect className="draw-path" pathLength="1" x="16" y="16" width="32" height="32" rx="8" stroke="var(--text-primary)" strokeWidth="1.8" />
        <rect className="draw-path" pathLength="1" x="25" y="25" width="14" height="14" rx="3" stroke="var(--accent-primary)" strokeWidth="1.8" />
        <path className="draw-path" pathLength="1" d="M 24 8 V 16 M 40 8 V 16 M 24 48 V 56 M 40 48 V 56 M 8 24 H 16 M 8 40 H 16 M 48 24 H 56 M 48 40 H 56" stroke="var(--text-muted)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === "cloud") {
    return (
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <path className="draw-path" pathLength="1" d="M 18 44 H 46 C 52 44, 56 40, 56 34 C 56 29, 52 25, 47 24 C 45 16, 38 11, 30 12 C 23 13, 18 18, 17 25 C 12 26, 8 30, 8 35 C 8 40, 12 44, 18 44 Z" stroke="var(--text-primary)" strokeWidth="1.8" strokeLinejoin="round" />
        <path className="draw-path" pathLength="1" d="M 24 33 L 29 27 L 34 37 L 40 29" stroke="var(--accent-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
      <circle className="draw-path" pathLength="1" cx="32" cy="32" r="22" stroke="var(--text-primary)" strokeWidth="1.8" />
      <circle className="draw-path" pathLength="1" cx="32" cy="32" r="7" stroke="var(--accent-primary)" strokeWidth="1.8" />
      <path className="draw-path" pathLength="1" d="M 32 18 V 14 M 46 32 H 50 M 22 42 L 19 45" stroke="var(--accent-secondary)" strokeWidth="1.8" strokeLinecap="round" />
      <path className="draw-path" pathLength="1" d="M 32 39 V 50 M 27 45 L 32 50 L 37 45" stroke="var(--accent-secondary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}