function formatSrtTimestamp(totalSeconds) {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0"
  )}:${String(seconds).padStart(2, "0")},${String(Math.min(999, ms)).padStart(
    3,
    "0"
  )}`;
}

function formatVttTimestamp(totalSeconds) {
  return formatSrtTimestamp(totalSeconds).replace(",", ".");
}

function wrapTwoLines(text, maxLineChars = 42) {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLineChars) return clean;

  const words = clean.split(" ");
  if (words.length <= 1) return clean;

  // Balance split near midpoint for broadcast readability
  const target = Math.ceil(clean.length / 2);
  let bestIdx = 1;
  let bestDiff = Infinity;
  let running = 0;

  for (let i = 0; i < words.length - 1; i++) {
    running += words[i].length + (i > 0 ? 1 : 0);
    const diff = Math.abs(running - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i + 1;
    }
  }

  return `${words.slice(0, bestIdx).join(" ")}\n${words
    .slice(bestIdx)
    .join(" ")}`;
}

function splitIntoSubtitleCues(text, maxCueChars = 82) {
  const normalized = String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return [];

  // Split first on sentence-ending punctuation (supports Latin, Devanagari/Bangla, CJK)
  const rawSentences = normalized
    .split(/(?<=[.!?।。！？])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const cues = [];

  for (const sentence of rawSentences) {
    if (sentence.length <= maxCueChars) {
      cues.push(sentence);
      continue;
    }

    // Break long sentences on commas/semicolons first, then by word count
    const clauses = sentence
      .split(/(?<=[,;:])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);

    let buffer = "";
    for (const clause of clauses) {
      if (buffer && buffer.length + clause.length + 1 <= maxCueChars) {
        buffer = `${buffer} ${clause}`;
        continue;
      }

      if (buffer) {
        cues.push(buffer);
        buffer = "";
      }

      if (clause.length <= maxCueChars) {
        buffer = clause;
      } else {
        const words = clause.split(" ");
        let part = "";
        for (const word of words) {
          if (part && part.length + word.length + 1 > maxCueChars) {
            cues.push(part);
            part = word;
          } else {
            part = part ? `${part} ${word}` : word;
          }
        }
        if (part) buffer = part;
      }
    }

    if (buffer) cues.push(buffer);
  }

  return cues;
}

function cueWeight(cueText) {
  // Weight by visible characters + slight pause allowance for terminal punctuation
  const base = Math.max(4, cueText.replace(/\s+/g, "").length);
  const pauseBonus = /[.!?।。！？]\$/.test(cueText)
    ? 4
    : /[,;:]\$/.test(cueText)
      ? 2
      : 0;
  return base + pauseBonus;
}

export function buildTimedCues(text, totalDurationSeconds) {
  const cues = splitIntoSubtitleCues(text);
  if (cues.length === 0) return [];

  const duration =
    Number.isFinite(totalDurationSeconds) && totalDurationSeconds > 0
      ? totalDurationSeconds
      : Math.max(1.5, cues.join(" ").length / 14);

  const weights = cues.map(cueWeight);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;

  let cursor = 0;
  return cues.map((cueText, idx) => {
    const share = (weights[idx] / totalWeight) * duration;
    const start = cursor;
    const end = idx === cues.length - 1 ? duration : Math.min(duration, cursor + share);
    cursor = end;

    return {
      index: idx + 1,
      start,
      end: Math.max(start + 0.15, end),
      text: wrapTwoLines(cueText),
    };
  });
}

export function generateSubtitleString({ text, duration, format = "srt" }) {
  const timed = buildTimedCues(text, duration);
  if (timed.length === 0) return "";

  if (format === "vtt") {
    const blocks = timed.map(
      (cue) =>
        `${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}\n${cue.text}`
    );
    return `WEBVTT\n\n${blocks.join("\n\n")}\n`;
  }

  const blocks = timed.map(
    (cue) =>
      `${cue.index}\n${formatSrtTimestamp(cue.start)} --> ${formatSrtTimestamp(cue.end)}\n${cue.text}`
  );
  return `${blocks.join("\n\n")}\n`;
}

export function downloadSubtitleFile({
  text,
  duration,
  format = "srt",
  voiceLabel = "sona",
}) {
  const content = generateSubtitleString({ text, duration, format });
  if (!content) return false;

  const ext = format === "vtt" ? "vtt" : "srt";
  const mimeType = ext === "vtt" ? "text/vtt;charset=utf-8" : "text/plain;charset=utf-8";
  const safeName = String(voiceLabel || "sona")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+\$/g, "");

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sona-${safeName || "voice"}-${Date.now()}.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}