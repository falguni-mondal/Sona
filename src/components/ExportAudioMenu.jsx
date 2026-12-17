"use client";

import { useEffect, useRef, useState } from "react";
import {
  Captions,
  ChevronDown,
  Download,
  Loader2,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import {
  EXPORT_FORMATS,
  MASTERING_PRESETS,
  buildAudioFilename,
  canShareAudioFiles,
  exportAudioBlob,
  shareAudioBlob,
  triggerBrowserDownload,
} from "@/lib/audioExport";
import { downloadSubtitleFile } from "@/lib/subtitles";

export default function ExportAudioMenu({
  audioBlob,
  sourceExt,
  voiceLabel,
  spokenText = "",
  duration = 0,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [masteringPreset, setMasteringPreset] = useState("raw");
  const [busyFormat, setBusyFormat] = useState("");
  const [isSharing, setIsSharing] = useState(false);
  const [shareSupported, setShareSupported] = useState(false);
  const [exportError, setExportError] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    setShareSupported(canShareAudioFiles());
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const isBusy = Boolean(busyFormat) || isSharing;

  const handleDownloadFormat = async (formatId) => {
    if (disabled || !audioBlob || isBusy) return;
    setExportError("");
    setBusyFormat(formatId);

    try {
      const result = await exportAudioBlob({
        blob: audioBlob,
        sourceExt,
        targetFormat: formatId,
        masteringPreset,
      });
      const filename = buildAudioFilename(
        voiceLabel,
        result.ext,
        masteringPreset
      );
      triggerBrowserDownload(result.blob, filename);
      setOpen(false);
    } catch (err) {
      setExportError(err?.message || "Could not export audio.");
    } finally {
      setBusyFormat("");
    }
  };

  const handleNativeShare = async () => {
    if (disabled || !audioBlob || isBusy) return;
    setExportError("");
    setIsSharing(true);

    try {
      const result = await exportAudioBlob({
        blob: audioBlob,
        sourceExt,
        targetFormat: "mp3",
        masteringPreset,
      });
      const filename = buildAudioFilename(
        voiceLabel,
        result.ext,
        masteringPreset
      );
      await shareAudioBlob({
        blob: result.blob,
        filename,
        title: `SONA - ${voiceLabel || "Voice"}`,
      });
      setOpen(false);
    } catch (err) {
      setExportError(err?.message || "Could not open share sheet.");
    } finally {
      setIsSharing(false);
    }
  };

  const handleSubtitleDownload = (format) => {
    if (disabled || !spokenText.trim()) return;
    downloadSubtitleFile({
      text: spokenText,
      duration,
      format,
      voiceLabel,
    });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled || isBusy}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setExportError("");
          setOpen((prev) => !prev);
        }}
        className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium text-ivory transition-[background-color,border-color,opacity] duration-200 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-35 md:w-auto"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: open ? "var(--accent-secondary)" : "var(--border-strong)",
        }}
      >
        {isBusy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {isSharing
              ? "Preparing share..."
              : `Exporting .${busyFormat}...`}
          </>
        ) : (
          <>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export audio
            <ChevronDown
              className={`h-3.5 w-3.5 text-titanium transition-transform duration-200 ${
                open ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose audio mastering and export format"
          data-lenis-prevent
          className="sona-scroll absolute right-0 bottom-full z-40 mb-2 max-h-[420px] w-72 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-2xl border p-2 shadow-2xl backdrop-blur-xl"
          style={{
            backgroundColor: "var(--bg-surface-strong)",
            borderColor: "var(--border-strong)",
          }}
        >
          {/* Broadcast mastering preset selector */}
          <div className="px-2 pt-1 pb-2">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-titanium uppercase">
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              Mastering
            </div>
            <div
              className="grid grid-cols-3 gap-1 rounded-xl border p-0.5"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-hairline)",
              }}
            >
              {MASTERING_PRESETS.map((preset) => {
                const selected = masteringPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.detail}
                    onClick={() => setMasteringPreset(preset.id)}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-xs font-medium transition-[background-color,color] duration-150 ${
                      selected
                        ? "bg-ivory text-void"
                        : "text-titanium hover:text-ivory"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="border-t pt-1.5"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            <div className="px-2.5 py-1 text-[11px] font-medium tracking-wide text-titanium uppercase">
              Audio format
            </div>

            <div className="space-y-0.5">
              {EXPORT_FORMATS.map((fmt) => {
                const isInstant =
                  masteringPreset === "raw" &&
                  fmt.id === String(sourceExt || "").toLowerCase();
                const isEncodingThis = busyFormat === fmt.id;

                return (
                  <button
                    key={fmt.id}
                    type="button"
                    role="menuitem"
                    disabled={isBusy}
                    onClick={() => handleDownloadFormat(fmt.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-[background-color,color] duration-150 hover:bg-ivory/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm font-medium text-ivory">
                        <span>.{fmt.ext}</span>
                        {isInstant && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-medium text-cyan-harmonic"
                            style={{ backgroundColor: "var(--bg-elevated)" }}
                          >
                            Instant
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-titanium">{fmt.detail}</div>
                    </div>

                    {isEncodingThis ? (
                      <Loader2
                        className="h-4 w-4 shrink-0 animate-spin text-cyan-harmonic"
                        aria-hidden="true"
                      />
                    ) : (
                      <Download
                        className="h-3.5 w-3.5 shrink-0 text-titanium"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Synced subtitle exports */}
          {spokenText.trim() && (
            <div
              className="mt-1.5 border-t pt-2"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              <div className="mb-1.5 flex items-center gap-1.5 px-2.5 text-[11px] font-medium tracking-wide text-titanium uppercase">
                <Captions className="h-3 w-3" aria-hidden="true" />
                Subtitles
              </div>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                <button
                  type="button"
                  role="menuitem"
                  disabled={isBusy}
                  onClick={() => handleSubtitleDownload("srt")}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium text-ivory transition-[border-color,background-color] duration-150 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-hairline)",
                  }}
                >
                  <Download className="h-3 w-3 text-titanium" aria-hidden="true" />
                  .srt
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isBusy}
                  onClick={() => handleSubtitleDownload("vtt")}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium text-ivory transition-[border-color,background-color] duration-150 hover:border-cyan-harmonic/60 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-hairline)",
                  }}
                >
                  <Download className="h-3 w-3 text-titanium" aria-hidden="true" />
                  .vtt
                </button>
              </div>
            </div>
          )}

          {shareSupported && (
            <div
              className="mt-2 border-t pt-1.5"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              <button
                type="button"
                role="menuitem"
                disabled={isBusy}
                onClick={handleNativeShare}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-ivory transition-[background-color] duration-150 hover:bg-ivory/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Share MP3 file</span>
                {isSharing ? (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-amber-pulse"
                    aria-hidden="true"
                  />
                ) : (
                  <Share2
                    className="h-3.5 w-3.5 shrink-0 text-amber-pulse"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          )}

          {exportError && (
            <p
              role="alert"
              className="mt-1.5 px-2.5 py-1.5 text-xs leading-snug text-amber-pulse"
            >
              {exportError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}