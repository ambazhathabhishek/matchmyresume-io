import { Download } from "lucide-react";
import { sampleDownload } from "@/lib/sample-library";
export function SampleDownloads({ resumeFile, jobFile }: { resumeFile: string; jobFile: string }) {
  return (
    <div className="flex flex-wrap gap-4 text-sm">
      <a className="mm-back-link min-h-11" href={sampleDownload(resumeFile)} download={resumeFile}>
        <Download size={14} aria-hidden="true" /> Download fictional resume
      </a>
      <a className="mm-back-link min-h-11" href={sampleDownload(jobFile)} download={jobFile}>
        <Download size={14} aria-hidden="true" /> Download supplied job descriptions (all 10)
      </a>
    </div>
  );
}
