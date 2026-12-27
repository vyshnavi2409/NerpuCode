export const ASSESS_LEVELS = [
  "Needs review — misses the core idea or has a major misconception.",
  "Developing — understands some key ideas but has a meaningful gap.",
  "Strong — explains the central idea accurately in their own words.",
] as const;

type Obj = Record<string, unknown>;
export function objectValue(value: unknown): Obj | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Obj : null;
}
export function assessmentFromResponse(value: unknown) {
  const answers = objectValue(objectValue(value)?.answers);
  const understanding = objectValue(answers?.understanding);
  const transfer = objectValue(answers?.transfer);
  const probs = objectValue(understanding?.probabilities);
  if (!probs) return null;
  const levels = ASSESS_LEVELS.map((_, i) => probs[String(i)]);
  if (!levels.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1)) return null;
  const numeric = levels as number[];
  const index = numeric.indexOf(Math.max(...numeric));
  const confidence = numeric[index];
  const probability = transfer?.noul;
  return {
    level: confidence < 0.55 ? "Uncertain — try one more example." : ASSESS_LEVELS[index],
    confidence,
    transfer: typeof probability === "number" && Number.isFinite(probability) && probability >= 0 && probability <= 1 ? probability >= 0.6 : null,
  };
}
export function readNotesFromDocument(value: unknown): string {
  const docs = objectValue(value)?.documents;
  if (!Array.isArray(docs)) return "";
  const blocks: string[] = [];
  for (const doc of docs) {
    const pages = objectValue(doc)?.pages;
    if (!Array.isArray(pages)) continue;
    for (const page of pages) {
      const raw = objectValue(page)?.blocks;
      if (!Array.isArray(raw)) continue;
      const sorted = raw.map(objectValue).filter((b): b is Obj => !!b).sort((a, b) => Number(a.reading_order ?? 0) - Number(b.reading_order ?? 0));
      const text = sorted.map((b) => typeof b.text === "string" ? b.text.trim() : "").filter(Boolean).join("\n");
      if (text) blocks.push(text);
    }
  }
  return blocks.join("\n\n").slice(0, 8000);
}
export function dictateResult(value: unknown) {
  const data = objectValue(value);
  if (typeof data?.text !== "string" || !data.text.trim()) return null;
  return { text: data.text.trim().slice(0, 3000), transcript: typeof data.transcript === "string" ? data.transcript.slice(0, 3000) : "", degraded: data.degraded != null };
}
