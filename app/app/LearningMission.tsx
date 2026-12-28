"use client";

import { useState } from "react";
import type { MissionStep } from "../lib/learning-mission";

const ICONS = ["✦", "◈", "⌘"] as const;
const COPY = ["Understand the idea", "See it in action", "Put it into practice"] as const;

export default function LearningMission({ steps, passed, earned, xp, onChallenge, speaking, onSpeak }: {
  steps: MissionStep[];
  passed: boolean;
  earned: boolean;
  xp: number;
  speaking: boolean;
  onSpeak: (text: string) => void;
  onChallenge: () => void;
}) {
  const [step, setStep] = useState(0);
  const [classic, setClassic] = useState(false);
  const current = steps[step];
  if (steps.length !== 3 || !current) return null;
  return <section className="learningMission" aria-label="Learning mission">
    <div className="missionHeader">
      <div><p className="missionEyebrow">LEARNING MISSION</p><h3>{passed ? "Mission complete!" : "Learn it. Try it. Master it."}</h3></div>
      <span className={earned ? "missionBadge missionBadgeEarned" : "missionBadge"}>{earned ? "★ 100 XP earned" : "★ Earn 100 XP"}</span>
    </div>
    <div className="missionSteps" role="group" aria-label="Mission steps">
      {steps.map((s, i) => <button key={s.label} type="button" className={i === step && !classic ? "missionStep missionStepActive" : "missionStep"} aria-pressed={i === step && !classic} onClick={() => { setStep(i); setClassic(false); }}>
        <span className="missionStepIcon" aria-hidden="true">{i === step && !classic ? ICONS[i] : i + 1}</span><span>{s.label}</span>
      </button>)}
      <button type="button" className="missionStep missionChallenge" onClick={onChallenge}><span className="missionStepIcon" aria-hidden="true">{passed ? "✓" : "★"}</span><span>Challenge</span></button>
    </div>
    {classic ? <div className="missionBody">{steps.map((s, i) => <div key={s.label}><h4>{s.label}</h4><p>{s.text}</p>{i < steps.length - 1 && <hr />}</div>)}</div> : <div className="missionBody" key={step}>
      <div className="missionIllustration" aria-hidden="true"><span>{ICONS[step]}</span></div>
      <div className="missionCopy"><p className="missionEyebrow">{current.label} · {step + 1} of 3</p><h4>{COPY[step]}</h4><p>{current.text}</p></div>
    </div>}
    <div className="missionActions">
      <button type="button" className="tinyBtn" onClick={() => setClassic(v => !v)}>{classic ? "Step by step" : "Read all steps"}</button>
      {!classic && <button type="button" className="tinyBtn" onClick={() => onSpeak(current.text)}>{speaking ? "⏹ Stop audio" : "🔊 Listen to step"}</button>}
      {!classic && step > 0 && <button type="button" className="tinyBtn" onClick={() => setStep(step - 1)}>Previous</button>}
      <button type="button" className="primaryBtn" onClick={() => classic || step === 2 ? onChallenge() : setStep(step + 1)}>{classic || step === 2 ? "Start challenge" : "Next step"}</button>
    </div>
    <p className="missionTotal" aria-live="polite">{passed ? "Nice work! " : ""}{xp} total learning XP · Answer the lesson quiz correctly to complete the mission.</p>
  </section>;
}
