// Pure render layer: records -> HTML strings. No DOM, no browser APIs.
// Runs at build time (prerender) so the timeline is fully present without JS.
import { S, STATE_HI } from "./strings.js";
import {
  groupIndian, scaleLabel, rupees, humanDate, yearOf, daysBetween, esc,
} from "./format.js";

export const SPINE_START = 2026;
export const SPINE_END = 2014;

function bi(en, hi) {
  return `<span class="l en">${en}</span><span class="l hi">${hi ?? en}</span>`;
}
function lbl(key) {
  return bi(esc(S.en[key]), esc(S.hi[key]));
}
function na() {
  return `<span class="na">${lbl("no_accounting")}</span>`;
}
function stateName(state) {
  return bi(esc(state), esc(STATE_HI[state] || state));
}
function dateBi(iso) {
  if (!iso) return null;
  return bi(esc(humanDate(iso, "en")), esc(humanDate(iso, "hi")));
}

// ---- Status tags: fixed vocabulary, derived from data ---------------------
export function statusTags(rec) {
  const tags = [];
  if (rec.never_reheld) tags.push({ key: "tag_never_reheld", accent: false });
  else if (rec.cancelled && rec.exam_held) tags.push({ key: "tag_cancelled_after", accent: false });
  else if (rec.postponed_before_exam) tags.push({ key: "tag_postponed_before", accent: false });

  const arr = rec.arrests_made;
  const conv = rec.convictions;
  if (typeof arr === "number" && arr > 0 && !(typeof conv === "number" && conv > 0))
    tags.push({ key: "tag_arrests_noconv", accent: true });

  if (rec.official_acknowledgment === false)
    tags.push({ key: "tag_no_ack", accent: false });
  return tags;
}

function daysUntilHTML(rec) {
  if (rec.never_reheld)
    return `<span class="du-never">${lbl("day_never")}</span>`;
  const a = dateBi(rec.reschedule_announced_date) || na();
  const b = dateBi(rec.reschedule_date) || na();
  return `
    <span class="du-line"><span class="du-k">${lbl("day_announced")}</span> <span class="du-v">${a}</span></span>
    <span class="du-line"><span class="du-k">${lbl("day_reheld")}</span> <span class="du-v">${b}</span></span>`;
}

function candidatesHTML(rec) {
  const c = rec.candidates_affected;
  if (c === null || c === undefined) return na();
  return `<span class="figure">${bi(esc(scaleLabel(c, "en")), esc(scaleLabel(c, "hi")))}</span>`;
}

function deathsHTML(rec) {
  const lo = rec.deaths_by_suicide_reported_low;
  const hi = rec.deaths_by_suicide_reported_high;
  const off = rec.deaths_official_count;
  if (lo == null && hi == null && off == null) return null;
  let range;
  if (lo != null && hi != null) range = `${groupIndian(lo)} ${bi("to", "से")} ${groupIndian(hi)}`;
  else range = groupIndian(lo != null ? lo : hi);
  const officialPart = off == null
    ? `<span class="na"> (${lbl("no_official_count")})</span>`
    : ` (${bi("official", "आधिकारिक")}: ${groupIndian(off)})`;
  return `<span class="val">${range}</span>${officialPart}`;
}

