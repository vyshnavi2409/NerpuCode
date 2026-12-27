import { signJob, verifyJob } from "../../lib/document-token";
import { readNotesFromDocument } from "../../lib/study-products";
import { isLanguageCode } from "../../lib/voice-intent";
import { jsonBody, sarvamJson, studyAccess, StudyError, studyFailure } from "../../lib/study-server";
export const runtime = "nodejs";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export async function POST(req: Request) {
  try {
    const { key, blocked } = studyAccess(req, MAX_IMAGE_BYTES + 65536);
    if (blocked) return blocked;
    if (req.headers.get("content-type")?.includes("application/json")) {
      const input = await jsonBody(req);
      const id = typeof input.token === "string" ? verifyJob(input.token, key) : null;
      if (!id) throw new StudyError("Invalid or expired document job.", 403);
      const root = "/doc-ai/v1/job/" + encodeURIComponent(id);
      const status = await sarvamJson(req, key, root + "/status", { method: "GET" });
      if (status.status === "failed" || status.status === "rejected") throw new StudyError("Document AI could not read that image. Try a clearer photo.", 422);
      if (status.status !== "completed" && status.status !== "partially_completed") return Response.json({ status: "processing" });
      const result = await sarvamJson(req, key, root + "/results", { method: "GET" });
      const text = readNotesFromDocument(result);
      if (!text) throw new StudyError("No readable notes were returned.", 422);
      return Response.json({ status: "completed", text, partial: status.status === "partially_completed", product: "Sarvam Document AI" });
    }
    const input = await req.formData();
    const file = input.get("file");
    if (!(file instanceof File) || file.size < 1 || file.size > MAX_IMAGE_BYTES || !["image/png", "image/jpeg"].includes(file.type)) throw new StudyError("Upload one JPEG or PNG photograph of your notes (up to 5 MB).");
    // Only one photo per job to bound OCR cost. Check file signatures as well as MIME.
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v);
    const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!(file.type === "image/png" ? png : jpg)) throw new StudyError("That file is not a valid PNG or JPEG.");
    const form = new FormData();
    form.append("file", file, file.type === "image/png" ? "notes.png" : "notes.jpg");
    form.append("output_format", "json");
    form.append("content_type", "mixed");
    const lang = input.get("languageCode");
    form.append("language", isLanguageCode(lang) ? lang : "indic");
    const created = await sarvamJson(req, key, "/doc-ai/v1/job/parse", { body: form });
    if (typeof created.job_id !== "string") throw new StudyError("Document AI did not return a job ID.", 502);
    return Response.json({ token: signJob(created.job_id, key), status: "processing", product: "Sarvam Document AI" });
  } catch (error) { return studyFailure(error); }
}
