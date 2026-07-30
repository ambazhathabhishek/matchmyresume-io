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
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            Match<span className="text-primary">My</span>Resume
          </span>
          <span className="text-xs text-muted-foreground">Resume ↔ job description analysis</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-14">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground">
          See how your resume scores against the job — before a recruiter does.
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          Paste both sides. You get a match score, a skills gap table, missing keywords, rewritten
          bullets and a tailored cover letter.
        </p>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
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

        <div className="mt-6 flex items-center gap-4">
          <Button size="lg" disabled={loading} onClick={onAnalyse}>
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
  return (
    <div className="rounded-lg border border-border bg-card shadow-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          {icon}
          {label}
        </div>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[340px] resize-y rounded-none border-0 bg-transparent px-4 py-4 text-sm leading-relaxed shadow-none focus-visible:ring-0"
      />
      <div className="border-t border-border px-4 py-2 text-right text-[11px] text-muted-foreground">
        {value.trim().length} characters
      </div>
    </div>
  );
}
