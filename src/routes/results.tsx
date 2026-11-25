import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy } from "lucide-react";
import type { Analysis } from "@/lib/analysis-schema";
import { useSession } from "@/lib/session-context";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Your match results — MatchMyResume" },
      {
        name: "description",
        content:
          "Match score, skills comparison, missing keywords, bullet rewrites and a tailored cover letter for your target role.",
      },
      { property: "og:title", content: "Your match results — MatchMyResume" },
      {
        property: "og:description",
        content: "Match score, skills gap, missing keywords, rewritten bullets and a cover letter.",
      },
    ],
  }),
  component: Results,
});

function Results() {
  const { session, update, clear } = useSession();
  const data = session.analysis;
  const confirmed = session.requirementsConfirmed;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready)
    return (
      <p role="status" className="p-8 text-sm text-muted-foreground">
        Loading your results…
      </p>
    );

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-subtle px-6">
        <div className="max-w-sm text-center">
          <h1 className="text-lg font-semibold text-foreground">No analysis yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Run an analysis first to see your match results.
          </p>
          <Button asChild className="mt-5">
            <Link to="/">Start an analysis</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-subtle pb-20">
      <header className="border-b border-border bg-background">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:px-6">
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            Match<span className="text-primary">My</span>Resume
          </span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Edit inputs
          </Link>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl justify-end px-4 pt-4 sm:px-6">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            clear();
          }}
        >
          Clear session
        </Button>
      </div>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
        <Section>
          <div className="flex flex-col items-center gap-6 p-5 text-center sm:p-8 md:flex-row md:items-center md:gap-12 md:text-left">
            {confirmed && data.matchScore !== null ? (
              <Dial score={data.matchScore} />
            ) : (
              <div className="rounded-lg border border-border p-5 text-sm text-muted-foreground">
                {data.matchScore === null ? "Score withheld" : "Review required"}
              </div>
            )}
            <div className="min-w-0 max-w-xl">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Verdict
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {confirmed && data.matchScore !== null
                  ? `${data.matchScore}% alignment with reviewed requirements`
                  : data.verdict}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{data.summary}</p>
            </div>
          </div>
        </Section>

        <Section title="Review job-requirement coverage">
          <div className="space-y-4 px-4 pb-5 text-sm sm:px-6">
            <p className="text-muted-foreground">
              Every job source unit is listed below, including context excluded from the score.
              Check for omitted requirements, incorrect priorities, and ambiguous matches. If
              anything is wrong, use Edit inputs to clarify the job or resume and analyse again.
              Source accounting and AI review cannot prove completeness.
            </p>
            {data.warnings.map((warning, index) => (
              <p role="alert" key={index} className="text-destructive">
                {warning}
              </p>
            ))}
            <details>
              <summary className="cursor-pointer font-medium">
                Inspect all {data.coverage.length} job source units
              </summary>
              <ul className="mt-3 space-y-3">
                {data.coverage.map((unit) => (
                  <li key={unit.id} className="rounded-md border border-border p-3">
                    <p className="text-xs font-medium uppercase text-muted-foreground">
                      {unit.id} · {unit.kind}
                    </p>
                    <blockquote className="mt-1 whitespace-pre-wrap">{unit.text}</blockquote>
                  </li>
                ))}
              </ul>
            </details>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 accent-primary"
                checked={confirmed}
                disabled={data.matchScore === null}
                onChange={(event) => update({ requirementsConfirmed: event.target.checked })}
              />
              <span>
                I reviewed all extracted requirements, excluded context, priorities and evidence
                below. They represent this job accurately enough to show an alignment estimate.
              </span>
            </label>
            {data.matchScore === null && (
              <p className="text-muted-foreground">
                Incomplete or uncertain extraction cannot receive a score. Edit the source text and
                analyse again; the review checkbox cannot override this restriction.
              </p>
            )}
          </div>
        </Section>
        <Section title="How this score works">
          <div className="space-y-4 px-4 pb-5 text-sm text-muted-foreground sm:px-6">
            <p>
              Document alignment estimate, not a hiring probability or an actual ATS result. AI
              selects and classifies criteria; repeated runs can differ. Exact quotations verify the
              source text, not the relevance of the AI judgment. Review every row.
            </p>
            <p>
              Rubric {data.rubricVersion}: strong = 1, partial = 0.5, missing or uncertain = 0.
              Required criteria have weight 1 and preferred criteria 0.25 within each category.
              After all source units are accounted for and you confirm coverage, categories with no
              applicable extracted requirements are excluded and remaining weights are normalized.
              Any extraction warning withholds the score. Arithmetic is deterministic for the same
              assessed criteria. Completeness is not guaranteed.
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.breakdown.map((row) => (
                <li key={row.category} className="rounded-md border border-border p-3">
                  <span className="font-medium text-foreground">{row.category}</span> · {row.weight}
                  % base weight
                  <br />
                  {!confirmed
                    ? `${row.count} criteria · awaiting your review`
                    : row.score === null
                      ? "No applicable extracted criteria"
                      : `${Math.round(row.score)}% · ${row.count} criteria`}
                </li>
              ))}
            </ul>
          </div>
        </Section>
        <Section title="Requirements & source evidence">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium sm:px-6">
                    Criterion
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium sm:px-6">
                    Job requires
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium sm:px-6">
                    Your resume
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium sm:px-6">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.skills.map((s, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="px-4 py-4 sm:px-6 font-medium text-foreground">{s.keyword}</td>
                    <td className="px-4 py-4 sm:px-6 text-muted-foreground">
                      {s.priority === "required" ? "Required" : "Preferred"}
                      <blockquote className="mt-2 text-xs leading-relaxed">
                        “{s.jobQuote}”
                      </blockquote>
                    </td>
                    <td className="px-4 py-4 sm:px-6 text-muted-foreground">
                      {s.resumeQuote ? `“${s.resumeQuote}”` : "No supporting evidence identified."}
                      {s.evidenceWarning && (
                        <p className="mt-2 text-xs text-destructive">{s.evidenceWarning}</p>
                      )}
                    </td>
                    <td className="px-4 py-4 sm:px-6">
                      <StatusChip status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Keywords to review">
          <div className="flex flex-wrap gap-2 px-4 pb-5 sm:px-6 sm:pb-6">
            {data.missingKeywords.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No verified missing keywords in the extracted criteria.
              </p>
            )}
            {data.missingKeywords.map((k) => (
              <span
                key={k}
                className="rounded-full bg-danger-soft px-3 py-1 text-xs font-medium text-danger-soft-foreground"
              >
                {k}
              </span>
            ))}
          </div>
        </Section>

        <Section title="Suggested bullet improvements">
          <div className="divide-y divide-border">
            <p className="px-4 py-4 text-sm text-muted-foreground sm:px-6">
              Suggestions aim to improve clarity and professional wording while preserving your
              facts. Review ownership, qualifications, negations and metrics; automated checks do
              not guarantee accuracy. Copy a suggestion only after reviewing it.
            </p>
            {data.bulletRewrites.length === 0 && (
              <p className="px-4 pb-4 text-sm text-muted-foreground sm:px-6">
                No supported bullet improvements were returned. Ambiguous or unsupported suggestions
                are withheld; your original resume is unchanged.
              </p>
            )}
            {data.bulletRewrites.map((b, i) => (
              <div key={i} className="grid gap-4 px-4 py-5 sm:px-6 sm:py-6 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Original
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {b.before}
                  </p>
                </div>
                <div className="rounded-md border border-primary/25 bg-accent p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-accent-foreground">
                    Suggested
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground">{b.after}</p>
                  <p className="mt-3 text-xs text-muted-foreground">{b.why}</p>
                  <div className="mt-3">
                    <CopyButton text={b.after} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="Tailored cover-letter draft"
          action={data.coverLetter ? <CopyButton text={data.coverLetter} /> : undefined}
        >
          <p className="px-4 pb-4 text-sm text-muted-foreground sm:px-6">
            This AI-assisted draft emphasizes supported resume facts relevant to the job. Review
            each statement against the original sources below, personalize the sign-off, and verify
            facts before sending. Automated safeguards can miss errors.
          </p>
          <p className="whitespace-pre-wrap px-4 pb-5 sm:px-6 sm:pb-6 text-sm leading-7 text-foreground">
            {data.coverLetter ||
              "No supporting evidence was found for a draft. Start from your own verified experience."}
          </p>
          {data.coverLetterSources.length > 0 && (
            <details className="px-4 pb-5 text-sm sm:px-6">
              <summary className="cursor-pointer font-medium">
                Compare draft paragraphs with original evidence
              </summary>
              <div className="mt-3 space-y-4">
                {data.coverLetterSources.map((paragraph, index) => (
                  <div key={index} className="rounded-md border border-border p-3">
                    <p className="font-medium">Suggested paragraph {index + 1}</p>
                    <p className="mt-2">{paragraph.text}</p>
                    <p className="mt-3 text-xs uppercase text-muted-foreground">
                      Original resume evidence
                    </p>
                    {paragraph.resumeQuotes.map((quote, index) => (
                      <blockquote key={index} className="mt-1 whitespace-pre-wrap">
                        “{quote}”
                      </blockquote>
                    ))}
                    <p className="mt-3 text-xs uppercase text-muted-foreground">Job context</p>
                    {paragraph.jobQuotes.map((quote, index) => (
                      <blockquote key={index} className="mt-1">
                        “{quote}”
                      </blockquote>
                    ))}
                  </div>
                ))}
              </div>
            </details>
          )}
          {data.writingWarnings.map((warning, index) => (
            <p key={index} className="px-4 pb-3 text-sm text-muted-foreground sm:px-6">
              {warning}
            </p>
          ))}
        </Section>
      </main>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
      {title && (
        <div className="flex items-center justify-between border-b border-border px-4 py-4 sm:px-6">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function StatusChip({ status }: { status: "strong" | "partial" | "missing" | "uncertain" }) {
  const map = {
    strong: "bg-accent text-accent-foreground",
    partial: "bg-warn-soft text-warn-soft-foreground",
    missing: "bg-danger-soft text-danger-soft-foreground",
    uncertain: "bg-warn-soft text-warn-soft-foreground",
  } as const;
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${map[status]}`}>
      {status}
    </span>
  );
}

function Dial({ score }: { score: number }) {
  const r = 68;
  const c = 2 * Math.PI * r;
  const [offset, setOffset] = useState(c);

  useEffect(() => {
    const t = setTimeout(() => setOffset(c - (Math.min(100, Math.max(0, score)) / 100) * c), 80);
    return () => clearTimeout(t);
  }, [score, c]);

  return (
    <div className="relative h-[150px] w-[150px] shrink-0 sm:h-[180px] sm:w-[180px]">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--border)" strokeWidth="12" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-semibold sm:text-5xl tracking-tight text-foreground tabular-nums">
          {score}
        </span>
        <span className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
          Alignment
        </span>
      </div>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          toast.error("Clipboard unavailable. Select and copy the text manually.");
        }
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}
