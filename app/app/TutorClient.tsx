"use client";

import { useEffect, useRef, useState } from "react";
import { fetchLesson } from "../lib/lesson-fetch";
import AccountLink from "./AccountLink";
import { submitFeedback, UNDERSTANDING_RATINGS, VOICE_RATINGS } from "../lib/feedback-form";
import { LANGUAGES, isLanguageCode, parseVoiceIntent } from "../lib/voice-intent";
import { dayStr, rescheduleReview } from "../lib/review-state";
import StudyLab from "./StudyLab";
import BattleQuestFrame from "./BattleQuestFrame";
import LearningRoadmap from "./LearningRoadmap";
import LearningMission from "./LearningMission";
import { MISSION_XP, awardMission, learningMissionId, missionSteps, readMission, readMissionProgress, type Mission } from "../lib/learning-mission";
import { isRoadmapTrack, readRoadmapProgress, recordRoadmapEvent, roadmapTopicId, type RoadmapProgress, type RoadmapTrack } from "../lib/learning-roadmap";
import { hasDistinctQuizOptions } from "../lib/quiz-options";
import { TUTORS as AVATARS, isTutorId, tutorPreview, type TutorId } from "../lib/tutor-voices";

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
  roadmapId?: string;
  missionId?: string;
  mission?: Mission;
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
  roadmapId?: string;
};

const REVIEW_KEY = "nerpucode-review";
const AVATAR_KEY = "nerpucode-avatar";
const CACHE_KEY = "nerpucode-cache";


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
const ROADMAP_KEY = "nerpucode-roadmap-v1";
const MISSION_KEY = "nerpucode-mission-progress-v1";

