/**
 * Parcel identity is state + county + parcel identifier (doc 1 §9). Address is
 * secondary and never used to mint a key.
 */

export function normalizeState(state: string): string {
  return state.trim().toUpperCase().slice(0, 2);
}

export function normalizeCounty(county: string): string {
  return county
    .trim()
    .toUpperCase()
    .replace(/\s+COUNTY$/, "")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Keeps the county's punctuation (PA parcel IDs use dashes meaningfully). */
export function normalizeParcelId(parcelId: string): string {
  return parcelId
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Aggressive form used only for duplicate detection, never stored. */
export function parcelIdMatchKey(parcelId: string): string {
  return parcelId.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function buildParcelKey(state: string, county: string, parcelId: string): string {
  const normalizedId = normalizeParcelId(parcelId);
  if (!normalizedId) throw new Error("Parcel identifier is required.");
  return `${normalizeState(state)}-${normalizeCounty(county)}-${normalizedId}`;
}

export interface ParcelIdentity {
  state: string;
  county: string;
  parcelId: string;
}

export function parseParcelKey(key: string): ParcelIdentity | null {
  const parts = key.split("-");
  if (parts.length < 3) return null;
  const state = parts[0];
  const county = parts[1];
  const parcelId = parts.slice(2).join("-");
  if (!state || !county || !parcelId) return null;
  return { state, county, parcelId };
}

export function isSameParcel(a: ParcelIdentity, b: ParcelIdentity): boolean {
  return (
    normalizeState(a.state) === normalizeState(b.state) &&
    normalizeCounty(a.county) === normalizeCounty(b.county) &&
    parcelIdMatchKey(a.parcelId) === parcelIdMatchKey(b.parcelId)
  );
}
