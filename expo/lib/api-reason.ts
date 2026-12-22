import { ApiError } from "@/lib/api.gen";

/** The backend's own explanation of a refused request (dates taken, already answered), when it gave one. */
export function apiReason(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status >= 500) return null;
  const body = error.body;
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
  return null;
}
