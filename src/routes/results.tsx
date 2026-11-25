import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FileText,
  ChartNoAxesCombined,
  ListChecks,
  ShieldCheck,
  CircleHelp,
  LockKeyhole,
  Trash2,
  ChevronDown,
  AlertCircle,
  Minus,
  PencilLine,
  Briefcase,
} from "lucide-react";
import { ProductHeader, ProductFooter } from "@/components/workspace-shell";
import { useSession } from "@/lib/session-context";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sampleAnalysis, sampleInputs } from "@/lib/sample-analysis";

const syntheticAnalysis = sampleAnalysis();

export const Route = createFileRoute("/results")({
  validateSearch: (search: Record<string, unknown>): { sample?: boolean } =>
    search.sample === true || search.sample === "true" ? { sample: true } : {},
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
  const { sample } = Route.useSearch();
  const [sampleConfirmed, setSampleConfirmed] = useState(false);
  const data = sample ? syntheticAnalysis : session.analysis;
  const confirmed = sample ? sampleConfirmed : session.requirementsConfirmed;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready)
    return (
      <div className="mm-page">
        <ProductHeader />
        <main className="mm-empty">
          <div className="mm-empty-icon">
            <ChartNoAxesCombined size={23} aria-hidden="true" />
          </div>
          <p role="status">Loading your results…</p>
        </main>
      </div>
    );

  if (!data)
    return (
      <div className="mm-page">
        <ProductHeader />
        <main className="mm-empty">
          <div className="mm-empty-icon">
            <FileText size={25} aria-hidden="true" />
          </div>
          <p className="mm-eyebrow">A clearer next step</p>
          <h1 className="mt-3">No analysis yet</h1>
          <p>
            Start with your resume and a job description. Your alignment review and supported
            writing suggestions will appear here.
          </p>
          <Button asChild className="min-h-11">
            <Link to="/">
              Start an analysis
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Button>
        </main>
        <div className="mm-container">
          <ProductFooter />
        </div>
      </div>
    );

  return (
    <div className="mm-page">
      <ProductHeader
        actions={
          <>
            <Link to="/" className="mm-back-link">
              <ArrowLeft size={13} aria-hidden="true" />
              {sample ? "Use your resume" : "Edit inputs"}
            </Link>
            {!sample && (
              <Button
                size="sm"
                variant="ghost"
                className="mm-quiet-button"
                onClick={() => {
                  clear();
                }}
              >
                <Trash2 size={13} aria-hidden="true" />
                Clear session
              </Button>
            )}
          </>
        }
      />
      <main className="mm-results mm-container">
        {sample && (
          <aside className="mm-sample-banner mb-5" aria-label="Synthetic sample analysis">
            <p className="font-medium">Synthetic sample — not a live AI result</p>
            <p className="mm-panel-description mt-2">
              This illustrative analysis uses fictional documents. It does not assess your resume,
              send documents to AI or consume credits. Your active inputs remain unchanged. Review
              the sample requirements below to reveal its alignment estimate.
            </p>
            <details className="mm-coverage-summary">
              <summary>
                Inspect the synthetic source documents
                <ChevronDown className="mm-chevron" aria-hidden="true" />
              </summary>
              <div className="mm-comparison-grid mt-3">
                <div className="mm-source-quote">
                  <p className="mm-source-label">Synthetic resume</p>
                  <p className="whitespace-pre-wrap">{sampleInputs.resume}</p>
                </div>
                <div className="mm-source-quote">
                  <p className="mm-source-label">Synthetic job description</p>
                  <p className="whitespace-pre-wrap">{sampleInputs.job}</p>
                </div>
              </div>
            </details>
          </aside>
        )}
        <div className="mm-results-heading">
          <div>
            <p className="mm-eyebrow">
              <span className="mm-eyebrow-dot" aria-hidden="true" />
              Your application insights
            </p>
            <h1>Your next move, in focus.</h1>
            <p className="mm-subtle mt-2">
              Understand the match. See the evidence. Refine your story.
            </p>
          </div>
          <span className="mm-results-meta">
            <LockKeyhole size={12} aria-hidden="true" />
            {sample ? "Synthetic sample" : "Active session only"}
          </span>
        </div>
        <div className="mm-dashboard-top">
          <section className="mm-panel" aria-labelledby="match-overview-title">
            <div className="mm-panel-heading">
              <h2 id="match-overview-title">Match overview</h2>
              <span className="mm-mini-label">RESUME ↔ ROLE</span>
            </div>
            <div className="mm-overview-body">
              {confirmed && data.matchScore !== null ? (
                <Dial score={data.matchScore} />
              ) : (
                <div className="mm-pending-score">
                  <CircleHelp size={24} aria-hidden="true" />
                  <span>{data.matchScore === null ? "Score withheld" : "Review required"}</span>
                </div>
              )}
              <div className="mm-overview-copy">
                <p className="mm-step-label">Resume-to-job alignment</p>
                <h3 className="mt-2">
                  {confirmed && data.matchScore !== null
                    ? `${data.matchScore}% alignment with reviewed requirements`
                    : data.verdict}
                </h3>
                <p>{data.summary}</p>
              </div>
            </div>
            <div className="mm-overview-stats" aria-label="Assessment summary">
              {(["strong", "partial", "missing", "uncertain"] as const).map((status) => (
                <div key={status}>
                  <span className={`mm-stat-dot mm-stat-${status}`} aria-hidden="true" />
                  <strong>{data.skills.filter((skill) => skill.status === status).length}</strong>
                  <span>{status}</span>
                </div>
              ))}
            </div>
            <p className="mm-score-note">
              <CircleHelp aria-hidden="true" />
              Alignment measures the evidence in your documents. It is not a hiring probability or
              an actual ATS result.
            </p>
          </section>
          <section className="mm-panel" aria-labelledby="category-title">
            <div className="mm-panel-heading">
              <h2 id="category-title">Category breakdown</h2>
              <ChartNoAxesCombined size={15} className="text-muted-foreground" aria-hidden="true" />
            </div>
            <ul className="mm-category-list">
              {data.breakdown.map((row) => (
                <li key={row.category}>
                  <div className="mm-category-label">
                    <span>{row.category}</span>
                    <strong>
                      {!confirmed
                        ? "Awaiting review"
                        : row.score === null
                          ? "Not assessed"
                          : `${Math.round(row.score)}%`}
                    </strong>
                  </div>
                  <div
                    className="mm-category-track"
                    role={confirmed && row.score !== null ? "meter" : undefined}
                    aria-label={row.category}
                    aria-valuemin={confirmed && row.score !== null ? 0 : undefined}
                    aria-valuemax={confirmed && row.score !== null ? 100 : undefined}
                    aria-valuenow={confirmed && row.score !== null ? row.score : undefined}
                  >
                    <div
                      className="mm-category-fill"
                      style={{ width: confirmed && row.score !== null ? `${row.score}%` : "0%" }}
                    />
                  </div>
                  <p className="mm-category-help">
                    {row.weight}% base weight · {row.count}{" "}
                    {row.count === 1 ? "criterion" : "criteria"}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="mm-section-stack">
          <Section
            title="Review job-requirement coverage"
            icon={<ListChecks size={15} />}
            className="mm-coverage"
          >
            <div className="mm-panel-body">
              <p className="mm-panel-description">
                Every job source unit is listed below, including context excluded from the score.
                Check for omitted requirements, incorrect priorities, and ambiguous matches. If
                anything is wrong, use Edit inputs to clarify the job or resume and analyse again.
                Source accounting and AI review cannot prove completeness.
              </p>
              {data.warnings.map((warning, index) => (
                <p role="alert" key={index} className="mm-notice mt-3">
                  <AlertCircle aria-hidden="true" />
                  {warning}
                </p>
              ))}
              <details className="mm-coverage-summary">
                <summary>
                  <FileText size={13} aria-hidden="true" />
                  Inspect all {data.coverage.length} job source units
                  <ChevronDown className="mm-chevron" aria-hidden="true" />
                </summary>
                <ul className="mm-coverage-list">
                  {data.coverage.map((unit) => (
                    <li key={unit.id} className="mm-source-quote">
                      <p className="mm-source-label">
                        {unit.id} · {unit.kind}
                      </p>
                      <blockquote>{unit.text}</blockquote>
                    </li>
                  ))}
                </ul>
              </details>
              <div className="mm-review-check">
                <label className="mm-consent">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={data.matchScore === null}
                    onChange={(event) =>
                      sample
                        ? setSampleConfirmed(event.target.checked)
                        : update({ requirementsConfirmed: event.target.checked })
                    }
                  />
                  <span>
                    I reviewed all extracted requirements, excluded context, priorities and evidence
                    below. They represent this job accurately enough to show an alignment estimate.
                  </span>
                </label>
              </div>
              {data.matchScore === null && (
                <p className="mm-panel-description mt-3">
                  Incomplete or uncertain extraction cannot receive a score. Edit the source text
                  and analyse again; the review checkbox cannot override this restriction.
                </p>
              )}
              <details className="mm-methodology">
                <summary>How this score works</summary>
                <div className="mm-details-copy space-y-3">
                  <p>
                    Document alignment estimate, not a hiring probability or an actual ATS result.
                    AI selects and classifies criteria; repeated runs can differ. Exact quotations
                    verify the source text, not the relevance of the AI judgment. Review every row.
                  </p>
                  <p>
                    Rubric {data.rubricVersion}: strong = 1, partial = 0.5, missing or uncertain =
                    0. Required criteria have weight 1 and preferred criteria 0.25 within each
                    category. After all source units are accounted for and you confirm coverage,
                    categories with no applicable extracted requirements are excluded and remaining
                    weights are normalized. Any extraction warning withholds the score. Arithmetic
                    is deterministic for the same assessed criteria. Completeness is not guaranteed.
                  </p>
                </div>
              </details>
            </div>
          </Section>
          <Section
            title="Requirements & source evidence"
            icon={<Briefcase size={15} />}
            action={<span className="mm-mini-label">{data.skills.length} criteria reviewed</span>}
          >
            <div className="mm-evidence-wrap">
              <table className="mm-evidence-table">
                <caption className="sr-only">
                  Job requirements compared with your resume evidence and assessment status
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Criterion</th>
                    <th scope="col">Job requires</th>
                    <th scope="col">Your resume</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.skills.map((skill, index) => (
                    <tr key={index}>
                      <td className="mm-criterion">{skill.keyword}</td>
                      <td data-label="Job requirement">
                        <span className="mm-priority">
                          {skill.priority === "required" ? "Required" : "Preferred"}
                        </span>
                        <blockquote>“{skill.jobQuote}”</blockquote>
                      </td>
                      <td data-label="Resume evidence">
                        {skill.resumeQuote
                          ? `“${skill.resumeQuote}”`
                          : "No supporting evidence identified."}
                        {skill.evidenceWarning && (
                          <p className="mm-evidence-warning">{skill.evidenceWarning}</p>
                        )}
                      </td>
                      <td>
                        <StatusChip status={skill.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
          <Section title="Keywords to review" icon={<CircleHelp size={15} />}>
            <div className="mm-panel-body">
              <p className="mm-panel-description mb-4">
                Terms found in the job description with no verified mention in your resume. Add them
                only when they reflect your actual experience.
              </p>
              <div className="mm-keywords">
                {data.missingKeywords.length === 0 && (
                  <p className="mm-panel-description">
                    No verified missing keywords in the extracted criteria.
                  </p>
                )}
                {data.missingKeywords.map((keyword) => (
                  <span key={keyword} className="mm-keyword">
                    <Minus size={11} aria-hidden="true" />
                    {keyword}
                  </span>
                ))}
              </div>
            </div>
          </Section>
          <Section title="Suggested bullet improvements" icon={<PencilLine size={15} />}>
            <p className="mm-panel-description mm-panel-body">
              Suggestions aim to improve clarity and professional wording while preserving your
              facts. Review ownership, qualifications, negations and metrics; automated checks do
              not guarantee accuracy. Copy a suggestion only after reviewing it.
            </p>
            {data.bulletRewrites.length === 0 && (
              <p className="mm-panel-description mm-panel-body">
                No supported bullet improvements were returned. Ambiguous or unsupported suggestions
                are withheld; your original resume is unchanged.
              </p>
            )}
            {data.bulletRewrites.map((bullet, index) => (
              <div key={index} className="mm-comparison">
                <div className="mm-comparison-title">
                  <span>Suggestion {String(index + 1).padStart(2, "0")}</span>
                  <CopyButton text={bullet.after} />
                </div>
                <div className="mm-comparison-grid">
                  <div className="mm-original">
                    <span className="mm-comparison-label">
                      <FileText size={11} aria-hidden="true" />
                      Original
                    </span>
                    <p>{bullet.before}</p>
                  </div>
                  <div className="mm-suggestion">
                    <span className="mm-comparison-label">
                      <PencilLine size={11} aria-hidden="true" />
                      Suggested
                    </span>
                    <p>{bullet.after}</p>
                  </div>
                </div>
                <p className="mm-comparison-reason">
                  {bullet.why} · Review before using this suggestion.
                </p>
              </div>
            ))}
          </Section>
          <Section
            title="Tailored cover-letter draft"
            icon={<FileText size={15} />}
            action={data.coverLetter ? <CopyButton text={data.coverLetter} /> : undefined}
          >
            <p className="mm-panel-description mm-panel-body">
              This AI-assisted draft emphasizes supported resume facts relevant to the job. Review
              each statement against the original sources below, personalize the sign-off, and
              verify facts before sending. Automated safeguards can miss errors.
            </p>
            <div className="mm-letter-wrap">
              <div className="mm-letter">
                <div className="mm-letter-meta">
                  <FileText size={13} aria-hidden="true" />
                  <span>Your cover letter</span>
                  <span className="ml-auto">Draft for review</span>
                </div>
                <p className="mm-letter-copy">
                  {data.coverLetter ||
                    "No supporting evidence was found for a draft. Start from your own verified experience."}
                </p>
              </div>
              {data.coverLetterSources.length > 0 && (
                <details className="mm-coverage-summary">
                  <summary>
                    <ShieldCheck size={13} aria-hidden="true" />
                    Compare draft paragraphs with original evidence
                    <ChevronDown className="mm-chevron" aria-hidden="true" />
                  </summary>
                  <div className="mm-coverage-list">
                    {data.coverLetterSources.map((paragraph, index) => (
                      <div key={index} className="mm-source-quote">
                        <p className="mm-source-label">Suggested paragraph {index + 1}</p>
                        <p>{paragraph.text}</p>
                        <p className="mm-source-label mt-4">Original resume evidence</p>
                        {paragraph.resumeQuotes.map((quote, index) => (
                          <blockquote key={index} className="mt-1 whitespace-pre-wrap">
                            “{quote}”
                          </blockquote>
                        ))}
                        <p className="mm-source-label mt-4">Job context</p>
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
                <p key={index} className="mm-notice mt-3">
                  <AlertCircle aria-hidden="true" />
                  {warning}
                </p>
              ))}
            </div>
          </Section>
        </div>
      </main>
      <div className="mm-container">
        <ProductFooter />
      </div>
    </div>
  );
}

function Section({
  title,
  icon,
  action,
  children,
  className = "",
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`mm-panel ${className}`}>
      <div className="mm-panel-heading">
        <h2 className="flex items-center gap-2">
          <span className="text-muted-foreground" aria-hidden="true">
            {icon}
          </span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function StatusChip({ status }: { status: "strong" | "partial" | "missing" | "uncertain" }) {
  return (
    <span className={`mm-status mm-status-${status}`}>
      <span className="mm-status-dot" aria-hidden="true" />
      {status}
    </span>
  );
}

function Dial({ score }: { score: number }) {
  const r = 68;
  const c = 2 * Math.PI * r;
  return (
    <div className="mm-dial" role="img" aria-label={`${score} out of 100 alignment`}>
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#29304a" strokeWidth="7" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="#a1aaff"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (Math.min(100, Math.max(0, score)) / 100) * c}
        />
      </svg>
      <div className="mm-dial-value" aria-hidden="true">
        <strong>{score}</strong>
        <span>out of 100</span>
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
      className="mm-copy-button"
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
      {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </Button>
  );
}
