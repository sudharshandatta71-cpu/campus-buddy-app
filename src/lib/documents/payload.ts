import type { DocPayload, ExtractedDocument } from "@/lib/documents/types";

/** Strip client-only fields before sending an extracted document to the API. */
export function toPayload(doc: ExtractedDocument): DocPayload {
  if (doc.kind === "text") return { kind: "text", name: doc.name, text: doc.text, detail: doc.detail };
  if (doc.kind === "pdf") return { kind: "pdf", name: doc.name, base64: doc.base64, detail: doc.detail };
  return { kind: "image", name: doc.name, base64: doc.base64, mediaType: doc.mediaType };
}
