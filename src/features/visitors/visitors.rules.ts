import { z } from "zod";

/*
 * Pure rules for the public showcase gate, shared by the route handler, the
 * proxy and tests. No database or Next imports here.
 */

export const VISITOR_COOKIE = "lf_visitor";
export const VISITOR_SESSION_DAYS = 30;
export const REPORT_TIME_ZONE = "America/New_York";

/** Public, unauthenticated paths. Everything else keeps the owner gate. */
export const PUBLIC_PAGES = ["/visit", "/showcase"] as const;
export const VISIT_ENDPOINT = "/api/visit";
/** Static files the public pages need (scripts, styles, fonts, the 3D model). */
export const PUBLIC_PREFIXES = ["/assets/", "/_next/static/"] as const;

export function isPublicPath(pathname: string): boolean {
  if ((PUBLIC_PAGES as readonly string[]).includes(pathname) || pathname === VISIT_ENDPOINT) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export const visitFormSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "That email is too long.")
    .pipe(z.email("Enter a valid email address.")),
  /** Must be ticked: the visitor agrees to the visit being recorded. */
  consent: z.literal("yes", { error: "Please agree to the visit being recorded." }),
  /** Honeypot: humans never see or fill it. */
  website: z.string().max(0).optional().or(z.literal("")),
});

export type VisitForm = z.infer<typeof visitFormSchema>;

/** Calendar day (YYYY-MM-DD) of an instant in the report time zone. */
export function reportDay(at: Date, timeZone: string = REPORT_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Quote a CSV field (RFC 4180) and neutralise spreadsheet formula injection. */
export function csvField(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return rows.map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}
