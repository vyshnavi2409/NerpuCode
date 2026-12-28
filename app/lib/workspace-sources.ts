export type WorkspaceSource = { id: string; title: string; text: string };
export const SOURCE_LIMIT = 5000;
export const MAX_SOURCES = 12;

export function validSources(value: unknown): WorkspaceSource[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap(item => {
    if (!item || typeof item.id !== "string" || typeof item.title !== "string" || typeof item.text !== "string") return [];
    const title = item.title.trim().slice(0, 100);
    const text = item.text.trim().slice(0, SOURCE_LIMIT);
    if (!title || !text || !item.id || seen.has(item.id)) return [];
    seen.add(item.id);
    return [{ id: item.id.slice(0, 100), title, text }];
  }).slice(0, MAX_SOURCES);
}
export function sourceText(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, SOURCE_LIMIT) : "";
}
