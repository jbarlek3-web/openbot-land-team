export const dynamic = "force-dynamic";

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <p className="eyebrow">Offline</p>
      <h1 className="mt-3 font-display text-3xl text-ink">You&apos;re offline</h1>
      <p className="mt-3 text-sm leading-6 text-ink-soft">
        Terra Agent keeps working when the connection returns. Parcel records, threads and underwriting need the
        database, so nothing is saved until you&apos;re back online.
      </p>
      <a href="/" className="mt-6 inline-block rounded-md bg-forest-800 px-4 py-2 text-sm font-medium text-paper">
        Try again
      </a>
    </div>
  );
}
