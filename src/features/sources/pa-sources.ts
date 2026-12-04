export interface PaSource {
  id: string;
  name: string;
  url: string;
  kind: "clearinghouse" | "portal" | "record" | "guidance";
  whatItIs: string;
  accessMethod: string;
  caveats: string[];
  agentRoles: { agent: number; role: string }[];
}

/** Source 1–4 from 13-pennsylvania-open-data-source-guide.md, captured 2026-12-04. */
export const PA_SOURCES: readonly PaSource[] = [
  {
    id: "pasda",
    name: "Pennsylvania Spatial Data Access (PASDA)",
    url: "https://iee.psu.edu/org/pennsylvania-spatial-data-access",
    kind: "clearinghouse",
    whatItIs:
      "Pennsylvania geospatial data clearinghouse hosted through Penn State. Base map themes, county orthoimagery updates (including Cumberland) and stream data updates were highlighted on the inspected page.",
    accessMethod:
      "Search by keyword, provider, theme or county; open dataset metadata; record title, provider, date, abstract, accuracy, license, formats, REST or WMS service and update frequency; download only the extent needed.",
    caveats: [
      "A clearinghouse, not the controlling record for every layer.",
      "Parcel, zoning, utility capacity, floodplain determination, wetlands delineation, soils suitability and title require controlling-source or professional confirmation.",
    ],
    agentRoles: [
      { agent: 1, role: "County, municipality, school, transportation and housing context" },
      { agent: 2, role: "Fatal-flaw screening from imagery, elevation, hydrography, roads and constraints" },
      { agent: 4, role: "Catalog search and source-log capture" },
      { agent: 11, role: "Stream, wetlands-indicator, floodplain and soils flags" },
      { agent: 12, role: "Public water and sewer service-area layers where published" },
      { agent: 22, role: "Metadata, hashes and versions in the source register" },
    ],
  },
  {
    id: "data-pa-gov",
    name: "data.pa.gov — Pennsylvania Open Data Portal",
    url: "https://data.pa.gov/",
    kind: "portal",
    whatItIs:
      "Commonwealth open-data portal for state agency datasets and catalog discovery: civic geographies, PennDOT, DEP, DCNR, demographic, economic and housing datasets.",
    accessMethod:
      "Search by keyword, agency, category or geography; open dataset metadata; record publisher, update date, columns, license, formats, API endpoint, row limits and terms; use filtered API queries or bounded downloads.",
    caveats: [
      "Portal publication does not prove parcel-level accuracy, current zoning, utility capacity, ownership, title or entitlement status.",
      "Some datasets are aggregate, programmatic or historical.",
    ],
    agentRoles: [
      { agent: 1, role: "Market, school, transportation, environmental and boundary context" },
      { agent: 4, role: "Dataset title, publisher, update date, license and filter logging" },
      { agent: 19, role: "License, personal-data fields and reuse limits before external packets" },
      { agent: 21, role: "Stale-dataset audit" },
    ],
  },
  {
    id: "arcgis-hub-pasda",
    name: "ArcGIS Hub record — Pennsylvania Spatial Data Access (PASDA)",
    url: "https://hub.arcgis.com/documents/13fe6c782e9f4a53b4403fe5df596d28",
    kind: "record",
    whatItIs:
      "A Web Link / Document Link (27 bytes) that points at the PASDA website. Identified 2026-12-04. Published April 28, 2023; updated October 5, 2023. Organization shown: ChescoMaps — Chester County, PA. No license provided.",
    accessMethod:
      "Treat as a PASDA entry point only. No linked dataset or service is attached to the item; recommendation tiles are Hub suggestions, not services.",
    caveats: [
      "Cite PASDA itself and the dataset's own license and metadata for anything used.",
      "Do not treat Hub recommendation tiles as attached layers.",
    ],
    agentRoles: [
      { agent: 4, role: "Entry-point logging only" },
      { agent: 22, role: "Record citation with the source's own license" },
    ],
  },
  {
    id: "pasda-lidar-guidance",
    name: "PASDA LiDAR ZIP download and extraction guidance",
    url: "https://www.arcgisserver.oa.pa.gov/EWG/pdfs/datamanagement/download-extract-zip-python.pdf",
    kind: "guidance",
    whatItIs:
      "Pennsylvania guidance for downloading and extracting LiDAR ZIP files from PASDA with a browser batch downloader and a Python script.",
    accessMethod:
      "Do not run as written. Use the safe adaptation: define the terrain question, capture metadata, build a tile manifest, download only listed tiles at a modest rate, preserve originals, extract into a separate folder, and record terrain observations as screening evidence.",
    caveats: [
      "References Python 2.7 and FTP paths that may be retired.",
      "Depends on a browser extension.",
      "The sample script extracts every ZIP in a directory and deletes originals.",
      "Grading, stormwater, floodplain, wetlands, septic and earthwork conclusions require qualified professionals.",
    ],
    agentRoles: [
      { agent: 2, role: "Terrain screening question and tile extent" },
      { agent: 4, role: "Tile manifest and download list" },
      { agent: 22, role: "Original ZIP retention, hashes and versioning" },
    ],
  },
] as const;

