"use client";

import { useEffect, useRef, useState } from "react";
import { LANGUAGES } from "../lib/voice-intent";

type Lesson = { title: string; lesson: string };
type Assessment = { level: string; confidence: number; transfer: boolean | null };
type Dictation = { text: string; transcript: string; degraded: boolean };
const QUEST: Lesson = {
  title: "Duplicate Hunt: hash sets",
  lesson: "Scan an array from left to right. Keep a set of numbers you have already seen. Before adding a number, check whether it is already in the set. If it is, a duplicate exists. Otherwise, add it and continue. If the scan finishes with no match, there are no duplicates. A hash set typically gives O(n) time and O(n) extra space.",
};

async function api<T>(url: string, body: Record<string, unknown> | FormData, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST", signal,
    headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof result?.error === "string" ? result.error : "This tool could not respond. Try again.");
  return result as T;
}

export default function StudyLab({ lesson, initialLanguage, initialSection = "quest" }: { lesson: Lesson | null; initialLanguage: string; initialSection?: "quest" | "teachback" | "coach" | "document" }) {
  const [lang, setLang] = useState(initialLanguage);
  const [active, setActive] = useState<"quest" | "teachback" | "coach" | "document">(initialSection);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [answer, setAnswer] = useState("");
  const [rawTranscript, setRawTranscript] = useState("");
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [exercise, setExercise] = useState("");
  const [guide, setGuide] = useState("");
  const [notesFile, setNotesFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [jobToken, setJobToken] = useState("");
  const [docLanguage, setDocLanguage] = useState(initialLanguage);
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [won, setWon] = useState(false);
  const [useQuest, setUseQuest] = useState(!lesson);
  const [rawUnavailable, setRawUnavailable] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const currentLesson = useQuest || !lesson ? QUEST : lesson;
  const numbers = [4, 2, 7, 2];
  const states = ["Seen: ∅. Check 4, then add it.", "Seen: {4}. Check 2, then add it.", "Seen: {4, 2}. Check 7, then add it.", "Seen: {4, 2, 7}. 2 is already present!"];
  useEffect(() => {
    mountedRef.current = true;
    try { setWon(localStorage.getItem("nerpucode-duplicate-quest-won") === "true"); } catch {}
    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
      if (timerRef.current) clearTimeout(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function run<T>(work: (signal: AbortSignal) => Promise<T>, done: (data: T) => void) {
    if (requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    try {
      const data = await work(controller.signal);
      if (mountedRef.current && !controller.signal.aborted) done(data);
    } catch (e) {
      if (mountedRef.current && !controller.signal.aborted) setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      if (mountedRef.current) setBusy(false);
    }
  }

  function chooseTab(next: typeof active) {
    if (recording || busy) return;
    setError("");
    setGuide("");
    setActive(next);
  }

  async function startRecord() {
    if (busy || recording) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Microphone recording is unavailable. You can type your explanation instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (!mountedRef.current) return;
        setRecording(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const suffix = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
        if (!blob.size) { setError("No audio captured. Try again."); return; }
        const form = new FormData();
        form.append("audio", blob, "explanation." + suffix);
        form.append("languageCode", lang);
        void run((signal) => api<Dictation>("/api/study-dictate", form, signal), (data) => {
          setAnswer(data.text);
          setRawTranscript(data.transcript);
          setRawUnavailable(data.degraded);
          setAssessment(null);
        });
      };
      recorder.start();
      setRecording(true);
      timerRef.current = setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); }, 20_000);
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError("Could not start your microphone. Check permissions or use text.");
    }
  }

  function stopRecord() {
    if (timerRef.current) clearTimeout(timerRef.current);
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }
  function assess() {
    setAssessment(null);
    void run((signal) => api<Assessment>("/api/study-assess", { topic: currentLesson.title, lesson: currentLesson.lesson, answer }, signal), setAssessment);
  }
  function coach(mode: "code" | "notes") {
    setGuide("");
    void run((signal) => api<{ answer: string }>("/api/study-coach", { source: mode === "code" ? exercise : notes, languageCode: lang, mode }, signal), (r) => setGuide(r.answer));
  }
  async function inspectDocument(signal: AbortSignal, token: string) {
    for (let i = 0; i < 12; i++) {
      if (i) await new Promise((resolve) => setTimeout(resolve, 5000));
      if (signal.aborted) throw new Error("Cancelled.");
      const result = await api<{ status: string; text?: string; partial?: boolean }>("/api/study-document", { token }, signal);
      if (result.status === "completed" && result.text) return result;
    }
    return { status: "processing" } as { status: string; text?: string; partial?: boolean };
  }
  function uploadDocument() {
    if (!notesFile) return;
    const form = new FormData();
    form.append("file", notesFile);
    form.append("languageCode", docLanguage);
    setNotes("");
    setGuide("");
    setJobToken("");
    void run(async (signal) => {
      const r = await api<{ token: string }>("/api/study-document", form, signal);
      if (mountedRef.current) setJobToken(r.token);
      return inspectDocument(signal, r.token);
    }, (r) => {
      if (r.text) { setNotes(r.text); setJobToken(""); if (r.partial) setError("Some text may be missing. Review and correct the extracted notes."); }
      else setError("Document AI is still reading your photo. Check the existing job in a moment.");
    });
  }
  function checkDocument() {
    if (!jobToken) return;
    void run((signal) => inspectDocument(signal, jobToken), (r) => {
      if (r.text) { setNotes(r.text); setJobToken(""); if (r.partial) setError("Some text may be missing. Review and correct the extracted notes."); }
      else setError("Document AI is still processing your image.");
    });
  }

  return <section className="appSection" id="study-lab">
    <div className="appHead">
      <div>
        <p className="kicker">Study lab · DSA Quest</p>
        <h1 className="sectionTitle">Learn, practice, level up.</h1>
        <p className="appLead">Teach back what you learned, debug your code, and turn your notes into practice.</p>
      </div>
      <div className="langPicker">
        <label className="langLabel" htmlFor="study-language">My language</label>
        <select id="study-language" className="langSelect" value={lang} disabled={busy || recording} onChange={(e) => { setLang(e.target.value); setAssessment(null); }}>
          {LANGUAGES.map((l) => <option value={l.code} key={l.code}>{l.label} — {l.native}</option>)}
        </select>
      </div>
    </div>
    <div className="panel">
      <div className="actionsRow" role="group" aria-label="Study tools">
        {([["quest", "⚔ DSA Quest"], ["teachback", "🎙 Teach it back"], ["coach", "💻 Code coach"], ["document", "📄 Scan notes"]] as const).map(([key, label]) =>
          <button key={key} type="button" className={active === key ? "modeTab modeTabActive" : "modeTab"} disabled={recording || busy} onClick={() => chooseTab(key)}>{label}</button>
        )}
      </div>
      {active === "quest" && <>
        <h2 className="cardTitle">Duplicate Hunt · Hash sets</h2>
        <p className="lessonText">Can you catch the first repeated value? Walk through the algorithm and then make your move.</p>
        <div className="options" aria-label="Array">
          {numbers.map((n, i) => <span key={i} className={"option" + (i === step ? " optionCorrect" : "")}>{n}</span>)}
        </div>
        <p className="lessonText">{states[step]}</p>
        <div className="actionsRow">
          <button type="button" className="tinyBtn" disabled={step === 0} onClick={() => setStep(step - 1)}>Previous</button>
          <button type="button" className="tinyBtn" disabled={step === 3} onClick={() => setStep(step + 1)}>Next step</button>
          <span>{step + 1} of 4</span>
        </div>
        <h3 className="quizTitle">Battle: which value is detected twice first?</h3>
        <div className="options">
          {[4, 2, 7].map((n) => <button type="button" key={n} className={"option" + (choice === n ? (n === 2 ? " optionCorrect" : " optionWrong") : "")}
            onClick={() => { setChoice(n); if (n === 2) { setWon(true); try { localStorage.setItem("nerpucode-duplicate-quest-won", "true"); } catch {} } }}>{n}</button>)}
        </div>
        {choice !== null && <p role="status" className={choice === 2 ? "feedback feedbackGood" : "feedback feedbackBad"}>{choice === 2 ? "Correct. You caught the duplicate! +100 XP." : "Not quite. Look at what is already in the set at the last step."}</p>}
        <p className="progress">★ {won ? 100 : 0} XP · Duplicate Hunt {won ? "completed" : "in progress"}</p>
        <button type="button" className="primaryBtn" onClick={() => { setUseQuest(true); chooseTab("teachback"); }}>Explain your approach with voice and Prism</button>
      </>}
      {active === "teachback" && <>
        <h2 className="cardTitle">Teach it back</h2>
        {lesson && <label className="fieldLabel"><input type="checkbox" checked={useQuest} disabled={busy || recording} onChange={(e) => { setUseQuest(e.target.checked); setAssessment(null); }} /> Use the DSA quest instead of your current lesson</label>}
        <p className="followHint">Topic: {currentLesson.title}. Explain the main idea and give one example, as if teaching a friend.</p>
        <p className="followHint">Your recording goes to Sarvam Dictate for transcription only after you press Record. Review the text before sending it to Prism.</p>
        <div className="actionsRow">
          <button className="tinyBtn" type="button" disabled={busy} onClick={() => recording ? stopRecord() : void startRecord()}>{recording ? "⏹ Stop recording" : "🎙 Record 20-second explanation"}</button>
        </div>
        <label className="fieldLabel" htmlFor="teachback-answer">Your explanation</label>
        <textarea id="teachback-answer" className="textarea" rows={5} value={answer} maxLength={3000} disabled={busy || recording} onChange={(e) => { setAnswer(e.target.value); setAssessment(null); }} />
        {rawTranscript && <details><summary>Compare raw transcript and Dictate cleanup</summary><p className="lessonText">{rawTranscript}</p></details>}
        {rawUnavailable && <p className="followHint">Dictate returned the raw transcript because its finishing step was unavailable. Review the text before assessment.</p>}
        <button type="button" className="primaryBtn" disabled={!answer.trim() || busy || recording} onClick={assess}>Check understanding with Sarvam Prism</button>
        {assessment && <div className="card" role="status"><h3 className="cardTitle">{assessment.level}</h3><p className="lessonText">{assessment.transfer === true ? "Your explanation includes a concrete example." : "Try adding a specific example and explaining how each step works."}</p><p className="followHint">AI practice feedback, not an official grade.</p></div>}
      </>}
      {active === "coach" && <>
        <h2 className="cardTitle">Debugging coach · Token Factory</h2>
        <p className="followHint">Type a code snippet or error. GLM-5.3 Flash gives a hint and practice challenge without running your code. Remove passwords and secrets before submitting.</p>
        <label htmlFor="coach-code" className="fieldLabel">Your code or error</label>
        <textarea id="coach-code" className="textarea textareaCode" rows={8} maxLength={8000} value={exercise} onChange={(e) => setExercise(e.target.value)} disabled={busy} />
        <button type="button" className="primaryBtn" disabled={busy || !exercise.trim()} onClick={() => coach("code")}>Get a debugging hint</button>
        {guide && <div className="card"><p className="lessonText" style={{whiteSpace:"pre-wrap"}}>{guide}</p></div>}
      </>}
      {active === "document" && <>
        <h2 className="cardTitle">Scan handwritten notes · Document AI</h2>
        <p className="followHint">Pick one JPEG or PNG photo of your own study notes (up to 5 MB). It will be sent to Sarvam Document AI. Avoid confidential documents and review OCR text for mistakes.</p>
        <label htmlFor="document-language" className="fieldLabel">Language of the notes</label>
        <select id="document-language" className="langSelect" value={docLanguage} disabled={busy} onChange={(e) => setDocLanguage(e.target.value)}>
          {LANGUAGES.map((l) => <option value={l.code} key={l.code}>{l.label}</option>)}
        </select>
        <label htmlFor="study-file" className="fieldLabel">Choose a note photo</label>
        <input id="study-file" type="file" accept="image/jpeg,image/png" disabled={busy} onChange={(e) => setNotesFile(e.target.files?.[0] || null)} />
        <div className="actionsRow">
          <button type="button" className="primaryBtn" disabled={!notesFile || busy || !!jobToken} onClick={uploadDocument}>Read my notes</button>
          {jobToken && <button type="button" className="tinyBtn" disabled={busy} onClick={checkDocument}>Check existing job</button>}
        </div>
        {notes && <>
          <label className="fieldLabel" htmlFor="ocr-notes">Review extracted text</label>
          <textarea id="ocr-notes" className="textarea" rows={8} value={notes} maxLength={8000} disabled={busy} onChange={(e) => setNotes(e.target.value)} />
          <button type="button" className="primaryBtn" disabled={busy || !notes.trim()} onClick={() => coach("notes")}>Create practice guide with Token Factory</button>
        </>}
        {guide && <div className="card"><p className="lessonText" style={{whiteSpace:"pre-wrap"}}>{guide}</p></div>}
      </>}
      {busy && <p role="status" className="thinking">Working…</p>}
      {error && <p role="alert" className="alert">{error}</p>}
    </div>
    <footer className="footer">Built with Sarvam Dictate · Prism · Token Factory · Document AI</footer>
  </section>;
}
