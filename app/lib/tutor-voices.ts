// Bulbul v4 Flash persona IDs from Sarvam's voice catalog.
// The language_code is independent of the persona.
export const TUTORS = [
  { id: "nova", name: "Nova", emoji: "🤖", style: "Clear and precise", v4: "simran_en_customer", v3: "simran" },
  { id: "riya", name: "Riya", emoji: "🧑‍🎓", style: "Engaging and lively", v4: "aparna_en_edtech", v3: "priya" },
  { id: "guru", name: "Guru", emoji: "🦉", style: "Calm and measured", v4: "anand_hi_documentary", v3: "anand" },
  { id: "mitra", name: "Mitra", emoji: "🌟", style: "Friendly and expressive", v4: "shubh_enhi_companion", v3: "shubh" },
] as const;

export type TutorId = typeof TUTORS[number]["id"];

export function isTutorId(value: unknown): value is TutorId {
  return TUTORS.some((t) => t.id === value);
}

export function tutorSpeaker(tutorId: TutorId, model: string): string {
  const tutor = TUTORS.find((t) => t.id === tutorId) ?? TUTORS[0];
  return model === "bulbul:v3" ? tutor.v3 : tutor.v4;
}

const PREVIEW: Record<string, string> = {
  "te-IN": "నమస్కారం! ఈ రోజు మనం ఒక కొత్త విషయం నేర్చుకుందాం. సిద్ధంగా ఉన్నారా?",
  "hi-IN": "नमस्ते! आज हम कुछ नया सीखेंगे। तैयार हैं?",
  "en-IN": "Hello! Let's learn something new today. Are you ready?",
  "ta-IN": "வணக்கம்! இன்று புதிதாக ஒன்றைக் கற்றுக்கொள்வோம். தயாரா?",
  "kn-IN": "ನಮಸ್ಕಾರ! ಇಂದು ನಾವು ಹೊಸದನ್ನು ಕಲಿಯೋಣ. ಸಿದ್ಧರಿದ್ದೀರಾ?",
  "ml-IN": "നമസ്കാരം! ഇന്ന് നമുക്ക് പുതിയൊരു കാര്യം പഠിക്കാം. തയ്യാറാണോ?",
  "bn-IN": "নমস্কার! আজ আমরা নতুন কিছু শিখব। প্রস্তুত তো?",
  "mr-IN": "नमस्कार! आज आपण काहीतरी नवीन शिकूया. तयार आहात का?",
  "gu-IN": "નમસ્તે! આજે આપણે કંઈક નવું શીખીએ. તૈયાર છો?",
  "od-IN": "ନମସ୍କାର! ଆଜି ଆମେ କିଛି ନୂଆ ଶିଖିବା। ପ୍ରସ୍ତୁତ ତ?",
  "pa-IN": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਅੱਜ ਅਸੀਂ ਕੁਝ ਨਵਾਂ ਸਿੱਖਾਂਗੇ। ਤਿਆਰ ਹੋ?",
};

export function tutorPreview(languageCode: string): string {
  return PREVIEW[languageCode] ?? PREVIEW["en-IN"];
}
