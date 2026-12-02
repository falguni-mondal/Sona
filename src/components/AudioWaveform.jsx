"use client";

import { useEffect, useRef } from "react";
import { getFrequencyData } from "@/lib/audioBus";

export default function AudioWaveform({ isPlaying }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      const styles = getComputedStyle(document.documentElement);
      const accentPrimary =
        styles.getPropertyValue("--accent-primary").trim() || "#ff6b35";
      const accentSecondary =
        styles.getPropertyValue("--accent-secondary").trim() || "#22d3ee";
      const isLight = document.documentElement.dataset.theme === "light";

      const data = getFrequencyData();
      const barCount = Math.max(28, Math.min(64, Math.floor(width / 10)));
      const gap = 4;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, accentPrimary);
      gradient.addColorStop(1, accentSecondary);

      const idleColor = isLight
        ? "rgba(82, 88, 102, 0.24)"
        : "rgba(147, 153, 171, 0.28)";

      for (let i = 0; i < barCount; i++) {
        let amplitude = 0.06;
        if (data && isPlaying) {
          const binIndex = Math.floor((i / barCount) * (data.length * 0.72));
          amplitude = Math.max(0.06, data[binIndex] / 255);
        }

        const barHeight = Math.max(3, amplitude * (height - 8));
        const x = i * (barWidth + gap);
        const y = (height - barHeight) * 0.5;

        ctx.fillStyle = isPlaying ? gradient : idleColor;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 999);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Live audio frequency spectrum"
      className="h-14 w-full"
    />
  );
}