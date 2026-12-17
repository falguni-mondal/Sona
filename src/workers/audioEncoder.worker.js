import { createMp3Encoder, createOggEncoder } from "wasm-media-encoders";

const CHUNK_SIZE = 4096;

function concatUint8Arrays(chunks) {
  let totalLength = 0;
  for (const chunk of chunks) {
    totalLength += chunk.byteLength;
  }

  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

self.onmessage = async (event) => {
  const { id, format, channels, sampleRate } = event.data || {};

  try {
    if (!Array.isArray(channels) || channels.length === 0) {
      throw new Error("No audio channel data provided to encoder.");
    }

    const numChannels = Math.min(channels.length, 2);
    const totalSamples = channels[0].length;
    const outputChunks = [];

    let encoder;
    let mimeType;

    if (format === "mp3") {
      encoder = await createMp3Encoder();
      encoder.configure({
        sampleRate,
        channels: numChannels,
        bitrate: 192,
      });
      mimeType = "audio/mpeg";
    } else if (format === "ogg") {
      encoder = await createOggEncoder();
      encoder.configure({
        sampleRate,
        channels: numChannels,
        vbrQuality: 5,
      });
      mimeType = "audio/ogg";
    } else {
      throw new Error(`Unsupported worker format: ${format}`);
    }

    for (let offset = 0; offset < totalSamples; offset += CHUNK_SIZE) {
      const end = Math.min(offset + CHUNK_SIZE, totalSamples);
      const frameChannels = [];
      for (let c = 0; c < numChannels; c++) {
        frameChannels.push(channels[c].subarray(offset, end));
      }

      const encoded = encoder.encode(frameChannels);
      if (encoded && encoded.byteLength > 0) {
        // wasm-media-encoders reuses internal WASM memory; copy immediately.
        outputChunks.push(new Uint8Array(encoded));
      }
    }

    const tail = encoder.finalize();
    if (tail && tail.byteLength > 0) {
      outputChunks.push(new Uint8Array(tail));
    }

    const output = concatUint8Arrays(outputChunks);
    self.postMessage(
      { id, ok: true, buffer: output.buffer, mimeType },
      [output.buffer]
    );
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || "Failed to encode audio.",
    });
  }
};