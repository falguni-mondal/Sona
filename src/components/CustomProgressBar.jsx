"use client";

export default function CustomProgressBar({ label, percent = 0 }) {
  const safePercent = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safePercent}
      className="space-y-2 pt-1"
    >
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="truncate text-titanium">{label}</span>
        <span className="shrink-0 font-medium text-cyan-harmonic tabular-nums">
          {safePercent}%
        </span>
      </div>

      <div
        className="relative h-2 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--border-hairline)" }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${safePercent}%`,
            background:
              "linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))",
          }}
        />
      </div>
    </div>
  );
}