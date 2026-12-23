import { apiError } from "@/lib/api-route";
import { photoProblem } from "@/lib/billboard-rules";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

/** Reads a picture sent as base64 and refuses what Maddi does not store: non-images and files over 5 MB. */
export function readPicture(base64: string, mimeType: string): { bytes: Uint8Array; extension: string } {
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  } catch {
    throw apiError(400, "No pudimos leer la imagen.");
  }
  const problem = photoProblem(mimeType, bytes.byteLength);
  if (problem) throw apiError(400, problem);
  return { bytes, extension: EXTENSIONS[mimeType] ?? "jpg" };
}
