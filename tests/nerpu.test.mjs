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

import { assessmentFromResponse, readNotesFromDocument, dictateResult } from "../app/lib/study-products.ts";
import { signJob, verifyJob } from "../app/lib/document-token.ts";

test("Prism feedback is validated and uncertainty is explicit", () => {
  const got = assessmentFromResponse({ answers: { understanding: { probabilities: { "0": 0.1, "1": 0.2, "2": 0.7 } }, transfer: { noul: 0.8 } } });
  assert.match(got.level, /^Strong/);
  assert.equal(got.transfer, true);
  const uncertain = assessmentFromResponse({ answers: { understanding: { probabilities: { "0": 0.33, "1": 0.35, "2": 0.32 } }} });
  assert.match(uncertain.level, /^Uncertain/);
  assert.equal(assessmentFromResponse({answers:{understanding:{probabilities:{"0": "bad"}}}}), null);
});

test("Dictate raw and cleaned text stay distinct, and degraded mode is visible", () => {
  assert.deepEqual(dictateResult({text: "I use a set.", transcript: "Um I use a set.", degraded: null}), {text: "I use a set.", transcript: "Um I use a set.", degraded: false});
  assert.equal(dictateResult({text: "raw", degraded: "timeout"}).degraded, true);
  assert.equal(dictateResult({text: ""}), null);
});

test("Document AI extracts text in reading order, not arbitrary fields", () => {
  assert.equal(readNotesFromDocument({documents:[{pages:[{blocks:[{reading_order:2,text:"Second"},{reading_order:1,text:"First"}]}]}]}), "First\nSecond");
  assert.equal(readNotesFromDocument({job_id:"ignored"}), "");
  assert.equal(readNotesFromDocument({documents:[{pages:[{blocks:[{text:"x".repeat(10000)}]}]}]}).length, 8000);
});

test("document job token rejects modification, wrong key and expiry", () => {
  const token = signJob("job-12345678", "test-key", 1000);
  assert.equal(verifyJob(token, "test-key", 1001), "job-12345678");
  assert.equal(verifyJob(token.replace("job-12345678", "job-abcdefgh"), "test-key", 1001), null);
  assert.equal(verifyJob(token, "wrong-key", 1001), null);
  assert.equal(verifyJob(token, "test-key", 1000 + 900000), null);
});

import { hasDistinctQuizOptions } from "../app/lib/quiz-options.ts";
test("quiz options must be distinct, nonempty strings", () => {
  assert.equal(hasDistinctQuizOptions(["Frontend", "Backend", "Database", "Browser"]), true);
  assert.equal(hasDistinctQuizOptions(["Front end", " front   END ", "Database", "Browser"]), false);
  assert.equal(hasDistinctQuizOptions(["A", "B", "C", ""]), false);
  assert.equal(hasDistinctQuizOptions(["A", "B", "C", 4]), false);
  assert.equal(hasDistinctQuizOptions(["అవును", "కాదు", "అవును", "తెలియదు"]), false);
});

import { validSources, sourceText, MAX_SOURCES, SOURCE_LIMIT } from "../app/lib/workspace-sources.ts";
test("workspace sources validate shape, deduplicate and cap untrusted text", () => {
  const source = {id:"one",title:"  Arrays ",text:"a".repeat(SOURCE_LIMIT+10)};
  const result = validSources([source,source,{id:"bad",title:"",text:"valid"},null]);
  assert.equal(result.length,1);
  assert.equal(result[0].title,"Arrays");
  assert.equal(result[0].text.length,SOURCE_LIMIT);
  assert.equal(validSources(Array.from({length:20},(_,i)=>({id:String(i),title:"T",text:"S"}))).length,MAX_SOURCES);
  assert.equal(sourceText(null),"");
  assert.equal(sourceText("  Telugu study notes  "),"Telugu study notes");
});
