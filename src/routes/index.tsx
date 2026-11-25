import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, FileText, Loader2, Briefcase, Upload } from "lucide-react";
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
    <div className="min-h-screen bg-surface-subtle">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <span className="font-semibold tracking-tight">
            Match<span className="text-primary">My</span>Resume
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={!hydrated || !!busy}
            onClick={() => {
              clear();
              setConsent(false);
              setError("");
            }}
          >
            Clear session
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          Evidence before assumptions
        </p>
        <h1 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
          See how your resume aligns with the job.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Compare requirements with quoted evidence. Get an explained alignment score, suggested
          bullet improvements and a tailored cover-letter draft. This is an AI-assisted review, not
          an ATS test or hiring prediction.
        </p>
        <details className="mt-6 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">
            How your information is handled
          </summary>
          <p className="mt-3 leading-relaxed">
            Analysis sends both texts to Lovable’s AI gateway. PDF and image uploads are also sent
            for AI transcription; DOCX text is extracted in your browser. Review extracted text for
            errors. Remove contact details and sensitive information you do not need to share. This
            application does not intentionally save documents in a server database. The gateway,
            model provider and hosting services may retain data under their own policies; provider
            retention and training terms have not been verified. Do not submit confidential
            information.
          </p>
          <p className="mt-3">
            Inputs and results stay in this page’s application memory while you move between inputs
            and results. We do not save them in browser storage. Refreshing, closing the page, or 30
            minutes without changes clears the active session. “Clear session” also removes this
            app’s legacy stored data. It cannot delete provider copies. No automated safeguard
            guarantees factual accuracy; review every suggestion before use.
          </p>
        </details>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-1 accent-primary"
            checked={consent}
            disabled={!hydrated || !!busy}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            I understand the processing described above and have permission to submit these
            documents.
          </span>
        </label>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <PasteCard
            icon={<FileText className="h-4 w-4" />}
            label="Resume"
            value={resume}
            onChange={setResume}
            disabled={!hydrated || !!busy}
            canUpload={hydrated && consent}
            extracting={busy === "Resume"}
            onFile={handleFile}
          />
          <PasteCard
            icon={<Briefcase className="h-4 w-4" />}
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
          <p
            role="alert"
            className="mt-5 rounded-md border border-destructive/30 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={
              !hydrated || !!busy || !consent || !AnalysisInput.safeParse({ resume, job }).success
            }
            onClick={onAnalyse}
          >
            {busy === "analysis" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Analysing…
              </>
            ) : (
              <>
                Analyse alignment <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
          <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
            {busy
              ? busy === "analysis"
                ? "Extracting requirements, checking evidence and reviewing writing. This may take up to 45 seconds."
                : "Extracting text. Please wait before analysing."
              : "20–30,000 characters per document · PDF, DOCX or image up to 3 MB"}
          </p>
        </div>
      </main>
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
    <section
      className="overflow-hidden rounded-lg border border-border bg-card shadow-card"
      aria-busy={extracting}
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
          {icon}
          {label}
        </label>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled || !canUpload}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" /> Upload
        </Button>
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
        aria-describedby={`${id}-count`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        maxLength={MAX_TEXT_LENGTH}
        placeholder={`Paste your ${label.toLowerCase()} here…`}
        className="min-h-[250px] resize-y rounded-none border-0 bg-transparent p-4 text-sm leading-relaxed shadow-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:min-h-[340px]"
      />
      <p
        id={`${id}-count`}
        className="border-t border-border px-4 py-2 text-right text-xs text-muted-foreground"
      >
        {extracting ? "Extracting…" : `${value.length.toLocaleString()} / 30,000 characters`}
      </p>
    </section>
  );
}
