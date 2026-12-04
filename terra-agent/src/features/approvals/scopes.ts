import type { Channel } from "@/types/domain";

/**
 * One builder per gate, used by both the approval request and the action that
 * asserts the gate, so the hashed scope can never drift between the two.
 */

export interface PriceScopeInput {
  parcelKey: string;
  price: number;
  terms: string;
  expirationDate: string | null;
  speaker: string;
  blockers: string[];
}

export function buildPriceScope(input: PriceScopeInput) {
  return {
    parcelKey: input.parcelKey,
    price: Number(input.price),
    terms: input.terms.trim(),
    expirationDate: input.expirationDate,
    speaker: input.speaker.trim(),
    blockers: [...input.blockers].sort(),
  };
}

export interface OutreachScopeInput {
  campaignId: string;
  channel: Channel;
  copyVersion: string;
  senderIdentity: string;
  parcelKey: string;
  contactId: string | null;
}

export function buildOutreachScope(input: OutreachScopeInput) {
  return {
    campaignId: input.campaignId.trim(),
    channel: input.channel,
    copyVersion: input.copyVersion.trim(),
    senderIdentity: input.senderIdentity.trim(),
    parcelKey: input.parcelKey,
    contactId: input.contactId,
  };
}