// ---- One timeline card ---------------------------------------------------
export function cardHTML(rec) {
  const n = Array.isArray(rec.sources) ? rec.sources.length : 0;
  const tags = statusTags(rec);
  const ACC_KEYS = new Set(["tag_arrests_noconv", "tag_no_ack"]);
  const tagChip = (t) => `<span class="tag${t.accent ? " tag-accent" : ""}">${lbl(t.key)}</span>`;
  const accHTML = tags.filter((t) => ACC_KEYS.has(t.key)).map(tagChip).join("") || na();
  const dispHTML = tags.filter((t) => !ACC_KEYS.has(t.key)).map(tagChip).join("");

  // Detail rows for the expanded record.
  const rows = [];
  const row = (labelKey, valueHTML) =>
    rows.push(`<div class="row"><dt>${lbl(labelKey)}</dt><dd>${valueHTML}</dd></div>`);

  row("card_exam_date", dateBi(rec.exam_date) || na());
  row("card_leak_date", dateBi(rec.leak_reported_date) || na());
  if (rec.cancellation_date) row("card_cancel_date", dateBi(rec.cancellation_date));
  else if (rec.cancelled) row("card_cancel_date", na());
  row("field_fee", rec.application_fee_inr == null ? na() : `<span class="val">${esc(rupees(rec.application_fee_inr))}</span>`);
  row("field_arrests", typeof rec.arrests_made === "number" ? `<span class="val">${esc(groupIndian(rec.arrests_made))}</span>` : na());
  row("field_convictions", typeof rec.convictions === "number" ? `<span class="val">${esc(groupIndian(rec.convictions))}</span>` : na());
  const deaths = deathsHTML(rec);
  if (deaths) row("field_deaths", deaths);
  if (typeof rec.firs_against_candidates === "number") row("field_firs", `<span class="val">${esc(groupIndian(rec.firs_against_candidates))}</span>`);
  if (typeof rec.detentions_reported === "number") row("field_detentions", `<span class="val">${esc(groupIndian(rec.detentions_reported))}</span>`);
  if (typeof rec.internet_shutdowns_linked === "number") row("field_shutdowns", `<span class="val">${esc(groupIndian(rec.internet_shutdowns_linked))}</span>`);
  if (typeof rec.days_to_official_acknowledgment === "number") row("field_days_ack", `<span class="val">${esc(String(rec.days_to_official_acknowledgment))}</span>`);
  row("field_case", rec.case_status ? bi(esc(rec.case_status), esc(rec.case_status_hi || rec.case_status)) : na());
  row("field_response", rec.official_response ? bi(esc(rec.official_response), esc(rec.official_response_hi || rec.official_response)) : na());
  if (rec.notes) row("field_notes", bi(esc(rec.notes), esc(rec.notes_hi || rec.notes)));

  const sourcesHTML = (rec.sources || [])
    .map((s) => {
      const date = s.date ? ` · <span class="src-date">${dateBi(s.date)}</span>` : "";
      const type = s.type ? `<span class="src-type">${esc(s.type)}</span>` : "";
      return `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a> ${type}${date}</li>`;
    })
    .join("");

  const verifiedBadge = rec.verified
    ? `<span class="verified">${lbl("verified")}</span>`
    : `<span class="unverified">${lbl("unverified")}</span>`;

  const yr = yearOf(rec.exam_date) || yearOf(rec.leak_reported_date) || "";
  const sourcesLabel = `${lbl("full_record")} ${n} ${n === 1 ? lbl("source_word") : lbl("sources_word")}`;

  return `
<article class="card" data-id="${esc(rec.id)}" data-year="${esc(yr)}" data-state="${esc(rec.state)}" data-code="${esc(rec.conducting_body_code || "")}" id="rec-${esc(rec.id)}">
  <div class="card-lead">
    <span class="code">${esc(rec.conducting_body_code || "")}</span>
    <span class="body">${bi(esc(rec.conducting_body), esc(rec.conducting_body_hi || rec.conducting_body))}</span>
  </div>
  <h3 class="card-exam">${bi(esc(rec.exam_name), esc(rec.exam_name_hi || rec.exam_name))}</h3>
  <p class="card-sub">${stateName(rec.state)} <span class="dot">·</span> ${dateBi(rec.exam_date) || dateBi(rec.leak_reported_date) || ""}</p>

  <div class="card-cols">
    <div class="col"><span class="k">${lbl("col_candidates")}</span>${candidatesHTML(rec)}</div>
    <div class="col col-days"><span class="k">${lbl("col_days")}</span><span class="du">${daysUntilHTML(rec)}</span></div>
    <div class="col col-acc"><span class="k">${lbl("col_accountability")}</span><span class="acc-tags">${accHTML}</span></div>
  </div>

  ${dispHTML ? `<div class="card-tags">${dispHTML}</div>` : ""}

  <div class="card-actions">
    <button type="button" class="share-btn pill" data-share="${esc(rec.id)}" hidden>${lbl("share")}</button>
  </div>

  <details class="card-more">
    <summary>${sourcesLabel} +</summary>
    <div class="card-detail">
      <dl class="rows">${rows.join("")}</dl>
      <div class="sources">
        <h4>${lbl("field_sources")}</h4>
        <ol>${sourcesHTML}</ol>
      </div>
      <div class="card-foot">
        ${verifiedBadge}
        <button type="button" class="share-btn pill" data-share="${esc(rec.id)}" hidden>${lbl("share")}</button>
      </div>
    </div>
  </details>
</article>`;
}

