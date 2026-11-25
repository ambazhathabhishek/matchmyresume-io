import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  FileText,
  Loader2,
  Briefcase,
  Upload,
  Type,
  Image as ImageIcon,
  ShieldCheck,
  ChevronDown,
  LockKeyhole,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { ProductHeader, ProductFooter } from "@/components/workspace-shell";
import { Entrance } from "@/components/entrance";
import { analyseResume } from "@/lib/analyse.functions";
import { extractFileText } from "@/lib/extract.functions";
import { AnalysisInput, MAX_FILE_BYTES, MAX_TEXT_LENGTH, validateFile } from "@/lib/input-schema";
import { useSession } from "@/lib/session-context";
import { errorMessage } from "@/lib/client-errors";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MatchMyResume — Evidence-based resume alignment" },
      {
        name: "description",
        content:
          "Compare your resume with job requirements, review source evidence and improve wording while preserving your experience.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const analyse = useServerFn(analyseResume);
  const extract = useServerFn(extractFileText);
  const { session, update, clear } = useSession();
  const { resume, job } = session;
  const setResume = (resume: string) =>
    update({ resume, analysis: null, requirementsConfirmed: false });
  const setJob = (job: string) => update({ job, analysis: null, requirementsConfirmed: false });
  const [busy, setBusy] = useState<"analysis" | "Resume" | "Job description" | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const alive = useRef(true);
  const cancelWorker = useRef<(() => void) | null>(null);
  useEffect(() => {
    alive.current = true;
    setHydrated(true);
    return () => {
      alive.current = false;
      cancelWorker.current?.();
    };
  }, []);

  async function handleFile(file: File, label: "Resume" | "Job description") {
    if (locked.current || !consent) return;
    locked.current = true;
    setBusy(label);
    setError("");
    try {
      if (!file.size || file.size > MAX_FILE_BYTES) throw new Error("FILE_SIZE");
      let text: string;
      if (/\.docx$/i.test(file.name)) {
        if (
          file.type &&
          file.type !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
          throw new Error("FILE_TYPE");
        const buffer = await file.arrayBuffer();
        text = await new Promise<string>((resolve, reject) => {
          const worker = new Worker(new URL("../lib/docx.worker.ts", import.meta.url), {
            type: "module",
          });
          const finish = () => {
            clearTimeout(timer);
            worker.terminate();
            cancelWorker.current = null;
          };
          const timer = setTimeout(() => {
            finish();
            reject(new Error("TIMEOUT"));
          }, 10_000);
          cancelWorker.current = () => {
            finish();
            reject(new Error("CANCELLED"));
          };
          worker.onmessage = (event) => {
            finish();
            if (typeof event.data.text === "string") resolve(event.data.text);
            else reject(new Error("FILE_TYPE"));
          };
          worker.onerror = () => {
            finish();
            reject(new Error("FILE_TYPE"));
          };
          worker.postMessage(buffer, [buffer]);
        });
      } else {
        const mimeType = validateFile(file);
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("FILE_TYPE"));
          reader.readAsDataURL(file);
        });
        const result = await extract({
          data: {
            filename: file.name,
            mimeType,
            dataUrl,
            kind: mimeType === "application/pdf" ? "document" : "image",
          },
        });
        if (!result.ok) throw new Error(result.code);
        text = result.text;
      }
      if (text.trim().length < 20 || text.length > MAX_TEXT_LENGTH) throw new Error("INVALID_TEXT");
      if (!alive.current) return;
      (label === "Resume" ? setResume : setJob)(text.trim());
      toast.success(
        "Text extracted. Review wording, numbers and any unreadable sections before analysing.",
      );
    } catch (err) {
      if (alive.current) setError(errorMessage(err));
    } finally {
      locked.current = false;
      if (alive.current) setBusy(null);
    }
  }

  async function onAnalyse() {
    if (locked.current || !consent) return;
    const input = AnalysisInput.safeParse({ resume, job });
    if (!input.success) {
      setError("Add 20–30,000 characters in each box.");
      return;
    }
    locked.current = true;
    setBusy("analysis");
    setError("");
    update({ analysis: null, requirementsConfirmed: false });
    try {
      const result = await analyse({ data: input.data });
      if (!alive.current) return;
      if (!result.ok) throw new Error(result.code);
      update({ analysis: result.analysis, requirementsConfirmed: false });
      await navigate({ to: "/results" });
    } catch (err) {
      if (alive.current) setError(errorMessage(err));
    } finally {
      locked.current = false;
      if (alive.current) setBusy(null);
    }
  }

  return (
    <div className="mm-page">
      <ProductHeader
        actions={
          <>
            <span className="mm-header-note">
              <LockKeyhole size={12} aria-hidden="true" />
              In-memory workspace
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="mm-quiet-button"
              disabled={!hydrated || !!busy}
              onClick={() => {
                clear();
                setConsent(false);
                setError("");
              }}
            >
              <Trash2 size={13} aria-hidden="true" />
              Clear session
            </Button>
          </>
        }
      />
      <main>
        <Entrance>
          <section className="mm-hero" aria-labelledby="hero-title">
            <p className="mm-eyebrow">
              <span className="mm-eyebrow-dot" aria-hidden="true" />
              Your experience. Clearly expressed.
            </p>
            <h1
              id="hero-title"
              className="mm-hero-title"
              aria-label="Make your resume match your ambition."
            >
              {["Make your resume", "match your ambition."].map((line, lineIndex) => (
                <span key={line} className="mm-hero-line" aria-hidden="true">
                  {line.split(" ").map((word, wordIndex) => (
                    <span
                      key={`${lineIndex}-${wordIndex}`}
                      className="mm-hero-word"
                      style={{ "--word-index": lineIndex * 3 + wordIndex } as CSSProperties}
                    >
                      {word}
                      {wordIndex < 2 ? "\u00a0" : ""}
                    </span>
                  ))}
                </span>
              ))}
            </h1>
            <p className="mm-hero-subtitle">
              Understand your fit. Discover skill gaps. Build a stronger application.
            </p>
            <p className="mm-hero-description">
              Compare your resume with a job description, identify missing skills, strengthen your
              bullet points and create a tailored cover letter.
            </p>
            <div className="mm-hero-action">
              <Button
                size="lg"
                className="mm-hero-cta"
                disabled={!hydrated || !!busy}
                onClick={() => {
                  const section = document.getElementById("analysis-workspace");
                  section?.scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "instant"
                      : "smooth",
                    block: "start",
                  });
                  section?.querySelector("textarea")?.focus({ preventScroll: true });
                }}
              >
                Analyze your resume <ArrowRight size={15} aria-hidden="true" />
              </Button>
              <div className="mt-3">
                <Button asChild variant="outline" className="min-h-11">
                  <Link to="/results" search={{ sample: true }}>
                    Explore sample analysis
                  </Link>
                </Button>
              </div>
              <p className="mm-hero-caption">
                <ShieldCheck size={12} aria-hidden="true" />
                Source-grounded insights. Every suggestion is yours to review.
              </p>
            </div>
          </section>
          <section
            className="mm-workspace mm-container"
            id="analysis-workspace"
            aria-labelledby="workspace-title"
          >
            <div className="mm-workspace-heading">
              <div>
                <p className="mm-step-label">01 / Your starting point</p>
                <h2 id="workspace-title">Two documents. A clearer direction.</h2>
              </div>
              <p className="mm-subtle">Paste your text or upload a document.</p>
            </div>
            <p className="mm-panel-description mb-4">
              Analyse your own documents when live analysis is enabled, or try the synthetic sample
              without uploading anything. Live analysis is intended for limited portfolio demos.
            </p>
            <details className="mm-privacy-panel">
              <summary>
                <LockKeyhole size={13} aria-hidden="true" />
                How your information is handled
                <ChevronDown className="mm-chevron" aria-hidden="true" />
              </summary>
              <div className="mm-privacy-body">
                <p>
                  Analysis sends both texts to Lovable’s AI gateway. PDF and image uploads are also
                  sent for AI transcription; DOCX text is extracted in your browser. Review
                  extracted text for errors. Remove contact details and sensitive information you do
                  not need to share. This application does not intentionally save documents in a
                  server database. The gateway, model provider and hosting services may retain data
                  under their own policies; provider retention and training terms have not been
                  verified. Submitted content may appear in provider activity logs. Do not submit
                  confidential information.
                </p>
                <p>
                  Inputs and results stay in this page’s application memory while you move between
                  inputs and results. We do not save them in browser storage. Refreshing, closing
                  the page, or 30 minutes without changes clears the active session. “Clear session”
                  also removes this app’s legacy stored data. It cannot delete provider copies. No
                  automated safeguard guarantees factual accuracy; review every suggestion before
                  use.
                </p>
              </div>
            </details>
            <label className="mm-consent">
              <input
                type="checkbox"
                checked={consent}
                disabled={!hydrated || !!busy}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                I understand the processing described above and have permission to submit these
                documents.
              </span>
            </label>
            <div className="mm-document-grid">
              <PasteCard
                icon={<FileText size={17} aria-hidden="true" />}
                label="Resume"
                value={resume}
                onChange={setResume}
                disabled={!hydrated || !!busy}
                canUpload={hydrated && consent}
                extracting={busy === "Resume"}
                onFile={handleFile}
              />
              <PasteCard
                icon={<Briefcase size={17} aria-hidden="true" />}
                label="Job description"
                value={job}
                onChange={setJob}
                disabled={!hydrated || !!busy}
                canUpload={hydrated && consent}
                extracting={busy === "Job description"}
                onFile={handleFile}
              />
            </div>
            {error && (
              <p role="alert" className="mm-notice mm-notice-error">
                <AlertCircle aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}
            <div className="mm-analysis-bar">
              <p role="status" aria-live="polite" className="mm-action-caption">
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>
                      {busy === "analysis"
                        ? "Extracting requirements, checking evidence and reviewing writing. This may take up to 45 seconds."
                        : "Extracting text. Please wait before analysing."}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck aria-hidden="true" />
                    <span>
                      Evidence-based alignment, not a hiring prediction.
                      <br />
                      Your original resume stays yours. Review every suggestion.
                    </span>
                  </>
                )}
              </p>
              <Button
                size="lg"
                className="mm-analyze-button"
                disabled={
                  !hydrated ||
                  !!busy ||
                  !consent ||
                  !AnalysisInput.safeParse({ resume, job }).success
                }
                onClick={onAnalyse}
              >
                {busy === "analysis" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Analysing…
                  </>
                ) : (
                  <>
                    Analyse alignment
                    <ArrowRight size={15} aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </section>
        </Entrance>
      </main>
      <div className="mm-container">
        <ProductFooter />
      </div>
    </div>
  );
}

