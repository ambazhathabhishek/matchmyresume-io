import { jsonSchema } from "ai";
import { z } from "zod";

// The gateway's Gemini upstream rejects (HTTP 400) strict schemas that carry
// length/count keywords. Send the shape without them; Zod still enforces every limit locally.
const UNSUPPORTED = new Set(["$schema", "maxItems", "minItems", "maxLength", "minLength"]);
function strip(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(strip);
  if (node && typeof node === "object")
    return Object.fromEntries(
      Object.entries(node)
        .filter(([k]) => !UNSUPPORTED.has(k))
        .map(([k, v]) => [k, strip(v)]),
    );
  return node;
}
export function providerSchema<T>(schema: z.ZodType<T>) {
  return jsonSchema<T>(strip(z.toJSONSchema(schema)) as Parameters<typeof jsonSchema>[0], {
    validate: (value) => {
      const r = schema.safeParse(value);
      return r.success ? { success: true, value: r.data } : { success: false, error: r.error };
    },
  });
}
