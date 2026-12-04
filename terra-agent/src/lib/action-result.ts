import { redirect, unstable_rethrow } from "next/navigation";
import { readString } from "@/lib/utils";

const MAX_MESSAGE = 400;

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message.slice(0, MAX_MESSAGE);
  return "The action failed. Check the server log for details.";
}

/** Re-throws Next.js control-flow errors, then sends the user back with a readable message. */
export function backWithError(path: string, error: unknown): never {
  unstable_rethrow(error);
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(errorMessage(error))}`);
}

export function backWithOk(path: string, message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}ok=${encodeURIComponent(message.slice(0, MAX_MESSAGE))}`);
}

/** Allows only same-origin absolute paths, so a crafted form cannot redirect off-site. */
export function safeRedirectPath(value: FormDataEntryValue | null, fallback: string): string {
  const raw = readString(value);
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  return raw;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function readParam(params: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}
