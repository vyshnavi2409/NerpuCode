"use client";

import { useEffect, useRef, useState } from "react";

type Tab = "lesson" | "explain";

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

type Translated = { label: string; text: string };

type ComicLine = { speaker: string; text: string };

type ComicPanel = { art: string; caption: string; lines: ComicLine[] };

type Comic = { title: string; panels: ComicPanel[] };

type RecapSection = { topic: string; points: string[] };

type Recap = { title: string; intro: string; sections: RecapSection[]; remember: string };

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

const LANGUAGES = [
  { code: "te-IN", label: "Telugu", native: "తెలుగు" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "en-IN", label: "English", native: "English" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
  { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "Malayalam", native: "മലയാളം" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা" },
  { code: "mr-IN", label: "Marathi", native: "मराठी" },
  { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી" },
  { code: "or-IN", label: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "pa-IN", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
];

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
  const [learnMode, setLearnMode] = useState<"lesson" | "comic" | "recap">("lesson");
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
  const [view, setView] = useState<"dashboard" | "learn" | "comic" | "notes">("learn");
  const [speaking, setSpeaking] = useState(false);
  const [targetLang, setTargetLang] = useState("en-IN");
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<Translated | null>(null);
  const [comic, setComic] = useState<Comic | null>(null);
  const [comicLoading, setComicLoading] = useState(false);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [recapLoading, setRecapLoading] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentLang = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const otherLangs = LANGUAGES.filter((l) => l.code !== lang);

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
    setHydrated(true);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("topic");
    if (t) setTopic(t.slice(0, 180));
    const m = params.get("mode");
    if (m === "comic" || m === "recap") setLearnMode(m);
  }, []);

  useEffect(() => {
    if (!voiceMode || !topic.trim() || loading) return;
    setVoiceMode(false);
    void (async () => {
      const next = await teach(topic);
      if (next) speak(next);
    })();
  }, [voiceMode, topic]);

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
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    setSpeaking(false);
  }

  function resetResult() {
    stopAudio();
    setResult(null);
    setSelected(null);
    setTranslated(null);
    setComic(null);
    setRecap(null);
    setError("");
  }

  function changeLanguage(next: string) {
    resetResult();
    setLang(next);
    setTargetLang(next === "en-IN" ? "hi-IN" : "en-IN");
  }

  function changeTab(next: Tab) {
    resetResult();
    setTab(next);
  }

  async function teach(overrideTopic?: string) {
    const cleanTopic = (overrideTopic ?? topic).trim();
    if (!cleanTopic) {
      setError("Please type or speak a topic first.");
      return;
    }
    resetResult();
    setLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "lesson",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: cleanTopic,
          lastScore: lastScore,
        }),
      });
      const data = await readJson(res);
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
      if (learnMode === "comic") {
        void makeComic(next);
      }
      return next;
    } catch (err) {
      setError(errorText(err, "Could not make the lesson. Please try again."));
    } finally {
      setLoading(false);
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
    setLoading(true);
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain",
          language: `${currentLang.label} (${currentLang.code})`,
          code: cleanCode,
        }),
      });
      const data = await readJson(res);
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
      setError(errorText(err, "Could not explain it. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  async function speak(target?: LessonResult | null) {
    const r = target ?? result;
    if (!r || speaking) return;
    setError("");
    setSpeaking(true);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: r.lesson, languageCode: lang }),
      });
      const data = await readJson(res);
      if (!res.ok || typeof data.audio !== "string") {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Could not read the lesson aloud. Please try again.",
        );
      }
      const audio = new Audio("data:audio/wav;base64," + data.audio);
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) audioRef.current = null;
        setSpeaking(false);
      };
      audio.onerror = () => {
        if (audioRef.current === audio) audioRef.current = null;
        setSpeaking(false);
        setError("The audio could not be played. Please try again.");
      };
      await audio.play();
    } catch (err) {
      setSpeaking(false);
      setError(errorText(err, "Could not read the lesson aloud. Please try again."));
    }
  }

  async function translate() {
    if (!result || translating) return;
    const target = LANGUAGES.find((l) => l.code === targetLang);
    if (!target) return;
    setError("");
    setTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: result.lesson,
          sourceLanguage: lang,
          targetLanguage: targetLang,
        }),
      });
      const data = await readJson(res);
      if (!res.ok || typeof data.translatedText !== "string") {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Could not translate the lesson. Please try again.",
        );
      }
      setTranslated({ label: target.label, text: data.translatedText });
    } catch (err) {
      setError(errorText(err, "Could not translate the lesson. Please try again."));
    } finally {
      setTranslating(false);
    }
  }

  function pick(index: number) {
    if (!result?.quiz || selected !== null) return;
    setSelected(index);
    if (index === result.quiz.answerIndex) {
      const title = result.title;
      setDone((prev) => (prev.includes(title) ? prev : [...prev, title]));
      // Update learning streak
      setLastScore(1);
      const today = new Date().toISOString().slice(0, 10);
      setStreak((prev) => {
        if (lastStudyDate === today) return prev;
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        if (lastStudyDate === yesterday) return prev + 1;
        return 1;
      });
      setLastStudyDate(today);
    } else {
      // Wrong answer - lower difficulty next time
      setLastScore(0);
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
          form.append("audio", blob, "voice.webm");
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
          setTab("lesson");
          setTopic(text);
          // Voice-to-voice loop: auto-teach and auto-speak
          setVoiceMode(true);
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
      ...(extraTopic ? [extraTopic.trim()] : []),
      ...done,
      ...(result ? [result.title] : []),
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

  function chooseMode(next: "lesson" | "comic" | "recap") {
    setError("");
    setLearnMode(next);
  }

  function teachByMode() {
    if (learnMode === "recap") {
      void makeRecap(topic.trim() || undefined);
    } else {
      void teach();
    }
  }

  const busy = loading || transcribing;

  return (
    <div className="appLayout">
      <aside className="sidebar" aria-label="App navigation">
        <a className="brand" href="/landing.html">
          <span className="mark" aria-hidden="true">N</span>
          <span className="brandName">NerpuCode</span>
        </a>
        <nav className="sideNav">
          <button type="button" className={view === "dashboard" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => setView("dashboard")}>
            📊 Dashboard
          </button>
          <button type="button" className={view === "learn" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => setView("learn")}>
            📚 Learn
          </button>
          <button type="button" className={view === "comic" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => setView("comic")}>
            🎨 Comic
          </button>
          <button type="button" className={view === "notes" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => setView("notes")}>
            ✍️ Notes
          </button>
        </nav>
        <div className="sideGroup" role="group" aria-label="How do you want to learn?">
          <p className="sideGroupTitle">Learn a topic as</p>
          <button
            type="button"
            className={view === "learn" && learnMode === "lesson" ? "sideSubItem sideSubActive" : "sideSubItem"}
            onClick={() => { setLearnMode("lesson"); setView("learn"); }}
          >
            📖 Lesson
          </button>
          <button
            type="button"
            className={view === "learn" && learnMode === "comic" ? "sideSubItem sideSubActive" : "sideSubItem"}
            onClick={() => { setLearnMode("comic"); setView("learn"); }}
          >
            🎨 Comic
          </button>
          <button
            type="button"
            className={view === "learn" && learnMode === "recap" ? "sideSubItem sideSubActive" : "sideSubItem"}
            onClick={() => { setLearnMode("recap"); setView("learn"); }}
          >
            ✍️ Handwritten notes
          </button>
        </div>
        {streak > 0 && (
          <p className="sideStreak">🔥 {streak} day streak</p>
        )}
      </aside>
      <main className="page">
      <div className="bg" aria-hidden="true">
        <video
          className="bgVideo"
          autoPlay
          loop
          muted
          playsInline
          src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260314_131748_f2ca2a28-fed7-44c8-b9a9-bd9acdd5ec31.mp4"
        />
        <span className="grain" />
      </div>

      <header className="nav">
        <a className="brand" href="/landing.html">
          <span className="mark" aria-hidden="true">
            N
          </span>
          <span className="brandName">NerpuCode</span>
        </a>
        <nav className="navLinks" aria-label="Site">
          <a href="/landing.html">Home</a>
          <a href="/landing.html#topics">Topics</a>
          <a href="/landing.html#how">How it works</a>
        </nav>
        <a className="navCta" href="/landing.html">
          Back to home
        </a>
      </header>

      {view === "learn" && (
      <section className="appSection" id="learn">
        <div className="appHead reveal">
          <div>
            <p className="kicker">The tutor</p>
            <h1 className="sectionTitle">
              Start a <em>lesson.</em>
            </h1>
            <p className="appLead">
              Pick a topic, or speak it out loud in your language. You get a lesson, a comic or
              handwritten notes, and you can hear it back.
            </p>
          </div>
          <div className="langPicker">
            <label className="langLabel" htmlFor="lang">
              I want to learn in
            </label>
            <select
              id="lang"
              className="langSelect"
              value={lang}
              onChange={(event) => changeLanguage(event.target.value)}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.native}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="panel reveal">
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "lesson"}
              className={tab === "lesson" ? "tab tabActive" : "tab"}
              onClick={() => changeTab("lesson")}
            >
              Ask a topic
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "explain"}
              className={tab === "explain" ? "tab tabActive" : "tab"}
              onClick={() => changeTab("explain")}
            >
              Explain code or error
            </button>
          </div>

          {tab === "lesson" ? (
            <>
              <label className="fieldLabel" htmlFor="topic">
                What do you want to learn today?
              </label>
              <div className="chips">
                {CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="chip"
                    onClick={() => setTopic(chip)}
                    disabled={busy}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <p className="fieldLabel">How do you want to learn?</p>
              <div className="modeTabs" role="group" aria-label="How do you want to learn?">
                <button
                  type="button"
                  className={learnMode === "lesson" ? "modeTab modeTabActive" : "modeTab"}
                  onClick={() => chooseMode("lesson")}
                  disabled={busy || comicLoading || recapLoading}
                >
                  📖 Lesson
                </button>
                <button
                  type="button"
                  className={learnMode === "comic" ? "modeTab modeTabActive" : "modeTab"}
                  onClick={() => chooseMode("comic")}
                  disabled={busy || comicLoading || recapLoading}
                >
                  🎨 Comic
                </button>
                <button
                  type="button"
                  className={learnMode === "recap" ? "modeTab modeTabActive" : "modeTab"}
                  onClick={() => chooseMode("recap")}
                  disabled={busy || comicLoading || recapLoading}
                >
                  ✍️ Handwritten notes
                </button>
              </div>
              <textarea
                id="topic"
                className="textarea"
                rows={2}
                placeholder="For example: Explain APIs simply"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
              />
              <div className="actionsRow">
                <button
                  type="button"
                  className={recording ? "micBtn micBtnOn" : "micBtn"}
                  onClick={() => (recording ? stopRecording() : startRecording())}
                  disabled={transcribing || loading}
                >
                  {recording ? "■ Stop" : "🎤 Speak"}
                </button>
                <button
                  type="button"
                  className="primaryBtn"
                  onClick={teachByMode}
                  disabled={
                    busy ||
                    recording ||
                    comicLoading ||
                    recapLoading ||
                    (learnMode === "recap" ? !topic.trim() && done.length === 0 : !topic.trim())
                  }
                >
                  {comicLoading
                    ? "Drawing the comic…"
                    : recapLoading
                      ? "Writing the notes…"
                      : learnMode === "comic"
                        ? "Teach me with a comic"
                        : learnMode === "recap"
                          ? "Write my notes"
                          : "Teach me"}
                </button>
              </div>
              {recording && (
                <p className="hint">
                  Listening… speak now. If you pause, it stops by itself after 15 seconds.
                </p>
              )}
              {transcribing && <p className="hint">Turning your voice into text…</p>}
            </>
          ) : (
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
          )}

          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {loading && <p className="thinking">Thinking…</p>}
        </div>

        {result && (
          <section className="card">
            <div className="cardHead">
              <h2 className="cardTitle">{result.title}</h2>
              <button
                type="button"
                className="readBtn"
                onClick={() => (speaking ? stopAudio() : speak())}
              >
                {speaking ? "⏹ Stop" : "🔊 Read aloud"}
              </button>
            </div>
            <p className="lessonText">{result.lesson}</p>

            <div className="translateRow">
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
                onClick={translate}
                disabled={translating}
              >
                {translating ? "Translating…" : "🌐 Translate"}
              </button>
            </div>

            {translated && (
              <div className="translatedBox">
                <p className="translatedTitle">In {translated.label}</p>
                <p>{translated.text}</p>
              </div>
            )}

            {result.quiz && (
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

            <div className="moreWays">
              <p className="moreTitle">More ways to learn this</p>
              <div className="moreBtns">
                <button
                  type="button"
                  className="modeBtn comicBtn"
                  onClick={() => makeComic()}
                  disabled={comicLoading}
                >
                  {comicLoading ? "Drawing your comic…" : "🎨 Learn as a comic"}
                </button>
                <button
                  type="button"
                  className="modeBtn recapBtn"
                  onClick={() => makeRecap()}
                  disabled={recapLoading}
                >
                  {recapLoading ? "Writing your notes…" : "✍️ Handwritten notes"}
                </button>
              </div>
            </div>
          </section>
        )}

        {streak > 0 && (
          <p className="progress streakLine">
            🔥 <strong>{streak}</strong> day{streak === 1 ? "" : "s"} streak — keep it going!
          </p>
        )}

        {done.length > 0 && (
          <p className="progress">
            <strong>{done.length}</strong> {done.length === 1 ? "topic" : "topics"} done:{" "}
            {done.join(", ")}{" "}
            <button
              type="button"
              className="linkBtn recapLink"
              onClick={() => makeRecap()}
              disabled={recapLoading}
            >
              {recapLoading ? "Writing…" : "✍️ Handwritten notes"}
            </button>
          </p>
        )}

        <footer className="footer">
          Built with Sarvam AI — Sarvam 105B (lessons, comics, notes) · Saaras v4 (speech to
          text) · Bulbul v4 Flash (text to speech) · Sarvam Translate (translation)
        </footer>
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
            <button type="button" className="tinyBtn" onClick={() => setComic(null)}>Close</button>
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
              <p className="appLead">Go to Learn, pick a topic, and choose “Teach me with a comic”.</p>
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
              <button type="button" className="tinyBtn" onClick={() => setRecap(null)}>Close</button>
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
              <p className="appLead">Go to Learn, pick a topic, and choose “Write my notes”.</p>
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
    </div>
  );
}
