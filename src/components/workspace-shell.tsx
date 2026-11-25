import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function ProductHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="mm-header">
      <div className="mm-header-inner">
        <Link to="/" className="mm-brand" aria-label="MatchMyResume home">
          <span className="mm-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <path
                d="M9 5h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M4 8v13a5 5 0 0 0 5 5M11 10h8M11 14h8M11 18h4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span>
            MatchMyResume<span className="mm-brand-period">.</span>
          </span>
        </Link>
        <div className="mm-header-actions">{actions}</div>
      </div>
    </header>
  );
}

export function ProductFooter() {
  return (
    <footer className="mm-footer">
      <span>Your experience. A clearer next step.</span>
      <span>AI-assisted. Yours to review.</span>
    </footer>
  );
}
