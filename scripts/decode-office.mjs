// The office GLB is stored in the repo as base64 text chunks under
// office-assets/ (the snapshot push path only carries UTF-8 files), and
// decoded to public/office/office-web.glb at build time. The decoded file
// is gitignored; the chunks are the exportable source of truth in-repo.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chunksDir = join(root, "office-assets");
const outFile = join(root, "public", "office", "office-web.glb");
const EXPECTED_SHA256 =
  "f9523c417deca0a52221a73e354f368eb20d15809c7c07f1cdccfbab8e030bbf";
const EXPECTED_BYTES = 6769360;

const chunks = readdirSync(chunksDir)
  .filter((name) => name.startsWith("office-web.glb.b64."))
  .sort();
if (chunks.length === 0) {
  throw new Error("No office GLB chunks found in office-assets/");
}
const base64 = chunks
  .map((name) => readFileSync(join(chunksDir, name), "utf8"))
  .join("")
  .replace(/\s+/g, "");
const bytes = Buffer.from(base64, "base64");
const sha256 = createHash("sha256").update(bytes).digest("hex");
if (bytes.length !== EXPECTED_BYTES || sha256 !== EXPECTED_SHA256) {
  throw new Error(
    `Office GLB mismatch: ${bytes.length} bytes, sha256 ${sha256} (expected ${EXPECTED_BYTES}, ${EXPECTED_SHA256})`,
  );
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, bytes);
console.log(`Office GLB decoded: ${bytes.length} bytes, sha256 verified.`);
