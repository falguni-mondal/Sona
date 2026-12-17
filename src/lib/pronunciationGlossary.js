export const GLOSSARY_STORAGE_KEY = "sona_pronunciation_glossary_v1";

function escapeRegExp(str) {
  return str.replace(/[.*+?^\${}()|[\]\\]/g, "\\\$&");
}

export function loadGlossaryRules() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GLOSSARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.term === "string" &&
        typeof item.pronunciation === "string"
    );
  } catch {
    return [];
  }
}

export function saveGlossaryRules(rules) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GLOSSARY_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function applyPronunciationGlossary(text, rules = []) {
  const input = String(text || "");
  if (!input || !Array.isArray(rules) || rules.length === 0) return input;

  const activeRules = rules
    .filter((r) => r.enabled !== false && r.term.trim() && r.pronunciation.trim())
    // Apply longer multi-word terms first so shorter words don't split them
    .sort((a, b) => b.term.trim().length - a.term.trim().length);

  let output = input;

  for (const rule of activeRules) {
    const term = rule.term.trim();
    const replacement = rule.pronunciation.trim();
    const escaped = escapeRegExp(term);

    // Use word boundaries when the term starts/ends with ASCII word chars
    const startBoundary = /^[A-Za-z0-9_]/.test(term) ? "\\b" : "";
    const endBoundary = /[A-Za-z0-9_]\$/.test(term) ? "\\b" : "";

    try {
      const regex = new RegExp(`${startBoundary}${escaped}${endBoundary}`, "gi");
      output = output.replace(regex, replacement);
    } catch {
      // Skip malformed patterns safely
    }
  }

  return output;
}