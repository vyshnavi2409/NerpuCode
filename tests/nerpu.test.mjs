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

import { roadmapTopicId, roadmapFor, recordRoadmapEvent, readRoadmapProgress, isRoadmapTrack } from "../app/lib/learning-roadmap.ts";
test("roadmap starts at foundations, marks practice, then advances after a correct quiz", () => {
  let progress = {};
  assert.equal(roadmapFor("web", progress).recommended.id, "web-html");
  progress = recordRoadmapEvent(progress, roadmapTopicId("What is HTML?"), "studied");
  assert.equal(roadmapFor("web", progress).recommended.state, "practice");
  progress = recordRoadmapEvent(progress, "web-html", "correct");
  const plan = roadmapFor("web", progress);
  assert.equal(plan.completed, 1);
  assert.equal(plan.recommended.id, "web-css");
  assert.equal(plan.accuracy, 100);
});
test("roadmap prioritizes a missed quiz, then moves forward after a successful review", () => {
  let p = recordRoadmapEvent({}, "dsa-array", "wrong");
  assert.equal(roadmapFor("dsa", p).recommended.id, "dsa-array");
  assert.equal(roadmapFor("dsa", p).recommended.state, "review");
  p = recordRoadmapEvent(p, "dsa-array", "correct");
  assert.equal(roadmapFor("dsa", p).recommended.id, "dsa-complexity");
  assert.equal(roadmapFor("dsa", p).accuracy, 50);
  assert.equal(roadmapFor("web", p).attempts, 0);
});
test("roadmap respects legacy completions, uses stable topic IDs and rejects corrupt storage", () => {
  assert.equal(roadmapTopicId(" WHAT IS HTML? "), "web-html");
  assert.equal(roadmapTopicId("How do HTML and React compare?"), undefined);
  assert.equal(roadmapFor("web", {}, ["HTML"]).recommended.id, "web-css");
  assert.deepEqual(readRoadmapProgress({ "web-html": { studied: true, attempts: 2, correct: 3, last: true } }), {});
  assert.deepEqual(readRoadmapProgress({ "web-html": { studied: true, attempts: 1, correct: 1, last: true }, fake: {} }), { "web-html": { studied: true, attempts: 1, correct: 1, last: true } });
  assert.equal(isRoadmapTrack("dsa"), true);
  assert.equal(isRoadmapTrack("fake"), false);
});
test("wrong quiz after a previous pass requires revision", () => {
  const p = recordRoadmapEvent(recordRoadmapEvent({}, "ai-basics", "correct"), "ai-basics", "wrong");
  assert.equal(roadmapFor("ai", p).completed, 0);
  assert.equal(roadmapFor("ai", p).recommended.state, "review");
  assert.equal(roadmapFor("ai", p).accuracy, 50);
});

import { TUTORS, isTutorId, tutorSpeaker, tutorPreview } from "../app/lib/tutor-voices.ts";
import { LANGUAGES } from "../app/lib/voice-intent.ts";
test("each tutor has its own allowlisted voice for both Bulbul models", () => {
  for (const model of ["bulbul:v4-flash", "bulbul:v3"]) {
    assert.equal(new Set(TUTORS.map(t => tutorSpeaker(t.id, model))).size, 4);
  }
  assert.equal(tutorSpeaker("riya", "bulbul:v4-flash"), "aparna_en_edtech");
  assert.equal(isTutorId("nova"), true);
  assert.equal(isTutorId("unknown"), false);
  assert.equal(isTutorId("__proto__"), false);
  assert.equal(isTutorId(null), false);
});
test("voice previews cover every supported language", () => {
  const previews = LANGUAGES.map(l => tutorPreview(l.code));
  assert.equal(new Set(previews).size, LANGUAGES.length);
  assert.match(tutorPreview("te-IN"), /[\u0c00-\u0c7f]/u);
});

