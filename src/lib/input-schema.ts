import { z } from "zod";

export const MAX_TEXT_LENGTH = 30_000;
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
export const MAX_REQUEST_BYTES = 4.5 * 1024 * 1024;
export const AnalysisInput = z.object({
  resume: z.string().trim().min(20).max(MAX_TEXT_LENGTH),
  job: z.string().trim().min(20).max(MAX_TEXT_LENGTH),
});

export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export function validateFile(file: { name: string; size: number; type: string }) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mime = FILE_TYPES[ext];
  if (!mime || (file.type && file.type !== mime)) throw new Error("FILE_TYPE");
  if (!file.size || file.size > MAX_FILE_BYTES) throw new Error("FILE_SIZE");
  return mime;
}

export const ExtractionInput = z
  .object({
    filename: z.string().min(1).max(200),
    mimeType: z.string().max(100),
    dataUrl: z.string().max(4 * Math.ceil(MAX_FILE_BYTES / 3) + 100),
    kind: z.enum(["image", "document"]),
  })
  .superRefine((data, ctx) => {
    try {
      const match = /^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data.dataUrl);
      if (!match || match[2].length % 4 !== 0) throw new Error("FILE_TYPE");
      const bytes = atob(match[2]);
      const mime = validateFile({ name: data.filename, type: data.mimeType, size: bytes.length });
      const header = Array.from(bytes.slice(0, 12), (c) => c.charCodeAt(0));
      const validSignature =
        (mime === "application/pdf" && bytes.startsWith("%PDF-")) ||
        (mime === "image/png" && header.slice(0, 8).join() === "137,80,78,71,13,10,26,10") ||
        (mime === "image/jpeg" && header[0] === 255 && header[1] === 216 && header[2] === 255) ||
        (mime === "image/webp" && bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP");
      if (
        !validSignature ||
        match[1] !== mime ||
        (data.kind === "document") !== (mime === "application/pdf")
      ) {
        throw new Error("FILE_TYPE");
      }
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Use a valid PDF, PNG, JPG or WEBP, up to 3 MB.",
      });
    }
  });
