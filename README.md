# NerpuCode

**Nerpu means "learn" in Telugu.** NerpuCode is a voice tutor that teaches AI and full-stack web development in Indian languages, built with Sarvam AI.

Speak your question in your own language. You get a simple lesson, a comic, or handwritten notes. You can hear the answer back too.

Built for the **Sarvam AI Year-End Hackathon** (Dec 25–30, 2026) — Track 4: Learn a New Skill.

---

## What it does

- **Ask a topic by voice or text.** Pick from 15 starter topics, or type your own question. You can also record your voice with the mic button.
- **Learning missions.** Sarvam 105B generates three interactive steps (concept, example, practical task) in the selected language. Read or listen step by step, then complete the quiz for 100 learning XP. XP is awarded once per topic and saved locally. The dashboard shows total mission progress. A new challenge can be requested without regenerating the lesson.
- **Explain code or error mode.** Paste an error or a code snippet. NerpuCode explains it in plain words and gives one small fix or tip.
- **Comic mode.** Turns a topic into a short comic with panels, captions and character lines.
- **Handwritten notes mode.** Builds a recap from the topics you finished. Download it as a handwritten-style PNG.
- **Listen.** Reads the lesson aloud with Sarvam text-to-speech. Nova, Riya, Guru and Mitra each use a different Bulbul voice; preview any tutor in the chosen language before starting a lesson.
- **Translate.** Translates the answer into another Indian language with Sarvam Translate.
- **11 languages.** Telugu, Hindi, English, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Odia and Punjabi.
- **Feedback.** Submit follow-up and voice ratings with optional comments. On the Netlify deployment, submissions are stored privately in Netlify Forms (project dashboard → Forms → nerpucode-feedback); no account or email is required. The host must enable form detection and deploy the static `public/__forms.html` skeleton. Local or non-Netlify hosts need equivalent form processing.
- **Optional accounts.** Email/password sign-in, registration with email verification, password reset, and Google sign-in/sign-up use Netlify Identity. Guests can still open the tutor. Progress is browser-local (not account-synchronized).
- **Progress.** Finished topics, quiz feedback, streaks and missed questions are saved in your browser. No account is needed.
- **Personalized learning roadmap.** Choose a full-stack, AI, or DSA path in Dashboard. The next recommendation prioritizes a missed quiz, then the next unfinished topic. Passed quizzes advance the path; lessons without quiz answers are marked for practice. Topic progress and quiz accuracy remain on the device.
- **Adaptive practice.** A wrong answer prompts a simpler explanation next time and queues the question for spaced review (1, 3 and 7 days).
- **Follow-up questions.** Ask for more detail after a lesson or generate another quiz.
- **Playground.** Try HTML, CSS and JavaScript in an isolated browser preview.
- **Voice commands.** Say exact commands like "quiz me", "repeat", "translate to Hindi" or "read it in Telugu"; common Telugu and Hindi commands are recognized as well.
- **Offline recap.** A previously cached lesson, quiz state, comic and recap can be reopened when the app shell is cached. New AI requests and speech require internet.

---

## Sarvam AI products used

NerpuCode's core tutor uses four Sarvam products (Sarvam 105B, Saaras v4, Bulbul v4 Flash, Sarvam Translate). The BattleQuest study tools add four more genuine integrations:

| Product | User-facing role | Route |
| --- | --- | --- |
| Sarvam 105B | Multilingual tutor, lessons, comics and quizzes | `/api/lesson` |
| Saaras v4 | Speech-to-text for questions | `/api/transcribe` |
| Bulbul v4 Flash | Read lessons and translations aloud | `/api/speak` |
| Sarvam Translate | Convert a lesson to another Indian language | `/api/translate` |
| Sarvam Dictate | Clean up the learner's spoken explanation | `/api/study-dictate` |
| Sarvam Prism | Formative assessment of conceptual understanding and examples | `/api/study-assess` |
| Token Factory (GLM-5.3 Flash) | Debugging coach and practice guides | `/api/study-coach` |
| Document AI (Sarvam Vision) | Read a single photo of handwritten/printed notes; user can review extracted text | `/api/study-document` |

