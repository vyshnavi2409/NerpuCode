export const LANGUAGES = [
  { code: "te-IN", label: "Telugu", native: "తెలుగు" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "en-IN", label: "English", native: "English" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
  { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "Malayalam", native: "മലയാളം" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা" },
  { code: "mr-IN", label: "Marathi", native: "मराठी" },
  { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી" },
  { code: "od-IN", label: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "pa-IN", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
] as const;

export type VoiceIntent =
  | { kind: "stop" | "repeat" | "comic" | "recap" | "quiz" }
  | { kind: "translate" | "readTranslated"; language: string }
  | { kind: "lesson"; topic: string };

export function isLanguageCode(value: unknown): value is string {
  return LANGUAGES.some((l) => l.code === value);
}

function normalize(s: string) {
  return s.normalize("NFC").toLowerCase().trim().replace(/[.!?।]+$/u, "").replace(/\s+/g, " ");
}

export function parseVoiceIntent(text: string): VoiceIntent {
  const t = normalize(text);
  const groups = {
    stop: ["stop", "pause", "quiet", "stop reading", "be quiet", "ఆపు", "ఆపండి", "रुको", "रुक जाओ", "बंद करो"],
    repeat: ["repeat", "repeat again", "again", "read aloud", "read it", "listen", "say it", "మళ్ళీ చెప్పు", "మళ్లీ చెప్పు", "మళ్ళీ చదువు", "दोबारा बोलो", "फिर से पढ़ो", "फिर से बताओ"],
    comic: ["comic", "draw a comic", "make a comic", "show comic", "కామిక్ చూపించు", "कॉमिक बनाओ"],
    recap: ["notes", "recap", "write my notes", "make notes", "show notes", "నోట్స్ ఇవ్వు", "నోట్స్ తయారు చేయి", "नोट्स बनाओ", "नोट्स दिखाओ"],
    quiz: ["quiz", "quiz me", "test me", "ask me a question", "క్విజ్ అడుగు", "నన్ను పరీక్షించు", "क्विज़ लो", "मेरा टेस्ट लो"],
  } as const;
  for (const kind of Object.keys(groups) as (keyof typeof groups)[]) {
    if ((groups[kind] as readonly string[]).includes(t)) return { kind };
  }
  for (const lang of LANGUAGES) {
    const names = [normalize(lang.label), normalize(lang.native)];
    if (lang.code === "hi-IN") names.push("हिंदी");
    for (const name of names) {
      if ([`translate to ${name}`, `translate into ${name}`, `translate it to ${name}`, `${name} లోకి అనువదించు`, `${name} में अनुवाद करो`].includes(t)) {
        return { kind: "translate", language: lang.code };
      }
      if ([`read it in ${name}`, `say it in ${name}`, `${name} లో చదువు`, `${name} में पढ़ो`].includes(t)) {
        return { kind: "readTranslated", language: lang.code };
      }
    }
  }
  return { kind: "lesson", topic: text.trim() };
}
