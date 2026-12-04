import Link from "next/link";
import { buttonClass } from "@/components/ui/form";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <div className="eyebrow">Not found</div>
      <h1 className="mt-2 font-display text-3xl text-ink">That record does not exist</h1>
      <p className="mt-2 text-sm leading-6 text-ink-soft">
        The parcel key, packet or agent in this link is unknown. Nothing is inferred to fill the gap.
      </p>
      <Link href="/" className={`${buttonClass} mt-6`}>
        Back to command
      </Link>
    </div>
  );
}
