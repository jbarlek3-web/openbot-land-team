"use client";

import { useState } from "react";
import { TRACK_LABELS, TRACKS, type Track } from "@/types/domain";
import { PRODUCT_CLASSES, PRODUCT_LABELS, type ProductClass } from "../underwriting";
import { Field, inputClass, selectClass } from "@/components/ui/form";

const DEFAULTS: Record<Track, { productClass: ProductClass; ratioPct: number }> = {
  luxury_residential: { productClass: "custom_estate", ratioPct: 19 },
  residential_communities: { productClass: "detached_production", ratioPct: 21 },
  rural_residential: { productClass: "rural_homesite", ratioPct: 100 },
};

export function TrackFields({ defaultTrack }: { defaultTrack: Track }) {
  const [track, setTrack] = useState<Track>(defaultTrack);
  const [productClass, setProductClass] = useState<ProductClass>(DEFAULTS[defaultTrack].productClass);
  const [ratioPct, setRatioPct] = useState(String(DEFAULTS[defaultTrack].ratioPct));

  function changeTrack(next: Track) {
    setTrack(next);
    setProductClass(DEFAULTS[next].productClass);
    setRatioPct(String(DEFAULTS[next].ratioPct));
  }

  return (
    <>
      <Field label="Track" htmlFor="track" hint="Must match the selected lead's track.">
        <select id="track" name="track" value={track} onChange={(event) => changeTrack(event.target.value as Track)} className={selectClass}>
          {TRACKS.map((value) => (
            <option key={value} value={value}>
              {TRACK_LABELS[value]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Product class" htmlFor="productClass">
        <select
          id="productClass"
          name="productClass"
          value={productClass}
          onChange={(event) => setProductClass(event.target.value as ProductClass)}
          className={selectClass}
        >
          {PRODUCT_CLASSES.map((value) => (
            <option key={value} value={value}>
              {PRODUCT_LABELS[value]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Finished-lot ratio (%)" htmlFor="finishedLotRatioPct" hint="Share of completed-home value carried by the finished lot.">
        <input
          id="finishedLotRatioPct"
          name="finishedLotRatioPct"
          type="number"
          step="0.1"
          min="0"
          max="100"
          value={ratioPct}
          onChange={(event) => setRatioPct(event.target.value)}
          className={inputClass}
        />
      </Field>
    </>
  );
}