function errorText(err: unknown, fallback: string): string {
  if (err instanceof TypeError) return "Could not connect to the server. Check your internet connection, then try again.";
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
  const [roadmapTrack, setRoadmapTrack] = useState<RoadmapTrack>("web");
  const [roadmapProgress, setRoadmapProgress] = useState<RoadmapProgress>({});
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [view, setView] = useState<"dashboard" | "learn" | "comic" | "notes" | "study" | "battle">("learn");
  const [battleOpened, setBattleOpened] = useState(false);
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
  const [missionProgress, setMissionProgress] = useState<string[]>([]);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [fbUnderstood, setFbUnderstood] = useState("");
  const [fbVoice, setFbVoice] = useState("");
  const [fbMore, setFbMore] = useState("");
  const [fbMsg, setFbMsg] = useState("");
  const [fbSending, setFbSending] = useState(false);
  const [fbSaved, setFbSaved] = useState(false);
  const feedbackPending = useRef(false);
  const feedbackTrap = useRef("");
  const [avatar, setAvatar] = useState<TutorId>("nova");
  const avatarRef = useRef<TutorId>("nova");
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewAnswer, setReviewAnswer] = useState<number | null>(null);
  const [answeredReview, setAnsweredReview] = useState<ReviewItem | null>(null);
  const [playCode, setPlayCode] = useState(PLAY_START);
  const [playDoc, setPlayDoc] = useState("");
  const [online, setOnline] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechRequest = useRef<AbortController | null>(null);
  const lessonRequest = useRef<AbortController | null>(null);
  const quizRequest = useRef<AbortController | null>(null);
  const quizAnchor = useRef<HTMLDivElement | null>(null);
  const lastLessonTopic = useRef("");
  const translationRequest = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentLang = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const otherLangs = LANGUAGES.filter((l) => l.code !== lang);
  const currentMissionSteps = result ? missionSteps(result.mission, result.lesson) : [];
  const currentMissionId = result?.missionId ?? (result ? learningMissionId(result.title, result.roadmapId) : "");
  const missionXp = missionProgress.length * MISSION_XP;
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
      const raw = localStorage.getItem(ROADMAP_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (isRoadmapTrack(saved?.track)) setRoadmapTrack(saved.track);
        setRoadmapProgress(readRoadmapProgress(saved?.progress));
      }
    } catch {}
    try { setMissionProgress(readMissionProgress(JSON.parse(localStorage.getItem(MISSION_KEY) || "[]"))); } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const a = localStorage.getItem(AVATAR_KEY);
      if (isTutorId(a)) { avatarRef.current = a; setAvatar(a); }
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
    try { localStorage.setItem(ROADMAP_KEY, JSON.stringify({ track: roadmapTrack, progress: roadmapProgress })); } catch {}
  }, [roadmapTrack, roadmapProgress, hydrated]);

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
    if (t) { resetResult(); setTab("lesson"); setLearnMode("lesson"); setTopic(t.slice(0, 180)); }
    const m = params.get("mode");
    if (m === "comic" || m === "recap") setLearnMode(m);
    function readHash() {
      if (window.location.hash === "#battlequest") {
        setBattleOpened(true);
        setView("battle");
      } else if (window.location.hash === "#study-tools") {
        setBattleOpened(true);
        setView("study");
      } else if (window.location.hash === "#learn") {
        setView("learn");
      }
    }
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (view === "battle") {
      window.history.replaceState(null, "", "/app#battlequest");
    } else if (view === "study") {
      window.history.replaceState(null, "", "/app#study-tools");
    } else if (window.location.hash === "#battlequest" || window.location.hash === "#study-tools") {
      window.history.replaceState(null, "", "/app#learn");
    }
  }, [view, hydrated]);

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
    quizRequest.current?.abort();
    quizRequest.current = null;
    setQuizLoading(false);
    lessonRequest.current?.abort();
    lessonRequest.current = null;
    translationRequest.current?.abort();
    translationRequest.current = null;
    setLoading(false);
    setTranslating(false);
    lastLessonTopic.current = "";
    setResult(null);
    setSelected(null);
    setTranslated(null);
    setComic(null);
    setRecap(null);
    setFollowups([]);
    setFollowInput("");
    setError("");
  }

  function openRoadmapTopic(prompt: string) {
    resetResult();
    setTab("lesson");
    setLearnMode("lesson");
    setTopic(prompt);
    setView("learn");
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
    const controller = new AbortController();
    lessonRequest.current = controller;
    setLoading(true);
    try {
      const res = await fetchLesson("/api/lesson", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "lesson",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: cleanTopic,
          lastScore: lastScore,
        }),
      });
      const data = await readJson(res);
      if (lessonRequest.current !== controller) return null;
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not make the lesson. Please try again.",
        );
      }
      if (typeof data.lesson !== "string" || !data.lesson.trim()) {
        throw new Error("The tutor did not return a lesson. Please try again.");
      }
      const quiz =
        data.quiz && typeof data.quiz === "object" ? (data.quiz as Quiz) : null;
      const next: LessonResult = {
        title: typeof data.title === "string" && data.title ? data.title : cleanTopic,
        lesson: typeof data.lesson === "string" ? data.lesson : "",
        quiz,
        roadmapId: roadmapTopicId(cleanTopic),
        missionId: learningMissionId(cleanTopic, roadmapTopicId(cleanTopic)),
        mission: readMission(data.mission) ?? undefined,
      };
      if (next.lesson.trim()) setRoadmapProgress((prev) => recordRoadmapEvent(prev, next.roadmapId, "studied"));
      lastLessonTopic.current = cleanTopic;
      setResult(next);
      if (learnMode === "comic") {
        void makeComic(next);
      }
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
    const controller = new AbortController();
    lessonRequest.current = controller;
    setLoading(true);
    try {
      const res = await fetchLesson("/api/lesson", {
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
      if (typeof data.lesson !== "string" || !data.lesson.trim()) {
        throw new Error("The tutor did not return an explanation. Please try again.");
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
    const text = textOverride ?? r?.lesson;
    if (!text || speechRequest.current) return;
    const controller = new AbortController();
    speechRequest.current = controller;
    setError("");
    setSpeaking(true);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ text, languageCode, tutorId: avatarRef.current }),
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
    if (!quiz || !result || selected !== null || !hasDistinctQuizOptions(quiz.options) || !Number.isInteger(index) || index < 0 || index >= quiz.options.length || !Number.isInteger(quiz.answerIndex) || quiz.answerIndex < 0 || quiz.answerIndex >= quiz.options.length) return;
    setSelected(index);
    const roadmapId = result.roadmapId ?? roadmapTopicId(result.title);
    setRoadmapProgress((prev) => recordRoadmapEvent(prev, roadmapId, index === quiz.answerIndex ? "correct" : "wrong"));
    if (index === quiz.answerIndex) {
      const title = result.title;
      if (currentMissionSteps.length === 3 && currentMissionId) setMissionProgress((prev) => awardMission(prev, currentMissionId));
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
          roadmapId,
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
      const res = await fetchLesson("/api/lesson", {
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
      const res = await fetchLesson("/api/lesson", {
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
        else void translate(intent.language, intent.kind === "readTranslated");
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
        if (result) void makeQuiz();
        else setError("Ask a lesson first. Then say 'quiz me'.");
        return;
      case "lesson":
        setTab("lesson");
        setView("learn");
        setLearnMode("lesson");
        setTopic(intent.topic);
        setVoiceMode(true);
        return;
    }
  }

  async function askFollow() {
    const q = followInput.trim();
    const r = result;
    if (!q || !r || followLoading) return;
    setError("");
    setFollowLoading(true);
    try {
      const res = await fetchLesson("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "followup",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: r.title,
          lesson: r.lesson,
          question: q,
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
    } catch (err) {
      setError(errorText(err, "Could not answer your question. Please try again."));
    } finally {
      setFollowLoading(false);
    }
  }

  async function makeQuiz() {
    const r = result;
    if (!r || quizRequest.current) return;
    const controller = new AbortController();
    quizRequest.current = controller;
    setError("");
    setQuizLoading(true);
    try {
      const res = await fetchLesson("/api/lesson", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "quiz",
          language: `${currentLang.label} (${currentLang.code})`,
          topic: r.title,
          lesson: r.lesson,
          question: r.quiz?.question,
        }),
      });
      const data = await readJson(res);
      if (quizRequest.current !== controller) return;
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not make a quiz. Please try again.",
        );
      }
      const q = data.quiz && typeof data.quiz === "object" ? (data.quiz as Quiz) : null;
      if (!q || !hasDistinctQuizOptions(q.options)) throw new Error("Sarvam did not make a quiz. Please try again.");
      setResult({ ...r, quiz: q });
      setSelected(null);
    } catch (err) {
      if (quizRequest.current === controller) setError(errorText(err, "Could not make a quiz. Please try again."));
    } finally {
      if (quizRequest.current === controller) {
        quizRequest.current = null;
        setQuizLoading(false);
      }
    }
  }

  function practiceReview(index: number) {
    const now = reviewNow;
    if (!now || reviewAnswer !== null) return;
    setAnsweredReview(now);
    setReviewAnswer(index);
    setReviews((prev) => rescheduleReview(prev, now, index));
    setRoadmapProgress((prev) => recordRoadmapEvent(prev, now.roadmapId ?? roadmapTopicId(now.topic), index === now.answerIndex ? "correct" : "wrong"));
  }

  function nextReview() {
    setAnsweredReview(null);
    setReviewAnswer(null);
  }

  async function sendFeedback() {
    if (feedbackPending.current || fbSaved || !fbUnderstood || !fbVoice) return;
    feedbackPending.current = true;
    setFbSending(true);
    setFbMsg("");
    try {
      await submitFeedback({
        understood: fbUnderstood, voice: fbVoice, comments: fbMore,
        language: currentLang.label, tutor: currentAvatar.name, honeypot: feedbackTrap.current,
      });
      setFbSaved(true);
      setFbUnderstood("");
      setFbVoice("");
      setFbMore("");
      feedbackTrap.current = "";
      setFbMsg("Thank you! Your feedback has been submitted.");
    } catch {
      setFbMsg("Could not confirm your feedback was saved. Check your connection and try again.");
    } finally {
      feedbackPending.current = false;
      setFbSending(false);
    }
  }

  function chooseMode(next: "lesson" | "comic" | "recap") {
    setError("");
    setLearnMode(next);
  }

  function teachByMode() {
    if (learnMode === "recap") {
      void makeRecap(topic.trim() || undefined);
    } else if (learnMode === "comic" && result && topic.trim() === lastLessonTopic.current) {
      void makeComic();
    } else {
      void teach();
    }
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(MISSION_KEY, JSON.stringify(missionProgress)); } catch {}
  }, [missionProgress, hydrated]);

  function startChallenge() {
    quizAnchor.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!result?.quiz) void makeQuiz();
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
          <button type="button" className={view === "learn" || view === "comic" || view === "notes" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => { stopAudio(); setView("learn"); }}>
            📚 Learn
          </button>
          <button type="button" className={view === "battle" || view === "study" ? "sideNavItem sideNavActive" : "sideNavItem"} onClick={() => { stopAudio(); setBattleOpened(true); setView("battle"); }}>
            🎮 BattleQuest
          </button>
        </nav>
        {streak > 0 && (
          <p className="sideStreak">🔥 {streak} day streak</p>
        )}
      </aside>
      <main className="page">
      <div className="bg workspaceBg" aria-hidden="true" />
      <header className="nav workspaceNav">
        <span className="workspaceLocation">{view === "dashboard" ? "Dashboard" : view === "battle" ? "BattleQuest" : view === "study" ? "BattleQuest / Study tools" : view === "comic" ? "Learn / Comic" : view === "notes" ? "Learn / Notes" : "Learn"}</span>
        <div className="navRight">
          {(view === "battle" || view === "study") && (
            <button type="button" className="feedbackBtn" onClick={() => {
              stopAudio();
              setBattleOpened(true);
              setView(view === "battle" ? "study" : "battle");
            }}>{view === "battle" ? "Study tools" : "Back to BattleQuest"}</button>
          )}
          <button
            type="button"
            className="feedbackBtn"
            onClick={() => {
              setFbMsg("");
              setFbSaved(false);
              setFeedbackOpen(true);
            }}
          >
            ⚙ Feedback
          </button>
          <AccountLink />
          <a className="navCta" href="/landing.html">
            Back to home
          </a>
        </div>
      </header>

      {!online && (
        <p className="offlineBar" role="status">
          You are offline. Saved lessons and the last answer still work. New lessons need internet.
        </p>
      )}

      {view === "study" && <StudyLab lesson={result} initialLanguage={lang} />}
      {battleOpened && <BattleQuestFrame active={view === "battle"} onLearn={(topic) => {
        if (topic) openRoadmapTopic(topic);
        else { stopAudio(); setView("learn"); }
      }} />}

      {view === "learn" && (
      <section className="appSection" id="learn">
        <div className="appHead reveal">
          <div>
            <p className="kicker">The tutor</p>
            <h1 className="sectionTitle">
              Learn in <em>your language.</em>
            </h1>
            <p className="appLead">
              Ask a question, choose a format, and learn at your own pace.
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
            <span className="langLabel">Tutor</span>
            <div className="avatarRow" role="group" aria-label="Pick your tutor">
              {AVATARS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={avatar === a.id ? "avatarBtn avatarOn" : "avatarBtn"}
                  onClick={() => { if (avatar !== a.id) stopAudio(); avatarRef.current = a.id; setAvatar(a.id); }}
                  aria-pressed={avatar === a.id}
                  title={a.style}
                >
                  {a.emoji} {a.name}
                </button>
              ))}
            </div>
            <div className="tutorVoicePreview">
              <span>{currentAvatar.style} voice</span>
              <button type="button" className="tinyBtn" onClick={() => speaking ? stopAudio() : speak(null, tutorPreview(lang))}>
                {speaking ? "⏹ Stop audio" : "🔊 Preview voice"}
              </button>
            </div>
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
            <button
              type="button"
              role="tab"
              aria-selected={tab === "playground"}
              className={tab === "playground" ? "tab tabActive" : "tab"}
              onClick={() => changeTab("playground")}
            >
              Try code
            </button>
          </div>

          {tab === "lesson" ? (
            <>
              <label className="fieldLabel" htmlFor="topic">
                What do you want to learn today?
              </label>
              <textarea
                id="topic"
                className="textarea"
                rows={2}
                placeholder="For example: Explain APIs simply"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
              />
              <details className="topicSuggestions">
                <summary>Need an idea? Browse suggested topics</summary>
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
              </details>
              <p className="fieldLabel">How do you want to learn?</p>
              <div className="modeTabs" role="group" aria-label="How do you want to learn?">
                <button
                  type="button"
                  className={learnMode === "lesson" ? "modeTab modeTabActive" : "modeTab"}
                  aria-pressed={learnMode === "lesson"}
                  onClick={() => chooseMode("lesson")}
                  disabled={busy || comicLoading || recapLoading}
                >
                  📖 Lesson
                </button>
                <button
                  type="button"
                  className={learnMode === "comic" ? "modeTab modeTabActive" : "modeTab"}
                  aria-pressed={learnMode === "comic"}
                  onClick={() => chooseMode("comic")}
                  disabled={busy || comicLoading || recapLoading}
                >
                  🎨 Comic
                </button>
                <button
                  type="button"
                  className={learnMode === "recap" ? "modeTab modeTabActive" : "modeTab"}
                  aria-pressed={learnMode === "recap"}
                  onClick={() => chooseMode("recap")}
                  disabled={busy || comicLoading || recapLoading}
                >
                  ✍️ Handwritten notes
                </button>
              </div>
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
              <p className="hint">{VOICE_HELP}</p>
            </>
          ) : tab === "explain" ? (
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
          ) : (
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
          )}

          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {loading && <p className="thinking">Thinking…</p>}
        </div>

        {result && tab !== "playground" && (
          <section className="card lessonCard" aria-label="Lesson result">
            <div className="cardHead">
              <h2 className="cardTitle">
                <span className="titleAvatar" aria-hidden="true">
                  {currentAvatar.emoji}
                </span>
                {result.title}
              </h2>
              <button
                type="button"
                className="readBtn"
                onClick={() => (speaking ? stopAudio() : speak())}
              >
                {speaking ? "⏹ Stop" : "🔊 Read aloud"}
              </button>
            </div>
            {currentMissionSteps.length === 3 ? <LearningMission
              key={currentMissionId + result.title + result.lesson}
              steps={currentMissionSteps}
              passed={selected !== null && selected === result.quiz?.answerIndex}
              earned={missionProgress.includes(currentMissionId)}
              xp={missionXp}
              speaking={speaking}
              onSpeak={(text) => speaking ? stopAudio() : void speak(result, text)}
              onChallenge={startChallenge}
            /> : <div className="lessonText">{result.lesson.split(/\n{2,}/).filter(Boolean).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>}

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
                onClick={() => translate()}
                disabled={translating}
              >
                {translating ? "Translating…" : "🌐 Translate"}
              </button>
            </div>

            {translated && (
              <div className="translatedBox">
                <p className="translatedTitle">In {translated.label}</p>
                <p>{translated.text}</p>
                <button type="button" className="tinyBtn" onClick={() => speaking ? stopAudio() : speak(result, translated.text, translated.code)}>
                  {speaking ? "⏹ Stop" : "🔊 Read translation"}
                </button>
              </div>
            )}

            <div ref={quizAnchor}>
            {result.quiz && (
              <div className="quiz">
                <h3 className="quizTitle">{currentMissionSteps.length === 3 ? "Mission challenge" : "Quick check"}</h3>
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
                        disabled={selected !== null || quizLoading}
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
                <button type="button" className="tinyBtn missionRetry" onClick={makeQuiz} disabled={quizLoading}>
                  {quizLoading ? "Preparing challenge…" : selected === null ? "Different question" : "Try another challenge"}
                </button>
              </div>
            )}

            {!result.quiz && (
              <div className="quizEmpty">
                <button
                  type="button"
                  className="modeBtn"
                  onClick={makeQuiz}
                  disabled={quizLoading}
                >
                  {quizLoading ? "Making a quiz…" : "🧠 Quiz me"}
                </button>
              </div>
            )}
            </div>

            <div className="followBox">
              <p className="followTitle">Ask a follow-up</p>
              <p className="followHint">
                Not clear? Ask in your own words. {currentAvatar.name} answers in the same language.
              </p>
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
              <div className="followRow">
                <input
                  className="textarea followInput"
                  aria-label="Your follow-up question"
                  placeholder="Why does that happen?"
                  value={followInput}
                  onChange={(event) => setFollowInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void askFollow();
                  }}
                />
                <button
                  type="button"
                  className="primaryBtn followAskBtn"
                  onClick={askFollow}
                  disabled={followLoading || !followInput.trim()}
                >
                  {followLoading ? "Thinking…" : "Ask"}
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
            <p className="missionDashboard">★ <strong>{missionXp} learning XP</strong> · {missionProgress.length} {missionProgress.length === 1 ? "mission" : "missions"} mastered</p>
            <LearningRoadmap track={roadmapTrack} progress={roadmapProgress} done={done} onTrack={setRoadmapTrack} onLearn={openRoadmapTopic} />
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
            {(comic || recap) && <div className="savedMaterials">
              <p className="followTitle">Recent learning materials</p>
              <div className="actionsRow">
                {comic && <button type="button" className="tinyBtn" onClick={() => setView("comic")}>Open last comic</button>}
                {recap && <button type="button" className="tinyBtn" onClick={() => setView("notes")}>Open last notes</button>}
              </div>
            </div>}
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
              <button type="button" className="tinyBtn" onClick={() => setView("learn")}>Back to Learn</button>
            </div>
          </div>
          <div className="recapBody paper">
            <p className="recapIntro paperIntro">{recap.intro}</p>
            {recap.sections.map((sec, i) => (
              <div className="recapSection paperSection" key={i}>
                <h3 className="recapSectionTitle paperTopic">{sec.topic}</h3>
                <ul className="recapPoints paperPoints">
                  {sec.points.map((pt, j) => (
                    <li key={j}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="recapRemember paperRemember">{recap.remember}</p>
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

      {feedbackOpen && (
        <div
          className="modalBack"
          role="dialog"
          aria-modal="true"
          aria-label="Feedback"
          onClick={(event) => {
            if (!fbSending && event.target === event.currentTarget) setFeedbackOpen(false);
          }}
        >
          <div className="modal">
            <div className="modalHead">
              <h2 className="modalTitle">Feedback</h2>
              <button type="button" className="tinyBtn" disabled={fbSending} onClick={() => setFeedbackOpen(false)}>
                Close
              </button>
            </div>
            {fbSaved ? (
              <p className="modalMsg feedbackGood" role="status">{fbMsg}</p>
            ) : (
              <form name="nerpucode-feedback" method="post" onSubmit={(event) => { event.preventDefault(); void sendFeedback(); }}>
                <input type="hidden" name="form-name" value="nerpucode-feedback" />
                <input type="hidden" name="understood" value={fbUnderstood} />
                <input type="hidden" name="voice" value={fbVoice} />
                <input type="hidden" name="language" value={currentLang.label} />
                <input type="hidden" name="tutor" value={currentAvatar.name} />
                <div hidden aria-hidden="true">
                  <label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" onChange={(event) => { feedbackTrap.current = event.target.value; }} /></label>
                </div>
                <p className="modalQ">1. Did NerpuCode understand your follow-up?</p>
                <div className="modalOpts" role="group" aria-label="Follow-up understanding">
                  {UNDERSTANDING_RATINGS.map((o) => (
                    <button key={o} type="button" className={fbUnderstood === o ? "optChip optChipOn" : "optChip"}
                      aria-pressed={fbUnderstood === o} disabled={fbSending} onClick={() => setFbUnderstood(o)}>{o}</button>
                  ))}
                </div>
                <p className="modalQ">2. Did the voice sound natural in your language?</p>
                <div className="modalOpts" role="group" aria-label="Voice naturalness">
                  {VOICE_RATINGS.map((o) => (
                    <button key={o} type="button" className={fbVoice === o ? "optChip optChipOn" : "optChip"}
                      aria-pressed={fbVoice === o} disabled={fbSending} onClick={() => setFbVoice(o)}>{o}</button>
                  ))}
                </div>
                <textarea className="textarea modalText" rows={3} name="comments" aria-label="More feedback"
                  placeholder="Anything else? (optional)" maxLength={1500} disabled={fbSending} value={fbMore}
                  onChange={(event) => setFbMore(event.target.value)} />
                <p className="modalMsg">Your ratings, selected language and tutor, and optional comments go to the NerpuCode team. Please don't include personal details.</p>
                <div className="modalActions">
                  <button type="submit" className="primaryBtn" disabled={fbSending || !fbUnderstood || !fbVoice}>
                    {fbSending ? "Submitting…" : "Submit feedback"}
                  </button>
                </div>
                {fbMsg && <p className="modalMsg feedbackBad" role="alert">{fbMsg}</p>}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