// ---- Totals for stat band ------------------------------------------------
export function computeTotals(records) {
  let candidates = 0, arrests = 0, convictions = 0;
  for (const r of records) {
    if (typeof r.candidates_affected === "number") candidates += r.candidates_affected;
    if (typeof r.arrests_made === "number") arrests += r.arrests_made;
    if (typeof r.convictions === "number") convictions += r.convictions;
  }
  return { exams: records.length, candidates, arrests, convictions };
}

export function heroFigure(totals) {
  return {
    plain: String(totals.candidates), // raw integer for data-count-to (no commas)
    en: scaleLabel(totals.candidates, "en"),
    hi: scaleLabel(totals.candidates, "hi"),
  };
}

export function statBandHTML(totals) {
  // countTo present => the accountability figures that count up on scroll-in.
  const item = (labelKey, en, hi, cls = "", countTo = null) => {
    const attr = countTo == null ? "" : ` data-count-to="${countTo}"`;
    const numCls = countTo == null ? "stat-num" : "stat-num stat-count";
    return `<div class="stat-cell ${cls}"><span class="${numCls}"${attr}>${bi(esc(en), esc(hi))}</span><span class="stat-lbl">${lbl(labelKey)}</span></div>`;
  };
  return `
${item("stat_exams", groupIndian(totals.exams), groupIndian(totals.exams))}
${item("stat_students", scaleLabel(totals.candidates, "en"), scaleLabel(totals.candidates, "hi"))}
${item("stat_arrests", groupIndian(totals.arrests), groupIndian(totals.arrests), "", totals.arrests)}
${item("stat_convictions", groupIndian(totals.convictions), groupIndian(totals.convictions), "accent", totals.convictions)}`;
}

// ---- Filter options ------------------------------------------------------
export function filterOptions(records) {
  const codeMap = new Map();
  for (const r of records) {
    if (r.conducting_body_code && !codeMap.has(r.conducting_body_code))
      codeMap.set(r.conducting_body_code, r.conducting_body);
  }
  const codes = [...codeMap.keys()].sort();
  const states = [...new Set(records.map((r) => r.state))].sort();
  return { codes, codeMap, states };
}

// ---- Timeline: full year spine, 2026 down to 2014 ------------------------
export function timelineHTML(records) {
  const byYear = new Map();
  for (const r of records) {
    const y = yearOf(r.exam_date) || yearOf(r.leak_reported_date);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(r);
  }
  const sortKey = (r) => r.leak_reported_date || r.cancellation_date || r.exam_date || "";
  const out = [];
  for (let y = SPINE_START; y >= SPINE_END; y--) {
    const recs = (byYear.get(y) || []).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    const body = recs.length
      ? recs.map(cardHTML).join("\n")
      : `<p class="no-record">${lbl("no_record")}</p>`;
    out.push(`
<section class="year-group" data-year="${y}" data-has-records="${recs.length ? 1 : 0}">
  <div class="year-label"><span class="year">${y}</span></div>
  <div class="year-records">${body}</div>
</section>`);
  }
  return out.join("\n");
}
