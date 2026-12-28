"use client";

import { useEffect, useRef, useState } from "react";
import { LANGUAGES, isLanguageCode, parseVoiceIntent } from "../lib/voice-intent";
import { dayStr, rescheduleReview } from "../lib/review-state";
import StudyLab from "./StudyLab";
import { hasDistinctQuizOptions } from "../lib/quiz-options";
import { validSources, sourceText, SOURCE_LIMIT, MAX_SOURCES, type WorkspaceSource } from "../lib/workspace-sources";

type Tab = "lesson" | "explain" | "playground";

type Quiz = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

type LessonResult = {
  title: string;
  lesson: string;
  quiz: Quiz | null;
};

type Translated = { label: string; text: string; code: string };

type ComicLine = { speaker: string; text: string };

type ComicPanel = { art: string; caption: string; lines: ComicLine[] };

type Comic = { title: string; panels: ComicPanel[] };

type RecapSection = { topic: string; points: string[] };

type Recap = { title: string; intro: string; sections: RecapSection[]; remember: string };

type FollowUp = { q: string; a: string };

type ReviewItem = {
  id: string;
  topic: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  due: string;
  stage: number;
};

const AVATARS = [
  { id: "nova", name: "Nova", emoji: "🤖" },
  { id: "riya", name: "Riya", emoji: "🧑‍🎓" },
  { id: "guru", name: "Guru", emoji: "🦉" },
  { id: "mitra", name: "Mitra", emoji: "🌟" },
];

const REVIEW_KEY = "nerpucode-review";
const AVATAR_KEY = "nerpucode-avatar";
const CACHE_KEY = "nerpucode-cache";
const SOURCES_KEY = "nerpucode-sources-v1";


const PLAY_START = `<!doctype html>
<html>
<body style="font-family: sans-serif; padding: 16px">
  <h1>Hello, NerpuCode!</h1>
  <button onclick="sayHello()">Click me</button>
  <p id="out"></p>
  <script>
    function sayHello() {
      document.getElementById("out").textContent = "You clicked the button!";
    }
  </script>
</body>
</html>`;

const VOICE_HELP =
  "Voice commands: “repeat”, “stop”, “translate to Hindi”, “draw a comic”, “quiz me”, “write my notes”.";

const ART: Record<string, string> = {
  robot: "🤖",
  computer: "💻",
  phone: "📱",
  cloud: "☁️",
  database: "🗄️",
  globe: "🌐",
  lock: "🔒",
  brain: "🧠",
  lightbulb: "💡",
  book: "📚",
  rocket: "🚀",
  wrench: "🔧",
  chat: "💬",
  puzzle: "🧩",
  plug: "🔌",
  folder: "📁",
  lightning: "⚡",
  star: "⭐",
  cookie: "🍪",
  heart: "💛",
};

const CHIPS = [
  "What is AI?",
  "What is an LLM?",
  "How does prompting work?",
  "What is an API?",
  "What is frontend vs backend?",
  "What is HTML?",
  "What is CSS?",
  "What is JavaScript?",
  "What is HTTP?",
  "How does React state work?",
  "What is Node.js?",
  "What is a database?",
  "What is Git?",
  "What is full-stack development?",
  "How do I start my first web project?",
];

const DONE_KEY = "nerpucode-done";
const STREAK_KEY = "nerpucode-streak";
const SCORE_KEY = "nerpucode-lastscore";

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
  } catch {
    // not JSON
  }
  return {};
}

