import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clipboard,
  FileSearch,
  LoaderCircle,
  MapPin,
  MessageSquareText,
  Mic,
  Pencil,
  Share2,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AwaazShell } from "@/components/awaaz-shell";
import neighbourhood from "@/assets/neighbourhood.jpg";
import {
  draftText,
  languages,
  needsClarification,
  type Draft,
  type DraftRequest,
  type Language,
  languageSchema,
} from "@/lib/draft";
import { appendTranscript, voiceConfig } from "@/lib/voice";
import { prepareDraft, transcribe, voiceStatus } from "@/lib/drafting.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Awaaz — Your voice, in the right words" },
      {
        name: "description",
        content:
          "Turn your English, Hindi, Telugu or Marathi complaint or information request into a clear government draft. Review it and submit it yourself.",
      },
      { property: "og:title", content: "Awaaz — Civic assistance for every citizen" },
      {
        property: "og:description",
        content:
          "Your words. A clear government draft. No account needed and nothing automatically submitted.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [step, setStep] = useState<"home" | "describe" | "clarify" | "review">("home");
  const [language, setLanguage] = useState<Language>("en-IN");
  const [intent, setIntent] = useState<"grievance" | "rti">("grievance");
  const [words, setWords] = useState("");
  const [location, setLocation] = useState("");
  const [answers, setAnswers] = useState<DraftRequest["answers"]>([]);
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const discarded = useRef(false);
  const wordsRef = useRef(words);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(true);
  const generate = useServerFn(prepareDraft);
  const getVoiceStatus = useServerFn(voiceStatus);
  const speechToText = useServerFn(transcribe);
  const hindi = language === "hi-IN";
  useEffect(() => {
    wordsRef.current = words;
  }, [words]);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setRecordSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    active.current = true;
    getVoiceStatus()
      .then((result) => {
        if (active.current) setVoiceAvailable(result.available);
      })
      .catch(() => {});
    return () => {
      active.current = false;
      if (recordTimer.current) clearTimeout(recordTimer.current);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [getVoiceStatus]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);
  function start(type: "grievance" | "rti") {
    setIntent(type);
    setStep("describe");
    setError("");
    setNotice("");
  }
  async function submit(nextAnswers = answers) {
    if (!words.trim()) {
      setError("Please tell us what happened or what information you need.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await generate({
        data: { words, location, language, intent, answers: nextAnswers },
      });
      setDraft(result);
      setAnswers(nextAnswers);
      setAnswer("");
      setEditing(false);
      setStep(needsClarification(result) ? "clarify" : "review");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Your words are still here.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function toggleVoice() {
    setError("");
    setNotice("");
    if (!voiceAvailable) {
      const status = await getVoiceStatus().catch(() => ({ available: false }));
      setVoiceAvailable(status.available);
      if (!status.available) {
        setNotice("Voice isn’t connected yet. Type in English, Hindi, Telugu, or Marathi instead.");
        return;
      }
    }
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
        throw new Error(
          "This browser does not support voice recording. Please type your issue instead.",
        );
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      discarded.current = false;
      const mime = ["audio/webm", "audio/mp4", "audio/ogg"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mime) {
        media.getTracks().forEach((track) => track.stop());
        throw new Error("Voice recording is not supported here. Please type instead.");
      }
      const recordingDevice = new MediaRecorder(media, { mimeType: mime });
      recorder.current = recordingDevice;
      const chunks: Blob[] = [];
      recordingDevice.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recordingDevice.onstop = async () => {
        if (recordTimer.current) clearTimeout(recordTimer.current);
        media.getTracks().forEach((track) => track.stop());
        if (!active.current) return;
        setRecording(false);
        if (discarded.current) {
          chunks.length = 0;
          setNotice("Recording discarded. Your typed words are unchanged.");
          return;
        }
        setTranscribing(true);
        try {
          const blob = new Blob(chunks, { type: mime });
          const audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              typeof reader.result === "string"
                ? resolve(reader.result.split(",")[1] ?? "")
                : reject(new Error("Recording could not be read."));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const result = await speechToText({ data: { audio, mime } });
          if (active.current) {
            const nextWords = appendTranscript(wordsRef.current, result.transcript);
            setWords(nextWords);
            const detected = languages.find((item) => item.code === result.language);
            if (detected) setLanguage(detected.code);
            setNotice(
              `${detected ? `${detected.name} detected. ` : "Transcribed. "}Check and correct your words before preparing the draft.`,
            );
          }
        } catch (err) {
          if (active.current)
            setError(
              err instanceof Error
                ? err.message
                : "Transcription failed. Please type your issue instead.",
            );
        } finally {
          chunks.length = 0;
          recorder.current = null;
          stream.current = null;
          if (active.current) setTranscribing(false);
        }
      };
      recordingDevice.onerror = () => {
        discarded.current = true;
        if (recordingDevice.state === "recording") recordingDevice.stop();
        media.getTracks().forEach((track) => track.stop());
        setRecording(false);
        setError(
          "Recording failed. Your typed words are unchanged. Please try again or type instead.",
        );
      };
      recordingDevice.start();
      setRecordSeconds(0);
      setRecording(true);
      recordTimer.current = setTimeout(() => {
        if (recordingDevice.state === "recording") recordingDevice.stop();
      }, voiceConfig.maxSeconds * 1000);
    } catch (err) {
      stream.current?.getTracks().forEach((track) => track.stop());
      setError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone access was denied. Allow it in your browser settings, or type your issue instead."
          : err instanceof Error
            ? err.message
            : "Could not access your microphone. Please type instead.",
      );
    }
  }
  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draftText(draft));
      setNotice("Draft copied. Please review it before submitting.");
    } catch {
      setError("Copy is unavailable in this browser. You can select and copy the draft text.");
    }
  }
  async function share() {
    if (!draft) return;
    if (!navigator.share) {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: draft.subject, text: draftText(draft) });
      setNotice("Sharing opened. Awaaz has not submitted your draft.");
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError"))
        setError("Sharing didn’t work. Try copying your draft instead.");
    }
  }
  function speak() {
    if (!draft) return;
    if (!("speechSynthesis" in window)) {
      setNotice(draft.voice_confirmation);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(draft.voice_confirmation);
    utterance.lang = "hi-IN";
    utterance.onerror = () =>
      setNotice("Audio playback is unavailable. You can read the confirmation above.");
    window.speechSynthesis.speak(utterance);
  }
  function original() {
    return (
      <details className="original" open>
        <summary>Your original words</summary>
        <p>{words}</p>
        {location && (
          <p>
            <MapPin size={13} className="inline mr-1" />
            {location}
          </p>
        )}
        {answers.map((item, i) => (
          <p key={i}>
            {item.question}
            <br />
            {item.answer}
          </p>
        ))}
      </details>
    );
  }
  const status = (
    <>
      {error && (
        <div role="alert" className="notice error">
          <CircleError />
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="notice">
          <ShieldCheck size={18} />
          {notice}
        </div>
      )}
    </>
  );
  return (
    <AwaazShell>
      {step === "home" ? (
        <main className="home-main">
          <section className="home-intro">
            <h1>
              {hindi ? (
                <>
                  आपकी आवाज़।
                  <br />
                  <em>सही शब्दों में।</em>
                </>
              ) : (
                <>
                  Your voice.
                  <br />
                  <em>In the right words.</em>
                </>
              )}
            </h1>
            <p>
              {hindi ? (
                "अपनी समस्या बताइए। हम आपके लिए एक स्पष्ट सरकारी ड्राफ्ट तैयार करेंगे।"
              ) : (
                <>
                  A clear government draft, from your own words.
                  <br /> Speak or type. Review it before you send.
                </>
              )}
            </p>
            <div className="language-switch" aria-label="Choose your language">
              {languages.map((item) => (
                <Button
                  key={item.code}
                  variant="ghost"
                  className={language === item.code ? "selected" : ""}
                  aria-label={item.name}
                  aria-pressed={language === item.code}
                  onClick={() => setLanguage(item.code)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </section>
          <section className="home-options" aria-label="Choose how we can help">
            <article className="choice">
              <div className="choice-top">
                <span className="choice-icon">
                  <MessageSquareText size={23} />
                </span>
              </div>
              <h2>{hindi ? "शिकायत करें" : "Make a complaint"}</h2>
              <p>
                {hindi
                  ? "कोई समस्या है जिसे ठीक करना चाहिए? अपनी बात संबंधित अधिकारी तक पहुँचाने के लिए ड्राफ्ट बनाएँ।"
                  : "Ask the right authority to fix a public-service issue."}
              </p>

              <Button className="action" onClick={() => start("grievance")}>
                {hindi ? "शिकायत शुरू करें" : "Make a complaint"}
                <ArrowRight />
              </Button>
            </article>
            <article className="choice rti">
              <div className="choice-top">
                <span className="choice-icon">
                  <FileSearch size={23} />
                </span>
              </div>
              <h2>{hindi ? "जानकारी माँगें" : "Request information"}</h2>
              <p>
                {hindi
                  ? "सरकारी रिकॉर्ड या जानकारी चाहिए? एक स्पष्ट RTI आवेदन तैयार करें।"
                  : "Ask for government records with a clear RTI request."}
              </p>

              <Button variant="outline" className="action" onClick={() => start("rti")}>
                {hindi ? "जानकारी माँगें" : "Request information"}
                <ArrowRight />
              </Button>
            </article>
          </section>
          <p className="home-note">
            <ShieldCheck size={14} /> No sign-up. No automatic submission. You’re always in control.
          </p>
          <div className="community">
            <img
              src={neighbourhood}
              alt="An illustrated Indian neighbourhood with homes, trees and a civic office"
              width={1536}
              height={512}
            />
          </div>
        </main>
      ) : (
        <main className="wizard-main">
          <Button
            variant="ghost"
            className="back"
            disabled={busy || recording || transcribing}
            onClick={() => {
              setStep(step === "describe" ? "home" : "describe");
              setError("");
              setNotice("");
            }}
          >
            <ArrowLeft />
            {step === "describe" ? "Back to home" : "Back to your words"}
          </Button>
          <div className="progress-row" aria-label="Your progress">
            {["Describe", "Clarify", "Review"].map((label, i) => (
              <span
                className={
                  (step === "describe" && i === 0) ||
                  (step === "clarify" && i === 1) ||
                  (step === "review" && i === 2)
                    ? "active"
                    : ""
                }
                key={label}
              >
                <i className="step-number">{i + 1}</i>
                {label}
              </span>
            ))}
          </div>
          {step === "describe" && (
            <>
              <span className="eyebrow">
                {intent === "grievance" ? "MAKE A COMPLAINT" : "REQUEST INFORMATION"}
              </span>
              <h1 className="page-heading mt-3">
                {hindi ? "अपनी बात बताइए।" : "Let’s start with your words."}
              </h1>
              <p className="page-subtitle">
                {hindi
                  ? "हिन्दी, English, या दोनों में लिखें। तारीख, जगह और ज़रूरी जानकारी जोड़ें।"
                  : "Type or speak in your language. Include the issue, place, and details you know."}
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
              >
                <div className="form-row">
                  <label htmlFor="issue">
                    {intent === "grievance" ? "What’s the issue?" : "What information do you need?"}
                  </label>
                  <select
                    className="select-language"
                    aria-label="Input language"
                    value={language}
                    disabled={recording || transcribing || busy}
                    onChange={(event) => {
                      const parsed = languageSchema.safeParse(event.target.value);
                      if (parsed.success) setLanguage(parsed.data);
                    }}
                  >
                    {languages.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  id="issue"
                  className="issue-input"
                  value={words}
                  onChange={(event) => setWords(event.target.value)}
                  maxLength={12000}
                  placeholder={
                    hindi
                      ? "अपनी समस्या या सवाल यहाँ लिखें…"
                      : intent === "grievance"
                        ? "For example: The streetlights on my road haven’t been working for a week…"
                        : "For example: I want the records of funds spent on repairing the road in my area…"
                  }
                  disabled={busy || recording || transcribing}
                />
                <div className="input-meta">
                  <Button
                    type="button"
                    variant="secondary"
                    className="voice-button"
                    onClick={() => void toggleVoice()}
                    disabled={busy || transcribing}
                    aria-label={recording ? "Stop recording" : "Use microphone"}
                  >
                    {transcribing ? (
                      <LoaderCircle className="animate-spin" />
                    ) : recording ? (
                      <Square />
                    ) : (
                      <Mic />
                    )}
                    {transcribing
                      ? "Transcribing…"
                      : recording
                        ? `Stop · ${recordSeconds}s`
                        : "Speak your issue"}
                  </Button>
                  {recording ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        discarded.current = true;
                        recorder.current?.stop();
                      }}
                    >
                      Discard
                    </Button>
                  ) : (
                    <span className="voice-hint">Auto-detect language</span>
                  )}
                  <span className="word-count">{words.length.toLocaleString()} / 12,000</span>
                </div>
                {recording && (
                  <p className="field-hint" role="status">
                    Recording · stops after {voiceConfig.maxSeconds} seconds. Audio is not saved.
                  </p>
                )}
                {transcribing && (
                  <p className="field-hint" role="status">
                    Detecting language and transcribing…
                  </p>
                )}
                <label className="field-label" htmlFor="location">
                  Where is this?{" "}
                  <span className="text-muted-foreground font-normal">(if you know)</span>
                </label>
                <div className="location-wrap">
                  <MapPin size={18} />
                  <input
                    id="location"
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    maxLength={300}
                    placeholder="Locality, city, and state"
                    disabled={busy}
                  />
                </div>
                <p className="field-hint">We’ll ask if we need a little more detail.</p>
                {status}
                <Button
                  className="form-submit"
                  type="submit"
                  disabled={busy || recording || transcribing}
                >
                  {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                  {busy ? "Understanding your words…" : "Prepare my draft"}
                  {!busy && <ArrowRight />}
                </Button>
                <p className="privacy-note">
                  <ShieldCheck size={15} /> Your words are sent securely to AI to prepare your
                  draft. Neither your complaint nor audio is saved by Awaaz.
                </p>
              </form>
            </>
          )}
          {step === "clarify" && draft && (
            <>
              <h1 className="page-heading">Just one more detail.</h1>
              <p className="page-subtitle">
                We want to get this right. Your original words are still here.
              </p>
              {original()}
              <p className="question">{draft.formal_body}</p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (answer.trim())
                    void submit([
                      ...answers,
                      { question: draft.formal_body, answer: answer.trim() },
                    ]);
                }}
              >
                <label className="field-label" htmlFor="answer">
                  Your answer
                </label>
                <textarea
                  id="answer"
                  className="answer-input"
                  placeholder="Add the detail here…"
                  value={answer}
                  maxLength={2000}
                  onChange={(event) => setAnswer(event.target.value)}
                  disabled={busy}
                />
                {status}
                <Button type="submit" className="form-submit" disabled={busy || !answer.trim()}>
                  {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
                  {busy ? "Preparing your draft…" : "Continue"}
                </Button>
              </form>
            </>
          )}
          {step === "review" && draft && (
            <>
              <span className="eyebrow">
                <Check size={14} /> {draft.type === "rti" ? "RTI REQUEST" : "GRIEVANCE"} · READY FOR
                REVIEW
              </span>
              <h1 className="page-heading mt-3">Your words, a clear draft.</h1>
              <p className="page-subtitle">
                Check the facts and the authority before you use this draft. Nothing has been
                submitted.
              </p>
              <div className="notice">
                <Volume2 size={19} />
                <span className="flex-1">{draft.voice_confirmation}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Listen to confirmation"
                  aria-label="Listen to confirmation"
                  onClick={speak}
                >
                  <Volume2 />
                </Button>
              </div>
              <div className="draft-meta">
                <div>
                  <span>To the department</span>
                  {editing ? (
                    <input
                      className="edit-field"
                      aria-label="Department"
                      value={draft.department}
                      onChange={(event) => setDraft({ ...draft, department: event.target.value })}
                    />
                  ) : (
                    <p>{draft.department}</p>
                  )}
                </div>
                <div>
                  <span>Subject</span>
                  {editing ? (
                    <input
                      className="edit-field"
                      aria-label="Subject"
                      value={draft.subject}
                      onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                    />
                  ) : (
                    <h2>{draft.subject}</h2>
                  )}
                </div>
              </div>
              {editing ? (
                <textarea
                  className="edit-input"
                  aria-label="Formal draft"
                  value={draft.formal_body}
                  onChange={(event) => setDraft({ ...draft, formal_body: event.target.value })}
                />
              ) : (
                <div className="draft-body">{draft.formal_body}</div>
              )}
              <div className="review-actions">
                <Button
                  variant={editing ? "default" : "outline"}
                  onClick={() => setEditing(!editing)}
                >
                  {editing ? <Check /> : <Pencil />}
                  {editing ? "Done editing" : "Edit draft"}
                </Button>
                <Button variant="outline" onClick={() => void copy()}>
                  <Clipboard />
                  Copy
                </Button>
                <Button variant="outline" onClick={() => void share()}>
                  <Share2 />
                  Share
                </Button>
              </div>
              {status}
              {original()}
              <section className="next-steps">
                <h2>What happens next?</h2>
                <p>{draft.next_steps}</p>
              </section>
              <Button
                variant="outline"
                onClick={() => {
                  setWords("");
                  setLocation("");
                  setAnswers([]);
                  setDraft(null);
                  setStep("home");
                  setNotice("");
                  setError("");
                }}
              >
                Start a new request <ArrowRight />
              </Button>
            </>
          )}
        </main>
      )}
    </AwaazShell>
  );
}
function CircleError() {
  return <MessageSquareText size={18} />;
}
