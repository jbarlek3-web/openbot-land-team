import { Card, EmptyState, PageHeader, Stat, Table, TBody, Td, Th, THead, Tr, Chip } from "@/components/ui/primitives";
import { secondaryButtonClass } from "@/components/ui/form";
import { getVisitorReport } from "@/features/visitors/visitors.service";
import { REPORT_TIME_ZONE } from "@/features/visitors/visitors.rules";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visitors" };

const RANGES = [1, 7, 30] as const;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const time = new Intl.DateTimeFormat("en-US", { timeZone: REPORT_TIME_ZONE, hour: "numeric", minute: "2-digit" });
const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));

/** Owner-only: who signed in at /visit and viewed the showcase, by Eastern-time day. */
export default async function VisitorsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requested = Number(params.days);
  const days = (RANGES as readonly number[]).includes(requested) ? requested : 7;

  let report: Awaited<ReturnType<typeof getVisitorReport>> | null = null;
  try {
    report = await getVisitorReport(days);
  } catch (error) {
    console.error("Visitor report failed", error);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Visitors"
        description="People who entered an email at /visit to tour the office showcase. Emails are self-reported, not verified. Times are Eastern."
        actions={
          <>
            {RANGES.map((range) => (
              <a key={range} href={`/visitors?days=${range}`} className={secondaryButtonClass} aria-current={range === days ? "page" : undefined}>
                {range === 1 ? "Today" : `Last ${range} days`}
              </a>
            ))}
            <a href={`/visitors/export?days=${days}`} className={secondaryButtonClass}>
              Download CSV
            </a>
          </>
        }
      />

      {!report ? (
        <EmptyState
          title="Visitor tracking is not set up yet"
          description="The visitor tables are missing. Apply the database migrations (npm run db:d1:migrate:remote) and reload."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Visitors" value={report.totals.visitors} detail={days === 1 ? "Today" : `Last ${days} days`} />
            <Stat label="New visitors" value={report.totals.newVisitors} detail="First visit in this range" tone="forest" />
            <Stat label="Sign-ins" value={report.totals.signIns} detail="Emails entered at /visit" />
            <Stat label="Showcase views" value={report.totals.views} detail="Page loads of /showcase" />
          </div>

          {report.byDay.length === 0 ? (
            <EmptyState title="No visitors in this range" description="Share land-forge.com/visit to invite people to the office showcase." />
          ) : (
            report.byDay.map(({ day, rows }) => (
              <Card key={day} title={dayLabel(day)} eyebrow={`${rows.length} visitor${rows.length === 1 ? "" : "s"}`} bodyClassName="px-0 py-0">
                <Table>
                  <THead>
                    <Tr>
                      <Th>Email</Th>
                      <Th>First</Th>
                      <Th>Last</Th>
                      <Th>Sign-ins</Th>
                      <Th>Views</Th>
                    </Tr>
                  </THead>
                  <TBody>
                    {rows.map((row) => (
                      <Tr key={row.email}>
                        <Td>
                          <span className="mr-2">{row.email}</span>
                          {row.newVisitor ? <Chip variant="success">new</Chip> : null}
                        </Td>
                        <Td>{time.format(row.firstAt)}</Td>
                        <Td>{time.format(row.lastAt)}</Td>
                        <Td>{row.signIns}</Td>
                        <Td>{row.views}</Td>
                      </Tr>
                    ))}
                  </TBody>
                </Table>
              </Card>
            ))
          )}
        </>
      )}
    </div>
  );
}
