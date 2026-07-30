import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { ArrowRight, FileText, Loader2, Briefcase, Upload, Image as ImageIcon, Type } from "lucide-react";
import { analyseResume } from "@/lib/analyse.functions";
import { extractFileText } from "@/lib/extract.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MatchMyResume — Score your resume against any job" },
      {
        name: "description",
        content:
          "Paste a resume and a job description to get a match score, skills gap table, missing keywords, rewritten bullets and a tailored cover letter.",
      },
      { property: "og:title", content: "MatchMyResume — Score your resume against any job" },
      {
        property: "og:description",
        content: "Match score, skills gap, missing keywords, bullet rewrites and a cover letter in one pass.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const analyse = useServerFn(analyseResume);
  const [resume, setResume] = useState("");
  const [job, setJob] = useState("");
  const [loading, setLoading] = useState(false);

  const ready = resume.trim().length >= 20 && job.trim().length >= 20;

  async function onAnalyse() {
    if (loading) return;
    if (resume.trim().length < 20 || job.trim().length < 20) {
      toast.error(
        resume.trim().length < 20 && job.trim().length < 20
          ? "Please paste both your resume and the job description."
          : resume.trim().length < 20
            ? "Please paste your resume text before analysing."
            : "Please paste the job description before analysing.",
      );
      return;
    }
    setLoading(true);
    try {
      const result = await analyse({ data: { resume, job } });
      sessionStorage.setItem("mmr:analysis", JSON.stringify(result));
      navigate({ to: "/results" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      toast.error(
        message.includes("RATE_LIMIT")
          ? "Too many requests right now — try again in a minute."
          : message.includes("NO_CREDITS")
            ? "AI credits exhausted. Add credits in your workspace to continue."
            : "Analysis failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-subtle">
      <header className="border-b border-border bg-background">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:px-6">
          <span className="truncate text-[15px] font-semibold tracking-tight text-foreground">
            Match<span className="text-primary">My</span>Resume
          </span>
          <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
            Resume ↔ job description analysis
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="max-w-2xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
          See how your resume scores against the job — before a recruiter does.
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          Paste both sides. You get a match score, a skills gap table, missing keywords, rewritten
          bullets and a tailored cover letter.
        </p>

        <div className="mt-8 grid gap-5 sm:mt-10 md:grid-cols-2">
          <PasteCard
            icon={<FileText className="h-4 w-4" />}
            label="Resume"
            hint="Plain text works best"
            value={resume}
            onChange={setResume}
            placeholder="Paste your full resume here…"
          />
          <PasteCard
            icon={<Briefcase className="h-4 w-4" />}
            label="Job description"
            hint="Include requirements section"
            value={job}
            onChange={setJob}
            placeholder="Paste the job description here…"
          />
        </div>

        <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
          <Button size="lg" className="w-full sm:w-auto" disabled={loading} onClick={onAnalyse}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Analysing…
              </>
            ) : (
              <>
                Analyse <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
          {!ready && (
            <span className="text-xs text-muted-foreground">
              {resume.trim().length < 20 && job.trim().length < 20
                ? "Paste at least 20 characters into both boxes to run the analysis."
                : resume.trim().length < 20
                  ? "Add your resume text (at least 20 characters) to run the analysis."
                  : "Add the job description (at least 20 characters) to run the analysis."}
            </span>
          )}

        </div>
      </main>
    </div>
  );
}

const DOC_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const IMG_ACCEPT = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function PasteCard({
  icon,
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const extract = useServerFn(extractFileText);
  const [mode, setMode] = useState<"paste" | "document" | "image">("paste");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File, kind: "document" | "image") {
    setBusy(true);
    setFileName(file.name);
    try {
      let text = "";
      if (/\.docx$/i.test(file.name)) {
        const mammoth = await import("mammoth/mammoth.browser");
        const buffer = await file.arrayBuffer();
        text = (await mammoth.extractRawText({ arrayBuffer: buffer })).value.trim();
        if (text.length < 10) throw new Error("EXTRACTION_FAILED");
      } else {
        const dataUrl = await fileToDataUrl(file);
        const res = await extract({
          data: {
            filename: file.name,
            mimeType: file.type || "application/octet-stream",
            dataUrl,
            kind: kind === "image" ? "image" : "document",
          },
        });
        text = res.text;
      }
      onChange(text);
      setMode("paste");
      toast.success(`Extracted text from ${file.name} — review it before analysing.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setFileName(null);
      toast.error(
        message.includes("RATE_LIMIT")
          ? "Too many requests right now — try again in a minute."
          : message.includes("NO_CREDITS")
            ? "AI credits exhausted. Add credits in your workspace to continue."
            : `Couldn't read text from ${file.name}. Try another file or paste the text manually.`,
      );
    } finally {
      setBusy(false);
    }
  }

  const tabs = [
    { id: "paste" as const, label: "Paste Text", short: "Paste", icon: <Type className="h-3.5 w-3.5" /> },
    { id: "document" as const, label: "Upload Document", short: "Document", icon: <Upload className="h-3.5 w-3.5" /> },
    { id: "image" as const, label: "Upload Image", short: "Image", icon: <ImageIcon className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="rounded-lg border border-border bg-card shadow-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
          <span className="shrink-0">{icon}</span>
          <span className="truncate">{label}</span>
        </div>
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{hint}</span>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setMode(t.id);
              if (t.id === "document") docRef.current?.click();
              if (t.id === "image") imgRef.current?.click();
            }}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              mode === t.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t.icon}
            <span className="sm:hidden">{t.short}</span>
            <span className="hidden sm:inline">{t.label}</span>
          </button>

        ))}
      </div>

      <input
        ref={docRef}
        type="file"
        accept={DOC_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void handleFile(f, "document");
        }}
      />
      <input
        ref={imgRef}
        type="file"
        accept={IMG_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void handleFile(f, "image");
        }}
      />

      {mode === "paste" ? (
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-h-[220px] sm:min-h-[340px] resize-y rounded-none border-0 bg-transparent px-4 py-4 text-sm leading-relaxed shadow-none focus-visible:ring-0"
        />
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => (mode === "document" ? docRef : imgRef).current?.click()}
          className="flex min-h-[220px] sm:min-h-[340px] w-full flex-col items-center justify-center gap-2 px-4 sm:px-6 text-center"
        >
          {busy ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Extracting text…</span>
            </>
          ) : (
            <>
              <Upload className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">
                {mode === "document" ? "Choose a PDF, DOC or DOCX" : "Choose a PNG, JPG or WEBP"}
              </span>
              <span className="text-xs text-muted-foreground">
                We extract the text so you can review and edit it before analysing.
              </span>
            </>
          )}
        </button>
      )}

      <div className="flex items-center justify-between border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
        <span className="truncate">{fileName ?? ""}</span>
        <span>{value.trim().length} characters</span>
      </div>
    </div>
  );

}
