export type MissionStep = { label: "Concept" | "Example" | "Try it"; text: string };
export type Mission = { concept: string; example: string; practice: string };
export const MISSION_XP = 100;

export function readMission(value: unknown): Mission | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const read = (key: string) => typeof v[key] === "string" ? v[key].trim().slice(0, 800) : "";
  const concept = read("concept"), example = read("example"), practice = read("practice");
  return concept && example && practice ? { concept, example, practice } : null;
}

export function missionSteps(mission: Mission | null | undefined, lesson: string): MissionStep[] {
  const m = readMission(mission);
  if (m) return [{ label: "Concept", text: m.concept }, { label: "Example", text: m.example }, { label: "Try it", text: m.practice }];
  // Older cached lessons may have three distinct paragraphs. Never invent missing steps.
  const parts = lesson.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  return parts.length === 3
    ? [{ label: "Concept", text: parts[0] }, { label: "Example", text: parts[1] }, { label: "Try it", text: parts[2] }]
    : [];
}

export function learningMissionId(topic: string, roadmapId?: string): string {
  return roadmapId ? "roadmap:" + roadmapId : "topic:" + topic.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[?.!]+$/, "").slice(0, 500);
}

export function readMissionProgress(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && /^(roadmap|topic):.+/.test(id) && id.length <= 510))].slice(0, 5000);
}

export function awardMission(progress: string[], id: string): string[] {
  if (!/^(roadmap|topic):.+/.test(id) || progress.includes(id) || progress.length >= 5000) return progress;
  return [...progress, id];
}
