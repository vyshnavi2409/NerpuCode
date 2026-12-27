import { NextResponse } from "next/server";
import { guardApiRequest, timedSignal } from "../../lib/api-guard";
import { isLanguageCode } from "../../lib/voice-intent";

export const runtime = "nodejs";

const STT_URL = "https://api.sarvam.ai/speech-to-text";
const MAX_BYTES = 15 * 1024 * 1024;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function upstreamMessage(data: unknown): string {
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    const err = d.error;
    if (typeof err === "string") return err;
    if (err && typeof err === "object") {
      const e = err as Record<string, unknown>;
      const m = e.message || e.error || e.detail;
      if (typeof m === "string") return m;
    }
    if (typeof d.message === "string") return d.message;
    if (typeof d.detail === "string") return d.detail;
  }
  return "";
}

export async function POST(req: Request) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) {
    return fail(
      "Server key is missing. Add SARVAM_API_KEY to .env.local and restart the app.",
      500,
    );
  }

  const blocked = guardApiRequest(req, MAX_BYTES + 65536);
  if (blocked) return blocked;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("The recording was not uploaded correctly.", 400);
  }

  const audio = form.get("audio");
  if (!(audio instanceof Blob)) return fail("No audio was found in the request.", 400);
  if (audio.size === 0) return fail("The recording is empty. Please try again.", 400);
  if (audio.size > MAX_BYTES) {
    return fail("The recording is too long. Keep it under 30 seconds.", 400);
  }

  const filename = audio instanceof File && audio.name ? audio.name : "voice.webm";

  const outgoing = new FormData();
  outgoing.append("file", audio, filename);
  outgoing.append("model", "saaras:v4");
  outgoing.append("mode", "codemix");
  const language = form.get("languageCode");
  if (isLanguageCode(language)) outgoing.append("language_code", language);

  let res: Response;
  try {
    res = await fetch(STT_URL, {
      method: "POST",
      signal: timedSignal(req),
      headers: { "api-subscription-key": key },
      body: outgoing,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") return fail("Sarvam took too long to respond. Please try again.", 504);
    return fail("Could not reach Sarvam. Check your internet connection and try again.", 502);
  }

  const raw = await res.text();
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 402) {
      return fail(
        "Sarvam credits are empty. Add credits in the Sarvam dashboard and try again.",
        502,
      );
    }
    if (res.status === 429) {
      return fail("Too many requests right now. Wait a few seconds and try again.", 502);
    }
    const msg = upstreamMessage(data);
    return fail(
      msg ? `Sarvam said: ${msg}` : `Sarvam did not answer correctly (code ${res.status}).`,
      502,
    );
  }

  const transcript =
    data && typeof data === "object" ? (data as Record<string, unknown>).transcript : "";
  return NextResponse.json({
    transcript: typeof transcript === "string" ? transcript.trim() : "",
  });
}
