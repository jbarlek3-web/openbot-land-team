// The Armory HTML5 walkthrough is stored in the repo as base64 text
// chunks of a tar.gz under susquehanna-assets/ (the snapshot push path
// only carries UTF-8 files), and decoded to public/susquehanna/ at
// build time. The decoded tree is gitignored; the chunks are the
// exportable source of truth in-repo. Mirrors scripts/decode-office.mjs.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chunksDir = join(root, "susquehanna-assets");
const outDir = join(root, "public", "susquehanna");
const EXPECTED_SHA256 = "41febbb8cbb895d8f6c23436259c58172cb67f1116bd01dc143e50ccdf3666a8";
const EXPECTED_BYTES = 30724000;

const chunks = readdirSync(chunksDir)
  .filter((name) => name.startsWith("susquehanna-html5.tar.gz.b64."))
  .sort();
if (chunks.length === 0) {
  throw new Error("No Susquehanna walkthrough chunks found in susquehanna-assets/");
}
const base64 = chunks
  .map((name) => readFileSync(join(chunksDir, name), "utf8"))
  .join("")
  .replace(/\s+/g, "");
const bytes = Buffer.from(base64, "base64");
const sha256 = createHash("sha256").update(bytes).digest("hex");
if (bytes.length !== EXPECTED_BYTES || sha256 !== EXPECTED_SHA256) {
  throw new Error(
    `Susquehanna walkthrough mismatch: ${bytes.length} bytes, sha256 ${sha256} (expected ${EXPECTED_BYTES}, ${EXPECTED_SHA256})`,
  );
}
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const tarball = join(outDir, "..", "susquehanna-html5.tar.gz");
writeFileSync(tarball, bytes);
execFileSync("tar", ["--no-same-owner", "-xzf", tarball, "-C", outDir]);
rmSync(tarball);
console.log(`Susquehanna walkthrough decoded: ${bytes.length} bytes, sha256 verified.`);
