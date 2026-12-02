"use client";

import { useRef, useState } from "react";

export default function CustomSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  disabled = false,
  ariaLabel,
  accent = "gradient", // "gradient" | "cyan"
}) {
  const trackRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const safeMax = max > min ? max : min + 1;
  const clamped = Math.min(safeMax, Math.max(min, Number(value) || min));
  const percent = ((clamped - min) / (safeMax - min)) * 100;

  const updateFromClientX = (clientX) => {
    const track = trackRef.current;
    if (!track || disabled) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const raw = min + ratio * (safeMax - min);
    const snapped = Math.round(raw / step) * step;
    const finalVal = Number(
      Math.min(safeMax, Math.max(min, snapped)).toFixed(4)
    );
    onChange?.(finalVal);
  };

  const handlePointerDown = (e) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!dragging || disabled) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange?.(Math.min(safeMax, Number((clamped + step).toFixed(4))));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange?.(Math.max(min, Number((clamped - step).toFixed(4))));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange?.(min);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange?.(safeMax);
    }
  };

  const fillBackground =
    accent === "cyan"
      ? "var(--accent-secondary)"
      : "linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))";

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`group relative flex h-6 w-full touch-none items-center select-none focus:outline-none ${
        disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
      }`}
    >
      {/* Background rail */}
      <div
        className="relative h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--border-hairline)" }}
      >
        {/* Active progress fill */}
        <div
          className="h-full rounded-full"
          style={{
            width: `${percent}%`,
            background: fillBackground,
          }}
        />
      </div>

      {/* Custom tactile thumb */}
      <div
        className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-md transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          dragging
            ? "h-4.5 w-4.5 scale-110"
            : "h-4 w-4 group-hover:scale-110 group-focus-visible:scale-110"
        }`}
        style={{
          left: `${percent}%`,
          backgroundColor: "var(--bg-canvas)",
          borderColor:
            accent === "cyan"
              ? "var(--accent-secondary)"
              : "var(--accent-primary)",
          boxShadow: dragging
            ? "0 0 0 4px rgba(34, 211, 238, 0.22)"
            : "0 2px 8px rgba(0, 0, 0, 0.28)",
        }}
      />
    </div>
  );
}