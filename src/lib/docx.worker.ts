import * as mammoth from "mammoth";
self.onmessage = async (event: MessageEvent<ArrayBuffer>) => {
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: event.data });
    self.postMessage({ text: result.value });
  } catch {
    self.postMessage({ error: true });
  }
};
