"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  active: boolean;
  onLearn: (topic?: string) => void;
};

// Keep the original single-file arcade isolated from the tutor's styles,
// while it remains inside the same workspace and shares its local progress.
export default function BattleQuestFrame({ active, onLearn }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(1100);
  const onLearnRef = useRef(onLearn);
  const activeRef = useRef(active);
  onLearnRef.current = onLearn;
  activeRef.current = active;

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (!event.data || typeof event.data !== "object" || event.data.source !== "nerpucode-battlequest") return;
      if (!activeRef.current) return;
      if (event.data.type === "resize" && typeof event.data.height === "number" && Number.isFinite(event.data.height)) {
        setHeight(Math.max(400, Math.min(20000, Math.ceil(event.data.height))));
      } else if (event.data.type === "learn") {
        const topic = typeof event.data.topic === "string" ? event.data.topic.trim().slice(0, 180) : undefined;
        onLearnRef.current(topic || undefined);
      } else if (event.data.type === "scrollTop") {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  return (
    <section className="battleWorkspace" hidden={!active} aria-label="BattleQuest game">
      <iframe
        ref={frame}
        title="BattleQuest arcade"
        src="/battlequest/index.html?embed=1"
        className="battleWorkspaceFrame"
        style={{ height }}
        allow="clipboard-write"
      />
    </section>
  );
}
