import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVoiceIntent, isLanguageCode } from "../app/lib/voice-intent.ts";
import { rescheduleReview } from "../app/lib/review-state.ts";
import { guardApiRequest } from "../app/lib/api-guard.ts";

test("a question with a language or a keyword is a lesson, not a command", () => {
  for (const topic of ["Explain REST API in Telugu", "What is a listen event?", "How do I build a quiz?", "What is a comic component?", "How do I stop a server?"]) {
    assert.deepEqual(parseVoiceIntent(topic), { kind: "lesson", topic });
  }
});
test("explicit commands work with punctuation and in Telugu/Hindi", () => {
  assert.deepEqual(parseVoiceIntent("Translate to Hindi."), { kind: "translate", language: "hi-IN" });
  assert.deepEqual(parseVoiceIntent("read it in Telugu"), { kind: "readTranslated", language: "te-IN" });
  assert.deepEqual(parseVoiceIntent("మళ్లీ చెప్పు"), { kind: "repeat" });
  assert.deepEqual(parseVoiceIntent("क्विज़ लो"), { kind: "quiz" });
  assert.deepEqual(parseVoiceIntent("stop!"), { kind: "stop" });
  assert.equal(isLanguageCode("od-IN"), true);
  assert.equal(isLanguageCode("or-IN"), false);
});
test("review scheduling updates only the answered question", () => {
  const a = { id: "a", due: "2026-12-27", stage: 0, answerIndex: 1 };
  const b = { id: "b", due: "2026-12-27", stage: 0, answerIndex: 2 };
  const next = rescheduleReview([a,b], a, 1, (n) => String(n));
  assert.deepEqual(next, [{ ...a, due: "3", stage: 1 }, b]);
  assert.deepEqual(rescheduleReview([a,b], a, 2, String), [{ ...a, due: "1", stage: 0 }, b]);
  assert.deepEqual(rescheduleReview([{...a, stage: 2}, b], {...a, stage: 2}, 1, String), [b]);
});
test("per-instance cap blocks further requests and oversized bodies", () => {
  process.env.SARVAM_REQUESTS_PER_MINUTE = "2";
  delete globalThis.__nerpuApiRateWindow;
  const req = new Request("https://example.test/api/lesson", { method: "POST" });
  assert.equal(guardApiRequest(req), null);
  assert.equal(guardApiRequest(req), null);
  assert.equal(guardApiRequest(req).status, 429);
  assert.equal(guardApiRequest(new Request("https://example.test/api/lesson", { method: "POST", headers: { "content-length": "32769" } })).status, 413);
  delete process.env.SARVAM_REQUESTS_PER_MINUTE;
  delete globalThis.__nerpuApiRateWindow;
});