import { readFileSync } from "node:fs";
import vm from "node:vm";
test("BattleQuest preserves the original DSA map and includes complete web and AI campaigns", () => {
  const ctx = vm.createContext({});
  for (const file of ["dsa.js", "campaigns.js"]) {
    vm.runInContext(readFileSync(new URL("../public/battlequest/" + file, import.meta.url), "utf8"), ctx);
  }
  const { path, initial, campaigns } = JSON.parse(vm.runInContext("JSON.stringify({path: DSA_PATH, initial: DSA_INITIAL, campaigns: CAMPAIGNS})", ctx));
  assert.equal(path.length, 390);
  assert.equal(initial.length, 5);
  for (const key of ["web", "ai"]) {
    assert.equal(campaigns[key].levels.length, 10);
    for (const level of campaigns[key].levels) {
      assert.equal(level.entry.length, 7);
      assert.ok(level.entry[5].length >= 3);
      assert.equal(level.entry[6].length, 2);
      for (let i = 0; i < 2; i++) {
        const [, answer,, reason] = level.entry[6][i];
        assert.equal(level.choices[i][0].filter(x => x === answer).length, 1);
        assert.equal(level.choices[i][1].filter(x => x === reason).length, 1);
      }
    }
  }
  const page = readFileSync(new URL("../public/battlequest/index.html", import.meta.url), "utf8");
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.equal(scripts.length, 2);
  for (const script of scripts) assert.doesNotThrow(() => new vm.Script(script));
  assert.match(page, /tellWorkspace\("learn",/);
  assert.match(page, /window.location.replace\("\/app#battlequest"\)/);
});

import { readMission, missionSteps, learningMissionId, awardMission, readMissionProgress, MISSION_XP } from "../app/lib/learning-mission.ts";
test("learning missions validate three real steps and retain older lessons", () => {
  const value = { concept: "API is an interface.", example: "A restaurant menu.", practice: "Call a GET endpoint." };
  assert.deepEqual(readMission(value), value);
  assert.deepEqual(missionSteps(value, "").map(s => s.label), ["Concept", "Example", "Try it"]);
  assert.equal(readMission({ concept: "x", example: "y" }), null);
  assert.equal(missionSteps(null, "One paragraph.").length, 0);
  assert.equal(missionSteps(null, "Concept\n\nExample\n\nPractice").length, 3);
});
test("learning XP is earned once per canonical mission id and stored safely", () => {
  const a = learningMissionId("  What is HTML?  ");
  assert.equal(a, learningMissionId("what is html"));
  assert.equal(learningMissionId("translated label", "web:html"), learningMissionId("HTML", "web:html"));
  let progress = awardMission([], a);
  assert.equal(progress.length * MISSION_XP, 100);
  assert.deepEqual(awardMission(progress, a), progress);
  assert.deepEqual(readMissionProgress([a, a, 123, "invalid", null]), [a]);
});

import { fetchLesson } from "../app/lib/lesson-fetch.ts";
test("lesson request retries one dropped connection or gateway error", async () => {
  for (const failure of [new TypeError("Failed to fetch"), new Response("Gateway unavailable", {status:503})]) {
    let calls = 0;
    const result = await fetchLesson("/api/lesson", {method:"POST"}, async () => {
      if (++calls === 1) {
        if (failure instanceof Error) throw failure;
        return failure;
      }
      return Response.json({lesson:"Learned"});
    }, async () => {});
    assert.equal(calls, 2);
    assert.deepEqual(await result.json(), {lesson:"Learned"});
  }
});
test("lesson request respects cancellation and never retries structured provider errors", async () => {
  let calls = 0;
  const response = await fetchLesson("/api/lesson", {}, async () => {
    calls++;
    return Response.json({error:"Credits are empty"}, {status:502});
  }, async () => {});
  assert.equal(response.status, 502);
  assert.equal(calls, 1);
  const controller = new AbortController();
  await assert.rejects(fetchLesson("/api/lesson", {signal:controller.signal}, async () => {
    calls++;
    throw new TypeError("Failed to fetch");
  }, async () => controller.abort()), {name:"AbortError"});
  assert.equal(calls, 2);
});
test("lesson request reports a clear message after the second network failure", async () => {
  let calls = 0;
  await assert.rejects(fetchLesson("/api/lesson", {}, async () => {
    calls++;
    throw new TypeError("Failed to fetch");
  }, async () => {}), /Could not connect to the tutor/);
  assert.equal(calls, 2);
});

import { feedbackPayload, submitFeedback } from "../app/lib/feedback-form.ts";
test("feedback sends exactly the registered fields, supports not tried, and rejects incomplete ratings", async () => {
  const input = { understood: "Mostly", voice: "Not tried", comments:" Useful! ", language:"Telugu", tutor:"Nova" };
  assert.deepEqual(Object.fromEntries(feedbackPayload(input)), {
    "form-name":"nerpucode-feedback","bot-field":"",understood:"Mostly",voice:"Not tried",comments:"Useful!",language:"Telugu",tutor:"Nova"
  });
  assert.throws(() => feedbackPayload({...input, voice:""}), /answer both/);
  assert.throws(() => feedbackPayload({...input, comments:"a".repeat(1501)}), /1,500/);
  let count = 0;
  await submitFeedback(input, async (url, init) => {
    count++;
    assert.equal(url, "/__forms.html");
    assert.equal(init.method, "POST");
    assert.equal(init.headers["Content-Type"], "application/x-www-form-urlencoded");
    assert.equal(new URLSearchParams(init.body).get("form-name"), "nerpucode-feedback");
    return new Response("OK");
  });
  assert.equal(count, 1);
  await assert.rejects(submitFeedback(input, async () => new Response("Failed", {status:500})), /could not be saved/);
});

import { isIdentityCallback, validateAccountPassword } from "../app/lib/account-flow.ts";
test("identity callbacks preserve normal navigation and validate new passwords", () => {
  for (const hash of ["#access_token=x&refresh_token=y", "#confirmation_token=x", "#recovery_token=x", "#invite_token=x", "#email_change_token=x", "#error=access_denied"]) assert.equal(isIdentityCallback(hash), true);
  for (const hash of ["#learn","#topics","#battlequest",""]) assert.equal(isIdentityCallback(hash),false);
  assert.match(validateAccountPassword("short","short"),/8 characters/);
  assert.match(validateAccountPassword("longpass","wrongpass"),/match/);
  assert.equal(validateAccountPassword("longpass","longpass"),null);
});
