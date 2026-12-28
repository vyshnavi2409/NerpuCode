export type RoadmapTrack = "web" | "ai" | "dsa";
export type RoadmapTopic = { id: string; title: string; prompt: string; aliases?: readonly string[] };
export const ROADMAPS: Record<RoadmapTrack, { label: string; topics: readonly RoadmapTopic[] }> = {
  web: { label: "Full-stack development", topics: [
    { id: "web-html", title: "HTML foundations", prompt: "What is HTML?", aliases: ["HTML", "HTML basics"] },
    { id: "web-css", title: "CSS and layouts", prompt: "What is CSS?", aliases: ["CSS", "CSS basics"] },
    { id: "web-js", title: "JavaScript fundamentals", prompt: "What is JavaScript?", aliases: ["JavaScript", "JavaScript basics"] },
    { id: "web-http", title: "HTTP and APIs", prompt: "What is HTTP?", aliases: ["HTTP", "What is an API?", "REST API", "HTTP and APIs"] },
    { id: "web-react", title: "React state and components", prompt: "How does React state work?", aliases: ["React state", "React components"] },
    { id: "web-node", title: "Node.js and backend", prompt: "What is Node.js?", aliases: ["Node.js", "Node"] },
    { id: "web-db", title: "Databases and SQL", prompt: "What is a database?", aliases: ["Databases", "SQL", "Database"] },
    { id: "web-project", title: "Build a first full-stack project", prompt: "How do I start my first web project?", aliases: ["Full-stack project", "What is full-stack development?"] },
  ] },
  ai: { label: "AI and GenAI", topics: [
    { id: "ai-basics", title: "AI fundamentals", prompt: "What is AI?", aliases: ["AI", "Artificial intelligence"] },
    { id: "ai-ml", title: "Machine learning basics", prompt: "Explain machine learning fundamentals", aliases: ["Machine learning", "What is machine learning?"] },
    { id: "ai-llm", title: "Large language models", prompt: "What is an LLM?", aliases: ["LLM", "LLMs", "Large language models"] },
    { id: "ai-prompt", title: "Prompt engineering", prompt: "How does prompting work?", aliases: ["Prompt engineering", "Prompting"] },
    { id: "ai-rag", title: "Embeddings and RAG", prompt: "Explain embeddings and retrieval-augmented generation", aliases: ["RAG", "Embeddings", "What is RAG?"] },
    { id: "ai-agents", title: "AI agents and tools", prompt: "Explain AI agents and tool calling", aliases: ["AI agents", "Agentic AI"] },
  ] },
  dsa: { label: "Data structures & algorithms", topics: [
    { id: "dsa-complexity", title: "Time and space complexity", prompt: "Explain Big O time and space complexity", aliases: ["Big O", "Time complexity"] },
    { id: "dsa-array", title: "Arrays and indexing", prompt: "Arrays in Java", aliases: ["Arrays", "Array", "What is an array?"] },
    { id: "dsa-hash", title: "Hash maps and sets", prompt: "Explain hash maps and hash sets", aliases: ["Hash maps", "Hash sets", "Hashing"] },
    { id: "dsa-pointers", title: "Two pointers", prompt: "Explain the two pointers technique", aliases: ["Two pointers"] },
    { id: "dsa-binary", title: "Binary search", prompt: "Explain binary search", aliases: ["Binary search"] },
    { id: "dsa-stack", title: "Stacks and queues", prompt: "Explain stacks and queues", aliases: ["Stacks and queues", "Stack", "Queue"] },
    { id: "dsa-graph", title: "Graphs and traversal", prompt: "Explain graph traversal with BFS and DFS", aliases: ["Graphs", "BFS", "DFS"] },
    { id: "dsa-dp", title: "Dynamic programming", prompt: "Explain dynamic programming with an example", aliases: ["DP", "Dynamic programming"] },
  ] },
};

export type TopicProgress = { studied: boolean; attempts: number; correct: number; last: boolean | null };
export type RoadmapProgress = Record<string, TopicProgress>;
export type RoadmapState = "new" | "practice" | "review" | "complete";
const ALL_TOPICS = Object.values(ROADMAPS).flatMap((track) => track.topics);
const IDS = new Set(ALL_TOPICS.map((topic) => topic.id));
const empty = (): TopicProgress => ({ studied: false, attempts: 0, correct: 0, last: null });
const normalize = (s: string) => s.trim().toLowerCase().replace(/[?!.,]+$/g, "").replace(/\s+/g, " ");

export function isRoadmapTrack(value: unknown): value is RoadmapTrack {
  return value === "web" || value === "ai" || value === "dsa";
}
export function roadmapTopicId(value: string): string | undefined {
  const key = normalize(value);
  return ALL_TOPICS.find((topic) => [topic.title, topic.prompt, ...(topic.aliases ?? [])].some((alias) => normalize(alias) === key))?.id;
}
export function readRoadmapProgress(value: unknown): RoadmapProgress {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: RoadmapProgress = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!IDS.has(id) || !raw || typeof raw !== "object") continue;
    const p = raw as Partial<TopicProgress>;
    if (typeof p.studied !== "boolean" || typeof p.attempts !== "number" || typeof p.correct !== "number" ||
        !Number.isSafeInteger(p.attempts) || !Number.isSafeInteger(p.correct) || p.attempts < 0 ||
        p.correct < 0 || p.correct > p.attempts || !(p.last === null || typeof p.last === "boolean") ||
        (p.attempts === 0) !== (p.last === null) || (p.last === true && p.correct === 0) ||
        (p.last === false && p.correct === p.attempts)) continue;
    out[id] = { studied: p.studied || p.attempts > 0, attempts: p.attempts, correct: p.correct, last: p.last };
  }
  return out;
}
export function recordRoadmapEvent(progress: RoadmapProgress, id: string | undefined, event: "studied" | "correct" | "wrong"): RoadmapProgress {
  if (!id || !IDS.has(id)) return progress;
  const current = progress[id] ?? empty();
  if (event === "studied") {
    if (current.studied) return progress;
    return { ...progress, [id]: { ...current, studied: true } };
  }
  return { ...progress, [id]: {
    studied: true, attempts: current.attempts + 1, correct: current.correct + (event === "correct" ? 1 : 0), last: event === "correct",
  } };
}
export function roadmapFor(track: RoadmapTrack, progress: RoadmapProgress, legacyDone: readonly string[] = []) {
  const legacy = new Set(legacyDone.map(roadmapTopicId).filter(Boolean));
  const entries = ROADMAPS[track].topics.map((topic) => {
    const p = progress[topic.id] ?? empty();
    const state: RoadmapState = p.last === false ? "review" : p.last === true ? "complete"
      : legacy.has(topic.id) ? "complete" : p.studied ? "practice" : "new";
    return { ...topic, progress: p, state };
  });
  // A missed answer takes priority over new content; otherwise follow the ordered path.
  const recommended = entries.find((e) => e.state === "review") ?? entries.find((e) => e.state !== "complete") ?? null;
  const completed = entries.filter((e) => e.state === "complete").length;
  const attempts = entries.reduce((sum, e) => sum + e.progress.attempts, 0);
  const correct = entries.reduce((sum, e) => sum + e.progress.correct, 0);
  return { entries, recommended, completed, total: entries.length, attempts, accuracy: attempts ? Math.round(correct / attempts * 100) : null };
}
