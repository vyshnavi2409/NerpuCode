# NerpuCode

**Nerpu means "learn" in Telugu.** NerpuCode is a voice tutor that teaches AI and full-stack web development in Indian languages, built with Sarvam AI.

Speak your question in your own language. You get a simple lesson, a comic, or handwritten notes. You can hear the answer back too.

Built for the **Sarvam AI Year-End Hackathon** (Dec 25–30, 2026) — Track 4: Learn a New Skill.

---

## What it does

- **Ask a topic by voice or text.** Pick from 15 starter topics, or type your own question. You can also record your voice with the mic button.
- **Lesson mode.** A short lesson in simple words, with one small real-life example. It ends with a quiz.
- **Explain code or error mode.** Paste an error or a code snippet. NerpuCode explains it in plain words and gives one small fix or tip.
- **Comic mode.** Turns a topic into a short comic with panels, captions and character lines.
- **Handwritten notes mode.** Builds a recap from the topics you finished. Download it as a handwritten-style PNG.
- **Listen.** Reads the lesson aloud with Sarvam text-to-speech.
- **Translate.** Translates the answer into another Indian language with Sarvam Translate.
- **11 languages.** Telugu, Hindi, English, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Odia and Punjabi.
- **Progress.** Finished topics, quiz feedback, streaks and missed questions are saved in your browser. No account is needed.
- **Adaptive practice.** A wrong answer prompts a simpler explanation next time and queues the question for spaced review (1, 3 and 7 days).
- **Follow-up questions.** Ask for more detail after a lesson or generate another quiz.
- **Playground.** Try HTML, CSS and JavaScript in an isolated browser preview.
- **Voice commands.** Say exact commands like "quiz me", "repeat", "translate to Hindi" or "read it in Telugu"; common Telugu and Hindi commands are recognized as well.
- **Offline recap.** A previously cached lesson, quiz state, comic and recap can be reopened when the app shell is cached. New AI requests and speech require internet.

---

## Sarvam AI products used

NerpuCode uses 4 Sarvam products: Sarvam chat (Sarvam 105B) for lessons, Saaras v4 for speech to text, Bulbul v4 Flash for text to speech, and Sarvam Translate.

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

## Architecture

```
Browser (Next.js tutor, local progress)
   ├─ /api/transcribe → Saaras v4 → topic
   ├─ /api/lesson     → Sarvam 105B → lesson/quiz/comic/recap
   ├─ /api/speak      → Bulbul v4 Flash → audio
   └─ /api/translate  → Sarvam Translate → translated lesson
```

The API key stays on the server. Requests have a 30-second abort signal, bounded lesson output, and a configurable per-process rate limit. For production, enable a platform-level rate limit as well and monitor your Sarvam usage; the local in-memory limiter alone is not a global protection across workers.

## Demo checklist

1. Ask a coding question in Telugu by voice; verify the transcript keeps technical English words.
2. Listen to the answer; stop playback during a request; translate to another language and listen.
3. Answer a quiz wrongly and verify that the next explanation adapts. Open a due review and ensure the feedback stays with that question until Next.
4. Generate a comic and save a notes PNG. Try the browser playground.
5. Test all 11 supported audio languages and check the public demo in an incognito window.

Add the verified public deployment URL, screenshot(s) and demo video here before the final hackathon submission.

---

## Credits

- Landing page scroll effects are inspired by [aahana-surya.github.io](https://aahana-surya.github.io/) and the Velorah hero design.
- Built with [Sarvam AI](https://www.sarvam.ai/).
