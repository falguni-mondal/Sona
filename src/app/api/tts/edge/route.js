import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";

// Matches all Microsoft Neural voice IDs across 100+ locales (including regional & multilingual)
const NEURAL_VOICE_ID_REGEX =
  /^[a-z]{2,3}(?:-[A-Za-z]{2,4}){1,2}(?:-[A-Za-z0-9]+)?-[A-Za-z0-9]+Neural$/;

const MAX_ATTEMPTS = 3;

function escapeXml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err) {
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg.includes("turn.end") ||
    msg.includes("stream closed") ||
    msg.includes("truncated") ||
    msg.includes("empty audio") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("socket") ||
    msg.includes("websocket")
  );
}

function looksLikeAsciiOnly(text) {
  return /^[\x00-\x7F]+$/.test(text);
}

async function synthesizeOnce({ voice, safeText, speedNum }) {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 10000,
    synthesisTimeoutMs: 45000,
  });

  try {
    await tts.setMetadata(
      voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );

    const { audioStream } = tts.toStream(safeText, { rate: speedNum });

    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      audioStream.on("end", resolve);
      audioStream.on("close", resolve);
      audioStream.on("error", reject);
    });

    const audioBuffer = Buffer.concat(chunks);
    if (!audioBuffer.length) {
      throw new Error("Empty audio stream received from cloud voice service.");
    }

    return audioBuffer;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore socket close errors
    }
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    const requestedVoice =
      typeof body?.voice === "string" ? body.voice.trim() : "";
    const voice = NEURAL_VOICE_ID_REGEX.test(requestedVoice)
      ? requestedVoice
      : "en-US-AriaNeural";
    const speedNum = Math.min(1.5, Math.max(0.75, Number(body?.speed) || 1.0));

    if (!rawText) {
      return Response.json(
        { error: "Please enter some text to synthesize." },
        { status: 400 }
      );
    }

    if (rawText.length > 4500) {
      return Response.json(
        { error: "Text must be 4,500 characters or fewer per request." },
        { status: 400 }
      );
    }

    const safeText = escapeXml(rawText);
    let lastError = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const audioBuffer = await synthesizeOnce({ voice, safeText, speedNum });

        return new Response(audioBuffer, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": String(audioBuffer.length),
            "Cache-Control": "no-store",
          },
        });
      } catch (err) {
        lastError = err;
        if (attempt < MAX_ATTEMPTS && isRetryableError(err)) {
          await sleep(250 * attempt);
          continue;
        }
        break;
      }
    }

    const isNonEnglishMonolingual =
      !voice.startsWith("en-") && !/multilingual/i.test(voice);

    if (isNonEnglishMonolingual && looksLikeAsciiOnly(rawText)) {
      return Response.json(
        {
          error:
            "This voice expects text in its native language script. Enter matching script text, or switch to an English or Multilingual voice.",
        },
        { status: 502 }
      );
    }

    return Response.json(
      {
        error:
          lastError?.message ||
          "Instant Cloud voice is temporarily unavailable. Please try again or switch to Local Neural.",
      },
      { status: 502 }
    );
  } catch (err) {
    return Response.json(
      {
        error:
          err?.message ||
          "Instant Cloud voice is temporarily unavailable. Please try again.",
      },
      { status: 502 }
    );
  }
}