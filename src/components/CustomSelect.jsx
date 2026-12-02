"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export default function CustomSelect({
  value,
  options,
  onChange,
  placeholder = "Select option",
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative inline-block text-left">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-1.5 text-sm font-medium text-ivory transition-[border-color,background-color] duration-200 hover:border-cyan-harmonic/60 focus:border-cyan-harmonic focus:outline-none"
        style={{
          backgroundColor: "var(--bg-input)",
          borderColor: open
            ? "var(--accent-secondary)"
            : "var(--border-hairline)",
        }}
      >
        <span className={selectedOption ? "text-ivory" : "text-titanium"}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-titanium transition-[transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          data-lenis-prevent
          className="sona-scroll absolute right-0 z-50 mt-2 max-h-60 min-w-44 overflow-y-auto rounded-2xl border p-1.5 shadow-2xl backdrop-blur-xl"
          style={{
            backgroundColor: "var(--bg-surface-strong)",
            borderColor: "var(--border-strong)",
          }}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange?.(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-[background-color,color] duration-150 ${
                    isSelected
                      ? "font-semibold text-ivory"
                      : "text-titanium hover:text-ivory"
                  }`}
                  style={{
                    backgroundColor: isSelected
                      ? "var(--bg-elevated)"
                      : "transparent",
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 text-cyan-harmonic"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}