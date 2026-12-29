// Keep field names in sync with public/__forms.html (Netlify deploy detection).
export const UNDERSTANDING_RATINGS = ["Yes", "Mostly", "No", "Not tried"] as const;
export const VOICE_RATINGS = ["Yes", "Okay", "No", "Not tried"] as const;

type FeedbackInput = { understood: string; voice: string; comments: string; language: string; tutor: string; honeypot?: string };

export function feedbackPayload(input: FeedbackInput): URLSearchParams {
  if (!UNDERSTANDING_RATINGS.some(r => r === input.understood) ||
      !VOICE_RATINGS.some(r => r === input.voice)) {
    throw new Error("Please answer both questions before submitting.");
  }
  if (input.comments.trim().length > 1500) throw new Error("Please keep additional feedback under 1,500 characters.");
  return new URLSearchParams({
    "form-name": "nerpucode-feedback",
    "bot-field": input.honeypot ?? "",
    understood: input.understood,
    voice: input.voice,
    comments: input.comments.trim(),
    language: input.language,
    tutor: input.tutor,
  });
}

export async function submitFeedback(input: FeedbackInput, request: typeof fetch = fetch): Promise<void> {
  const body = feedbackPayload(input);
  const response = await request("/__forms.html", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!response.ok) throw new Error("Feedback could not be saved. Please try again.");
}
