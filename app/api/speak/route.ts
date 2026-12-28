import { NextResponse } from "next/server";
import { guardApiRequest, timedSignal } from "../../lib/api-guard";
import { isLanguageCode } from "../../lib/voice-intent";
import { isTutorId, tutorSpeaker } from "../../lib/tutor-voices";

export const runtime = "nodejs";

const TTS_URL = "https://api.sarvam.ai/text-to-speech";
const MODEL = process.env.SARVAM_TTS_MODEL || "bulbul:v4-flash";
const DEFAULT_SPEAKER = process.env.SARVAM_SPEAKER || tutorSpeaker("nova", MODEL);
const MAX_CHARS = 2000;

type Body = { text?: string; languageCode?: string; tutorId?: unknown };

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

  const blocked = guardApiRequest(req);
  if (blocked) return blocked;

  let body: Body;
  try {
    const value: unknown = await req.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) return fail("Request body must be an object.", 400);
    body = value as Body;
  } catch {
    return fail("The request was not valid JSON.", 400);
  }

  const text = String(body.text || "").trim();
  if (!text) return fail("There is no text to read aloud.", 400);

  if (!isLanguageCode(body.languageCode)) return fail("Please pick a supported language.", 400);
  const languageCode = body.languageCode;
  if (body.tutorId !== undefined && !isTutorId(body.tutorId)) return fail("Please pick a supported tutor.", 400);
  const speaker = isTutorId(body.tutorId) ? tutorSpeaker(body.tutorId, MODEL) : DEFAULT_SPEAKER;
  if (text.length > MAX_CHARS) return fail("This answer is too long to read in one request. Choose a shorter lesson.", 400);

  let res: Response;
  try {
    res = await fetch(TTS_URL, {
      method: "POST",
      signal: timedSignal(req),
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        text,
        language_code: languageCode,
        model: MODEL,
        speaker,
      }),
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

  const audios =
    data && typeof data === "object" ? (data as { audios?: unknown }).audios : undefined;
  const audio = Array.isArray(audios)
    ? audios.filter((a): a is string => typeof a === "string").join("")
    : "";

  if (!audio) return fail("Sarvam did not return any audio. Please try again.", 502);

  return NextResponse.json({ audio, speaker });
}
