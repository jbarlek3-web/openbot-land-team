# pennsylvania-open-data-land-screening

## Purpose

Use Pennsylvania open data to research, list-build, screen, and demo Central Pennsylvania residential land opportunities for Shadow Solutions' independent sourcing operation.

## Trigger

Use when a parcel, municipality, county, track, needs PASDA, data.pa.gov, ArcGIS Hub, orthoimagery, LiDAR, boundary, school, transportation, environmental, utility-context, or terrain screening evidence.

## Inputs

Retained geography and tracks from 12-retained-targeting-underwriting-and-demand.md; Pennsylvania source guide from 13-pennsylvania-open-data-source-guide.md; county, municipality, parcel identifiers or tile list; track; evidence question.

## Workflow

1. Define geography, track, and evidence question.
2. Search PASDA and data.pa.gov metadata before downloading.
3. Treat the supplied ArcGIS Hub record as what it was identified as on December 4, 2026: a Web Link to PASDA (ChescoMaps - Chester County, PA), not a dataset. Capture PASDA dataset-level metadata and license for any layer used.
4. Build bounded tile or record manifest for LiDAR or imagery.
5. Record source, publisher, metadata date, retrieval date, license, filters, fields, record count, hash where available, and confirmation still needed.
6. Screen access, frontage, boundaries, school context, roads, hydrography, terrain, environmental flags, and utility context.
7. Mark every output as screening evidence until controlling records confirm it.

## Outputs

Source log, parcel screen fields, constraint flags, tile manifest, missing-evidence list, and evidence packet.

## Evidence standard

Open data does not prove ownership, title, zoning approval, utility capacity, wetlands delineation, septic suitability, appraisal value, engineering feasibility, or Mission Land approval.

## Failure modes

Bulk downloading without a manifest, deleting original ZIP files, citing the ArcGIS Hub PASDA link as a dataset, using stale layers without dates, exposing personal-data fields, or implying Mission Land affiliation.

## J. Barlek gate

J. Barlek approves external use, outreach batches, price or terms, and any representation to Mission Land Co., owners, or brokers.

## Shared controls

Shadow Solutions is independent from Mission Land Co. Mission Land Co. is a prospective client or partner. No cold text first touch. Source and date every material fact. Mark unverified fields unverified.
