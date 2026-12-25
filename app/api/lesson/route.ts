import { NextResponse } from "next/server";

export const runtime = "nodejs";

const CHAT_URL = "https://api.sarvam.ai/v2/chat/completions";
const MODEL = process.env.SARVAM_CHAT_MODEL || "sarvam-105b";

type Quiz = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

type Lesson = {
  title: string;
  lesson: string;
  quiz: Quiz | null;
};

type Body = {
  mode?: "lesson" | "explain";
  language?: string;
  topic?: string;
  code?: string;
};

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

function upstreamFailure(status: number, detail: string) {
  if (status === 402) {
    return fail(
      "Sarvam credits are empty. Add credits in the Sarvam dashboard and try again.",
      502,
    );
  }
  if (status === 429) {
    return fail("Too many requests right now. Wait a few seconds and try again.", 502);
  }
  const msg = detail
    ? `Sarvam said: ${detail}`
    : `Sarvam did not answer correctly (code ${status}).`;
  return fail(msg, 502);
}

function extractJson(text: string): Record<string, unknown> | null {
  const s = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const tryParse = (value: string): Record<string, unknown> | null => {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // not JSON
    }
    return null;
  };
  const direct = tryParse(s);
  if (direct) return direct;
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start !== -1 && end > start) return tryParse(s.slice(start, end + 1));
  return null;
}

function toQuiz(value: unknown): Quiz | null {
  if (!value || typeof value !== "object") return null;
  const q = value as Record<string, unknown>;
  if (typeof q.question !== "string" || !q.question.trim()) return null;
  if (!Array.isArray(q.options) || q.options.length !== 4) return null;
  const options = q.options.map((o) => String(o).trim());
  if (options.some((o) => !o)) return null;
  const answerIndex = Number(q.answerIndex);
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= 4) return null;
  const explanation = typeof q.explanation === "string" ? q.explanation.trim() : "";
  return { question: q.question.trim(), options, answerIndex, explanation };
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

  const mode = body.mode === "explain" ? "explain" : "lesson";
  const language = String(body.language || "Telugu").slice(0, 80);
  const topic = String(body.topic || "").trim().slice(0, 500);
  const code = String(body.code || "").slice(0, 4000).trim();

  if (mode === "lesson" && !topic) return fail("Please type or speak a topic first.", 400);
  if (mode === "explain" && !code) {
    return fail("Please paste some code or an error message first.", 400);
  }

  const system =
    `You are NerpuCode, a warm and patient teacher of AI and full-stack web development. ` +
    `Reply in ${language} only. Use very simple words and short sentences. ` +
    `Keep each lesson under 150 words. Use one small real-life example. ` +
    `For code or errors: explain in plain words and give one small fix or tip. ` +
    `Always reply with valid JSON only, no markdown fences, in this shape: ` +
    `{"title": string, "lesson": string, "quiz": {"question": string, "options": [4 strings], "answerIndex": number, "explanation": string} | null}. ` +
    `For mode explain, quiz must be null.`;

  const userMessage =
    mode === "lesson"
      ? `Topic: ${topic}`
      : `Explain this code or error for a beginner:\n\n${code}`;

  let res: Response;
  try {
    res = await fetch(CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: userMessage },
        ],
        temperature: 0.4,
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

  if (!res.ok) return upstreamFailure(res.status, upstreamMessage(data));

  type ChatReply = { choices?: { message?: { content?: unknown } }[] };
  const content = (data as ChatReply | null)?.choices?.[0]?.message?.content;
  let text = "";
  if (typeof content === "string") {
    text = content;
  } else if (Array.isArray(content)) {
    text = content
      .map((part) => {
        if (part && typeof part === "object" && typeof (part as Record<string, unknown>).text === "string") {
          return (part as { text: string }).text;
        }
        return "";
      })
      .join("");
  }

  if (!text.trim()) return fail("Sarvam returned an empty answer. Please try again.", 502);

  const parsed = extractJson(text);
  const fallbackTitle = mode === "explain" ? "Explanation" : topic || "Lesson";
  const title =
    typeof parsed?.title === "string" && parsed.title.trim()
      ? parsed.title.trim()
      : fallbackTitle;
  const lesson =
    typeof parsed?.lesson === "string" && parsed.lesson.trim()
      ? parsed.lesson.trim()
      : text.trim();
  const quiz = mode === "explain" ? null : toQuiz(parsed?.quiz ?? null);

  const result: Lesson = { title, lesson, quiz };
  return NextResponse.json(result);
}
