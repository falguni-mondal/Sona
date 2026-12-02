import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { EDGE_VOICE_IDS } from "@/data/voices";

export const runtime = "nodejs";

function escapeXml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function POST(request) {
  try {
    const body = await request.json();
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    const voice =
      typeof body?.voice === "string" && EDGE_VOICE_IDS.has(body.voice)
        ? body.voice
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

    const tts = new MsEdgeTTS({
      connectionTimeoutMs: 10000,
      synthesisTimeoutMs: 45000,
    });

    await tts.setMetadata(
      voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );

    const safeText = escapeXml(rawText);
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

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err?.message ||
          "Instant Cloud voice is temporarily unavailable. Switch to Local Neural (Kokoro-82M) for offline synthesis.",
      },
      { status: 502 }
    );
  }
}