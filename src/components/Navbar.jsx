"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { useTheme } from "@/components/ThemeProvider";

const NAV_LINKS = [
  { label: "Studio", href: "#studio" },
  { label: "Voices", href: "#voices" },
  { label: "How it works", href: "#architecture" },
];

export default function Navbar({ backendLabel }) {
  const { scrollTo } = useSmoothScroll();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLinkClick = (e, href) => {
    e.preventDefault();
    scrollTo(href);
  };

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        backgroundColor: scrolled ? "var(--bg-surface-strong)" : "transparent",
        borderColor: scrolled ? "var(--border-hairline)" : "transparent",
        backdropFilter: scrolled ? "blur(20px)" : "none",
        WebkitBackdropFilter: scrolled ? "blur(20px)" : "none",
      }}
    >
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-6 lg:px-10">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            scrollTo(0);
          }}
          className="font-display text-2xl font-bold tracking-[-0.04em] text-ivory transition-[opacity] duration-200 hover:opacity-80"
        >
          SONA
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-8 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleLinkClick(e, item.href)}
              className="text-sm font-medium text-titanium transition-[color] duration-200 hover:text-ivory"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <span className="hidden text-sm font-medium text-titanium tabular-nums sm:inline">
            {backendLabel}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-ivory transition-[background-color,border-color,transform] duration-200 hover:border-cyan-harmonic/60 active:scale-95"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-hairline)",
            }}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}