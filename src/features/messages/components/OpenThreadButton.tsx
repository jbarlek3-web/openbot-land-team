import { secondaryButtonClass } from "@/components/ui/form";
import { openThreadAction } from "../messages.actions";

/**
 * Opens (or reopens) the standing thread for a lead or deal. The action redirects
 * to /messages with the thread selected, so the operator lands in the channel.
 */
export function OpenThreadButton({
  leadId,
  underwritingId,
  redirectTo,
  label,
}: {
  leadId?: string;
  underwritingId?: string;
  redirectTo: string;
  label: string;
}) {
  return (
    <form action={openThreadAction}>
      {leadId ? <input type="hidden" name="leadId" value={leadId} /> : null}
      {underwritingId ? <input type="hidden" name="underwritingId" value={underwritingId} /> : null}
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <button type="submit" className={secondaryButtonClass}>
        {label}
      </button>
    </form>
  );
}
