import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  dataUrl: z.string().min(20),
  kind: z.enum(["image", "document"]),
});

const PROMPT =
  "Extract ALL readable text from this file exactly as written. Preserve line breaks, bullet points and section headings. Do not summarise, translate, comment or add anything. Return plain text only.";

export const extractFileText = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const content =
      data.kind === "image"
        ? [
            { type: "text", text: PROMPT },
            { type: "image_url", image_url: { url: data.dataUrl } },
          ]
        : [
            { type: "text", text: PROMPT },
            {
              type: "file",
              file: { filename: data.filename, file_data: data.dataUrl },
            },
          ];

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
      },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [{ role: "user", content }],
      }),
    });

    if (res.status === 429) throw new Error("RATE_LIMIT");
    if (res.status === 402) throw new Error("NO_CREDITS");
    if (!res.ok) throw new Error("EXTRACTION_FAILED");

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content?.trim() ?? "";
    if (text.length < 10) throw new Error("EXTRACTION_FAILED");
    return { text };
  });
