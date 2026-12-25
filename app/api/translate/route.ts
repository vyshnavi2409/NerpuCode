import { NextResponse } from "next/server";

export const runtime = "nodejs";

const TRANSLATE_URL = "https://api.sarvam.ai/translate";
const MODEL = "sarvam-translate:v1";
const MAX_CHARS = 2000;

type Body = { text?: string; sourceLanguage?: string; targetLanguage?: string };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

const CODE = /^[a-z]{2}-IN$/i;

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
  if (!text) return fail("There is no text to translate.", 400);

  const sourceLanguage = String(body.sourceLanguage || "");
  const targetLanguage = String(body.targetLanguage || "");
  if (!CODE.test(sourceLanguage) || !CODE.test(targetLanguage)) {
    return fail("Please pick a valid language.", 400);
  }
  if (sourceLanguage === targetLanguage) {
    return fail("Pick a different language to translate into.", 400);
  }

  let res: Response;
  try {
    res = await fetch(TRANSLATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        input: text.slice(0, MAX_CHARS),
        source_language_code: sourceLanguage,
        target_language_code: targetLanguage,
        model: MODEL,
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

  const translated =
    data && typeof data === "object"
      ? (data as Record<string, unknown>).translated_text
      : "";
  if (typeof translated !== "string" || !translated.trim()) {
    return fail("Sarvam did not return a translation. Please try again.", 502);
  }
  return NextResponse.json({ translatedText: translated.trim() });
}
