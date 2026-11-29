import { z } from "zod";

export const voiceConfig = {
  model: "saaras:v4",
  language: "unknown",
  mode: "codemix",
  maxSeconds: 28,
  maxBytes: 2000000,
} as const;
export const audioSchema = z
  .object({
    audio: z
      .string()
      .min(4)
      .max(Math.ceil(voiceConfig.maxBytes / 3) * 4)
      .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
    mime: z.enum(["audio/webm", "audio/ogg", "audio/mp4"]),
  })
  .strict();
export type VoiceInput = z.infer<typeof audioSchema>;
export function audioForm(data: VoiceInput) {
  const bytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > voiceConfig.maxBytes)
    throw new Error("Please record a shorter voice message.");
  const extension = data.mime === "audio/mp4" ? "m4a" : data.mime === "audio/ogg" ? "ogg" : "webm";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: data.mime }), `recording.${extension}`);
  form.append("model", voiceConfig.model);
  form.append("mode", voiceConfig.mode);
  form.append("language_code", voiceConfig.language);
  return form;
}
export function audioFile(data: VoiceInput) {
  const bytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > voiceConfig.maxBytes)
    throw new Error("Please record a shorter voice message.");
  const extension = data.mime === "audio/mp4" ? "m4a" : data.mime === "audio/ogg" ? "ogg" : "webm";
  return new File([bytes], `recording.${extension}`, { type: data.mime });
}
/** Detects language from script: Telugu script → te-IN, Devanagari → hi-IN or mr-IN, Latin → en-IN. */
export function detectLanguage(text: string): string | null {
  const telugu = (text.match(/[\u0C00-\u0C7F]/g) ?? []).length;
  const deva = (text.match(/[\u0900-\u097F]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (!telugu && !deva && !latin) return null;
  if (telugu >= deva && telugu >= latin) return "te-IN";
  if (deva >= latin) return /(आहे|आहेत|नाही|आमच्या|झाले|करावी)/.test(text) ? "mr-IN" : "hi-IN";
  return "en-IN";
}
export function readTranscript(input: unknown) {
  const result = z
    .object({
      transcript: z.string().trim().min(1).max(12000),
      language_code: z.string().nullable().optional(),
    })
    .safeParse(input);
  if (!result.success)
    throw new Error("No usable speech was detected. Please try again or type your issue.");
  return { transcript: result.data.transcript, language: result.data.language_code ?? null };
}
export function appendTranscript(words: string, transcript: string) {
  const next = words ? `${words}\n${transcript}` : transcript;
  if (next.length > 12000)
    throw new Error(
      "Your transcript would exceed the text limit. Shorten your text before recording again.",
    );
  return next;
}
