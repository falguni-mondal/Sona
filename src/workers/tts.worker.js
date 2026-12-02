const KOKORO_ESM_URL = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm";
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

let ttsInstance = null;
let activeBackend = null;
let loadingPromise = null;

async function detectWebGPU() {
  try {
    if (typeof navigator === "undefined" || !("gpu" in navigator)) {
      return false;
    }
    const adapter = await navigator.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

/**
 * Splits long text into natural sentence/clause chunks (~260 chars max)
 * so every chunk stays well within Kokoro-82M's 510-phoneme window.
 */
function splitIntoChunks(text, maxChars = 260) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const sentences = normalized.match(/[^.!?;\n]+[.!?;\n]*|[^.!?;\n]+$/g) || [
    normalized,
  ];
  const chunks = [];
  let current = "";

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      // Split overly long sentence at commas or spaces
      const words = sentence.split(" ");
      let part = "";
      for (const word of words) {
        if ((part + " " + word).trim().length > maxChars && part) {
          chunks.push(part.trim());
          part = word;
        } else {
          part = part ? `${part} ${word}` : word;
        }
      }
      if (part) chunks.push(part.trim());
      continue;
    }

    if ((current + " " + sentence).trim().length > maxChars && current) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/**
 * Encodes a mono Float32Array PCM buffer into a standard 16-bit WAV ArrayBuffer.
 */
function encodeWav(samples, sampleRate = 24000) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    offset += 2;
  }

  return buffer;
}

async function ensureModelLoaded() {
  if (ttsInstance) {
    return { tts: ttsInstance, backend: activeBackend };
  }
  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    const hasWebGPU = await detectWebGPU();
    const device = hasWebGPU ? "webgpu" : "wasm";
    const dtype = hasWebGPU ? "fp32" : "q8";
    activeBackend = hasWebGPU ? "WebGPU" : "WASM";

    self.postMessage({
      type: "status",
      status: "loading",
      backend: activeBackend,
      progress: 2,
      file: "Initializing Kokoro-82M runtime...",
    });

    const { KokoroTTS } = await import(/* webpackIgnore: true */ KOKORO_ESM_URL);
    const fileProgress = new Map();

    ttsInstance = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype,
      device,
      progress_callback: (info) => {
        if (!info) return;

        if (info.status === "progress" && info.file) {
          const pct =
            typeof info.progress === "number"
              ? info.progress
              : info.total
                ? (info.loaded / info.total) * 100
                : 0;
          fileProgress.set(info.file, pct);

          let sum = 0;
          for (const val of fileProgress.values()) sum += val;
          const avg = Math.min(
            99,
            Math.max(3, Math.round(sum / fileProgress.size))
          );

          self.postMessage({
            type: "progress",
            backend: activeBackend,
            progress: avg,
            file: info.file.split("/").pop(),
          });
        }
      },
    });

    self.postMessage({
      type: "ready",
      backend: activeBackend,
      progress: 100,
    });

    return { tts: ttsInstance, backend: activeBackend };
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    ttsInstance = null;
    throw err;
  }
}

self.addEventListener("message", async (event) => {
  const { type, id, text, voice, speed } = event.data || {};

  try {
    if (type === "preload") {
      await ensureModelLoaded();
      return;
    }

    if (type === "generate") {
      const { tts, backend } = await ensureModelLoaded();
      const chunks = splitIntoChunks(text, 260);
      const total = chunks.length;

      if (!total) {
        throw new Error("Enter text before generating speech.");
      }

      const pcmSegments = [];
      let sampleRate = 24000;

      for (let i = 0; i < total; i++) {
        self.postMessage({
          type: "synthesizing",
          id,
          backend,
          current: i + 1,
          total,
          progress: Math.round((i / total) * 100),
        });

        const rawAudio = await tts.generate(chunks[i], {
          voice: voice || "af_heart",
          speed: Number(speed) || 1.0,
        });

        if (rawAudio?.sampling_rate) {
          sampleRate = rawAudio.sampling_rate;
        }
        if (rawAudio?.audio?.length) {
          pcmSegments.push(rawAudio.audio);
        }
      }

      // Stitch all PCM segments with a natural 180ms pause between sentences
      const pauseSamples = Math.floor(sampleRate * 0.18);
      const totalSamples =
        pcmSegments.reduce((sum, seg) => sum + seg.length, 0) +
        Math.max(0, pcmSegments.length - 1) * pauseSamples;

      const merged = new Float32Array(totalSamples);
      let cursor = 0;

      for (let i = 0; i < pcmSegments.length; i++) {
        merged.set(pcmSegments[i], cursor);
        cursor += pcmSegments[i].length;
        if (i < pcmSegments.length - 1) {
          cursor += pauseSamples; // Already zero-filled silence
        }
      }

      const wavBuffer = encodeWav(merged, sampleRate);

      self.postMessage(
        {
          type: "result",
          id,
          backend,
          mimeType: "audio/wav",
          ext: "wav",
          buffer: wavBuffer,
        },
        [wavBuffer]
      );
    }
  } catch (err) {
    self.postMessage({
      type: "error",
      id,
      message: err?.message || "Local neural synthesis failed.",
    });
  }
});