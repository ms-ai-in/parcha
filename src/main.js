import { groupIndian, humanDateLong } from "./format.js";

const root = document.documentElement;
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DATA = readData();
const records = DATA.records || [];
const META = DATA;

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
function readData() {
  const el = document.getElementById("record-data");
  if (!el) return { records: [] };
  try {
    const d = JSON.parse(el.textContent);
    return Array.isArray(d) ? { records: d } : d;
  } catch { return { records: [] }; }
}

// ---- Language (English is the default) -----------------------------------
function setLang(lang, push = true) {
  const l = lang === "hi" ? "hi" : "en";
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
    if (l === "en") p.delete("lang"); else p.set("lang", "hi");
    writeParams(p);
  }
}
document.querySelectorAll("[data-setlang]").forEach((b) =>
  b.addEventListener("click", () => setLang(b.dataset.setlang))
);

// ---- Motion (all browser-computed; no network) ---------------------------
// Count an element from 0 to target, easing out, then restore its bilingual
// markup so the resting state is always the correct final value.
function animateCount(el, target, dur = 1600) {
  const finalHTML = el.innerHTML; // prerendered correct final value
  // Screenshot safety: if the tab is not visible, never zero the number out.
  if (document.visibilityState !== "visible") return;
  const start = performance.now();
  let done = false;
  // Guarantee the resting state is the final value even if rAF is throttled.
  const safety = setTimeout(() => { if (!done) el.innerHTML = finalHTML; }, dur + 500);
  (function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = groupIndian(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(frame);
    else { done = true; clearTimeout(safety); el.innerHTML = finalHTML; }
  })(performance.now());
}

// Hero: one count up on load. Under reduced motion the prerendered final stays.
function heroCountUp() {
  const el = document.querySelector(".hero-number .count");
  if (!el) return;
  const target = Number(String(el.dataset.countTo || "0").replace(/,/g, ""));
  if (!target || REDUCE) return;
  animateCount(el, target, 1700);
}

// Accountability: arrests and convictions count up on first scroll into view.
// Convictions counts up and lands on 0. That is the point.
function accountabilityCounters() {
  const band = document.getElementById("scale");
  const nums = band ? [...band.querySelectorAll(".stat-count[data-count-to]")] : [];
  if (!nums.length || REDUCE) return; // prerendered finals stay
  // Low threshold + rootMargin so it fires reliably on mobile, where the band
  // can be taller than the viewport and a high threshold may never be met.
  const io = new IntersectionObserver((entries, obs) => {
    for (const e of entries) if (e.isIntersecting) {
      nums.forEach((el) => animateCount(el, Number(String(el.dataset.countTo || "0").replace(/,/g, ""))));
      obs.disconnect();
      return;
    }
  }, { threshold: 0.15, rootMargin: "0px 0px -15% 0px" });
  io.observe(band);
}

// Elapsed: ticking durations from a fixed source date in the data file.
// Gated on primary-source verification. Accuracy outranks the effect.
function elapsedCounters() {
  const ec = META.elapsed_counters;
  if (!ec || !ec.verified || !ec.neet_ug_2026_leak_reported_date) return;
  const ref = Date.parse(ec.neet_ug_2026_leak_reported_date + "T00:00:00");
  const box = document.getElementById("elapsed");
  if (Number.isNaN(ref) || !box) return;
  const src = ec.source || {};
  box.querySelectorAll(".elapsed-date").forEach((d) => {
    d.innerHTML = src.date
      ? `<span class="l en">${humanDateLong(src.date, "en")}</span><span class="l hi">${humanDateLong(src.date, "hi")}</span>`
      : "";
  });
  box.querySelectorAll(".elapsed-link").forEach((a) => {
    if (src.url) { a.href = src.url; a.textContent = src.title || src.url; }
    else a.remove();
  });
  const vals = [...box.querySelectorAll("[data-elapsed]")];
  const tick = () => {
    const total = Math.max(0, Math.floor((Date.now() - ref) / 1000));
    const days = Math.floor(total / 86400);
    const h = String(Math.floor((total % 86400) / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    const dword = root.getAttribute("data-lang") === "hi" ? "दिन" : "days";
    const str = `${groupIndian(days)} ${dword} ${h}:${m}:${s}`;
    vals.forEach((v) => (v.textContent = str));
  };
  tick();
  box.hidden = false;
  setInterval(tick, 1000);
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
  setLang(p.get("lang") === "hi" ? "hi" : "en", false);
  syncFiltersFromURL();
  heroCountUp();
  accountabilityCounters();
  elapsedCounters();
  wireShare();
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) closeSheet();
  });
  if (location.hash.startsWith("#rec-")) {
    const el = document.querySelector(location.hash);
    el?.querySelector("details")?.setAttribute("open", "");
  }
})();
