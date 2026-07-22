// Sanity checks for data/leaks.json. Run: npm run validate
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { computeTotals } from "../src/render.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const { records } = JSON.parse(
  readFileSync(resolve(__dirname, "../data/records.json"), "utf-8")
);

const REQUIRED = [
  "id", "exam_name", "conducting_body", "conducting_body_code", "state",
  "exam_date", "sources", "verified",
];
const NUMERIC_OR_NULL = [
  "candidates_affected", "application_fee_inr", "arrests_made",
  "convictions", "govt_expenditure_inr",
  "deaths_by_suicide_reported_low", "deaths_by_suicide_reported_high",
  "deaths_official_count", "firs_against_candidates", "detentions_reported",
  "internet_shutdowns_linked", "days_to_official_acknowledgment",
];

let errors = 0;
const ids = new Set();
for (const r of records) {
  const where = `record "${r.id || "(no id)"}"`;
  for (const k of REQUIRED) {
    if (r[k] === undefined) { console.error(`✗ ${where}: missing "${k}"`); errors++; }
  }
  if (ids.has(r.id)) { console.error(`✗ duplicate id "${r.id}"`); errors++; }
  ids.add(r.id);
  for (const k of NUMERIC_OR_NULL) {
    const v = r[k];
    if (v !== null && v !== undefined && typeof v !== "number") {
      console.error(`✗ ${where}: "${k}" must be a number or null (got ${typeof v})`);
      errors++;
    }
  }
  if (!Array.isArray(r.sources) || r.sources.length === 0) {
    console.error(`✗ ${where}: needs at least one source`); errors++;
  }
  for (const s of r.sources || []) {
    if (!s.url || !/^https?:\/\//.test(s.url)) {
      console.error(`✗ ${where}: source has no valid URL (${s.title || "?"})`); errors++;
    }
  }
  // A verified record must carry at least one government/court source.
  if (r.verified) {
    const hasPrimary = (r.sources || []).some(
      (s) => /gov\.in|nic\.in|sansad|sci\.gov|indiankanoon|nta\.ac/.test(s.url) ||
             /government|court/.test(s.type || "")
    );
    if (!hasPrimary) {
      console.error(`✗ ${where}: verified:true but no government/court source attached`);
      errors++;
    }
  }
}

const totals = computeTotals(records);
console.log("\nTotals (sum of recorded figures):");
console.log(`  exams:       ${totals.exams}`);
console.log(`  candidates:  ${totals.candidates.toLocaleString("en-IN")}`);
console.log(`  arrests:     ${totals.arrests.toLocaleString("en-IN")}`);
console.log(`  convictions: ${totals.convictions.toLocaleString("en-IN")}`);
console.log(`  verified:    ${records.filter((r) => r.verified).length}/${records.length}`);

if (errors) { console.error(`\n${errors} error(s).`); process.exit(1); }
console.log("\n✓ data valid");
