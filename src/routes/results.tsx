import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy } from "lucide-react";
import type { Analysis } from "@/lib/analysis-schema";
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
  const [data, setData] = useState<Analysis | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("mmr:analysis");
    if (raw) {
      try {
        setData(JSON.parse(raw) as Analysis);
      } catch {
        setData(null);
      }
    }
    setReady(true);
  }, []);

  if (!ready) return <div className="min-h-screen bg-surface-subtle" />;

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
            <ArrowLeft className="h-3.5 w-3.5" /> New analysis
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
        <Section>
          <div className="flex flex-col items-center gap-6 p-5 text-center sm:p-8 md:flex-row md:items-center md:gap-12 md:text-left">
            <Dial score={Math.round(data.matchScore)} />
            <div className="min-w-0 max-w-xl">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Verdict
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {data.verdict}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{data.summary}</p>
            </div>
          </div>
        </Section>

        <Section title="Skills comparison">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium sm:px-6">Skill</th>
                  <th className="px-4 py-3 font-medium sm:px-6">Job requires</th>
                  <th className="px-4 py-3 font-medium sm:px-6">Your resume</th>
                  <th className="px-4 py-3 font-medium sm:px-6">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.skills.map((s, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="px-4 py-4 sm:px-6 font-medium text-foreground">{s.skill}</td>
                    <td className="px-4 py-4 sm:px-6 text-muted-foreground">{s.requiredLevel}</td>
                    <td className="px-4 py-4 sm:px-6 text-muted-foreground">{s.resumeEvidence}</td>
                    <td className="px-4 py-4 sm:px-6">
                      <StatusChip status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Missing keywords">
          <div className="flex flex-wrap gap-2 px-4 pb-5 sm:px-6 sm:pb-6">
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

        <Section title="Bullet rewrites">
          <div className="divide-y divide-border">
            {data.bulletRewrites.map((b, i) => (
              <div key={i} className="grid gap-4 px-4 py-5 sm:px-6 sm:py-6 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Before
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground line-through decoration-border">
                    {b.before}
                  </p>
                </div>
                <div className="rounded-md border border-primary/25 bg-accent p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-accent-foreground">
                    After
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground">{b.after}</p>
                  <p className="mt-3 text-xs text-muted-foreground">{b.why}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Cover letter" action={<CopyButton text={data.coverLetter} />}>
          <p className="whitespace-pre-wrap px-4 pb-5 sm:px-6 sm:pb-6 text-sm leading-7 text-foreground">
            {data.coverLetter}
          </p>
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

function StatusChip({ status }: { status: "strong" | "partial" | "missing" }) {
  const map = {
    strong: "bg-accent text-accent-foreground",
    partial: "bg-warn-soft text-warn-soft-foreground",
    missing: "bg-danger-soft text-danger-soft-foreground",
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
          Match score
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
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}
