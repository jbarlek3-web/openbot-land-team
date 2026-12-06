import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Notice } from "@/components/ui/primitives";
import { inputClass, labelClass } from "@/components/ui/form";
import { VISIT_ENDPOINT, VISITOR_COOKIE } from "@/features/visitors/visitors.rules";
import { findVisitorByToken } from "@/features/visitors/visitors.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visit the office", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  email: "Enter a valid email address.",
  consent: "Please agree to your visit being recorded.",
  rate: "Too many attempts. Please wait a few minutes and try again.",
  origin: "That form submission came from another site. Please use this page.",
  invalid: "Something went wrong reading the form. Please try again.",
  unavailable: "The showcase is not available right now. Please try again later.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Public email gate for the office showcase. Plain form POST to /api/visit. */
export default async function VisitPage({ searchParams }: { searchParams: SearchParams }) {
  const token = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (token) {
    const visitor = await findVisitorByToken(token).catch(() => null);
    if (visitor) redirect("/showcase");
  }
  const params = await searchParams;
  const code = typeof params.error === "string" ? params.error : undefined;
  const error = code ? (ERRORS[code] ?? ERRORS.invalid) : undefined;

  return (
    <div className="mx-auto max-w-md py-8">
      <Card padding={6}>
        <VStack gap={4}>
          <VStack gap={1.5}>
            <Text type="supporting" color="secondary">
              Shadow Solutions
            </Text>
            <Heading level={1}>Visit the AI Agent Land Development office</Heading>
            <Text color="secondary" as="p">
              Enter your email to tour the 3D office and meet the 22 agents.
            </Text>
          </VStack>
          <Notice error={error} />
          <form method="post" action={VISIT_ENDPOINT} className="flex flex-col gap-4">
            <div>
              <label className={labelClass} htmlFor="visit-email">
                Email
              </label>
              <input id="visit-email" name="email" type="email" required autoComplete="email" maxLength={254} className={inputClass} />
            </div>
            {/* Honeypot: hidden from people and screen readers; bots fill it. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="visit-website">Website</label>
              <input id="visit-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <label className="flex items-start gap-2 text-sm text-ink-soft" htmlFor="visit-consent">
              <input id="visit-consent" name="consent" type="checkbox" value="yes" required className="mt-1" />
              <span>
                I agree that Shadow Solutions records my email and when I view this page, to see who visited. It is not shared
                or used for marketing.
              </span>
            </label>
            <Button type="submit" variant="primary" label="Enter the office" />
          </form>
        </VStack>
      </Card>
    </div>
  );
}