function PasteCard({
  icon,
  label,
  value,
  onChange,
  disabled,
  canUpload,
  extracting,
  onFile,
}: {
  icon: React.ReactNode;
  label: "Resume" | "Job description";
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  canUpload: boolean;
  extracting: boolean;
  onFile: (file: File, label: "Resume" | "Job description") => Promise<void>;
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <section className="mm-document" aria-busy={extracting}>
      <div className="mm-document-header">
        <span className="mm-document-icon">{icon}</span>
        <div>
          <label htmlFor={id} className="mm-document-label">
            {label}
          </label>
          <p className="mm-document-hint">
            {label === "Resume" ? "The experience you bring." : "The opportunity ahead."}
          </p>
        </div>
        <span className="mm-document-number" aria-hidden="true">
          {label === "Resume" ? "01" : "02"}
        </span>
      </div>
      <div className="mm-input-options" role="group" aria-label={`${label} input options`}>
        <button
          type="button"
          className="mm-mode-button mm-mode-active"
          disabled={disabled}
          onClick={() => document.getElementById(id)?.focus()}
        >
          <Type aria-hidden="true" />
          Paste text
        </button>
        <button
          type="button"
          className="mm-mode-button"
          disabled={disabled || !canUpload}
          title={
            !canUpload ? "Confirm the privacy disclosure above to upload" : "Upload a PDF or DOCX"
          }
          onClick={() => {
            if (fileRef.current) {
              fileRef.current.accept = ".pdf,.docx";
              fileRef.current.click();
            }
          }}
        >
          <Upload aria-hidden="true" />
          Document
        </button>
        <button
          type="button"
          className="mm-mode-button"
          disabled={disabled || !canUpload}
          title={
            !canUpload
              ? "Confirm the privacy disclosure above to upload"
              : "Upload a PNG, JPG or WEBP"
          }
          onClick={() => {
            if (fileRef.current) {
              fileRef.current.accept = ".png,.jpg,.jpeg,.webp";
              fileRef.current.click();
            }
          }}
        >
          <ImageIcon aria-hidden="true" />
          Image
        </button>
      </div>
      <input
        ref={fileRef}
        aria-label={`Upload ${label.toLowerCase()}`}
        type="file"
        className="hidden"
        disabled={disabled || !canUpload}
        accept=".pdf,.docx,.png,.jpg,.jpeg,.webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onFile(file, label);
        }}
      />
      <Textarea
        id={id}
        aria-describedby={`${id}-count ${id}-formats`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        maxLength={MAX_TEXT_LENGTH}
        placeholder={
          label === "Resume"
            ? "Paste your resume here…\nYour skills, experience and achievements."
            : "Paste the job description here…\nInclude the role, responsibilities and requirements."
        }
        className="mm-textarea"
      />
      <div className="mm-document-footer">
        <span id={`${id}-formats`}>
          {extracting ? (
            <span className="mm-loading-inline">
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
              Extracting text…
            </span>
          ) : (
            "PDF, DOCX or image · up to 3 MB"
          )}
        </span>
        <span id={`${id}-count`} className="mm-character-count">
          {value.length.toLocaleString()} / 30,000 characters
        </span>
      </div>
    </section>
  );
}
