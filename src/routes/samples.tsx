import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ProductHeader, ProductFooter } from "@/components/workspace-shell";
import { SampleDownloads } from "@/components/sample-downloads";
import { sampleCatalogue } from "@/lib/sample-library";

export const Route = createFileRoute("/samples")({
  head: () => ({ meta: [{ title: "Fictional sample library — MatchMyResume" }] }),
  component: SampleLibrary,
});
function SampleLibrary() {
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
            <h1>Ten roles. Ten perspectives.</h1>
            <p className="mm-subtle mt-2">
              Explore completed assessments, with the original fictional documents and traceable
              evidence.
            </p>
          </div>
        </div>
        <aside className="mm-sample-banner mb-5" aria-label="About these samples">
          <p className="font-medium">Precomputed examples. No AI requests or credits.</p>
          <p className="mm-panel-description mt-2">
            Every company, candidate, document and result in this library is fictional. Scores are
            illustrative portfolio demonstrations, not live AI evaluations or hiring predictions.
            Your personal inputs stay separate and unchanged.
          </p>
          <p className="mm-panel-description mt-2">
            Only these ten matching pairs have saved assessments. Other resume–job combinations need
            a new live analysis and an available AI allowance. No cross-pair result is supplied.
          </p>
          <p className="mm-panel-description mt-2">
            The ZIP supplies one original Word collection containing all ten job descriptions. Each
            resume downloads separately; the job-description link downloads that unchanged
            collection. The corresponding description is also readable in each assessment.
          </p>
        </aside>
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
                  search={{ sample: true, scenario: sample.id }}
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