/** Standard pull record fields (doc 13 §Standard Pennsylvania open-data pull record). */
export const PULL_RECORD_FIELDS: readonly { key: string; label: string; hint: string }[] = [
  { key: "sourceName", label: "Source name", hint: "PASDA, data.pa.gov, county GIS, or named service" },
  { key: "sourceUrl", label: "Source URL", hint: "Exact page or service endpoint" },
  { key: "datasetTitle", label: "Dataset title", hint: "Verbatim from metadata" },
  { key: "publisher", label: "Publisher or owner", hint: "Agency, county, or provider" },
  { key: "metadataDate", label: "Metadata date", hint: "Date shown on the dataset record" },
  { key: "retrievalDate", label: "Retrieval date", hint: "When this copy was pulled" },
  { key: "agent", label: "Agent", hint: "Agent number or slug" },
  { key: "accessMethod", label: "Access method", hint: "Catalog download, API query, REST, WMS, manual metadata capture" },
  { key: "filters", label: "Filters or bounding box", hint: "County, municipality, extent, query" },
  { key: "layerNames", label: "Layer names", hint: "Service layer names used" },
  { key: "fieldsUsed", label: "Fields used", hint: "Columns relied on" },
  { key: "recordCount", label: "Record count", hint: "Rows or features returned" },
  { key: "license", label: "License and terms", hint: "Reuse limits and attribution" },
  { key: "personalDataFields", label: "Personal-data fields", hint: "Names, addresses, phones, emails present" },
  { key: "attribution", label: "Attribution", hint: "Required credit line" },
  { key: "fileName", label: "File name", hint: "If a file was saved" },
  { key: "fileFormat", label: "File format", hint: "CSV, GeoJSON, SHP, TIFF, ZIP" },
  { key: "fileSize", label: "File size", hint: "Bytes or human-readable" },
  { key: "fileHash", label: "File hash", hint: "SHA-256 where available" },
  { key: "crs", label: "Coordinate system", hint: "EPSG code or description" },
  { key: "version", label: "Version", hint: "Dataset or service version" },
  { key: "evidenceUse", label: "Evidence use", hint: "Market context, parcel identity, constraint flag, utility flag, terrain screen" },
  { key: "confirmationNeeded", label: "Confirmation still needed", hint: "Controlling source or professional required" },
] as const;

export const SAFE_PULL_CHECKLIST: readonly string[] = [
  "Define the parcel, municipality, county, track and terrain question first.",
  "Capture dataset metadata: title, publisher, date, resolution, coordinate system, license and download path.",
  "Build a tile or feature manifest with identifiers, source URL, expected format, retrieval date, size and hash.",
  "Download only listed tiles or features, at a modest rate, respecting the source's terms.",
  "Preserve original archives; extract into a separate working folder; never delete originals during screening.",
  "Record DEM, contour, slope, drainage, floodplain-context, road-frontage and developable-area observations as screening evidence only.",
  "Escalate grading, stormwater, floodplain, wetlands, septic and earthwork conclusions to qualified professionals.",
];
