"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { connectAudioElement, setAudioPlaying } from "@/lib/audioBus";
import { detectDeviceCapabilities } from "@/lib/deviceCapabilities";
import { EDGE_VOICES } from "@/data/voices";

export function useTTSEngine() {
  const [engine, setEngineState] = useState("local"); // "local" | "cloud"
  const [canUseLocal, setCanUseLocal] = useState(true);
  const [localRestrictionReason, setLocalRestrictionReason] = useState("");
  const [backendLabel, setBackendLabel] = useState("Local Neural");
  const [modelStatus, setModelStatus] = useState("idle");
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadFile, setLoadFile] = useState("");
  const [synthProgress, setSynthProgress] = useState(0);
  const [synthLabel, setSynthLabel] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioExt, setAudioExt] = useState("wav");
  const [lastVoiceName, setLastVoiceName] = useState("sona");
  const [error, setError] = useState("");

  const workerRef = useRef(null);
  const pendingRef = useRef(new Map());
  const audioRef = useRef(null);
  const objectUrlRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const caps = detectDeviceCapabilities();
    if (!caps.canUseLocalKokoro) {
      setCanUseLocal(false);
      setLocalRestrictionReason(caps.reason);
      setEngineState("cloud");
      setBackendLabel("Instant Cloud");
    }
  }, []);

  const setEngine = useCallback(
    (nextEngine) => {
      if (nextEngine === "local" && !canUseLocal) {
        setEngineState("cloud");
        setBackendLabel("Instant Cloud");
        return;
      }
      setEngineState(nextEngine);
      if (nextEngine === "cloud") {
        setBackendLabel("Instant Cloud");
      } else if (modelStatus !== "ready") {
        setBackendLabel("Local Neural");
      }
    },
    [canUseLocal, modelStatus]
  );

  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = "anonymous";
    audio.preload = "auto";
    audioRef.current = audio;

    const onPlay = () => {
      connectAudioElement(audio);
      setAudioPlaying(true);
      setIsPlaying(true);
    };
    const onPause = () => {
      setAudioPlaying(false);
      setIsPlaying(false);
    };
    const onEnded = () => {
      setAudioPlaying(false);
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);

    return () => {
      audio.pause();
      setAudioPlaying(false);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const ensureWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;

    const worker = new Worker(
      new URL("../workers/tts.worker.js", import.meta.url),
      { type: "module" }
    );

    worker.onmessage = (event) => {
      const msg = event.data || {};

      if (msg.type === "status" || msg.type === "progress") {
        setModelStatus("loading");
        if (msg.backend) setBackendLabel(msg.backend);
        if (typeof msg.progress === "number") setLoadProgress(msg.progress);
        if (msg.file) setLoadFile(msg.file);
        return;
      }

      if (msg.type === "ready") {
        setModelStatus("ready");
        setLoadProgress(100);
        setLoadFile("");
        if (msg.backend) setBackendLabel(msg.backend);
        return;
      }

      if (msg.type === "synthesizing") {
        if (msg.total > 1) {
          setSynthProgress(msg.progress || 0);
          setSynthLabel(`Synthesizing part ${msg.current} of ${msg.total}`);
        } else {
          setSynthProgress(50);
          setSynthLabel("Synthesizing audio...");
        }
        return;
      }

      if (msg.type === "result") {
        setSynthProgress(100);
        setSynthLabel("");
        const resolver = pendingRef.current.get(msg.id);
        if (resolver) {
          pendingRef.current.delete(msg.id);
          resolver.resolve(msg);
        }
        return;
      }

      if (msg.type === "error") {
        setSynthProgress(0);
        setSynthLabel("");
        if (msg.id && pendingRef.current.has(msg.id)) {
          const resolver = pendingRef.current.get(msg.id);
          pendingRef.current.delete(msg.id);
          resolver.reject(new Error(msg.message || "Synthesis failed."));
        } else {
          setModelStatus("error");
          setError(msg.message || "Failed to load local neural model.");
        }
      }
    };

    worker.onerror = (err) => {
      setModelStatus("error");
      setError(err?.message || "Web Worker crashed while loading Kokoro-82M.");
    };

    workerRef.current = worker;
    return worker;
  }, []);

  const loadAndPlayBlob = useCallback(async (blob, ext, voiceLabel) => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.pause();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const url = URL.createObjectURL(blob);
    objectUrlRef.current = url;
    setAudioUrl(url);
    setAudioBlob(blob);
    setAudioExt(ext);
    setLastVoiceName(voiceLabel || "sona");
    setCurrentTime(0);
    setDuration(0);

    audio.src = url;
    audio.load();
    connectAudioElement(audio);
    await audio.play();
  }, []);

  const synthesize = useCallback(
    async ({ text, voice, speed = 1.0, engineOverride, voiceLabel }) => {
      const cleanText = (text || "").trim();
      if (!cleanText) {
        setError("Enter text before generating speech.");
        return false;
      }

      const requestedEngine = engineOverride || engine;
      const targetEngine =
        requestedEngine === "local" && !canUseLocal ? "cloud" : requestedEngine;

      setError("");
      setIsGenerating(true);
      setSynthProgress(0);
      setSynthLabel("");

      try {
        if (targetEngine === "cloud") {
          setBackendLabel("Instant Cloud");
          const safeCloudVoice =
            voice && voice.includes("-") ? voice : EDGE_VOICES[0].id;

          const res = await fetch("/api/tts/edge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: cleanText,
              voice: safeCloudVoice,
              speed,
            }),
          });

          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(
              data.error ||
                (canUseLocal
                  ? "Instant Cloud request failed. Try Local Neural."
                  : "Instant Cloud request failed. Please try again.")
            );
          }

          const blob = await res.blob();
          await loadAndPlayBlob(blob, "mp3", voiceLabel || safeCloudVoice);
          return true;
        }

        const worker = ensureWorker();
        const id = ++requestIdRef.current;

        const result = await new Promise((resolve, reject) => {
          pendingRef.current.set(id, { resolve, reject });
          worker.postMessage({
            type: "generate",
            id,
            text: cleanText,
            voice,
            speed,
          });
        });

        const blob = new Blob([result.buffer], {
          type: result.mimeType || "audio/wav",
        });
        await loadAndPlayBlob(blob, result.ext || "wav", voiceLabel || voice);
        return true;
      } catch (err) {
        setError(err?.message || "Could not synthesize speech.");
        return false;
      } finally {
        setIsGenerating(false);
        setSynthLabel("");
      }
    },
    [canUseLocal, engine, ensureWorker, loadAndPlayBlob]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (audio.paused) {
      connectAudioElement(audio);
      await audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [audioUrl]);

  const seek = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setCurrentTime(0);
    setAudioPlaying(false);
    setIsPlaying(false);
  }, []);

  return {
    engine,
    setEngine,
    canUseLocal,
    localRestrictionReason,
    backendLabel,
    modelStatus,
    loadProgress,
    loadFile,
    synthProgress,
    synthLabel,
    isGenerating,
    isPlaying,
    currentTime,
    duration,
    audioUrl,
    audioBlob,
    audioExt,
    lastVoiceName,
    error,
    setError,
    synthesize,
    togglePlay,
    seek,
    stop,
  };
}