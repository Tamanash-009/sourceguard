import { newId } from "@/domain/id";
import type { Attachment } from "@/domain/types";
import { sha256Buffer } from "./hash";

const MAX_PREVIEW_EDGE = 900;

async function makePreview(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) return "";
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}

/**
 * Turn a chosen file into a local record: a SHA-256 of the bytes as chosen, and
 * a downscaled preview. The file itself never leaves this browser.
 */
export async function fileToAttachment(file: File, now: string): Promise<Attachment> {
  const buffer = await file.arrayBuffer();
  const sha256 = await sha256Buffer(buffer);
  let preview = "";
  try {
    preview = await makePreview(file);
  } catch {
    preview = "";
  }
  return {
    id: newId("att"),
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    byteSize: file.size,
    sha256,
    addedAt: now,
    preview,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
