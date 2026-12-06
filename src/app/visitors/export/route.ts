import { getVisitorReport } from "@/features/visitors/visitors.service";
import { REPORT_TIME_ZONE, toCsv } from "@/features/visitors/visitors.rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Owner-only CSV of the visitor report (behind the same gate as every non-public path). */
export async function GET(request: Request): Promise<Response> {
  const requested = Number(new URL(request.url).searchParams.get("days"));
  const days = [1, 7, 30, 90].includes(requested) ? requested : 30;
  const report = await getVisitorReport(days);
  const stamp = new Intl.DateTimeFormat("en-US", {
    timeZone: REPORT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const rows: Array<Array<string | number>> = [["day", "email", "new_visitor", "first_seen_et", "last_seen_et", "sign_ins", "views"]];
  for (const { day, rows: dayRows } of report.byDay) {
    for (const row of dayRows) {
      rows.push([day, row.email, row.newVisitor ? "yes" : "no", stamp.format(row.firstAt), stamp.format(row.lastAt), row.signIns, row.views]);
    }
  }
  return new Response(toCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="land-forge-visitors-${days}d.csv"`,
      "cache-control": "no-store",
    },
  });
}
