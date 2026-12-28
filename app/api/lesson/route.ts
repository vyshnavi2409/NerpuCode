import { NextResponse } from "next/server";
import { guardApiRequest, timedSignal } from "../../lib/api-guard";
import { hasDistinctQuizOptions } from "../../lib/quiz-options";
import { readMission, type Mission } from "../../lib/learning-mission";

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
  mission?: Mission;
};

type ComicLine = { speaker: string; text: string };

type ComicPanel = {
  art: string;
  caption: string;
  lines: ComicLine[];
};

type Comic = {
  title: string;
  panels: ComicPanel[];
};

type RecapSection = {
  topic: string;
  points: string[];
};

type Recap = {
  title: string;
  intro: string;
  sections: RecapSection[];
  remember: string;
};

type Body = {
  mode?: "lesson" | "explain" | "comic" | "recap" | "followup" | "quiz";
  language?: string;
  topic?: string;
  code?: string;
  lesson?: string;
  topics?: string[];
  lastScore?: number;
  question?: string;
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
  if (!hasDistinctQuizOptions(q.options)) return null;
  const options = q.options.map(o => o.trim());
  const answerIndex = Number(q.answerIndex);
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= 4) return null;
  const explanation = typeof q.explanation === "string" ? q.explanation.trim() : "";
  return { question: q.question.trim(), options, answerIndex, explanation };
}

function toLines(value: unknown): ComicLine[] {
  if (!Array.isArray(value)) return [];
  const lines: ComicLine[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const l = item as Record<string, unknown>;
    const text = typeof l.text === "string" ? l.text.trim() : "";
    if (!text) continue;
    const speaker = typeof l.speaker === "string" && l.speaker.trim() ? l.speaker.trim() : "Nova";
    lines.push({ speaker: speaker.slice(0, 24), text: text.slice(0, 200) });
    if (lines.length === 2) break;
  }
  return lines;
}

function toComic(value: Record<string, unknown> | null, fallbackTitle: string): Comic | null {
  if (!value) return null;
  const rawPanels = Array.isArray(value.panels) ? value.panels : [];
  const panels: ComicPanel[] = [];
  for (const item of rawPanels) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    const caption = typeof p.caption === "string" ? p.caption.trim() : "";
    const lines = toLines(p.lines ?? p.dialogue);
    if (!caption && lines.length === 0) continue;
    const art = typeof p.art === "string" ? p.art.trim().toLowerCase().slice(0, 24) : "star";
    panels.push({ art, caption: caption.slice(0, 240), lines });
    if (panels.length === 4) break;
  }
  if (panels.length === 0) return null;
  const title =
    typeof value.title === "string" && value.title.trim()
      ? value.title.trim().slice(0, 120)
      : fallbackTitle;
  return { title, panels };
}

