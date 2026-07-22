import { groupIndian } from "./format.js";

const root = document.documentElement;
const records = readRecords();

const TITLES = {
  hi: "पर्चा · भारत में पेपर लीक और रद्द परीक्षाओं का रिकॉर्ड, 2014 से अब तक",
  en: "Parcha · A record of paper leaks and cancelled examinations in India, 2014 to present",
};

function params() { return new URLSearchParams(location.search); }
function writeParams(p) {
  const qs = p.toString();
  const url = qs ? `?${qs}${location.hash}` : `${location.pathname}${location.hash}`;
  history.replaceState(null, "", url);
}
function readRecords() {
  const el = document.getElementById("record-data");
  if (!el) return [];
  try { return JSON.parse(el.textContent); } catch { return []; }
}

// ---- Language (Hindi is the default) -------------------------------------
function setLang(lang, push = true) {
  const l = lang === "en" ? "en" : "hi";
  root.setAttribute("data-lang", l);
  root.setAttribute("lang", l);
  document.title = TITLES[l];
  const ogt = document.querySelector('meta[property="og:locale"]');
  if (ogt) ogt.setAttribute("content", l === "hi" ? "hi_IN" : "en_IN");
  document.querySelectorAll("[data-setlang]").forEach((b) =>
    b.classList.toggle("active", b.dataset.setlang === l)
  );
  if (push) {
    const p = params();
    if (l === "hi") p.delete("lang"); else p.set("lang", "en");
    writeParams(p);
  }
}
document.querySelectorAll("[data-setlang]").forEach((b) =>
  b.addEventListener("click", () => setLang(b.dataset.setlang))
);

// ---- Count-up ------------------------------------------------------------
function countUp() {
  const el = document.querySelector(".count");
  if (!el) return;
  const target = Number(el.dataset.countTo || "0");
  const finalHTML = el.innerHTML;
  if (!target || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dur = 1500;
  const start = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = groupIndian(Math.round(target * eased));
    if (t < 1) requestAnimationFrame(frame);
    else el.innerHTML = finalHTML;
  }
  requestAnimationFrame(frame);
}

// ---- Filters -------------------------------------------------------------
const FILTERS = { code: "", state: "" };
const cards = [...document.querySelectorAll(".card")];
const yearGroups = [...document.querySelectorAll(".year-group")];
const totalCards = cards.length;

function applyFilters() {
  let shown = 0;
  for (const card of cards) {
    const okCode = !FILTERS.code || card.dataset.code === FILTERS.code;
    const okState = !FILTERS.state || card.dataset.state === FILTERS.state;
    const visible = okCode && okState;
    card.classList.toggle("hidden", !visible);
    if (visible) shown++;
  }
  const active = Boolean(FILTERS.code || FILTERS.state);
  // With a filter active, collapse year groups that have nothing to show.
  for (const yg of yearGroups) {
    const visibleCards = yg.querySelectorAll(".card:not(.hidden)").length;
    yg.classList.toggle("yg-hidden", active && visibleCards === 0);
  }
  document.querySelectorAll(".fchip").forEach((chip) => {
    const f = chip.dataset.filter;
    chip.classList.toggle("active", (FILTERS[f] || "") === chip.dataset.value);
  });
  const fcount = document.getElementById("fcount");
  const resetEl = document.getElementById("reset-filters");
  if (active) {
    fcount.hidden = false;
    fcount.textContent = `${shown}/${totalCards}`;
    resetEl.hidden = false;
  } else {
    fcount.hidden = true;
    resetEl.hidden = true;
  }
  document.getElementById("empty-state").hidden = shown !== 0;
}

function syncFiltersFromURL() {
  const p = params();
  FILTERS.code = p.get("code") || "";
  FILTERS.state = p.get("state") || "";
  applyFilters();
}

document.querySelectorAll(".fchip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const f = chip.dataset.filter;
    FILTERS[f] = FILTERS[f] === chip.dataset.value ? "" : chip.dataset.value;
    const p = params();
    if (FILTERS[f]) p.set(f, FILTERS[f]); else p.delete(f);
    writeParams(p);
    applyFilters();
  });
});
document.getElementById("reset-filters")?.addEventListener("click", () => {
  FILTERS.code = FILTERS.state = "";
  const p = params();
  ["code", "state"].forEach((k) => p.delete(k));
  writeParams(p);
  applyFilters();
});

// ---- Filter sheet --------------------------------------------------------
const sheet = document.getElementById("filter-sheet");
function openSheet() { sheet.hidden = false; document.body.style.overflow = "hidden"; }
function closeSheet() { sheet.hidden = true; document.body.style.overflow = ""; }
document.getElementById("filter-toggle")?.addEventListener("click", openSheet);
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-close-filter]")) closeSheet();
});

// ---- Share (lazy) --------------------------------------------------------
function wireShare() {
  document.querySelectorAll(".share-btn").forEach((btn) => {
    btn.hidden = false;
    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rec = records.find((r) => String(r.id) === String(btn.dataset.share));
      if (!rec) return;
      btn.disabled = true;
      const { openShare } = await import("./share.js");
      btn.disabled = false;
      openShare(rec, root.getAttribute("data-lang") || "hi");
    });
  });
}

// ---- Init ----------------------------------------------------------------
(function init() {
  const p = params();
  setLang(p.get("lang") === "en" ? "en" : "hi", false);
  syncFiltersFromURL();
  countUp();
  wireShare();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) closeSheet();
  });
  if (location.hash.startsWith("#rec-")) {
    const el = document.querySelector(location.hash);
    el?.querySelector("details")?.setAttribute("open", "");
  }
})();
