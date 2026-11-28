import { z } from "zod";

export const draftSchema = z
  .object({
    type: z.enum(["grievance", "rti"]),
    department: z.string(),
    subject: z.string().min(1),
    formal_body: z.string().min(1),
    voice_confirmation: z.string().min(1),
    next_steps: z.string().min(1),
  })
  .strict();
export type Draft = z.infer<typeof draftSchema>;
export const requestSchema = z.object({
  words: z.string().trim().min(1, "Please describe your issue.").max(12000),
  location: z.string().trim().max(300),
  language: z.enum(["en-IN", "hi-IN"]),
  intent: z.enum(["grievance", "rti"]),
  answers: z
    .array(z.object({ question: z.string().max(2000), answer: z.string().trim().min(1).max(2000) }))
    .max(10),
});
export type DraftRequest = z.infer<typeof requestSchema>;
export function needsClarification(draft: Draft) {
  return draft.department.trim() === "";
}
export function draftText(draft: Draft) {
  return `To: ${draft.department}\n\nSubject: ${draft.subject}\n\n${draft.formal_body}`;
}
export const languages = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिन्दी" },
] as const;