function toRecap(value: Record<string, unknown> | null, fallbackTitle: string): Recap | null {
  if (!value) return null;
  const rawSections = Array.isArray(value.sections) ? value.sections : [];
  const sections: RecapSection[] = [];
  for (const item of rawSections) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    const topic = typeof s.topic === "string" ? s.topic.trim() : "";
    if (!topic) continue;
    const rawPoints = Array.isArray(s.points) ? s.points : [];
    const points = rawPoints
      .map((p) => (typeof p === "string" ? p.trim() : ""))
      .filter(Boolean)
      .slice(0, 4);
    if (points.length === 0) continue;
    sections.push({ topic: topic.slice(0, 120), points });
    if (sections.length === 12) break;
  }
  if (sections.length === 0) return null;
  return {
    title:
      typeof value.title === "string" && value.title.trim()
        ? value.title.trim().slice(0, 120)
        : fallbackTitle,
    intro: typeof value.intro === "string" ? value.intro.trim().slice(0, 400) : "",
    sections,
    remember: typeof value.remember === "string" ? value.remember.trim().slice(0, 300) : "",
  };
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

  const mode =
    body.mode === "explain" ||
    body.mode === "comic" ||
    body.mode === "recap" ||
    body.mode === "followup" ||
    body.mode === "quiz"
      ? body.mode
      : "lesson";
  const language = String(body.language || "Telugu").slice(0, 80);
  const topic = String(body.topic || "").trim().slice(0, 500);
  const code = String(body.code || "").slice(0, 4000).trim();
  const lessonText = String(body.lesson || "").trim().slice(0, 3000);
  const question = String(body.question || "").trim().slice(0, 500);
  const topics = Array.isArray(body.topics)
    ? body.topics
        .map((t) => String(t).trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, 12)
    : [];
  const lastScore =
    typeof body.lastScore === "number" && (body.lastScore === 0 || body.lastScore === 1)
      ? body.lastScore
      : null;

  if (mode === "lesson" && !topic) return fail("Please type or speak a topic first.", 400);
  if (mode === "explain" && !code) {
    return fail("Please paste some code or an error message first.", 400);
  }
  if (mode === "comic" && !topic) return fail("Open a lesson first. Then I can draw the comic.", 400);
  if (mode === "recap" && topics.length === 0) {
    return fail("Finish one topic first. Then I can write your recap.", 400);
  }
  if (mode === "followup" && !question) {
    return fail("Please ask a follow-up question first.", 400);
  }
  if (mode === "followup" && !lessonText) {
    return fail("Open a lesson first. Then ask your follow-up.", 400);
  }
  if (mode === "quiz" && !lessonText) {
    return fail("Open a lesson first. Then I can make a quiz.", 400);
  }

  const rules =
    `Use very simple words and short sentences. Reply in ${language} only. ` +
    `Always reply with valid JSON only, no markdown fences. `;

  let system: string;
  let userMessage: string;
  let temperature = 0.4;

  if (mode === "comic") {
    system =
      `You are NerpuCode, a friendly teacher of AI and full-stack web development. ` +
      `You write a 4-panel comic that teaches a lesson to a beginner. ` +
      rules +
      `Shape: {"title": string, "panels": [{"art": string, "caption": string, "lines": [{"speaker": string, "text": string}]}]}. ` +
      `Give exactly 4 panels. "art" must be ONE word from this list: robot, computer, phone, cloud, database, globe, lock, brain, lightbulb, book, rocket, wrench, chat, puzzle, plug, folder, lightning, star, cookie, heart. ` +
      `Use "Nova" (a friendly robot) and "Riya" (a curious learner) as speakers. ` +
      `Each caption is one short sentence under 12 words. Each panel has 1 or 2 lines, each under 15 words. ` +
      `Tell the idea step by step and end with a happy, useful ending.`;
    userMessage = lessonText
      ? `Topic: ${topic}\nLesson text:\n${lessonText}`
      : `Topic: ${topic}`;
    temperature = 0.7;
  } else if (mode === "recap") {
    system =
      `You are NerpuCode, a friendly teacher of AI and full-stack web development. ` +
      `You write a short handwritten-style study note that teaches the topic to a student. ` +
      rules +
      `Shape: {"title": string, "intro": string, "sections": [{"topic": string, "points": [string]}], "remember": string}. ` +
      `Give one section for each topic in the list. Each section teaches that topic in 2 or 3 short points, each under 15 words. ` +
      `"intro" is one friendly line. "remember" is one final line that sums up the whole note.`;
    userMessage = `Topics to learn or revise:\n- ${topics.join("\n- ")}`;
    temperature = 0.4;
  } else if (mode === "followup") {
    system =
      `You are NerpuCode, a warm and patient teacher of AI and full-stack web development. ` +
      `The student stopped the lesson to ask a follow-up question. ` +
      rules +
      `Shape: {"answer": string}. ` +
      `Answer the question directly in 2 to 4 short sentences. ` +
      `If the student has a wrong idea, correct it kindly with one small real-life example. ` +
      `If the student asks for a different example, give a new and simple one. ` +
      `Do not repeat the whole lesson. Stay on the same topic.`;
    userMessage =
      `Topic: ${topic}\nLesson so far:\n${lessonText}\n\nStudent's follow-up: ${question}`;
    temperature = 0.4;
  } else if (mode === "quiz") {
    system =
      `You are NerpuCode, a warm and patient teacher of AI and full-stack web development. ` +
      rules +
      `You make one multiple-choice question that checks if the student understood the lesson. ` +
      `Shape: {"quiz": {"question": string, "options": [4 strings], "answerIndex": number, "explanation": string}}. ` +
      `The question must test the main idea, not a small detail. ` +
      `Give exactly 4 short, distinct options grounded in the lesson. Never repeat an option. Exactly one must be factually correct. Verify the question, options and explanation agree; do not ask questions where none of the options is correct. "answerIndex" is the 0-based index of the correct option. ` +
      `"explanation" is one short sentence that says why the answer is right.`;
    userMessage = `Topic: ${topic || "the lesson"}\nLesson:\n${lessonText}${question ? "\nDo not repeat this previous question: " + question : ""}`;
    temperature = 0.5;
  } else {
    system =
      `You are NerpuCode, a warm and patient teacher of AI and full-stack web development. ` +
      `Reply in ${language} only. Use very simple words and short sentences. ` +
      `Use 3 short paragraphs separated by blank lines: explain the concept, give a small real-life example, then give a practical coding tip. Keep under 150 words. Preserve common English programming terms where translating them would confuse a beginner. Any quiz must have four distinct options and exactly one factually correct answer explicitly supported by the lesson. Verify the answer matches its explanation. Do not ask about nonexistent APIs or options.  ` +
      (lastScore === 0
        ? `The student got the last quiz wrong. Make this lesson simpler and re-explain the basics. `
        : lastScore === 1
          ? `The student got the last quiz right. You may add one slightly harder idea. `
          : ``) +
      `For code or errors: explain in plain words and give one small fix or tip. ` +
      `Always reply with valid JSON only, no markdown fences, in this shape: ` +
      (mode === "lesson"
        ? `{"title": string, "mission":{"concept":string,"example":string,"practice":string},"quiz":{"question":string,"options":[4 strings],"answerIndex":number,"explanation":string}}. Each mission field must be a short separate paragraph in the requested language: concept explains the idea, example is a real-world example, practice is one concrete coding or thinking exercise with a useful tip. All three must stay under 150 words total. Quiz tests a fact that appears explicitly in the mission. If you cannot construct a valid single-answer question, use null for quiz. `
        : `{"title":string,"lesson":string,"quiz":null}. `);
    userMessage =
      mode === "lesson"
        ? `Topic: ${topic}`
        : `Explain this code or error for a beginner:\n\n${code}`;
  }

  let res: Response;
  try {
    res = await fetch(CHAT_URL, {
      method: "POST",
      signal: timedSignal(req),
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
        temperature,
        response_format: { type: "json_object" },
        max_tokens: mode === "recap" ? 3000 : 2000,
        ...(MODEL === "sarvam-105b" ? { reasoning_effort: "none" } : {}),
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

  if (mode === "comic") {
    const comic = toComic(parsed, topic);
    if (!comic) return fail("Sarvam did not send a comic. Please try again.", 502);
    return NextResponse.json(comic);
  }

  if (mode === "recap") {
    const recap = toRecap(parsed, "My notes");
    if (!recap) return fail("Sarvam did not send a recap. Please try again.", 502);
    return NextResponse.json(recap);
  }

  if (mode === "followup") {
    const answer =
      typeof parsed?.answer === "string" && parsed.answer.trim()
        ? parsed.answer.trim()
        : "";
    if (!answer) return fail("Sarvam did not answer the question. Please try again.", 502);
    return NextResponse.json({ answer });
  }

  if (mode === "quiz") {
    const quiz = toQuiz(parsed?.quiz ?? parsed ?? null);
    if (!quiz) return fail("Sarvam did not make a quiz. Please try again.", 502);
    return NextResponse.json({ quiz });
  }

  const fallbackTitle = mode === "explain" ? "Explanation" : topic || "Lesson";
  const title =
    typeof parsed?.title === "string" && parsed.title.trim()
      ? parsed.title.trim()
      : fallbackTitle;
  const mission = mode === "lesson" ? readMission(parsed?.mission) : null;
  const lesson = mission
    ? [mission.concept, mission.example, mission.practice].join("\n\n")
    : typeof parsed?.lesson === "string" && parsed.lesson.trim()
      ? parsed.lesson.trim()
      : "";
  if (!lesson) return fail("Sarvam returned an invalid lesson. Please try again.", 502);
  const quiz = mode === "explain" ? null : toQuiz(parsed?.quiz ?? null);

  const result: Lesson = { title, lesson, quiz, ...(mission ? { mission } : {}) };
  return NextResponse.json(result);
}
