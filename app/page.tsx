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
  const [hydrated, setHydrated] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [targetLang, setTargetLang] = useState("en-IN");
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<Translated | null>(null);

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
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(done));
    } catch {
      // storage may be full or blocked
    }
  }, [done, hydrated]);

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

  async function teach() {
    const cleanTopic = topic.trim();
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
      setResult({
        title: typeof data.title === "string" && data.title ? data.title : cleanTopic,
        lesson: typeof data.lesson === "string" ? data.lesson : "",
        quiz,
      });
    } catch (err) {
      setError(errorText(err, "Could not make the lesson. Please try again."));
    } finally {
      setLoading(false);
    }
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

  async function speak() {
    if (!result || speaking) return;
    setError("");
    setSpeaking(true);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: result.lesson, languageCode: lang }),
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

  const busy = loading || transcribing;

  return (
    <main className="wrap">
      <header className="header">
        <div className="brand">
          <div className="mark" aria-hidden="true">
            N
          </div>
          <div>
            <h1 className="brandName">NerpuCode</h1>
            <p className="tagline">
              Learn AI and full-stack development by voice, in your language.
            </p>
          </div>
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
      </header>

      <section className="panel">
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
                onClick={teach}
                disabled={busy || recording || !topic.trim()}
              >
                Teach me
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
      </section>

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
        </section>
      )}

      {done.length > 0 && (
        <p className="progress">
          <strong>{done.length}</strong> {done.length === 1 ? "topic" : "topics"} done:{" "}
          {done.join(", ")}
        </p>
      )}

      <footer className="footer">
        Built with Sarvam AI — Sarvam 105B (lessons) · Saaras v4 (speech to text) ·
        Bulbul v4 Flash (text to speech) · Sarvam Translate (translation)
      </footer>
    </main>
  );
}