### BattleQuest arcade

Play the full ByteQuest battle engine inside NerpuCode’s existing workspace at `/app#battlequest` (the old standalone URL redirects to it). The original 78-day DSA course map (390 problem links) and all five built-in battles are preserved, including imported daily packs, two-hit battles, visual dry runs, code solutions, XP, and sequential unlocks. The Full-stack and AI/GenAI campaigns each add ten complete playable levels with their own progress. Every topic can open the Sarvam-powered tutor in the same workspace without closing the game. Progress stays in local browser storage, and each level awards XP once.

### Study tools

From BattleQuest, open Study tools to explain your approach aloud using Dictate and receive formative Prism feedback. The study tools also include a code coach powered by GLM-5.3 Flash through Token Factory and a one-page note photo reader using Document AI. Read or edit extracted notes before creating a practice guide. A signed, expiring job token prevents arbitrary Document AI job lookups; the browser never receives the Sarvam API key. Only actual successful live API calls should be claimed as working integrations in the hackathon submission.

---

## Run locally

Use Node.js 22.18+ (Node 24 recommended).

```bash
git clone https://github.com/vyshnavi2409/NerpuCode.git
cd NerpuCode
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`. Set `SARVAM_API_KEY` in `.env.local` to a key from [Sarvam Indus](https://indus.sarvam.ai). Do not commit that file or pass the key to the browser.

Open `http://localhost:3000` and select Start learning. Microphone access requires localhost or HTTPS. Run `npm test` for unit tests and `npm run build` before deploying.

## Configure accounts on Netlify

In the deployed project dashboard open Identity and enable it. Registration should be Open; keep email confirmation enabled. Under Registration → External providers, add Google (Netlify-managed credentials or your own OAuth credentials entered securely in the dashboard). No provider secret is committed. The landing page forwards Identity callback fragments to `/account`; the SDK completes sign-in, verification, invitations and password recovery there. The UI only enables Google when the deployed service reports it is configured. Account pages must be tested on an HTTPS deploy. If Identity is not enabled, the account page explains that and leaves guest access available.

## Architecture

```
Browser (Next.js tutor, local progress)
   ├─ /api/transcribe → Saaras v4 → topic
   ├─ /api/lesson     → Sarvam 105B → lesson/quiz/comic/recap
   ├─ /api/speak      → Bulbul v4 Flash → audio
   ├─ /api/translate  → Sarvam Translate → translated lesson
   ├─ /api/study-dictate → Dictate → teach-back text
   ├─ /api/study-assess  → Prism → formative feedback
   ├─ /api/study-coach   → Token Factory → code hints / study guide
   └─ /api/study-document → Document AI → editable OCR notes
```

The API key stays on the server. Requests have a 30-second abort signal, bounded lesson output, and a configurable per-process rate limit. For production, enable a platform-level rate limit as well and monitor your Sarvam usage; the local in-memory limiter alone is not a global protection across workers.

## Demo checklist

1. Ask a coding question in Telugu by voice; verify the transcript keeps technical English words.
2. Listen to the answer; stop playback during a request; translate to another language and listen.
3. Answer a quiz wrongly and verify that the next explanation adapts. Open a due review and ensure the feedback stays with that question until Next.
4. Open Dashboard, choose a roadmap path, start a topic, answer its quiz, and confirm that the next recommendation adapts. Generate a comic and save a notes PNG. Try the browser playground.
5. Test all 11 supported audio languages and check the public demo in an incognito window.

**Live demo:** [Open NerpuCode](https://marvelous-croissant-e81e14.netlify.app) (guest access; no test account required).

**Hackathon walkthrough (2:05):** [Watch the demo video](https://drive.google.com/file/d/1hGL2EH0n3WnkcedJzEEi-EN_Fx1hAEZs/view?usp=drivesdk). It shows actual working Telugu lessons, quiz feedback and XP, translation, personalized roadmap advancement, BattleQuest, and Sarvam study tools.

---

## Credits

- Landing page scroll effects are inspired by [aahana-surya.github.io](https://aahana-surya.github.io/) and the Velorah hero design.
- Built with [Sarvam AI](https://www.sarvam.ai/).
