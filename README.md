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
- **Progress.** Finished topics are saved in your browser (`localStorage`, key `nerpucode-done`). No account is needed.

---

## Sarvam AI products used

NerpuCode uses 4 Sarvam products. All calls go through server routes. The API key never reaches the browser.

| Sarvam product | Model | Route | Used for |
| --- | --- | --- | --- |
| Sarvam chat (LLM) | `sarvam-105b` | `app/api/lesson/route.ts` | Lessons, code explanations, quizzes, comics, notes |
| Saaras v4 (speech to text) | `saaras:v4` | `app/api/transcribe/route.ts` | Turns your voice recording into text |
| Bulbul v4 Flash (text to speech) | `bulbul:v4-flash` | `app/api/speak/route.ts` | Reads the answer aloud |
| Sarvam Translate | `sarvam-translate:v1` | `app/api/translate/route.ts` | Translates the answer into another language |

---

## Tech stack

- [Next.js 15](https://nextjs.org/) (App Router) and React 19
- TypeScript
- Plain CSS (`app/globals.css`)
- Static landing page (`public/landing.html`) with vanilla JavaScript
- Sarvam AI REST APIs

No database, no login backend, no extra packages.

---

## Run it locally

### 1. Get an API key

Create a key in the [Sarvam AI dashboard](https://dashboard.sarvam.ai/).

### 2. Install and set the key

```bash
git clone https://github.com/vyshnavi2409/NerpuCode.git
cd NerpuCode
npm install
```

Create a file named `.env.local` in the project root:

```bash
SARVAM_API_KEY=your_sarvam_api_key_here
```

The other settings in `.env.example` are optional. They have working defaults:

| Variable | Default | What it does |
| --- | --- | --- |
| `SARVAM_API_KEY` | (required) | Your Sarvam API key |
| `SARVAM_CHAT_MODEL` | `sarvam-105b` | Chat model for lessons |
| `SARVAM_TTS_MODEL` | `bulbul:v4-flash` | Text-to-speech model |
| `SARVAM_SPEAKER` | `simran_en_customer` | Voice used for text-to-speech |

### 3. Start the app

```bash
npm run dev
```

Open these pages:

| Page | URL | What it is |
| --- | --- | --- |
| Landing page | http://localhost:3000/ | Overview, topics, how it works |
| Tutor | http://localhost:3000/app | The voice tutor |

You can also open the tutor with a topic filled in: `http://localhost:3000/app?topic=What%20is%20an%20API%3F#learn`

---

## Project structure

```
app/
  page.tsx                 Redirects / to /landing.html
  layout.tsx               Page title and metadata
  globals.css              Styles for the tutor page
  app/page.tsx             The tutor (client component)
  api/
    lesson/route.ts        Sarvam chat: lesson, explain, comic, recap
    transcribe/route.ts    Saaras v4 speech to text
    speak/route.ts         Bulbul v4 Flash text to speech
    translate/route.ts     Sarvam Translate
public/
  landing.html             Static landing page
```

---

## How a request flows

1. You pick a language and a topic, then press the button or use the mic.
2. The mic records audio. The browser sends it to `/api/transcribe`. Saaras v4 returns the text.
3. The page sends the topic (or your code/error) to `/api/lesson`. Sarvam 105B returns a structured JSON answer.
4. The page shows the answer. You can press Listen to call `/api/speak`, or translate to call `/api/translate`.
5. When you finish a quiz, the topic is saved in `localStorage`. Handwritten notes use these saved topics.

Each server route checks the input, adds the key on the server, and returns a clear error message if Sarvam fails. This covers a missing key, empty credits, too many requests, and network errors.

---

## Notes and limits

- **Log in and Sign up are not real yet.** The buttons only link to the tutor. There is no account system.
- **Progress stays in your browser.** Clearing site data removes it.
- **The dev server needs the internet.** Sarvam API calls and the landing page background video load from the web.
- **Voice recording needs a secure context.** `localhost` works. On another device, serve the app over HTTPS and allow microphone access.

---

## Credits

- Landing page scroll effects are inspired by [aahana-surya.github.io](https://aahana-surya.github.io/) and the Velorah hero design.
- Built with [Sarvam AI](https://www.sarvam.ai/).
