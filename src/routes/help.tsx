import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { AwaazShell } from "@/components/awaaz-shell";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help & guidance — Awaaz" },
      {
        name: "description",
        content:
          "Learn how to review and submit an Awaaz grievance or RTI draft safely through an official channel.",
      },
      { property: "og:title", content: "Awaaz — Help & guidance" },
      {
        property: "og:description",
        content:
          "Review your draft, confirm the authority, and submit through the correct official channel.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Help,
});
function Help() {
  return (
    <AwaazShell>
      <main className="help-main">
        <Button variant="ghost" asChild className="back">
          <Link to="/">
            <ArrowLeft />
            Back to home
          </Link>
        </Button>
        <span className="eyebrow block">HELP & GUIDANCE</span>
        <h1 className="page-heading mt-3">A little clarity, before you begin.</h1>
        <p className="page-subtitle">Awaaz helps you write. You decide what to send, and where.</p>
        <div className="notice">
          <ShieldCheck size={20} />
          Awaaz is independent assistance, not a government service. We never submit a complaint or
          RTI request for you.
        </div>
        {[
          [
            "Complaint or RTI?",
            "A complaint asks an authority to fix a problem, such as broken streetlights or irregular water supply. An RTI request asks for identifiable government records, such as a project’s approved budget or expenditure details.",
          ],
          [
            "Review every detail",
            "AI can make mistakes. Read your draft carefully. Check the location, facts, subject, and department. Edit anything that is incorrect. Do not include private information you do not need to share.",
          ],
          [
            "Submit your complaint yourself",
            "Confirm the responsible local or government authority. Use its official grievance portal, office, or published contact channel. The central CPGRAMS portal is available at pgportal.gov.in, but local matters may need a municipal or state channel. Check jurisdiction before submitting.",
          ],
          [
            "Submit your RTI request yourself",
            "Confirm the public authority and its Public Information Officer. Use the official RTI channel for that authority. rtionline.gov.in serves participating central public authorities; state and local authorities may use separate channels. Check the current fee and submission requirements on the official site.",
          ],
          [
            "Your words and your privacy",
            "No account is required. Awaaz keeps your words only while this page is open and does not save complaints or recordings. Refreshing or leaving clears your request. Your text is processed by an AI provider; voice, when available, is processed by Sarvam. Awaaz does not store the audio; the speech provider processes it under its own privacy policy. Avoid unnecessary sensitive details.",
          ],
          [
            "Typing and voice",
            "You can type or speak in English, Hindi, Telugu, Marathi, or a mix. Sarvam automatically detects the spoken language; your typing language selection does not restrict voice. Voice is optional. If voice is unavailable, typing still works. When voice is configured, you can check and correct the transcript before preparing a draft. Audio confirmation uses your browser’s available voice, so pronunciation may vary.",
          ],
        ].map(([title, text]) => (
          <section className="help-section" key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </section>
        ))}
        <Button asChild className="min-h-12 mt-5">
          <Link to="/">
            Make a start <ArrowRight />
          </Link>
        </Button>
      </main>
    </AwaazShell>
  );
}
