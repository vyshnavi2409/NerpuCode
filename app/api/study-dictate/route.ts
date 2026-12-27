import { isLanguageCode } from "../../lib/voice-intent";
import { dictateResult } from "../../lib/study-products";
import { sarvamJson, studyAccess, StudyError, studyFailure } from "../../lib/study-server";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const { key, blocked } = studyAccess(req, 10_000_000 + 65536);
    if (blocked) return blocked;
    const input = await req.formData();
    const audio = input.get("audio");
    if (!(audio instanceof Blob) || audio.size < 1 || audio.size > 10_000_000) throw new StudyError("Choose a short audio recording under 10 MB.");
    const form = new FormData();
    form.append("file", audio, audio instanceof File ? audio.name : "teachback.webm");
    const language = input.get("languageCode");
    form.append("language_code", isLanguageCode(language) ? (language === "od-IN" ? "or-IN" : language) : "auto");
    form.append("mode", "codemix");
    const result = await sarvamJson(req, key, "/v2/dictate", { body: form });
    const text = dictateResult(result);
    if (!text) throw new StudyError("No speech was detected. Try speaking again.", 422);
    return Response.json({ ...text, product: "Sarvam Dictate" });
  } catch (error) { return studyFailure(error); }
}
