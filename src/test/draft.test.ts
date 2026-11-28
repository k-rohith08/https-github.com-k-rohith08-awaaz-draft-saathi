import { describe, expect, it } from "vitest";
import { draftSchema, draftText, needsClarification, requestSchema } from "@/lib/draft";
const draft = {
  type: "grievance" as const,
  department: "Relevant local authority (please verify)",
  subject: "Broken streetlight",
  formal_body: "Please repair the streetlight.",
  voice_confirmation: "Draft review ke liye taiyaar hai.",
  next_steps: "Review and submit yourself.",
};
describe("Civic drafting contract", () => {
  it("requires exactly the six requested fields", () => {
    expect(Object.keys(draftSchema.parse(draft))).toEqual([
      "type",
      "department",
      "subject",
      "formal_body",
      "voice_confirmation",
      "next_steps",
    ]);
    expect(draftSchema.safeParse({ ...draft, tracking_number: "123" }).success).toBe(false);
    const { next_steps, ...incomplete } = draft;
    expect(draftSchema.safeParse(incomplete).success).toBe(false);
  });
  it("accepts only grievance or rti classifications", () => {
    expect(draftSchema.safeParse({ ...draft, type: "rti" }).success).toBe(true);
    expect(draftSchema.safeParse({ ...draft, type: "complaint" }).success).toBe(false);
  });
  it("treats missing department as a question rather than a final letter", () => {
    expect(needsClarification({ ...draft, department: "" })).toBe(true);
    expect(needsClarification(draft)).toBe(false);
  });
  it("preserves Hindi and code-mixed words and prior clarification answers", () => {
    const input = {
      words: "मेरी गली में streetlight बंद है",
      location: "",
      language: "hi-IN",
      intent: "grievance",
      answers: [{ question: "Which city?", answer: "Lucknow" }],
    };
    expect(requestSchema.parse(input)).toEqual(input);
    expect(requestSchema.safeParse({ ...input, words: "" }).success).toBe(false);
  });
  it("exports only the reviewed department, subject and formal draft", () => {
    expect(draftText(draft)).toBe(
      "To: Relevant local authority (please verify)\n\nSubject: Broken streetlight\n\nPlease repair the streetlight.",
    );
  });
});
