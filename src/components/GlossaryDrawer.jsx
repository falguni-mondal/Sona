"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";

export default function GlossaryDrawer({
  rules,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onClose,
}) {
  const [term, setTerm] = useState("");
  const [pronunciation, setPronunciation] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTerm = term.trim();
    const cleanPronunciation = pronunciation.trim();
    if (!cleanTerm || !cleanPronunciation) return;

    onAddRule({ term: cleanTerm, pronunciation: cleanPronunciation });
    setTerm("");
    setPronunciation("");
  };

  return (
    <div
      className="mt-4 rounded-2xl border p-4"
      style={{
        backgroundColor: "var(--bg-input)",
        borderColor: "var(--border-strong)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-ivory">
            Pronunciation glossary
          </h4>
          <p className="text-xs text-titanium">
            Applied silently before speech synthesis. Your visible script and
            exported subtitles keep the original spelling.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close pronunciation glossary"
          className="cursor-pointer rounded-full p-1 text-titanium transition-[color] duration-150 hover:text-ivory"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Word (e.g. SONA)"
          aria-label="Word or phrase to replace"
          className="flex-1 rounded-xl border px-3 py-1.5 text-sm text-ivory placeholder:text-titanium/60 focus:border-cyan-harmonic/70 focus:outline-none"
          style={{
            backgroundColor: "var(--bg-surface-strong)",
            borderColor: "var(--border-hairline)",
          }}
        />
        <input
          type="text"
          value={pronunciation}
          onChange={(e) => setPronunciation(e.target.value)}
          placeholder="Speak as (e.g. Soh-nah)"
          aria-label="Phonetic pronunciation"
          className="flex-1 rounded-xl border px-3 py-1.5 text-sm text-ivory placeholder:text-titanium/60 focus:border-cyan-harmonic/70 focus:outline-none"
          style={{
            backgroundColor: "var(--bg-surface-strong)",
            borderColor: "var(--border-hairline)",
          }}
        />
        <button
          type="submit"
          disabled={!term.trim() || !pronunciation.trim()}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-ivory px-3.5 py-1.5 text-xs font-semibold text-void transition-[opacity] duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </form>

      {rules.length > 0 && (
        <div
          data-lenis-prevent
          className="sona-scroll studio-divide mt-3 max-h-36 divide-y overflow-y-auto pr-1"
        >
          {rules.map((rule) => {
            const active = rule.enabled !== false;
            return (
              <div
                key={rule.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => onToggleRule(rule.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full transition-[background-color] duration-150 ${
                      active ? "bg-cyan-harmonic" : "bg-titanium/40"
                    }`}
                  />
                  <span
                    className={`truncate font-medium ${
                      active ? "text-ivory" : "text-titanium line-through"
                    }`}
                  >
                    {rule.term}
                  </span>
                  <span className="text-xs text-titanium">→</span>
                  <span
                    className={`truncate ${
                      active ? "text-cyan-harmonic" : "text-titanium/60"
                    }`}
                  >
                    {rule.pronunciation}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteRule(rule.id)}
                  aria-label={`Delete rule for ${rule.term}`}
                  className="cursor-pointer rounded-full p-1 text-titanium/70 transition-[color] duration-150 hover:text-amber-pulse"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}