import { describe, expect, it } from "vitest";
import { languageSchema, requestSchema } from "@/lib/draft";
import { appendTranscript, audioForm, detectLanguage, audioSchema, readTranscript } from "@/lib/voice";

describe("Sarvam voice rules", () => {
  it.each(["en-IN", "hi-IN", "te-IN", "mr-IN"])(
    "supports %s for drafting and detected voice",
    (code) => {
      expect(languageSchema.parse(code)).toBe(code);
      expect(
        requestSchema.parse({
          words: "Test issue",
          location: "",
          language: code,
          intent: "grievance",
          answers: [],
        }).language,
      ).toBe(code);
      expect(readTranscript({ transcript: "Test speech", language_code: code }).language).toBe(
        code,
      );
    },
  );
  it("always asks Sarvam to auto-detect rather than force a selected language", () => {
    const form = audioForm({ audio: "dGVzdA==", mime: "audio/webm" });
    expect(form.get("language_code")).toBe("unknown");
    expect(form.get("mode")).toBe("codemix");
    expect(form.get("model")).toBe("saaras:v4");
    expect(form.get("file")).toBeInstanceOf(Blob);
  });
  it("returns the transcript in its native script", () => {
    expect(
      readTranscript({
        transcript: "మా వీధిలో streetlights పనిచేయడం లేదు",
        language_code: "te-IN",
      }),
    ).toEqual({ transcript: "మా వీధిలో streetlights పనిచేయడం లేదు", language: "te-IN" });
  });
  it("retains existing typed words when appending speech", () => {
    expect(appendTranscript("My original complaint", "नवीन माहिती")).toBe(
      "My original complaint\nनवीन माहिती",
    );
    expect(() => appendTranscript("x".repeat(12000), "more")).toThrow();
  });
  it("rejects empty transcripts and corrupt audio before use", () => {
    expect(() => readTranscript({ transcript: "   ", language_code: "hi-IN" })).toThrow();
    expect(audioSchema.safeParse({ audio: "invalid<>", mime: "audio/webm" }).success).toBe(false);
    expect(audioSchema.safeParse({ audio: "dGVzdA==", mime: "text/html" }).success).toBe(false);
  });
  it("does not invent a language when Sarvam returns none", () => {
    expect(readTranscript({ transcript: "Mixed speech" }).language).toBeNull();
  });
  it("detects Telugu, Hindi, Marathi and English from the transcript", () => {
    expect(detectLanguage("మా వీధిలో లైట్లు పనిచేయడం లేదు")).toBe("te-IN");
    expect(detectLanguage("हमारी गली की बत्ती खराब है")).toBe("hi-IN");
    expect(detectLanguage("आमच्या रस्त्यावर दिवे नाही")).toBe("mr-IN");
    expect(detectLanguage("Streetlight is broken")).toBe("en-IN");
  });
});