export default function Home() {
  const [lang, setLang] = useState("te-IN");
  const [tab, setTab] = useState<Tab>("lesson");
  const [topic, setTopic] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<LessonResult | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [streak, setStreak] = useState(0);
  const [lastStudyDate, setLastStudyDate] = useState("");
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [view, setView] = useState<"dashboard" | "learn" | "comic" | "notes" | "study">("learn");
  const [studySection, setStudySection] = useState<"quest" | "teachback" | "coach" | "document">("quest");
  const [speaking, setSpeaking] = useState(false);
  const [targetLang, setTargetLang] = useState("en-IN");
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<Translated | null>(null);
  const [comic, setComic] = useState<Comic | null>(null);
  const [comicLoading, setComicLoading] = useState(false);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [recapLoading, setRecapLoading] = useState(false);
  const [followups, setFollowups] = useState<FollowUp[]>([]);
  const [followInput, setFollowInput] = useState("");
  const [followLoading, setFollowLoading] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [fbUnderstood, setFbUnderstood] = useState("");
  const [fbVoice, setFbVoice] = useState("");
  const [fbMore, setFbMore] = useState("");
  const [fbMsg, setFbMsg] = useState("");
  const [avatar, setAvatar] = useState("nova");
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewAnswer, setReviewAnswer] = useState<number | null>(null);
  const [answeredReview, setAnsweredReview] = useState<ReviewItem | null>(null);
  const [playCode, setPlayCode] = useState(PLAY_START);
  const [playDoc, setPlayDoc] = useState("");
  const [online, setOnline] = useState(true);
  const [sources, setSources] = useState<WorkspaceSource[]>([]);
  const [activeSource, setActiveSource] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceDraft, setSourceDraft] = useState("");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourcesVisible, setSourcesVisible] = useState(true);
  const [studioVisible, setStudioVisible] = useState(true);
  const [lastPrompt, setLastPrompt] = useState("");
  const [quizVisible, setQuizVisible] = useState(false);
  const [translationVisible, setTranslationVisible] = useState(false);
  const activeMaterial = sources.find(source => source.id === activeSource);
  const sourceContext = activeMaterial?.text ?? "";

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechRequest = useRef<AbortController | null>(null);
  const lessonRequest = useRef<AbortController | null>(null);
  const conversationEnd = useRef<HTMLDivElement | null>(null);
  const translationRequest = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentLang = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const otherLangs = LANGUAGES.filter((l) => l.code !== lang);
  const currentAvatar = AVATARS.find((a) => a.id === avatar) ?? AVATARS[0];
  const dueReviews = reviews.filter((r) => r.due <= dayStr(0));
  const reviewNow = answeredReview ?? dueReviews[0] ?? null;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DONE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setDone(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // ignore bad storage data
    }
    try {
      const raw = localStorage.getItem(STREAK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { streak?: number; lastDate?: string };
        if (typeof parsed.streak === "number") setStreak(parsed.streak);
        if (typeof parsed.lastDate === "string") setLastStudyDate(parsed.lastDate);
        try {
          const raw2 = localStorage.getItem(SCORE_KEY);
          if (raw2) {
            const n = Number(raw2);
            if (!Number.isNaN(n)) setLastScore(n);
          }
        } catch {}
      }
    } catch {
      // ignore bad storage data
    }
    try {
      const stored = JSON.parse(localStorage.getItem(SOURCES_KEY) || "{}");
      const next = validSources(stored.sources);
      setSources(next);
      if (next.some(s => s.id === stored.activeSource)) setActiveSource(stored.activeSource);
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const a = localStorage.getItem(AVATAR_KEY);
      if (a && AVATARS.some((x) => x.id === a)) setAvatar(a);
      const r = localStorage.getItem(REVIEW_KEY);
      if (r) {
        const parsed: unknown = JSON.parse(r);
        if (Array.isArray(parsed)) {
          setReviews(
            parsed.filter(
              (x): x is ReviewItem =>
                !!x &&
                typeof x === "object" &&
                typeof (x as ReviewItem).question === "string" &&
                Array.isArray((x as ReviewItem).options) &&
                typeof (x as ReviewItem).due === "string",
            ),
          );
        }
      }
      const c = localStorage.getItem(CACHE_KEY);
      if (c) {
        const saved = JSON.parse(c) as {
          version?: number;
          lang?: string;
          topic?: string;
          selected?: number | null;
          tab?: Tab;
          result?: LessonResult | null;
          comic?: Comic | null;
          recap?: Recap | null;
        };
        if (saved.version === 2 && isLanguageCode(saved.lang)) {
          setLang(saved.lang);
          setTargetLang(saved.lang === "en-IN" ? "hi-IN" : "en-IN");
          if (typeof saved.topic === "string") setTopic(saved.topic);
          if (saved.tab === "lesson" || saved.tab === "explain" || saved.tab === "playground") setTab(saved.tab);
          if (saved.result) setResult({ ...saved.result, quiz: saved.result.quiz && hasDistinctQuizOptions(saved.result.quiz.options) ? saved.result.quiz : null });
          if (saved.comic) setComic(saved.comic);
          if (saved.recap) setRecap(saved.recap);
          if (typeof saved.selected === "number" && saved.result?.quiz && hasDistinctQuizOptions(saved.result.quiz.options)) setSelected(saved.selected);
        }
      }
    } catch {
      // ignore bad storage data
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(SOURCES_KEY, JSON.stringify({ sources, activeSource })); } catch {}
  }, [sources, activeSource, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(AVATAR_KEY, avatar);
    } catch {}
  }, [avatar, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(REVIEW_KEY, JSON.stringify(reviews));
    } catch {}
  }, [reviews, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ version: 2, lang, topic, tab, selected, result, comic, recap }));
    } catch {}
  }, [result, comic, recap, lang, topic, tab, selected, hydrated]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("topic");
    if (t) setTopic(t.slice(0, 180));
  }, []);

  useEffect(() => {
    if (!voiceMode || !topic.trim() || loading) return;
    setVoiceMode(false);
    void (async () => {
      const next = await teach(topic);
      if (next) speak(next);
    })();
  }, [voiceMode, topic, loading]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(done));
    } catch {
      // storage may be full or blocked
    }
  }, [done, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ streak, lastDate: lastStudyDate }));
    } catch {
      // storage may be full or blocked
    }
  }, [streak, lastStudyDate, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (lastScore !== null) localStorage.setItem(SCORE_KEY, String(lastScore));
    } catch {
      // storage may be full or blocked
    }
  }, [lastScore, hydrated]);

  useEffect(() => {
    return () => {
      speechRequest.current?.abort();
      lessonRequest.current?.abort();
      translationRequest.current?.abort();
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0, rootMargin: "0px 0px 0px 0px" },
    );
    els.forEach((el) => io.observe(el));
    const fallback = window.setTimeout(() => {
      els.forEach((el) => el.classList.add("in"));
    }, 400);
    return () => {
      window.clearTimeout(fallback);
      io.disconnect();
    };
  }, [view]);

  function stopAudio() {
    speechRequest.current?.abort();
    speechRequest.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    setSpeaking(false);
  }

  function resetResult() {
    stopAudio();
    lessonRequest.current?.abort();
    lessonRequest.current = null;
    translationRequest.current?.abort();
    translationRequest.current = null;
    setLoading(false);
    setTranslating(false);
    setResult(null);
    setSelected(null);
    setTranslated(null);
    setQuizVisible(false);
    setTranslationVisible(false);
    setLastPrompt("");
    setFollowups([]);
    setFollowInput("");
    setError("");
  }

  function changeLanguage(next: string) {
    resetResult();
    setLang(next);
    setTargetLang(next === "en-IN" ? "hi-IN" : "en-IN");
  }

  function changeTab(next: Tab) {
    if (next !== "playground") resetResult();
    else stopAudio();
    setTab(next);
  }

  async function teach(overrideTopic?: string) {
    const cleanTopic = (overrideTopic ?? topic).trim();
    if (!cleanTopic) {
      setError("Please type or speak a topic first.");
      return;
    }
    resetResult();
    setLastPrompt(cleanTopic);
    const controller = new AbortController();
    lessonRequest.current = controller;
    setLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "lesson",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: cleanTopic,
          lastScore: lastScore,
          source: sourceContext,
        }),
      });
      const data = await readJson(res);
      if (lessonRequest.current !== controller) return null;
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not make the lesson. Please try again.",
        );
      }
      const quiz =
        data.quiz && typeof data.quiz === "object" ? (data.quiz as Quiz) : null;
      const next: LessonResult = {
        title: typeof data.title === "string" && data.title ? data.title : cleanTopic,
        lesson: typeof data.lesson === "string" ? data.lesson : "",
        quiz,
      };
      setResult(next);
      return next;
    } catch (err) {
      if (lessonRequest.current !== controller) return null;
      setError(errorText(err, "Could not make the lesson. Please try again."));
    } finally {
      if (lessonRequest.current === controller) {
        lessonRequest.current = null;
        setLoading(false);
      }
    }
    return null;
  }

  async function explain() {
    const cleanCode = code.trim();
    if (!cleanCode) {
      setError("Please paste some code or an error message first.");
      return;
    }
    resetResult();
    setLastPrompt(cleanCode);
    const controller = new AbortController();
    lessonRequest.current = controller;
    setLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain",
          language: `${currentLang.label} (${currentLang.code})`,
          code: cleanCode,
        }),
      });
      const data = await readJson(res);
      if (lessonRequest.current !== controller) return null;
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not explain it. Please try again.",
        );
      }
      setResult({
        title: typeof data.title === "string" && data.title ? data.title : "Explanation",
        lesson: typeof data.lesson === "string" ? data.lesson : "",
        quiz: null,
      });
    } catch (err) {
      if (lessonRequest.current !== controller) return null;
      setError(errorText(err, "Could not explain it. Please try again."));
    } finally {
      if (lessonRequest.current === controller) {
        lessonRequest.current = null;
        setLoading(false);
      }
    }
  }

  async function speak(target?: LessonResult | null, textOverride?: string, languageCode = lang) {
    const r = target ?? result;
    if (!r || speechRequest.current) return;
    const controller = new AbortController();
    speechRequest.current = controller;
    setError("");
    setSpeaking(true);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ text: textOverride ?? r.lesson, languageCode }),
      });
      const data = await readJson(res);
      if (!res.ok || typeof data.audio !== "string") {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Could not read the lesson aloud. Please try again.",
        );
      }
      if (speechRequest.current !== controller || controller.signal.aborted) return;
      const audio = new Audio("data:audio/wav;base64," + data.audio);
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current !== audio) return;
        audioRef.current = null;
        speechRequest.current = null;
        setSpeaking(false);
      };
      audio.onerror = () => {
        if (audioRef.current !== audio) return;
        audioRef.current = null;
        speechRequest.current = null;
        setSpeaking(false);
        setError("The audio could not be played. Please try again.");
      };
      await audio.play();
    } catch (err) {
      if (speechRequest.current !== controller) return;
      speechRequest.current = null;
      setSpeaking(false);
      setError(errorText(err, "Could not read the lesson aloud. Please try again."));
    }
  }

  async function translate(override?: string, readAloud = false) {
    if (!result || translationRequest.current) return;
    const code = override ?? targetLang;
    const target = LANGUAGES.find((l) => l.code === code);
    if (!target) return;
    if (code === lang) {
      if (readAloud) void speak(result);
      else setError(`The lesson is already in ${target.label}.`);
      return;
    }
    const controller = new AbortController();
    translationRequest.current = controller;
    setTargetLang(code);
    setError("");
    setTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: result.lesson,
          sourceLanguage: lang,
          targetLanguage: code,
        }),
      });
      const data = await readJson(res);
      if (translationRequest.current !== controller) return;
      if (!res.ok || typeof data.translatedText !== "string") {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Could not translate the lesson. Please try again.",
        );
      }
      setTranslated({ label: target.label, text: data.translatedText, code: target.code });
      if (readAloud) {
        stopAudio();
        void speak(result, data.translatedText, target.code);
      }
    } catch (err) {
      if (translationRequest.current !== controller) return;
      setError(errorText(err, "Could not translate the lesson. Please try again."));
    } finally {
      if (translationRequest.current === controller) {
        translationRequest.current = null;
        setTranslating(false);
      }
    }
  }

  function pick(index: number) {
    const quiz = result?.quiz;
    if (!quiz || !result || selected !== null) return;
    setSelected(index);
    if (index === quiz.answerIndex) {
      const title = result.title;
      setDone((prev) => (prev.includes(title) ? prev : [...prev, title]));
      // Update learning streak
      setLastScore(1);
      const today = dayStr(0);
      setStreak((prev) => {
        if (lastStudyDate === today) return prev;
        const yesterday = dayStr(-1);
        if (lastStudyDate === yesterday) return prev + 1;
        return 1;
      });
      setLastStudyDate(today);
    } else {
      // Wrong answer - lower difficulty next time and save for spaced review
      setLastScore(0);
      const id = quiz.question.slice(0, 120);
      const topicName = result.title;
      setReviews((prev) => [
        ...prev.filter((r) => r.id !== id),
        {
          id,
          topic: topicName,
          question: quiz.question,
          options: quiz.options,
          answerIndex: quiz.answerIndex,
          explanation: quiz.explanation,
          due: dayStr(1),
          stage: 0,
        },
      ]);
    }
  }

  async function startRecording() {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot use the microphone. Please type your topic instead.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setError("This browser cannot record sound. Please type your topic instead.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("The microphone is blocked. Allow microphone access in your browser and try again.");
      return;
    }
    try {
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size < 800) {
          setError("The recording was too short. Hold the button and speak clearly.");
          return;
        }
        setTranscribing(true);
        try {
          const form = new FormData();
          const extension = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : blob.type.includes("wav") ? "wav" : "webm";
          form.append("audio", blob, `voice.${extension}`);
          form.append("languageCode", lang);
          const res = await fetch("/api/transcribe", { method: "POST", body: form });
          const data = await readJson(res);
          if (!res.ok) {
            throw new Error(
              typeof data.error === "string"
                ? data.error
                : "Could not understand the voice. Please try again.",
            );
          }
          const text = typeof data.transcript === "string" ? data.transcript.trim() : "";
          if (!text) {
            setError("No words were heard. Please try again, a little louder and closer.");
            return;
          }
          // Voice commands first, then normal voice-to-voice loop
          handleVoice(text);
        } catch (err) {
          setError(errorText(err, "Could not understand the voice. Please try again."));
        } finally {
          setTranscribing(false);
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      stopTimerRef.current = setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 15000);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      setError("Could not start the recording. Please try again.");
    }
  }

  function stopRecording() {
    if (stopTimerRef.current) {
      clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }

  async function makeComic(target?: LessonResult) {
    const from = target ?? result;
    if (!from || comicLoading) return;
    setError("");
    setComicLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "comic",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: from.title,
          lesson: from.lesson,
          source: sourceContext,
        }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not draw the comic. Please try again.",
        );
      }
      const rawPanels = Array.isArray(data.panels) ? data.panels : [];
      const panels: ComicPanel[] = [];
      for (const item of rawPanels) {
        if (!item || typeof item !== "object") continue;
        const p = item as Record<string, unknown>;
        const rawLines = Array.isArray(p.lines) ? p.lines : [];
        const lines: ComicLine[] = [];
        for (const l of rawLines) {
          const li = (l && typeof l === "object" ? l : {}) as Record<string, unknown>;
          const text = typeof li.text === "string" ? li.text.trim() : "";
          if (!text) continue;
          lines.push({
            speaker: typeof li.speaker === "string" && li.speaker.trim() ? li.speaker.trim() : "Nova",
            text,
          });
        }
        panels.push({
          art: typeof p.art === "string" ? p.art.trim().toLowerCase() : "star",
          caption: typeof p.caption === "string" ? p.caption.trim() : "",
          lines,
        });
      }
      if (panels.length === 0) {
        throw new Error("Sarvam did not send a comic. Please try again.");
      }
      setComic({
        title: typeof data.title === "string" && data.title ? data.title : from.title,
        panels,
      });
      setView("comic");
    } catch (err) {
      setError(errorText(err, "Could not draw the comic. Please try again."));
    } finally {
      setComicLoading(false);
    }
  }

  async function makeRecap(extraTopic?: string) {
    if (recapLoading) return;
    const seen: string[] = [];
    for (const t of [
      ...(extraTopic ? [extraTopic.trim()] : result ? [result.title] : activeMaterial ? [activeMaterial.title] : done),
    ]) {
      if (t && !seen.includes(t)) seen.push(t);
    }
    const topics = seen.slice(0, 12);
    if (topics.length === 0) {
      setError("Type a topic or finish one quiz first. Then I can write your handwritten notes.");
      return;
    }
    setError("");
    setRecapLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "recap",
          language: `${currentLang.label} (${currentLang.code})`,
          topics,
          source: sourceContext,
        }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not write the notes. Please try again.",
        );
      }
      const rawSections = Array.isArray(data.sections) ? data.sections : [];
      const sections: RecapSection[] = [];
      for (const item of rawSections) {
        if (!item || typeof item !== "object") continue;
        const s = item as Record<string, unknown>;
        const topic = typeof s.topic === "string" ? s.topic.trim() : "";
        const rawPoints = Array.isArray(s.points) ? s.points : [];
        const points = rawPoints
          .map((p) => (typeof p === "string" ? p.trim() : ""))
          .filter(Boolean);
        if (!topic || points.length === 0) continue;
        sections.push({ topic, points });
      }
      if (sections.length === 0) {
        throw new Error("Sarvam did not send the notes. Please try again.");
      }
      setRecap({
        title: typeof data.title === "string" && data.title ? data.title : "My notes",
        intro: typeof data.intro === "string" ? data.intro : "",
        sections,
        remember: typeof data.remember === "string" ? data.remember : "",
      });
      setView("notes");
    } catch (err) {
      setError(errorText(err, "Could not write the notes. Please try again."));
    } finally {
      setRecapLoading(false);
    }
  }

  async function downloadNotes() {
    if (!recap) return;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");
    if (!ctx) {
      setError("This browser cannot make the notes file. Try another browser.");
      return;
    }
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.all([
          document.fonts.load("700 52px Caveat"),
          document.fonts.load("500 32px Caveat"),
        ]);
      }
    } catch {
      // fonts may not load; the system font still works
    }

    const font =
      '"Caveat", "Kalam", "Segoe Print", "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Tamil", sans-serif';
    const W = 1000;
    const LEFT = 78;
    const MAXW = W - LEFT - 64;

    const wrap = (text: string, size: number, weight: number): string[] => {
      ctx.font = `${weight} ${size}px ${font}`;
      const out: string[] = [];
      for (const para of String(text).split("\n")) {
        let line = "";
        for (const word of para.split(/\s+/).filter(Boolean)) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width <= MAXW) {
            line = test;
            continue;
          }
          if (line) {
            out.push(line);
            line = "";
          }
          if (ctx.measureText(word).width <= MAXW) {
            line = word;
          } else {
            let chunk = "";
            for (const ch of word) {
              if (chunk && ctx.measureText(chunk + ch).width > MAXW) {
                out.push(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            line = chunk;
          }
        }
        if (line) out.push(line);
      }
      return out.length ? out : [""];
    };

    type Item = {
      text: string;
      size: number;
      weight: number;
      color: string;
      lineH: number;
      gap: number;
      highlight?: boolean;
    };

    const items: Item[] = [];
    items.push({ text: recap.title, size: 52, weight: 700, color: "#b8385e", lineH: 62, gap: 0 });
    if (recap.intro) {
      items.push({ text: recap.intro, size: 33, weight: 500, color: "#24407a", lineH: 42, gap: 12 });
    }
    for (const section of recap.sections) {
      items.push({
        text: section.topic,
        size: 39,
        weight: 700,
        color: "#b8385e",
        lineH: 48,
        gap: 20,
      });
      for (const point of section.points) {
        items.push({ text: `• ${point}`, size: 32, weight: 500, color: "#24407a", lineH: 42, gap: 2 });
      }
    }
    if (recap.remember) {
      items.push({
        text: recap.remember,
        size: 33,
        weight: 700,
        color: "#8a4b00",
        lineH: 42,
        gap: 22,
        highlight: true,
      });
    }
    items.push({
      text: "Made with NerpuCode · learn coding by voice, in your language",
      size: 24,
      weight: 500,
      color: "#9b8f7d",
      lineH: 32,
      gap: 30,
    });

    const prepared = items.map((item) => ({ item, lines: wrap(item.text, item.size, item.weight) }));
    const topPad = 54;
    let total = 0;
    for (const p of prepared) total += p.item.gap + p.lines.length * p.item.lineH;
    const H = topPad + total + 44;
    const scale = 2;
    c.width = W * scale;
    c.height = H * scale;
    ctx.scale(scale, scale);

    ctx.fillStyle = "#fffdf4";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#cfe0f5";
    ctx.lineWidth = 1.5;
    for (let y = 62; y < H; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.fillStyle = "#f3b7c4";
    ctx.fillRect(54, 0, 3, H);

    let y = topPad;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    for (const p of prepared) {
      y += p.item.gap;
      const blockH = p.lines.length * p.item.lineH;
      if (p.item.highlight) {
        ctx.fillStyle = "rgba(255, 227, 132, 0.8)";
        ctx.fillRect(LEFT - 12, y - 4, MAXW + 24, blockH + 8);
      }
      ctx.font = `${p.item.weight} ${p.item.size}px ${font}`;
      ctx.fillStyle = p.item.color;
      for (const line of p.lines) {
        ctx.fillText(line, LEFT, y + (p.item.lineH - p.item.size) / 2 - 2);
        y += p.item.lineH;
      }
    }

    const clean = (recap.title || "notes")
      .replace(/[\\/:*?"<>|]+/g, " ")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 40);
    const fileName = `nerpucode-${clean || "notes"}.png`;
    c.toBlob((blob) => {
      if (!blob) {
        setError("Could not download the notes. Please try again.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    }, "image/png");
  }

  function handleVoice(text: string) {
    const intent = parseVoiceIntent(text);
    setVoiceMode(false);
    switch (intent.kind) {
      case "stop":
        stopAudio();
        return;
      case "translate":
      case "readTranslated":
        if (!result) setError("Ask a lesson first. Then say 'translate to Hindi'.");
        else { setTranslationVisible(true); void translate(intent.language, intent.kind === "readTranslated"); }
        return;
      case "repeat":
        if (result) void speak();
        else setError("Ask a lesson first. Then say 'repeat'.");
        return;
      case "comic":
        if (result) {
          setView("learn");
          void makeComic();
        } else setError("Ask a lesson first. Then say 'draw a comic'.");
        return;
      case "recap":
        setView("learn");
        void makeRecap(topic.trim() || undefined);
        return;
      case "quiz":
        if (result) requestQuiz();
        else setError("Ask a lesson first. Then say 'quiz me'.");
        return;
      case "lesson":
        setTab("lesson");
        setView("learn");
        if (result) {
          setFollowInput(intent.topic);
          void askFollow(intent.topic);
          return;
        }
        setTopic(intent.topic);
        setVoiceMode(true);
        return;
    }
  }

  async function askFollow(override?: string) {
    const q = (override ?? followInput).trim();
    const r = result;
    if (!q || !r || followLoading) return;
    setError("");
    setFollowLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "followup",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: r.title,
          lesson: r.lesson,
          question: q,
          source: sourceContext,
        }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not answer your question. Please try again.",
        );
      }
      const answer = typeof data.answer === "string" ? data.answer.trim() : "";
      if (!answer) throw new Error("Sarvam sent an empty answer. Please try again.");
      setFollowups((prev) => [...prev, { q, a: answer }]);
      setFollowInput("");
      if (override) void speak(r, answer);
    } catch (err) {
      setError(errorText(err, "Could not answer your question. Please try again."));
    } finally {
      setFollowLoading(false);
    }
  }

  async function makeQuiz() {
    const r = result;
    if (!r || quizLoading) return;
    setError("");
    setQuizLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "quiz",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: r.title,
          lesson: r.lesson,
          source: sourceContext,
        }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not make a quiz. Please try again.",
        );
      }
      const q = data.quiz && typeof data.quiz === "object" ? (data.quiz as Quiz) : null;
      if (!q) throw new Error("Sarvam did not make a quiz. Please try again.");
      setResult({ ...r, quiz: q });
      setSelected(null);
    } catch (err) {
      setError(errorText(err, "Could not make a quiz. Please try again."));
    } finally {
      setQuizLoading(false);
    }
  }

  function practiceReview(index: number) {
    const now = reviewNow;
    if (!now || reviewAnswer !== null) return;
    setAnsweredReview(now);
    setReviewAnswer(index);
    setReviews((prev) => rescheduleReview(prev, now, index));
  }

  function nextReview() {
    setAnsweredReview(null);
    setReviewAnswer(null);
  }

  async function copyFeedback() {
    const lines = [
      "NerpuCode feedback",
      `1. Did NerpuCode understand your follow-up? ${fbUnderstood || "Not answered"}`,
      `2. Did the voice sound natural in your language? ${fbVoice || "Not answered"}`,
    ];
    if (fbMore.trim()) lines.push(`More: ${fbMore.trim()}`);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setFbMsg("Copied. Paste it in your post or message.");
    } catch {
      setFbMsg("Could not copy. Select the text and copy it by hand.");
    }
  }

  function selectSource(id: string) {
    if (activeSource === id) return;
    if (loading || transcribing || recording || comicLoading || recapLoading || followLoading || quizLoading) return;
    resetResult();
    setActiveSource(id);
    setTab("lesson");
    setView("learn");
    setTopic(id ? "Explain the key ideas in this source" : "");
  }

  function addSource(title: string, content: string) {
    const text = sourceText(content);
    if (!title.trim() || !text) { setError("Add a title and some readable text."); return; }
    if (sources.length >= MAX_SOURCES) { setError("Remove an old source before adding another."); return; }
    const item = { id: crypto.randomUUID(), title: title.trim().slice(0, 100), text };
    setSources(prev => [...prev, item]);
    selectSource(item.id);
    setSourceOpen(false);
    setSourceTitle("");
    setSourceDraft("");
  }

  function newTopic(value = "") {
    resetResult();
    setTab("lesson");
    setView("learn");
    setTopic(value);
  }

  function requestComic() {
    setView("learn");
    if (result) void makeComic(result);
    else if (topic.trim() || activeMaterial) {
      void (async () => {
        const lesson = await teach(topic.trim() || "Explain the key ideas in this source");
        if (lesson) await makeComic(lesson);
      })();
    }
  }

  function requestNotes() {
    setView("learn");
    void makeRecap(result?.title || topic.trim() || activeMaterial?.title);
  }

  function requestQuiz() {
    setView("learn");
    if (tab === "playground") setTab("lesson");
    setQuizVisible(true);
    if (result && !result.quiz) void makeQuiz();
  }

  function requestTranslation() {
    setView("learn");
    if (tab === "playground") setTab("lesson");
    setTranslationVisible(true);
  }

  useEffect(() => {
    if (view === "learn" && (result || followups.length)) conversationEnd.current?.scrollIntoView({ block: "end", behavior: "auto" });
  }, [result, followups.length, view, quizVisible, translationVisible]);

  const busy = loading || transcribing || comicLoading || recapLoading || followLoading || quizLoading;

  return (
    <div className="appLayout notebookLayout">
      <div className="bg workspaceBg" aria-hidden="true" />
      <header className="notebookTop">
        <a className="brand" href="/landing.html"><span className="mark" aria-hidden="true">N</span><span className="brandName">NerpuCode</span></a>
        <nav className="notebookNav" aria-label="App navigation">
          <button type="button" className={view === "dashboard" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => { stopAudio(); setView("dashboard"); }}>Dashboard</button>
          <button type="button" className={view === "learn" || view === "comic" || view === "notes" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => { stopAudio(); setView("learn"); }}>Learn</button>
          <button type="button" className={view === "study" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => { stopAudio(); setStudySection("quest"); setView("study"); }}>DSA Quest &amp; Study Lab</button>
        </nav>
        <div className="notebookTopActions">
          {streak > 0 && <span className="notebookStreak">🔥 {streak} days</span>}
          <button type="button" className="tinyBtn" onClick={() => { setFbMsg(""); setFeedbackOpen(true); }}>Feedback</button>
        </div>
      </header>
      <div className={`notebookGrid ${sourcesVisible ? "" : "sourcesCollapsed"} ${studioVisible ? "" : "studioCollapsed"}`}>
        <aside className="notebookPanel sourcePanel" aria-label="Study sources">
          <div className="notebookPanelHead"><h2>Sources</h2><button className="panelToggle" type="button" aria-label={sourcesVisible ? "Collapse sources" : "Expand sources"} aria-expanded={sourcesVisible} onClick={() => setSourcesVisible(v => !v)}>{sourcesVisible ? "‹" : "›"}</button></div>
          {sourcesVisible && <div className="notebookPanelBody">
            <p className="panelCaption">Start with a topic or bring your own study material.</p>
            <button className="sourceAdd" type="button" onClick={() => setSourceOpen(v => !v)}>{sourceOpen ? "− Close" : "＋ Add text source"}</button>
            <label className="sourceUpload">Upload text file<input type="file" disabled={busy || recording} accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; if (file.size > 80000) { setError("Choose a smaller text file (up to 80 KB)."); return; } try { addSource(file.name, await file.text()); } catch { setError("Could not read this file."); } }} /></label>
            {sourceOpen && <div className="sourceForm"><label>Title<input className="textarea" value={sourceTitle} maxLength={100} onChange={e => setSourceTitle(e.target.value)} placeholder="e.g. Arrays class notes" /></label><label>Paste material<textarea className="textarea" rows={4} maxLength={SOURCE_LIMIT} value={sourceDraft} onChange={e => setSourceDraft(e.target.value)} /></label><button className="primaryBtn" type="button" disabled={busy || recording || !sourceTitle.trim() || !sourceDraft.trim()} onClick={() => addSource(sourceTitle, sourceDraft)}>Add source</button></div>}
            {sources.length > 0 ? <div className="sourceList">
              <button className={!activeSource ? "sourceRow sourceSelected" : "sourceRow"} type="button" onClick={() => selectSource("")} disabled={busy || recording}>General knowledge · no source</button>
              {sources.map(source => <div className="sourceEntry" key={source.id}><button className={activeSource === source.id ? "sourceRow sourceSelected" : "sourceRow"} type="button" aria-pressed={activeSource === source.id} onClick={() => selectSource(source.id)} disabled={busy || recording}><span>▤</span><span>{source.title}</span></button><button className="sourceRemove" type="button" aria-label={`Remove ${source.title}`} disabled={busy || recording} onClick={() => { setSources(prev => prev.filter(item => item.id !== source.id)); if (activeSource === source.id) selectSource(""); }}>×</button></div>)}
            </div> : <div className="sourceEmpty"><span>▤</span><strong>No sources yet</strong><p>You can still ask anything in the tutor.</p></div>}
            {activeMaterial && <p className="panelCaption">Selected text is sent to Sarvam with your question. Text is saved in this browser; limit: {SOURCE_LIMIT.toLocaleString()} characters.</p>}
            <div className="sourceDivider" />
            <h3 className="panelSubhead">Explore topics</h3>
            <div className="topicList">{CHIPS.slice(0,8).map(chip => <button key={chip} type="button" onClick={() => newTopic(chip)} disabled={busy || recording}>{chip}</button>)}</div>
            <details className="topicSuggestions"><summary>More topics</summary><div className="topicList">{CHIPS.slice(8).map(chip => <button key={chip} type="button" onClick={() => newTopic(chip)} disabled={busy || recording}>{chip}</button>)}</div></details>
          </div>}
        </aside>
      <main className="page notebookCenter">
      <header className="notebookPanelHead centerHead">
        <div><h2>{view === "dashboard" ? "Dashboard" : view === "study" ? "Study Lab" : view === "comic" ? "Comic" : view === "notes" ? "Handwritten notes" : "AI tutor"}</h2><p>{view === "learn" ? "Learn in your own language" : "Your learning workspace"}</p></div>
        {view === "learn" && <button type="button" className="tinyBtn" onClick={() => newTopic()} disabled={busy || recording}>＋ New topic</button>}
      </header>
      {error && view !== "learn" && <p className="alert" role="alert">{error}</p>}
      {!online && (
        <p className="offlineBar" role="status">
          You are offline. Saved lessons and the last answer still work. New lessons need internet.
        </p>
      )}

      {view === "study" && <StudyLab key={studySection} lesson={result} initialLanguage={lang} initialSection={studySection} />}

      {view === "learn" && (
      <section className="appSection notebookLearn" id="learn">
        <div className="tutorSettings">
          <label htmlFor="lang">Language <select id="lang" className="langSelect" value={lang} disabled={busy || recording} onChange={event => changeLanguage(event.target.value)}>{LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label} — {l.native}</option>)}</select></label>
          <label htmlFor="avatarSelect">Tutor <select id="avatarSelect" className="langSelect" value={avatar} onChange={event => setAvatar(event.target.value)}>{AVATARS.map(a => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}</select></label>
        </div>
        <div className="notebookTabs">
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "lesson"}
              className={tab === "lesson" ? "tab tabActive" : "tab"}
              disabled={busy || recording} onClick={() => changeTab("lesson")}
            >
              Ask a topic
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "explain"}
              className={tab === "explain" ? "tab tabActive" : "tab"}
              disabled={busy || recording} onClick={() => changeTab("explain")}
            >
              Explain code or error
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "playground"}
              className={tab === "playground" ? "tab tabActive" : "tab"}
              disabled={busy || recording} onClick={() => changeTab("playground")}
            >
              Try code
            </button>
          </div>

        </div>
        <div className="tutorConversation" aria-live="polite">
          {tab !== "lesson" && <div className="codingForm">
          {tab === "explain" ? (
            <>
              <label className="fieldLabel" htmlFor="code">
                Paste code or an error message{" "}
                <button
                  type="button"
                  className="linkBtn"
                  onClick={() => setCode("TypeError: Cannot read properties of undefined (reading 'map')")}
                  disabled={busy}
                >
                  Use an example
                </button>
              </label>
              <textarea
                id="code"
                className="textarea textareaCode"
                rows={6}
                placeholder="For example: TypeError: Cannot read properties of undefined (reading 'map')"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
              <div className="actionsRow">
                <button
                  type="button"
                  className="primaryBtn"
                  onClick={explain}
                  disabled={busy || !code.trim()}
                >
                  Explain this
                </button>
              </div>
            </>
          ) : tab === "playground" ? (
            <>
              <label className="fieldLabel" htmlFor="play">
                Write HTML, CSS and JavaScript. Then tap Run to see the result.
              </label>
              <textarea
                id="play"
                className="textarea textareaCode"
                rows={10}
                spellCheck={false}
                value={playCode}
                onChange={(event) => setPlayCode(event.target.value)}
              />
              <div className="actionsRow">
                <button
                  type="button"
                  className="primaryBtn"
                  onClick={() => setPlayDoc(playCode)}
                  disabled={!playCode.trim()}
                >
                  ▶ Run
                </button>
                <button
                  type="button"
                  className="tinyBtn"
                  onClick={() => {
                    setPlayCode(PLAY_START);
                    setPlayDoc("");
                  }}
                >
                  Reset example
                </button>
              </div>
              {playDoc ? (
                <iframe
                  className="playFrame"
                  title="Playground result"
                  sandbox="allow-scripts"
                  srcDoc={playDoc}
                />
              ) : (
                <p className="hint">The result shows here in a safe box.</p>
              )}
            </>
          ) : null}
          </div>}
          {tab === "lesson" && !result && !loading && <div className="tutorWelcome"><span className="welcomeIcon">{currentAvatar.emoji}</span><h1>What shall we learn today?</h1><p>{activeMaterial ? `Ask a question about ${activeMaterial.title}, or explore a different topic.` : "Ask in your language, use your voice, or choose a topic from Sources."}</p><div className="welcomeChips">{["Explain APIs simply", "How do arrays work?", "Teach me Python basics"].map(value => <button className="chip" type="button" key={value} onClick={() => setTopic(value)} disabled={busy || recording}>{value}</button>)}</div></div>}
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {loading && <p className="thinking">Thinking…</p>}

        {result && tab !== "playground" && (
          <div className="conversationResult">
            {(lastPrompt || topic) && <div className="userBubble">{lastPrompt || topic}</div>}
          <section className="card lessonCard" aria-label="Lesson result">
            <div className="cardHead">
              <h2 className="cardTitle">
                <span className="titleAvatar" aria-hidden="true">
                  {currentAvatar.emoji}
                </span>
                {result.title}
              </h2>
            </div>
            <div className="lessonText">{result.lesson.split(/\n{2,}/).filter(Boolean).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>

            {translationVisible && <div className="translateRow">
              <span className="translateLabel">Also show this lesson in</span>
              <select
                className="translateSelect"
                aria-label="Translate to"
                value={targetLang}
                onChange={(event) => setTargetLang(event.target.value)}
              >
                {otherLangs.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="tinyBtn"
                onClick={() => translate()}
                disabled={translating}
              >
                {translating ? "Translating…" : "🌐 Translate"}
              </button>
            </div>}

            {translated && (
              <div className="translatedBox">
                <p className="translatedTitle">In {translated.label}</p>
                <p>{translated.text}</p>
                <button type="button" className="tinyBtn" onClick={() => speaking ? stopAudio() : speak(result, translated.text, translated.code)}>
                  {speaking ? "⏹ Stop" : "🔊 Read translation"}
                </button>
              </div>
            )}

            {result.quiz && quizVisible && (
              <div className="quiz">
                <h3 className="quizTitle">Quick check</h3>
                <p className="quizQ">{result.quiz.question}</p>
                <div className="options">
                  {result.quiz.options.map((option, index) => {
                    const isPicked = selected === index;
                    const isCorrect = result.quiz !== null && result.quiz.answerIndex === index;
                    let cls = "option";
                    if (selected !== null) {
                      if (isCorrect) cls += " optionCorrect";
                      else if (isPicked) cls += " optionWrong";
                    }
                    return (
                      <button
                        key={index}
                        type="button"
                        className={cls}
                        disabled={selected !== null}
                        onClick={() => pick(index)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {selected !== null && (
                  <p
                    className={
                      selected === result.quiz.answerIndex
                        ? "feedback feedbackGood"
                        : "feedback feedbackBad"
                    }
                  >
                    {selected === result.quiz.answerIndex ? "✅ Correct! " : "🙂 Not quite. "}
                    {result.quiz.explanation}
                  </p>
                )}
              </div>
            )}

            {followups.length > 0 && <div className="followBox">
              {followups.map((f, i) => (
                <div className="followItem" key={i}>
                  <p className="followQ">
                    <strong>You asked</strong>
                    {f.q}
                  </p>
                  <div className="followAHead">
                    <span className="followWho">{currentAvatar.name} says</span>
                    <button
                      type="button"
                      className="tinyBtn"
                      onClick={() => (speaking ? stopAudio() : speak(result, f.a))}
                    >
                      {speaking ? "⏹ Stop" : "🔊 Read"}
                    </button>
                  </div>
                  <p className="followA">{f.a}</p>
                </div>
              ))}
            </div>}
          </section>
          </div>
        )}
        <div ref={conversationEnd} />
        </div>
        {(tab === "lesson" || (tab === "explain" && result)) && <div className="tutorComposer">
          <div className="composerField">
            <textarea id="topic" aria-label={result ? "Follow-up question" : "Ask a topic"} className="textarea" rows={2} placeholder={result ? "Ask a follow-up question…" : "Ask a question or start learning…"} value={result ? followInput : topic} onChange={e => result ? setFollowInput(e.target.value) : setTopic(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (result ? followInput.trim() && !followLoading : topic.trim() && !busy && !recording) result ? void askFollow() : void teach(); } }} />
            <button type="button" className={recording ? "micBtn micBtnOn" : "micBtn"} aria-label={recording ? "Stop recording" : "Speak a question"} onClick={() => recording ? stopRecording() : startRecording()} disabled={transcribing || loading || followLoading}>{recording ? "■" : "🎤"}</button>
            <button type="button" className="primaryBtn sendQuestion" aria-label={result ? "Ask follow-up" : "Ask tutor"} disabled={busy || recording || !(result ? followInput.trim() : topic.trim())} onClick={() => result ? void askFollow() : void teach()}>{loading || followLoading ? "…" : "↑"}</button>
          </div>
          <p className="composerCaption">{recording ? "Listening…" : transcribing ? "Turning your voice into text…" : activeMaterial ? `1 source · ${activeMaterial.title}` : "Powered by Sarvam AI · Answers may be imperfect."} <span title={VOICE_HELP}>Voice commands ⓘ</span></p>
        </div>}
      </section>
      )}

      {view === "dashboard" && (
        <section className="appSection" id="dashboard">
          <div className="appHead reveal">
            <div>
              <p className="kicker">Dashboard</p>
              <h1 className="sectionTitle">Your <em>progress.</em></h1>
              <p className="appLead">Track your learning streak, topics done, and last quiz score.</p>
            </div>
          </div>
          <div className="panel reveal">
            <div className="dashboardGrid">
              <div className="dashCard">
                <span className="dashNum">{streak}</span>
                <span className="dashLabel">Day streak</span>
              </div>
              <div className="dashCard">
                <span className="dashNum">{done.length}</span>
                <span className="dashLabel">Topics done</span>
              </div>
              <div className="dashCard">
                <span className="dashNum">{lastScore === 1 ? "✓" : lastScore === 0 ? "✗" : "—"}</span>
                <span className="dashLabel">Last quiz</span>
              </div>
            </div>
            {done.length > 0 && (
              <p className="progress">
                <strong>{done.length}</strong> {done.length === 1 ? "topic" : "topics"} done:{" "}
                {done.join(", ")}
              </p>
            )}
            {reviewNow ? (
              <div className="followBox">
                <p className="followTitle">
                  Review due <span className="reviewBadge">{dueReviews.length} to review</span>
                </p>
                <p className="followHint">
                  From {reviewNow.topic}. Answer it again so it stays in your memory.
                </p>
                <p className="reviewQ">{reviewNow.question}</p>
                <div className="options">
                  {reviewNow.options.map((option, index) => {
                    const isPicked = reviewAnswer === index;
                    const isCorrect = index === reviewNow.answerIndex;
                    let cls = "option";
                    if (reviewAnswer !== null) {
                      if (isCorrect) cls += " optionCorrect";
                      else if (isPicked) cls += " optionWrong";
                    }
                    return (
                      <button
                        key={index}
                        type="button"
                        className={cls}
                        disabled={reviewAnswer !== null}
                        onClick={() => practiceReview(index)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {reviewAnswer !== null && (
                  <div className="actionsRow">
                    <p
                      className={
                        reviewAnswer === reviewNow.answerIndex
                          ? "feedback feedbackGood"
                          : "feedback feedbackBad"
                      }
                    >
                      {reviewAnswer === reviewNow.answerIndex ? "✅ Correct! " : "🙂 Not quite. "}
                      {reviewNow.explanation}
                    </p>
                    <button type="button" className="tinyBtn" onClick={nextReview}>
                      Next
                    </button>
                  </div>
                )}
              </div>
            ) : (
              done.length > 0 && (
                <p className="followHint">
                  No review due today. Wrong quiz answers come back here after 1, 3 and 7 days.
                </p>
              )
            )}
            <div className="actionsRow">
              <button type="button" className="primaryBtn" onClick={() => setView("learn")}>
                Continue learning
              </button>
            </div>
          </div>
        </section>
      )}

      {view === "comic" && comic && (
        <section className="comic">
          <div className="comicHead">
            <h2 className="comicTitle">{comic.title}</h2>
            <button type="button" className="tinyBtn" onClick={() => setView("learn")}>Back to Learn</button>
          </div>
          <div className="comicGrid">
            {comic.panels.map((panel, i) => (
              <article className="comicPanel" key={i}>
                <div className={`comicScene scene${i % 4}`}>
                  <span className="comicNo">{i + 1}</span>
                  <span className="comicArt" aria-hidden="true">{ART[panel.art] ?? "✨"}</span>
                </div>
                <div className="comicBubbles">
                  {panel.lines.map((line, j) => (
                    <p className="bubble" key={j}>
                      <span className="bubbleWho">{line.speaker}</span>
                      {line.text}
                    </p>
                  ))}
                </div>
                {panel.caption && <p className="comicCaption">{panel.caption}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      {view === "comic" && !comic && (
        <section className="appSection" id="comic-empty">
          <div className="appHead reveal">
            <div>
              <p className="kicker">Comic</p>
              <h1 className="sectionTitle">No comic <em>yet.</em></h1>
              <p className="appLead">Ask a topic, then choose Comic in the Studio.</p>
            </div>
          </div>
          <div className="panel reveal">
            <div className="actionsRow">
              <button type="button" className="primaryBtn" onClick={() => setView("learn")}>Go to Learn</button>
            </div>
          </div>
        </section>
      )}

      {view === "notes" && recap && (
        <section className="recap">
          <div className="recapHead">
            <h2 className="recapTitle">{recap.title}</h2>
            <div className="recapBtns">
              <button type="button" className="downloadBtn" onClick={downloadNotes}>⬇️ Download notes</button>
              <button type="button" className="tinyBtn" onClick={() => setView("learn")}>Back to Learn</button>
            </div>
          </div>
          <div className="recapBody">
            <p className="recapIntro">{recap.intro}</p>
            {recap.sections.map((sec, i) => (
              <div className="recapSection" key={i}>
                <h3 className="recapSectionTitle">{sec.topic}</h3>
                <ul className="recapPoints">
                  {sec.points.map((pt, j) => (
                    <li key={j}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="recapRemember">{recap.remember}</p>
          </div>
        </section>
      )}

      {view === "notes" && !recap && (
        <section className="appSection" id="notes-empty">
          <div className="appHead reveal">
            <div>
              <p className="kicker">Notes</p>
              <h1 className="sectionTitle">No notes <em>yet.</em></h1>
              <p className="appLead">Choose a topic, then generate Notes in the Studio.</p>
            </div>
          </div>
          <div className="panel reveal">
            <div className="actionsRow">
              <button type="button" className="primaryBtn" onClick={() => setView("learn")}>Go to Learn</button>
            </div>
          </div>
        </section>
      )}

    </main>
        <aside className="notebookPanel studioPanel" aria-label="Learning studio">
          <div className="notebookPanelHead"><h2>Studio</h2><button className="panelToggle" type="button" aria-label={studioVisible ? "Collapse studio" : "Expand studio"} aria-expanded={studioVisible} onClick={() => setStudioVisible(v => !v)}>{studioVisible ? "›" : "‹"}</button></div>
          {studioVisible && <div className="notebookPanelBody">
            <p className="panelCaption">Turn your lesson into something you can hear, see or practice.</p>
            <div className="studioTools">
              <button type="button" onClick={() => speaking ? stopAudio() : void speak()} disabled={!result || busy}><span>◉</span><strong>{speaking ? "Stop audio" : "Listen"}</strong><small>Bulbul</small></button>
              <button type="button" onClick={requestTranslation} disabled={!result || busy}><span>🌐</span><strong>Translate</strong><small>Sarvam Translate</small></button>
              <button type="button" onClick={requestQuiz} disabled={!result || busy || quizLoading}><span>?</span><strong>{quizLoading ? "Creating…" : "Quiz"}</strong><small>Check knowledge</small></button>
              <button type="button" onClick={requestComic} disabled={busy || comicLoading || (!result && !topic.trim() && !activeMaterial)}><span>▤</span><strong>{comicLoading ? "Drawing…" : "Comic"}</strong><small>Visual story</small></button>
              <button type="button" onClick={requestNotes} disabled={busy || recapLoading || (!result && !topic.trim() && !activeMaterial && !done.length)}><span>✎</span><strong>{recapLoading ? "Writing…" : "Notes"}</strong><small>Downloadable</small></button>
              <button type="button" onClick={() => { stopAudio(); setStudySection("teachback"); setView("study"); }}><span>✓</span><strong>Teach-back</strong><small>Prism + Dictate</small></button>
              <button type="button" onClick={() => { stopAudio(); setStudySection("coach"); setView("study"); }}><span>⌘</span><strong>Code coach</strong><small>Token Factory</small></button>
              <button type="button" onClick={() => { stopAudio(); setStudySection("document"); setView("study"); }}><span>▧</span><strong>Scan notes</strong><small>Sarvam Vision</small></button>
            </div>
            <div className="sourceDivider" />
            <h3 className="panelSubhead">Studio output</h3>
            {comic || recap || result?.quiz || translated ? <div className="studioOutputs">
              {comic && <button type="button" className="studioOutput" onClick={() => setView("comic")}><span>▤ Comic</span><strong>{comic.title}</strong></button>}
              {recap && <button type="button" className="studioOutput" onClick={() => setView("notes")}><span>✎ Notes</span><strong>{recap.title}</strong></button>}
              {result?.quiz && <button type="button" className="studioOutput" onClick={requestQuiz}><span>Quiz</span><strong>{result.title}</strong></button>}
              {translated && <button type="button" className="studioOutput" onClick={requestTranslation}><span>Translation</span><strong>{translated.label}</strong></button>}
            </div> : <div className="sourceEmpty"><span>✧</span><strong>Nothing generated yet</strong><p>Start a lesson, then create an output here.</p></div>}
            <p className="panelCaption studioNote">Your latest comic and notes are saved in this browser.</p>
          </div>}
        </aside>
      </div>

      {feedbackOpen && (
        <div
          className="modalBack"
          role="dialog"
          aria-modal="true"
          aria-label="Feedback"
          onClick={(event) => {
            if (event.target === event.currentTarget) setFeedbackOpen(false);
          }}
        >
          <div className="modal">
            <div className="modalHead">
              <h2 className="modalTitle">Feedback</h2>
              <button type="button" className="tinyBtn" onClick={() => setFeedbackOpen(false)}>
                Close
              </button>
            </div>
            <p className="modalQ">1. Did NerpuCode understand your follow-up?</p>
            <div className="modalOpts">
              {["Yes", "Mostly", "No"].map((o) => (
                <button
                  key={o}
                  type="button"
                  className={fbUnderstood === o ? "optChip optChipOn" : "optChip"}
                  onClick={() => setFbUnderstood(o)}
                >
                  {o}
                </button>
              ))}
            </div>
            <p className="modalQ">2. Did the voice sound natural in your language?</p>
            <div className="modalOpts">
              {["Yes", "Okay", "No"].map((o) => (
                <button
                  key={o}
                  type="button"
                  className={fbVoice === o ? "optChip optChipOn" : "optChip"}
                  onClick={() => setFbVoice(o)}
                >
                  {o}
                </button>
              ))}
            </div>
            <textarea
              className="textarea modalText"
              rows={3}
              aria-label="More feedback"
              placeholder="Anything else? (optional)"
              value={fbMore}
              onChange={(event) => setFbMore(event.target.value)}
            />
            <div className="modalActions">
              <button type="button" className="primaryBtn" onClick={copyFeedback}>
                Copy feedback
              </button>
              <button type="button" className="tinyBtn" onClick={() => setFeedbackOpen(false)}>
                Close
              </button>
            </div>
            {fbMsg && <p className="modalMsg">{fbMsg}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
