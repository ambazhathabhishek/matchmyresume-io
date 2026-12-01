// Never log Zod messages, input values, arbitrary object keys or source documents.
const FIELDS = new Set(
  "matchScore verdict summary categories category score assessment skills skill bulletRewrites after why coverLetter role requirements context matches bullets letter targetRole units unitId kind criteria keyword category priority criterionId status resumeUnitIds explanation sourceUnitId suggested reason paragraphs text jobUnitIds".split(
    " ",
  ),
);
export function validationPaths(issues: readonly { path: readonly PropertyKey[] }[]) {
  return [
    ...new Set(
      issues.slice(0, 20).map(
        ({ path }) =>
          path
            .slice(0, 8)
            .map((part) =>
              typeof part === "number" && Number.isInteger(part) && part >= 0 && part <= 999
                ? String(part)
                : typeof part === "string" && FIELDS.has(part)
                  ? part
                  : "field",
            )
            .join(".") || "output",
      ),
    ),
  ];
}
