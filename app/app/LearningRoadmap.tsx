"use client";

import { ROADMAPS, roadmapFor, isRoadmapTrack, type RoadmapTrack, type RoadmapProgress, type RoadmapState } from "../lib/learning-roadmap";

const STATUS: Record<RoadmapState, string> = {
  new: "Not started",
  practice: "Quiz needed",
  review: "Needs revision",
  complete: "Quiz passed",
};
const REASON: Record<RoadmapState, string> = {
  new: "This is the next unfinished topic in your learning path.",
  practice: "You've studied this topic. Take a quick quiz to check your understanding.",
  review: "Your latest answer on this topic was incorrect. Revise it before moving on.",
  complete: "You've passed this topic's quiz.",
};

export default function LearningRoadmap({ track, progress, done, onTrack, onLearn }: {
  track: RoadmapTrack;
  progress: RoadmapProgress;
  done: string[];
  onTrack: (track: RoadmapTrack) => void;
  onLearn: (prompt: string) => void;
}) {
  const plan = roadmapFor(track, progress, done);
  return (
    <section className="roadmapBox" aria-labelledby="roadmap-title">
      <div className="roadmapHead">
        <div>
          <p className="kicker">Personalized roadmap</p>
          <h2 id="roadmap-title">Your next learning step</h2>
          <p className="followHint">Your path adapts to lessons and quiz answers, in your chosen language.</p>
        </div>
        <label className="roadmapTrack">Learning path
          <select value={track} onChange={(event) => {
            if (isRoadmapTrack(event.target.value)) onTrack(event.target.value);
          }}>
            {Object.entries(ROADMAPS).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
          </select>
        </label>
      </div>
      <div className="roadmapStats">
        <span>{plan.completed} of {plan.total} topics passed</span>
        <span>{plan.accuracy === null ? "No recorded quiz attempts yet" : `${plan.accuracy}% quiz accuracy · ${plan.attempts} attempt${plan.attempts === 1 ? "" : "s"}`}</span>
      </div>
      <progress className="roadmapMeter" value={plan.completed} max={plan.total} aria-label="Roadmap progress" />
      {plan.recommended ? (
        <div className="roadmapNext">
          <div><p className="roadmapNextLabel">Recommended next</p>
            <h3>{plan.recommended.title}</h3>
            <p>{REASON[plan.recommended.state]}</p></div>
          <button className="primaryBtn" type="button" onClick={() => onLearn(plan.recommended!.prompt)}>
            {plan.recommended.state === "review" ? "Revise topic" : plan.recommended.state === "practice" ? "Practice topic" : "Start topic"}
          </button>
        </div>
      ) : (
        <div className="roadmapNext"><div><h3>Path complete! 🎉</h3><p>Choose a new learning path or revisit a topic to strengthen your memory.</p></div></div>
      )}
      <details className="roadmapDetails"><summary>View all {plan.total} topics in this path</summary><ol className="roadmapList">
        {plan.entries.map((entry, index) => (
          <li key={entry.id} className={`roadmapRow roadmap-${entry.state}`}>
            <span className="roadmapIndex" aria-hidden="true">{entry.state === "complete" ? "✓" : index + 1}</span>
            <div className="roadmapRowText"><strong>{entry.title}</strong><span>{STATUS[entry.state]}{entry.progress.attempts > 0 ? ` · ${entry.progress.correct}/${entry.progress.attempts} correct` : ""}</span></div>
            <button type="button" className="tinyBtn" onClick={() => onLearn(entry.prompt)} aria-label={`Open ${entry.title}`}>Open</button>
          </li>
        ))}
      </ol></details>
      <p className="followHint roadmapFoot">Progress is saved in this browser. Free-form topics outside these paths still appear in your regular dashboard.</p>
    </section>
  );
}
