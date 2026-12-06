import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/server/db";
import { reportDay, VISITOR_SESSION_DAYS } from "./visitors.rules";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const DAY_MS = 86_400_000;

/**
 * Record a sign-in at /visit and open a session. Returns the raw token for
 * the cookie; only its hash is stored, so a database read cannot be replayed
 * as a session.
 */
export async function startVisitorSession(input: {
  email: string;
  country?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const now = new Date();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + VISITOR_SESSION_DAYS * DAY_MS);
  const country = input.country && /^[A-Z]{2}$/.test(input.country) ? input.country : null;
  const userAgent = input.userAgent ? input.userAgent.slice(0, 200) : null;

  const visitor = await db.visitor.upsert({
    where: { email: input.email },
    create: { email: input.email, firstSeenAt: now, lastSeenAt: now },
    update: { lastSeenAt: now },
  });
  await db.visitorSession.create({
    data: { tokenHash: hashToken(token), visitorId: visitor.id, expiresAt, country, userAgent },
  });
  await db.visitEvent.create({ data: { visitorId: visitor.id, kind: "signin", path: "/visit", at: now } });
  return { token, expiresAt };
}

/** The visitor behind a cookie token, or null if missing, unknown or expired. */
export async function findVisitorByToken(token: string | undefined | null) {
  if (!token || token.length > 200) return null;
  const session = await db.visitorSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { expiresAt: true, visitor: { select: { id: true, email: true } } },
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;
  return session.visitor;
}

export async function recordVisitorView(visitorId: string, path: string): Promise<void> {
  const now = new Date();
  await db.$transaction([
    db.visitEvent.create({ data: { visitorId, kind: "view", path: path.slice(0, 200), at: now } }),
    db.visitor.update({ where: { id: visitorId }, data: { lastSeenAt: now } }),
  ]);
}

export interface VisitorDayRow {
  day: string;
  email: string;
  signIns: number;
  views: number;
  firstAt: Date;
  lastAt: Date;
  newVisitor: boolean;
}

export interface VisitorReport {
  days: number;
  totals: { visitors: number; newVisitors: number; signIns: number; views: number };
  byDay: Array<{ day: string; rows: VisitorDayRow[] }>;
}

/**
 * Who visited, per Eastern-time day, for the last `days` days. Events are
 * fetched once (bounded) and grouped in memory — the volume is a showcase
 * page, not a public site.
 */
export async function getVisitorReport(days = 7): Promise<VisitorReport> {
  const since = new Date(Date.now() - days * DAY_MS);
  const events = await db.visitEvent.findMany({
    where: { at: { gte: since } },
    orderBy: { at: "desc" },
    take: 5000,
    select: { at: true, kind: true, visitor: { select: { email: true, firstSeenAt: true } } },
  });

  const grouped = new Map<string, Map<string, VisitorDayRow>>();
  for (const event of events) {
    const day = reportDay(event.at);
    const dayRows = grouped.get(day) ?? new Map<string, VisitorDayRow>();
    grouped.set(day, dayRows);
    const email = event.visitor.email;
    const row =
      dayRows.get(email) ??
      ({
        day,
        email,
        signIns: 0,
        views: 0,
        firstAt: event.at,
        lastAt: event.at,
        newVisitor: reportDay(event.visitor.firstSeenAt) === day,
      } satisfies VisitorDayRow);
    if (event.kind === "signin") row.signIns += 1;
    else row.views += 1;
    if (event.at < row.firstAt) row.firstAt = event.at;
    if (event.at > row.lastAt) row.lastAt = event.at;
    dayRows.set(email, row);
  }

  const byDay = [...grouped.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, rows]) => ({ day, rows: [...rows.values()].sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime()) }));

  const allRows = byDay.flatMap((day) => day.rows);
  const emails = new Set(allRows.map((row) => row.email));
  const newEmails = new Set(allRows.filter((row) => row.newVisitor).map((row) => row.email));
  return {
    days,
    totals: {
      visitors: emails.size,
      newVisitors: newEmails.size,
      signIns: allRows.reduce((sum, row) => sum + row.signIns, 0),
      views: allRows.reduce((sum, row) => sum + row.views, 0),
    },
    byDay,
  };
}
