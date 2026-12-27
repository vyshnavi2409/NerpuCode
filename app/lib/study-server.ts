import { guardApiRequest, timedSignal } from "./api-guard";
import { objectValue } from "./study-products";

export class StudyError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function studyAccess(req: Request, maxBytes?: number) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new StudyError("Server is not configured with a Sarvam API key.", 503);
  const blocked = guardApiRequest(req, maxBytes);
  if (blocked) return { key, blocked };
  return { key, blocked: null };
}
export async function sarvamJson(req: Request, key: string, path: string, options: { method?: "GET" | "POST"; body?: FormData | Record<string, unknown> } = {}) {
  const headers: Record<string, string> = { "api-subscription-key": key };
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) body = options.body;
  else if (options.body) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  try {
    const res = await fetch("https://api.sarvam.ai" + path, { method: options.method || "POST", headers, body, signal: timedSignal(req), redirect: "error", cache: "no-store" });
    if (!res.ok) {
      if (res.status === 402) throw new StudyError("Sarvam credits are exhausted.", 402);
      if (res.status === 429) throw new StudyError("Sarvam is busy; wait a little and retry.", 429);
      throw new StudyError("Sarvam could not complete this request (status " + res.status + ").", 502);
    }
    const data = objectValue(await res.json());
    if (!data) throw new StudyError("Sarvam returned an unexpected response.", 502);
    return data;
  } catch (err) {
    if (err instanceof StudyError) throw err;
    throw new StudyError("Sarvam did not respond. Try again in a moment.", 504);
  }
}
export async function jsonBody(req: Request) {
  let data: unknown;
  try { data = await req.json(); } catch { throw new StudyError("Invalid JSON."); }
  const object = objectValue(data);
  if (!object) throw new StudyError("Request must be an object.");
  return object;
}
export function field(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function studyFailure(error: unknown) {
  return Response.json({ error: error instanceof StudyError ? error.message : "The study tool could not complete your request." }, { status: error instanceof StudyError ? error.status : 500 });
}
