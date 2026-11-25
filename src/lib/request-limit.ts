import { MAX_REQUEST_BYTES } from "./input-schema.ts";

export async function limitRequest(request: Request): Promise<Request | Response> {
  if (request.method === "GET" || request.method === "HEAD" || !request.body) return request;
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES)
    return new Response("File or request too large", { status: 413 });
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("TIMEOUT")), 10_000);
    });
    while (true) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        void reader.cancel();
        return new Response("File or request too large", { status: 413 });
      }
      chunks.push(value);
    }
    const body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new Request(request.url, {
      method: request.method,
      headers: request.headers,
      signal: request.signal,
      body,
    });
  } catch {
    void reader.cancel();
    return new Response("Request timed out", { status: 408 });
  } finally {
    clearTimeout(timer);
  }
}
