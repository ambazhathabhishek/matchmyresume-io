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
import {
  defaultSampleId,
  getCombination,
  sampleCatalogue,
  sampleDemonstrationLabel,
} from "@/lib/sample-library";
import { SampleDownloads } from "@/components/sample-downloads";

export const Route = createFileRoute("/results")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { sample?: boolean; scenario?: string; candidate?: string } =>
    search.sample === true || search.sample === "true"
      ? {
          sample: true,
          ...(typeof search.candidate === "string"
            ? { candidate: search.candidate.slice(0, 100) }
            : {}),
          ...(typeof search.scenario === "string"
            ? { scenario: search.scenario.slice(0, 100) }
            : {}),
        }
      : {},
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
  const { sample, scenario, candidate } = Route.useSearch();
  const selectedSample = sample
    ? getCombination(candidate ?? scenario ?? defaultSampleId, scenario ?? defaultSampleId)
    : undefined;
  const sampleIndex = sampleCatalogue.findIndex((item) => item.id === selectedSample?.jobId);
  const [reviewedSample, setReviewedSample] = useState<string | undefined>();
  const data = sample ? selectedSample?.analysis : session.analysis;
  const confirmed = sample ? reviewedSample === selectedSample?.id : session.requirementsConfirmed;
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
          <h1 className="mt-3">{sample ? "Sample not found" : "No analysis yet"}</h1>
          <p>
            {sample
              ? "Choose a valid fictional resume and job from the catalogue. Unknown document IDs have no saved assessment."
              : "Start with your resume and a job description. Your alignment review and supported writing suggestions will appear here."}
          </p>
          <Button asChild className="min-h-11">
            <Link to="/">
              {sample ? "Use your resume" : "Start an analysis"}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Button>
          {sample && (
            <Link to="/samples" className="mm-back-link mt-4">
              Browse all ten samples
            </Link>
          )}
        </main>
        <div className="mm-container">
          <ProductFooter />
        </div>
      </div>
    );

  const holistic = data.rubricVersion === "holistic-ai-v1";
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
        {sample && selectedSample && (
          <aside className="mm-sample-banner mb-5" aria-label="Synthetic sample analysis">
            <p className="font-medium">{sampleDemonstrationLabel}</p>
            <h2 className="mt-3 text-lg font-medium">
              {selectedSample.company} · {selectedSample.role}
            </h2>
            <p className="mm-panel-description mt-2">
              Fictional candidate: {selectedSample.candidate}. This illustrative score is authored
              for this selected resume and role, not a hiring prediction.
            </p>
            <p className="mm-panel-description mt-2">
              This illustrative analysis uses fictional documents. It does not assess your resume,
              send documents to AI or consume credits. Your active inputs remain unchanged. Review
              the sample requirements and evidence below at any time.
            </p>
            <nav aria-label="Sample assessments" className="my-4 flex flex-wrap gap-5">
              <Link
                to="/samples"
                search={{ candidate: selectedSample.resumeId, job: selectedSample.jobId }}
                className="mm-back-link min-h-11"
              >
                Change resume or job
              </Link>
              {sampleIndex > 0 && (
                <Link
                  to="/results"
                  search={{
                    sample: true,
                    candidate: selectedSample.resumeId,
                    scenario: sampleCatalogue[sampleIndex - 1].id,
                  }}
                  className="mm-back-link min-h-11"
                >
                  Previous sample
                </Link>
              )}
              {sampleIndex < sampleCatalogue.length - 1 && (
                <Link
                  to="/results"
                  search={{
                    sample: true,
                    candidate: selectedSample.resumeId,
                    scenario: sampleCatalogue[sampleIndex + 1].id,
                  }}
                  className="mm-back-link min-h-11"
                >
                  Next sample
                </Link>
              )}
            </nav>
            <SampleDownloads
              resumeFile={selectedSample.resumeFile}
              jobFile={selectedSample.jobFile}
            />
            <details className="mm-coverage-summary">
              <summary>
                Inspect the synthetic source documents
                <ChevronDown className="mm-chevron" aria-hidden="true" />
              </summary>
              <div className="mm-comparison-grid mt-3">
                <div className="mm-source-quote">
                  <p className="mm-source-label">Synthetic resume</p>
                  <p className="whitespace-pre-wrap">{selectedSample.inputs.resume}</p>
                </div>
                <div className="mm-source-quote">
                  <p className="mm-source-label">Synthetic job description</p>
                  <p className="whitespace-pre-wrap">{selectedSample.inputs.job}</p>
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
              {data.matchScore !== null ? (
                <Dial score={data.matchScore} />
              ) : (
                <div className="mm-pending-score">
                  <CircleHelp size={24} aria-hidden="true" />
                  <span>{"Insufficient information"}</span>
                </div>
              )}
              <div className="mm-overview-copy">
                <p className="mm-step-label">
                  {sample
                    ? "Precomputed illustrative estimate"
                    : "Provisional AI-assisted estimate"}
                </p>
                <h3 className="mt-2">
                  {data.matchScore !== null
                    ? `${data.matchScore}% ${sample ? "illustrative" : "provisional"} alignment`
                    : data.verdict}
                </h3>
                <p>{data.summary}</p>
              </div>
            </div>
            <div className="mm-overview-stats" aria-label="Assessment summary">
              {(["strong", "partial", "transferable", "missing", "uncertain"] as const).map(
                (status) => (
                  <div key={status}>
                    <span className={`mm-stat-dot mm-stat-${status}`} aria-hidden="true" />
                    <strong>{data.skills.filter((skill) => skill.status === status).length}</strong>
                    <span>{status}</span>
                  </div>
                ),
              )}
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
                      {row.score === null
                        ? "Not applicable"
                        : !data.coverageSummary.sufficient
                          ? "Insufficient evidence"
                          : `${Math.round(row.score)}%`}
                    </strong>
                  </div>
                  <div
                    className="mm-category-track"
                    role={
                      data.coverageSummary.sufficient && row.score !== null ? "meter" : undefined
                    }
                    aria-label={row.category}
                    aria-valuemin={
                      data.coverageSummary.sufficient && row.score !== null ? 0 : undefined
                    }
                    aria-valuemax={
                      data.coverageSummary.sufficient && row.score !== null ? 100 : undefined
                    }
                    aria-valuenow={
                      data.coverageSummary.sufficient && row.score !== null ? row.score : undefined
                    }
                  >
                    <div
                      className="mm-category-fill"
                      style={{
                        width:
                          data.coverageSummary.sufficient && row.score !== null
                            ? `${row.score}%`
                            : "0%",
                      }}
                    />
                  </div>
                  <p className="mm-category-help">
                    {holistic ? row.assessment || "AI assessment" : `${row.weight}% base weight`} ·{" "}
                    {row.count} {row.count === 1 ? "criterion" : "criteria"}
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
                {holistic ? (
                  `${data.skills.length} key conclusions with original source references. ${sample ? "This precomputed example highlights selected evidence from the supplied fictional documents." : "The AI evaluates the complete documents; highlighted excerpts are not a coverage formula or an exhaustive eligibility audit."} `
                ) : (
                  <>
                    {data.coverageSummary.usableCriteria} distinct usable requirements ·{" "}
                    {Math.round(data.coverageSummary.ratio * 100)}% of relevant job excerpts usable
                    · {data.coverageSummary.unresolvedUnits} unresolved ·{" "}
                    {data.coverageSummary.contextUnits} background excerpts excluded.{" "}
                    {data.coverageSummary.duplicateUnits > 0 &&
                      `${data.coverageSummary.duplicateUnits} repeated excerpts are not counted twice.`}{" "}
                  </>
                )}
                Requirement review is optional and does not unlock or change the provisional score.
              </p>
              {data.warnings.length > 0 && (
                <p className="mm-notice mt-3">
                  <AlertCircle aria-hidden="true" />
                  <span>{data.warnings.join(" ")}</span>
                </p>
              )}
              <details className="mm-coverage-summary">
                <summary>
                  <FileText size={13} aria-hidden="true" />
                  Review requirements and source excerpts (optional)
                  <ChevronDown className="mm-chevron" aria-hidden="true" />
                </summary>
                <ul className="mm-coverage-list">
                  {data.coverage.map((unit, index) => (
                    <li key={unit.id} className="mm-source-quote">
                      <p className="mm-source-label">
                        Excerpt {index + 1} ·{" "}
                        {unit.kind === "requirement"
                          ? "Candidate requirement"
                          : unit.kind === "context"
                            ? "Background information"
                            : holistic
                              ? "Not cited in highlights"
                              : "Needs clarification"}
                      </p>
                      <blockquote>{unit.text}</blockquote>
                    </li>
                  ))}
                </ul>
                <div className="mm-review-check">
                  <label className="mm-consent">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(event) =>
                        sample
                          ? setReviewedSample(event.target.checked ? selectedSample?.id : undefined)
                          : update({ requirementsConfirmed: event.target.checked })
                      }
                    />
                    <span>
                      I reviewed the extracted requirements and evidence. This optional note does
                      not change the estimate.
                    </span>
                  </label>
                </div>
              </details>
              <details className="mm-methodology">
                <summary>How this score works</summary>
                <div className="mm-details-copy space-y-3">
                  <p>
                    Provisional document alignment, not an ATS result, hiring probability or
                    recruiter decision. AI classification and semantic judgments can vary. Source
                    quotations verify the original text, not perfect factual relevance.
                  </p>
                  {holistic ? (
                    <>
                      <p>
                        {sample
                          ? "This fictional assessment was authored in advance using the holistic result architecture and supplied selected documents. Overall and category scores are illustrative judgements, not model inference or a deterministic formula. No AI request occurs when viewing it."
                          : "The AI acts as a senior recruiter and assesses the complete resume against this specific job, including equivalent terminology, transferable experience, seniority and essential gaps. The overall score and category assessments come from the model; no fixed credit schedule, weighted sum or coverage multiplier replaces its judgement."}
                      </p>
                      <p>
                        Local checks validate source references and protected facts. Unverifiable
                        writing is omitted sentence by sentence where possible; an explicit factual
                        conflict can withhold the score without discarding usable results. The
                        estimate can vary between AI requests, is not proof of eligibility, and
                        requires your review.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        Rubric {data.rubricVersion}: strong = 1, partial = 0.5, transferable = 0.25,
                        missing or uncertain = 0. Required criteria weigh 1; preferred criteria 0.25
                        within each category. Existing category weights are normalized over
                        applicable criteria. Categories without requirements are not assigned a
                        score.
                      </p>
                      <p>
                        At least two distinct usable requirements, a resume with at least six words,
                        and at least 50% usable non-background job excerpts are needed. The weighted
                        estimate is multiplied by usable coverage, so unresolved content reduces the
                        estimate instead of silently inflating it. Missing and uncertain criteria
                        remain zero-credit denominator items. Arithmetic is reproducible for the
                        same validated criteria.
                      </p>
                    </>
                  )}
                </div>
              </details>
            </div>
          </Section>
          <Section
            title="Requirements & source evidence"
            icon={<Briefcase size={15} />}
            action={<span className="mm-mini-label">{data.skills.length} criteria reviewed</span>}
          >
            <details className="mm-panel-body">
              <summary className="mm-panel-description">
                Inspect requirement matches and original evidence
              </summary>
              <div className="mm-evidence-wrap mt-4">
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
            </details>
          </Section>
          <Section title="Keywords to review" icon={<CircleHelp size={15} />}>
            <div className="mm-panel-body">
              <p className="mm-panel-description mb-4">
                Use these suggestions to explain genuine experience or plan development. Never add
                qualifications you do not possess.
              </p>
              {data.recommendations.length === 0 && (
                <p className="mm-panel-description">
                  No genuine gaps or terminology suggestions were identified in the extracted
                  requirements. This does not guarantee that the extraction is complete.
                </p>
              )}
              <div className="mm-coverage-list">
                {data.recommendations.map((item, index) => (
                  <div key={index} className="mm-source-quote">
                    <p>
                      <strong>{item.keyword}</strong> ·{" "}
                      {item.kind === "missing"
                        ? "Missing experience"
                        : item.kind === "wording"
                          ? "Existing experience, different wording"
                          : "Stronger evidence needed"}
                    </p>
                    <p className="mt-2">{item.explanation}</p>
                  </div>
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
              {sample
                ? "This is a precomputed fictional cover-letter draft for this sample pair."
                : "This AI-assisted draft uses supported resume facts for your application."}{" "}
              Review each statement against the original sources below, personalize the sign-off,
              and verify facts before sending. Automated safeguards can miss errors.
            </p>
            {data.coverLetterSources.length > 0 &&
              data.coverLetterSources.every((paragraph) => paragraph.jobQuotes.length === 0) && (
                <p className="mm-panel-description mm-panel-body">
                  Limited background draft: the facts below do not assert that missing job
                  requirements are met.
                </p>
              )}
            <div className="mm-letter-wrap">
              <div className="mm-letter">
                <div className="mm-letter-meta">
                  <FileText size={13} aria-hidden="true" />
                  <span>Your cover letter</span>
                  <span className="ml-auto">Draft for review</span>
                </div>
                <p className="mm-letter-copy">
                  {data.coverLetter ||
                    "No sufficiently supported factual body could be validated. Add clear examples of your verified experience and try again."}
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
                        {paragraph.jobQuotes.length === 0 && (
                          <p>
                            This describes original resume background, not a claim that a job
                            requirement is met.
                          </p>
                        )}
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
              {data.writingWarnings.length > 0 && (
                <details className="mm-coverage-summary">
                  <summary>About omitted or alternative wording</summary>
                  <ul className="mm-coverage-list">
                    {data.writingWarnings.map((warning, index) => (
                      <li className="mm-panel-description" key={index}>
                        {warning}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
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

function StatusChip({
  status,
}: {
  status: "strong" | "partial" | "transferable" | "missing" | "uncertain";
}) {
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
