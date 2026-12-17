export const EXPORT_FORMATS = [
  {
    id: "mp3",
    label: "MP3",
    ext: "mp3",
    mimeType: "audio/mpeg",
    detail: "Universal 192 kbps",
  },
  {
    id: "wav",
    label: "WAV",
    ext: "wav",
    mimeType: "audio/wav",
    detail: "Uncompressed PCM",
  },
  {
    id: "ogg",
    label: "OGG",
    ext: "ogg",
    mimeType: "audio/ogg",
    detail: "Vorbis web & games",
  },
  {
    id: "m4a",
    label: "M4A",
    ext: "m4a",
    mimeType: "audio/mp4",
    detail: "AAC for Apple & CapCut",
  },
];

export const MASTERING_PRESETS = [
  {
    id: "raw",
    label: "Raw",
    detail: "Original untouched audio",
  },
  {
    id: "warm",
    label: "Warm",
    detail: "Podcast & narration EQ",
  },
  {
    id: "cut",
    label: "Cut-through",
    detail: "Crisp over music & games",
  },
];

let encoderWorker = null;
let encodeRequestId = 0;
const pendingEncodes = new Map();

function getEncoderWorker() {
  if (encoderWorker) return encoderWorker;

  const worker = new Worker(
    new URL("../workers/audioEncoder.worker.js", import.meta.url),
    { type: "module" }
  );

  worker.onmessage = (event) => {
    const { id, ok, buffer, mimeType, error } = event.data || {};
    const entry = pendingEncodes.get(id);
    if (!entry) return;
    pendingEncodes.delete(id);

    if (ok) {
      entry.resolve(new Blob([buffer], { type: mimeType }));
    } else {
      entry.reject(new Error(error || "Audio encoding failed."));
    }
  };

  worker.onerror = (err) => {
    for (const [, entry] of pendingEncodes) {
      entry.reject(new Error(err?.message || "Audio encoder worker crashed."));
    }
    pendingEncodes.clear();
    encoderWorker = null;
  };

  encoderWorker = worker;
  return worker;
}

async function decodeBlobToAudioBuffer(blob) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio API is not available in this browser.");
  }

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }
}

function normalizeAudioBufferPeak(audioBuffer, targetPeak = 0.89) {
  let maxPeak = 0;
  for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
    const data = audioBuffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxPeak) maxPeak = abs;
    }
  }

  if (maxPeak <= 0.0001) return audioBuffer;
  const gain = Math.min(3.0, targetPeak / maxPeak);

  for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
    const data = audioBuffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.max(-1, Math.min(1, data[i] * gain));
    }
  }

  return audioBuffer;
}

async function applyBroadcastMastering(audioBuffer, preset = "raw") {
  if (!preset || preset === "raw") return audioBuffer;

  const OfflineCtx =
    window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineCtx) return audioBuffer;

  const numChannels = Math.min(audioBuffer.numberOfChannels, 2);
  const offline = new OfflineCtx(
    numChannels,
    audioBuffer.length,
    audioBuffer.sampleRate
  );

  const source = offline.createBufferSource();
  source.buffer = audioBuffer;

  if (preset === "warm") {
    const highpass = offline.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 80;
    highpass.Q.value = 0.7;

    const warmth = offline.createBiquadFilter();
    warmth.type = "lowshelf";
    warmth.frequency.value = 180;
    warmth.gain.value = 2.2;

    const presence = offline.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 3200;
    presence.Q.value = 1.0;
    presence.gain.value = 2.0;

    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    source
      .connect(highpass)
      .connect(warmth)
      .connect(presence)
      .connect(compressor)
      .connect(offline.destination);
  } else if (preset === "cut") {
    const highpass = offline.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 110;
    highpass.Q.value = 0.8;

    const deMud = offline.createBiquadFilter();
    deMud.type = "peaking";
    deMud.frequency.value = 300;
    deMud.Q.value = 1.2;
    deMud.gain.value = -2.0;

    const clarity = offline.createBiquadFilter();
    clarity.type = "peaking";
    clarity.frequency.value = 3800;
    clarity.Q.value = 1.0;
    clarity.gain.value = 3.5;

    const air = offline.createBiquadFilter();
    air.type = "highshelf";
    air.frequency.value = 9000;
    air.gain.value = 2.0;

    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 10;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.12;

    source
      .connect(highpass)
      .connect(deMud)
      .connect(clarity)
      .connect(air)
      .connect(compressor)
      .connect(offline.destination);
  } else {
    source.connect(offline.destination);
  }

  source.start(0);
  const rendered = await offline.startRendering();
  return normalizeAudioBufferPeak(rendered, preset === "cut" ? 0.91 : 0.89);
}

