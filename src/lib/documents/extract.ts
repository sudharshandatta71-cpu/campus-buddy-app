"use client";

import {
  MAX_BINARY_BYTES,
  MAX_DOC_CHARS,
  MAX_UPLOAD_BYTES,
  type ExtractedDocument,
  type ImageMediaType,
} from "@/lib/documents/types";
import { formatBytes } from "@/lib/utils";

/** Everything is parsed in the browser, so large files never hit the server's upload limits. */
export const ACCEPTED_FILES = [
  ".pdf", ".docx", ".pptx", ".xlsx", ".xls", ".xlsm", ".ods", ".csv", ".tsv", ".odt", ".odp",
  ".txt", ".md", ".rtf", ".json", ".html", ".htm", ".xml",
  ".py", ".js", ".ts", ".java", ".c", ".cpp", ".cs", ".go", ".rb", ".php", ".sql",
  ".png", ".jpg", ".jpeg", ".webp", ".gif",
].join(",");

const TEXT_EXTENSIONS = new Set([
  "txt", "md", "markdown", "json", "xml", "py", "js", "ts", "tsx", "jsx", "java", "c", "cpp", "h", "cs", "go",
  "rb", "php", "sql", "css", "yaml", "yml", "log", "tex",
]);

export class DocumentError extends Error {}

const ext = (name: string) => name.toLowerCase().split(".").pop() ?? "";
const words = (text: string) => (text.match(/\S+/g) ?? []).length;
const tidy = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

function finishText(file: File, raw: string, unit?: string): ExtractedDocument {
  const text = tidy(raw);
  if (!text) throw new DocumentError("We couldn't find any readable text in this file.");
  const truncated = text.length > MAX_DOC_CHARS;
  const body = truncated ? text.slice(0, MAX_DOC_CHARS) : text;
  const stats = [unit, `${words(body).toLocaleString()} words`].filter(Boolean).join(" · ");
  return {
    kind: "text",
    name: file.name,
    text: body,
    size: file.size,
    stats,
    detail: unit,
    truncatedNotice: truncated
      ? `This document is very long, so only the first ${Math.round((MAX_DOC_CHARS / text.length) * 100)}% will be analysed.`
      : undefined,
  };
}

function toBase64(bytes: ArrayBuffer) {
  const view = new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode(...view.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const xmlText = (xml: string, tag: string) => {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName(tag)).map((n) => n.textContent ?? "");
};

// ── Format handlers ──────────────────────────────────────────────

async function readPdf(file: File, buffer: ArrayBuffer): Promise<ExtractedDocument> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buffer.slice(0)));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const pages = text.map((t, i) => (t.trim() ? `--- Page ${i + 1} ---\n${t}` : "")).filter(Boolean);
  const joined = pages.join("\n\n");
  const unit = `${totalPages} page${totalPages === 1 ? "" : "s"}`;

  // Scanned PDFs have (almost) no text layer — let the model read the pages visually.
  if (words(joined) < Math.max(20, totalPages * 8)) {
    if (file.size > MAX_BINARY_BYTES) {
      throw new DocumentError(
        `This PDF looks scanned (no selectable text) and is ${formatBytes(file.size)}. Scanned PDFs must be under ${formatBytes(MAX_BINARY_BYTES)} — try compressing it or uploading fewer pages.`,
      );
    }
    return { kind: "pdf", name: file.name, base64: toBase64(buffer), size: file.size, stats: `${unit} · scanned`, detail: unit };
  }
  return finishText(file, joined, unit);
}

async function readDocx(file: File, buffer: ArrayBuffer) {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ arrayBuffer: buffer });
  return finishText(file, value);
}

