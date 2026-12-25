import { NextResponse } from "next/server";

export const runtime = "nodejs";

const TTS_URL = "https://api.sarvam.ai/text-to-speech";
const MODEL = process.env.SARVAM_TTS_MODEL || "bulbul:v4-flash";
const SPEAKER = process.env.SARVAM_SPEAKER || "simran_en_customer";
const MAX_CHARS = 2000;

type Body = { text?: string; languageCode?: string };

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

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return fail("The request was not valid JSON.", 400);
  }

  const text = String(body.text || "").trim();
  if (!text) return fail("There is no text to read aloud.", 400);

  const languageCode = /^[a-z]{2}-IN$/i.test(String(body.languageCode || ""))
    ? String(body.languageCode)
    : "hi-IN";

  let res: Response;
  try {
    res = await fetch(TTS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        text: text.slice(0, MAX_CHARS),
        language_code: languageCode,
        model: MODEL,
        speaker: SPEAKER,
      }),
    });
  } catch {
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

  return NextResponse.json({ audio });
}
