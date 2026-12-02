import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ProductHeader, ProductFooter } from "@/components/workspace-shell";
import { SampleDownloads } from "@/components/sample-downloads";
import {
  sampleCatalogue,
  defaultSampleId,
  getCombination,
  sampleDemonstrationLabel,
} from "@/lib/sample-library";

export const Route = createFileRoute("/samples")({
  validateSearch: (search: Record<string, unknown>): { candidate?: string; job?: string } => ({
    ...(typeof search.candidate === "string" ? { candidate: search.candidate.slice(0, 100) } : {}),
    ...(typeof search.job === "string" ? { job: search.job.slice(0, 100) } : {}),
  }),
  head: () => ({ meta: [{ title: "Fictional sample library — MatchMyResume" }] }),
  component: SampleLibrary,
});
function SampleLibrary() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/samples" });
  const candidateId = search.candidate ?? defaultSampleId;
  const jobId = search.job ?? defaultSampleId;
  const selected = getCombination(candidateId, jobId);
  const candidate = sampleCatalogue.find((item) => item.id === candidateId);
  const job = sampleCatalogue.find((item) => item.id === jobId);
  return (
    <div className="mm-page">
      <ProductHeader
        actions={
          <Link to="/" className="mm-back-link">
            <ArrowLeft size={13} aria-hidden="true" />
            Use your resume
          </Link>
        }
      />
      <main className="mm-results mm-container">
        <div className="mm-results-heading">
          <div>
            <p className="mm-eyebrow">Fictional portfolio demonstrations</p>
            <h1>Ten resumes. Ten roles.</h1>
            <p className="mm-subtle mt-2">
              Explore 100 saved assessments, with the original fictional documents and traceable
              evidence.
            </p>
          </div>
        </div>
        <aside className="mm-sample-banner mb-5" aria-label="About these samples">
          <p className="font-medium">{sampleDemonstrationLabel}</p>
          <p className="mm-panel-description mt-2">
            Every company, candidate, document and result in this library is fictional. Scores are
            illustrative portfolio demonstrations, not live AI evaluations or hiring predictions.
            Your personal inputs stay separate and unchanged.
          </p>
          <p className="mm-panel-description mt-2">
            Any of the ten resumes can be paired with any of the ten roles. All 100 results are
            saved in advance. Selecting and viewing them makes no AI or extraction request and
            consumes no provider credits.
          </p>
          <p className="mm-panel-description mt-2">
            The ZIP supplies one original Word collection containing all ten job descriptions. Each
            resume downloads separately; the job-description link downloads that unchanged
            collection. The corresponding description is also readable in each assessment.
          </p>
        </aside>
        <section className="mm-panel mb-5" aria-labelledby="combination-title">
          <div className="mm-panel-heading">
            <h2 id="combination-title">Build your sample comparison</h2>
            <span className="mm-mini-label">10 × 10</span>
          </div>
          <div className="mm-panel-body space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <label htmlFor="sample-resume" className="mm-source-label">
                  Resume selector
                </label>
                <select
                  id="sample-resume"
                  value={candidateId}
                  className="w-full min-w-0 min-h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  onChange={(event) =>
                    void navigate({
                      search: { candidate: event.target.value, job: jobId },
                      replace: true,
                    })
                  }
                >
                  {!candidate && <option value={candidateId}>Choose a valid resume</option>}
                  {sampleCatalogue.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.candidate} — {item.background}
                    </option>
                  ))}
                </select>
                {candidate && (
                  <p className="mm-panel-description">
                    {candidate.candidate} · {candidate.background}
                  </p>
                )}
              </div>
              <div className="min-w-0 space-y-2">
                <label htmlFor="sample-job" className="mm-source-label">
                  Job-description selector
                </label>
                <select
                  id="sample-job"
                  value={jobId}
                  className="w-full min-w-0 min-h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  onChange={(event) =>
                    void navigate({
                      search: { candidate: candidateId, job: event.target.value },
                      replace: true,
                    })
                  }
                >
                  {!job && <option value={jobId}>Choose a valid job description</option>}
                  {sampleCatalogue.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.company} — {item.role} — {item.industry}
                    </option>
                  ))}
                </select>
                {job && (
                  <p className="mm-panel-description">
                    {job.company} · {job.role} · {job.industry}
                  </p>
                )}
              </div>
            </div>
            {selected ? (
              <>
                <p className="mm-panel-description" aria-live="polite">
                  Selected comparison: {selected.candidate} → {selected.role} at {selected.company}.
                </p>
                <Link
                  to="/results"
                  search={{ sample: true, candidate: candidateId, scenario: jobId }}
                  className="mm-back-link min-h-11"
                >
                  View selected assessment
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <SampleDownloads resumeFile={selected.resumeFile} jobFile={selected.jobFile} />
              </>
            ) : (
              <p role="status" className="mm-panel-description">
                No saved assessment exists for these document IDs. Choose a valid resume and job
                description.
              </p>
            )}
          </div>
        </section>
        <h2 className="mb-5 text-lg font-medium">Original matching pairs</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {sampleCatalogue.map((sample) => (
            <article
              key={sample.id}
              className="mm-panel min-w-0"
              aria-labelledby={`sample-${sample.id}`}
            >
              <div className="mm-panel-body space-y-4">
                <p className="mm-step-label">{sample.number} · Fictional company</p>
                <h2 id={`sample-${sample.id}`} className="text-lg font-medium">
                  {sample.company}
                </h2>
                <p className="mm-subtle">{sample.role}</p>
                <p className="mm-panel-description">Fictional candidate: {sample.candidate}</p>
                <p className="mm-panel-description">
                  <span className="text-xl font-medium text-foreground">{sample.score}/100</span> ·
                  Illustrative holistic alignment
                </p>
                <Link
                  to="/results"
                  search={{ sample: true, candidate: sample.id, scenario: sample.id }}
                  className="mm-back-link min-h-11"
                  aria-label={`View ${sample.company} assessment`}
                >
                  View assessment
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <SampleDownloads resumeFile={sample.resumeFile} jobFile={sample.jobFile} />
              </div>
            </article>
          ))}
        </div>
        <ProductFooter />
      </main>
    </div>
  );
}