async function readPptx(file: File, buffer: ArrayBuffer) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(buffer);
  const slideNo = (p: string) => Number(p.match(/(\d+)\.xml$/)?.[1] ?? 0);
  const slides = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => slideNo(a) - slideNo(b));
  if (!slides.length) throw new DocumentError("This presentation has no slides we could read.");

  const parts: string[] = [];
  for (const path of slides) {
    const n = slideNo(path);
    const text = xmlText(await zip.file(path)!.async("string"), "a:t").join(" ").trim();
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${n}.xml`);
    const notes = notesFile ? xmlText(await notesFile.async("string"), "a:t").join(" ").trim() : "";
    parts.push(`--- Slide ${n} ---\n${text}${notes ? `\nSpeaker notes: ${notes}` : ""}`);
  }
  return finishText(file, parts.join("\n\n"), `${slides.length} slides`);
}

async function readSpreadsheet(file: File, buffer: ArrayBuffer) {
  const XLSX = await import("xlsx");
  const book = XLSX.read(buffer, { type: "array", dense: true });
  const parts = book.SheetNames.map((name) => {
    const csv = XLSX.utils.sheet_to_csv(book.Sheets[name], { blankrows: false });
    return `--- Sheet: ${name} ---\n${csv}`;
  });
  return finishText(file, parts.join("\n\n"), `${book.SheetNames.length} sheet${book.SheetNames.length === 1 ? "" : "s"}`);
}

async function readOpenDocument(file: File, buffer: ArrayBuffer) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(buffer);
  const content = await zip.file("content.xml")?.async("string");
  if (!content) throw new DocumentError("This OpenDocument file is damaged.");
  const doc = new DOMParser().parseFromString(content, "application/xml");
  const blocks = Array.from(doc.getElementsByTagName("*"))
    .filter((n) => n.tagName === "text:p" || n.tagName === "text:h")
    .map((n) => n.textContent ?? "");
  return finishText(file, blocks.join("\n"));
}

async function readImage(file: File): Promise<ExtractedDocument> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86));
  if (!blob) throw new DocumentError("We couldn't process this image.");
  if (blob.size > MAX_BINARY_BYTES) throw new DocumentError("This image is too detailed to process. Try a smaller one.");
  const mediaType: ImageMediaType = "image/jpeg";
  return {
    kind: "image",
    name: file.name,
    base64: toBase64(await blob.arrayBuffer()),
    mediaType,
    size: file.size,
    stats: `${bitmap.width}×${bitmap.height} image`,
  };
}

function stripRtf(rtf: string) {
  return rtf
    .replace(/\\par[d]?/g, "\n")
    .replace(/\{\\\*[^{}]*\}/g, "")
    .replace(/\\'[0-9a-f]{2}/gi, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "");
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  if (file.size === 0) throw new DocumentError("This file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new DocumentError(`Files can be up to ${formatBytes(MAX_UPLOAD_BYTES)}. This one is ${formatBytes(file.size)}.`);
  }

  const e = ext(file.name);
  if (e === "doc" || e === "ppt") {
    throw new DocumentError(`Legacy .${e} files aren't supported. Open it and save as .${e}x or PDF, then upload again.`);
  }

  try {
    if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif"].includes(e)) return await readImage(file);
    const buffer = await file.arrayBuffer();
    switch (e) {
      case "pdf":
        return await readPdf(file, buffer);
      case "docx":
        return await readDocx(file, buffer);
      case "pptx":
        return await readPptx(file, buffer);
      case "xlsx":
      case "xls":
      case "xlsm":
      case "ods":
      case "csv":
      case "tsv":
        return await readSpreadsheet(file, buffer);
      case "odt":
      case "odp":
        return await readOpenDocument(file, buffer);
      case "rtf":
        return finishText(file, stripRtf(new TextDecoder().decode(buffer)));
      case "html":
      case "htm":
        return finishText(file, new DOMParser().parseFromString(new TextDecoder().decode(buffer), "text/html").body.innerText);
      default:
        if (TEXT_EXTENSIONS.has(e) || file.type.startsWith("text/")) return finishText(file, new TextDecoder().decode(buffer));
        throw new DocumentError("This file type isn't supported. Try PDF, Word, PowerPoint, Excel, text or an image.");
    }
  } catch (err) {
    if (err instanceof DocumentError) throw err;
    console.error("[extract]", err);
    throw new DocumentError("We couldn't read this file. It may be damaged or password-protected.");
  }
}
