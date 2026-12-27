/** Reject duplicate multiple-choice options, even if casing or spacing differs. */
export function hasDistinctQuizOptions(options: unknown): options is string[] {
  if (!Array.isArray(options) || options.length !== 4) return false;
  if (options.some(o => typeof o !== "string" || !o.trim())) return false;
  return new Set(options.map(o => o.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " "))).size === 4;
}