function encodeAudioBufferToWav(audioBuffer) {
  const numChannels = Math.min(audioBuffer.numberOfChannels, 2);
  const sampleRate = audioBuffer.sampleRate;
  const numFrames = audioBuffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;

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
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  const channels = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true
      );
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

async function encodeViaWorker(audioBuffer, format) {
  const numChannels = Math.min(audioBuffer.numberOfChannels, 2);
  const channels = [];
  const transferables = [];

  for (let c = 0; c < numChannels; c++) {
    const copy = new Float32Array(audioBuffer.getChannelData(c));
    channels.push(copy);
    transferables.push(copy.buffer);
  }

  const worker = getEncoderWorker();
  const id = ++encodeRequestId;

  return new Promise((resolve, reject) => {
    pendingEncodes.set(id, { resolve, reject });
    worker.postMessage(
      {
        id,
        format,
        channels,
        sampleRate: audioBuffer.sampleRate,
      },
      transferables
    );
  });
}

async function encodeToM4a(sourceBlob) {
  const {
    Input,
    Output,
    Conversion,
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Mp4OutputFormat,
    canEncodeAudio,
  } = await import("mediabunny");

  const supported = await canEncodeAudio("aac");
  if (!supported) {
    throw new Error(
      "M4A (AAC) encoding is not supported by this browser. Try MP3, WAV, or OGG."
    );
  }

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(sourceBlob),
  });

  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });

  const conversion = await Conversion.init({
    input,
    output,
    audio: {
      codec: "aac",
      bitrate: 192000,
    },
  });

  if (!conversion.isValid) {
    throw new Error(
      "Could not convert this clip to M4A. Try MP3, WAV, or OGG."
    );
  }

  await conversion.execute();
  return new Blob([target.buffer], { type: "audio/mp4" });
}

export function buildAudioFilename(voiceLabel, ext, masteringPreset = "raw") {
  const safeName = String(voiceLabel || "sona")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix =
    masteringPreset && masteringPreset !== "raw" ? `-${masteringPreset}` : "";
  return `sona-${safeName || "voice"}${suffix}-${Date.now()}.${ext}`;
}

export async function exportAudioBlob({
  blob,
  sourceExt,
  targetFormat,
  masteringPreset = "raw",
}) {
  if (!blob) {
    throw new Error("Generate audio before exporting.");
  }

  const normalizedSource = String(sourceExt || "").toLowerCase();
  const formatMeta = EXPORT_FORMATS.find((f) => f.id === targetFormat);
  if (!formatMeta) {
    throw new Error(`Unknown export format: ${targetFormat}`);
  }

  const isRaw = !masteringPreset || masteringPreset === "raw";

  // Instant pass-through when Raw preset is active and source format matches target
  if (
    isRaw &&
    ((targetFormat === "wav" && normalizedSource === "wav") ||
      (targetFormat === "mp3" && normalizedSource === "mp3"))
  ) {
    return {
      blob,
      ext: formatMeta.ext,
      mimeType: formatMeta.mimeType,
    };
  }

  // Raw M4A can convert directly from sourceBlob without extra PCM round-trip
  if (isRaw && targetFormat === "m4a") {
    const m4aBlob = await encodeToM4a(blob);
    return {
      blob: m4aBlob,
      ext: "m4a",
      mimeType: "audio/mp4",
    };
  }

  const decodedBuffer = await decodeBlobToAudioBuffer(blob);
  const processedBuffer = await applyBroadcastMastering(
    decodedBuffer,
    masteringPreset
  );

  if (targetFormat === "wav") {
    return {
      blob: encodeAudioBufferToWav(processedBuffer),
      ext: "wav",
      mimeType: "audio/wav",
    };
  }

  if (targetFormat === "m4a") {
    const masteredWav = encodeAudioBufferToWav(processedBuffer);
    const m4aBlob = await encodeToM4a(masteredWav);
    return {
      blob: m4aBlob,
      ext: "m4a",
      mimeType: "audio/mp4",
    };
  }

  const encodedBlob = await encodeViaWorker(processedBuffer, targetFormat);
  return {
    blob: encodedBlob,
    ext: formatMeta.ext,
    mimeType: formatMeta.mimeType,
  };
}

export function triggerBrowserDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function canShareAudioFiles() {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }

  try {
    const probe = new File([new Uint8Array(1)], "probe.mp3", {
      type: "audio/mpeg",
    });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareAudioBlob({ blob, filename, title = "SONA Audio" }) {
  const file = new File([blob], filename, {
    type: blob.type || "audio/mpeg",
  });

  try {
    await navigator.share({
      title,
      files: [file],
    });
    return true;
  } catch (err) {
    if (err?.name === "AbortError") return false;
    throw err;
  }
}