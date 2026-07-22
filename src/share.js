import html2canvas from "html2canvas";
import QRCode from "qrcode";
import { S } from "./strings.js";
import { scaleLabel, groupIndian, humanDate } from "./format.js";
import { statusTags } from "./render.js";

const INK = "#17150f";
const INK2 = "#47443a";
const INK3 = "#726d5f";
const PAPER = "#f3f1ea";
const ACCENT = "#a12a17";
const HAIR = "#c3bdac";

let current = { rec: null, lang: "hi", size: "card", canvas: null };

function permalink(rec, lang) {
  const base = location.origin + location.pathname;
  const q = lang === "en" ? "?lang=en" : "";
  return `${base}${q}#rec-${rec.id}`;
}
function t(lang, key) { return S[lang][key]; }
function name(rec, lang) { return lang === "hi" ? rec.exam_name_hi || rec.exam_name : rec.exam_name; }
function clamp(str, max) {
  if (!str) return "";
  return str.length > max ? str.slice(0, max - 1).trimEnd() + "…" : str;
}

// Build a fully inline-styled export node. Nothing under 32px; rules are 3px+.
async function buildNode(rec, lang, size) {
  const W = 1080;
  const H = size === "status" ? 1920 : 1350;

  const node = document.createElement("div");
  Object.assign(node.style, {
    position: "fixed", left: "-100000px", top: "0",
    width: W + "px", height: H + "px",
    background: PAPER, color: INK,
    fontFamily: lang === "hi"
      ? '"Noto Sans Devanagari", Helvetica, Arial, sans-serif'
      : '"Helvetica Neue", Helvetica, Arial, sans-serif',
    boxSizing: "border-box", padding: "84px 80px",
    display: "flex", flexDirection: "column",
  });

  const eyebrow = 38, labelSize = 36, bodySize = 40;
  const nm = name(rec, lang);
  const titleSize = nm.length > 40 ? (size === "status" ? 60 : 56)
    : nm.length > 26 ? (size === "status" ? 72 : 68)
    : (size === "status" ? 86 : 80);
  const figBase = size === "status" ? 92 : 86;

  // Figure type sizes to its content: a compact number stays large; a phrase
  // like "Not reported" shrinks and wraps so nothing overflows its column.
  const pickSize = (value, numeric) => {
    if (!numeric) return 40;
    const longest = Math.max(...String(value).split(/\s+/).map((w) => w.length));
    return longest <= 4 ? figBase : Math.max(50, Math.round((figBase * 4.4) / longest));
  };
  const fig = (label, value, { accent = false, numeric = true } = {}) => {
    const s = pickSize(value, numeric);
    const color = accent ? ACCENT : numeric ? INK : INK2;
    return `
    <div style="flex:1 1 0;min-width:0;">
      <div style="font-size:${labelSize}px;letter-spacing:0.03em;text-transform:uppercase;color:${INK3};margin-bottom:14px;line-height:1.14;">${label}</div>
      <div style="font-size:${s}px;font-weight:${numeric ? 700 : 600};line-height:1.04;letter-spacing:-0.02em;color:${color};overflow-wrap:break-word;word-break:break-word;font-variant-numeric:tabular-nums;">${value}</div>
    </div>`;
  };

  const candNumeric = rec.candidates_affected != null;
  const candVal = candNumeric ? scaleLabel(rec.candidates_affected, lang) : t(lang, "no_accounting");
  const arrNumeric = typeof rec.arrests_made === "number";
  const arrVal = arrNumeric ? groupIndian(rec.arrests_made) : t(lang, "not_reported");
  const convNumeric = typeof rec.convictions === "number";
  const convVal = convNumeric ? groupIndian(rec.convictions) : t(lang, "not_reported");

  const tags = statusTags(rec).map((tg) =>
    `<span style="display:inline-block;font-size:34px;font-weight:600;padding:8px 18px;margin:0 12px 12px 0;border:3px solid ${tg.accent ? ACCENT : HAIR};color:${tg.accent ? ACCENT : INK2};border-radius:8px;">${t(lang, tg.key)}</span>`
  ).join("");

  const respText = clamp(
    lang === "hi" && rec.official_response_hi ? rec.official_response_hi : (rec.official_response || t(lang, "no_accounting")),
    size === "status" ? 230 : 155
  );

  const dateLine = humanDate(rec.exam_date, lang) || humanDate(rec.leak_reported_date, lang) || "";
  const bodyLine = `${rec.conducting_body_code || ""} · ${rec.state}`;

  const qr = await QRCode.toDataURL(permalink(rec, lang), {
    width: 300, margin: 0, color: { dark: INK, light: PAPER }, errorCorrectionLevel: "M",
  });

  node.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;">
      <div style="font-size:${eyebrow}px;font-weight:700;letter-spacing:-0.01em;">${lang === "hi" ? "पर्चा" : "Parcha"}</div>
      <div style="font-size:${eyebrow - 4}px;color:${INK3};letter-spacing:0.06em;text-transform:uppercase;">${lang === "hi" ? "सार्वजनिक अभिलेख" : "PUBLIC RECORD"}</div>
    </div>
    <div style="height:6px;background:${INK};margin:30px 0 48px;"></div>

    <div style="font-size:${labelSize}px;color:${INK3};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:18px;">${dateLine} · ${bodyLine}</div>
    <div style="font-size:${titleSize}px;font-weight:700;line-height:1.02;letter-spacing:-0.025em;">${name(rec, lang)}</div>

    <div style="display:flex;gap:40px;margin-top:${size === "status" ? "88px" : "56px"};align-items:flex-start;">
      ${fig(t(lang, "col_candidates"), candVal, { numeric: candNumeric })}
      ${fig(t(lang, "field_arrests"), arrVal, { numeric: arrNumeric })}
      ${fig(t(lang, "field_convictions"), convVal, { numeric: convNumeric, accent: true })}
    </div>

    <div style="margin-top:48px;">${tags}</div>

    <div style="margin-top:40px;padding-top:36px;border-top:3px solid ${HAIR};">
      <div style="font-size:${labelSize}px;color:${INK3};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:14px;">${t(lang, "field_response")}</div>
      <div style="font-size:${bodySize}px;color:${INK2};line-height:1.35;">${respText}</div>
    </div>

    <div style="margin-top:auto;padding-top:44px;border-top:6px solid ${INK};display:flex;justify-content:space-between;align-items:flex-end;gap:40px;">
      <div style="flex:1 1 0;min-width:0;">
        <div style="font-size:${labelSize}px;color:${INK3};text-transform:uppercase;letter-spacing:0.04em;margin-bottom:12px;">${t(lang, "field_sources")} · ${(rec.sources || []).length}</div>
        <div style="font-size:${labelSize + 4}px;color:${INK};font-weight:700;line-height:1.25;">${t(lang, "share_footer")}</div>
      </div>
      <img src="${qr}" width="190" height="190" style="width:190px;height:190px;flex:0 0 auto;" alt="" />
    </div>`;

  document.body.appendChild(node);
  return node;
}

async function render(size) {
  const { rec, lang } = current;
  const node = await buildNode(rec, lang, size);
  try {
    const canvas = await html2canvas(node, { backgroundColor: PAPER, scale: 1, useCORS: true, logging: false });
    current.canvas = canvas;
    const preview = document.getElementById("share-preview");
    preview.innerHTML = "";
    const img = new Image();
    img.src = canvas.toDataURL("image/png");
    preview.appendChild(img);
    return canvas;
  } finally {
    node.remove();
  }
}

function canvasToBlob(canvas) {
  return new Promise((res) => canvas.toBlob((b) => res(b), "image/png"));
}
async function currentFile() {
  if (!current.canvas) await render(current.size);
  const blob = await canvasToBlob(current.canvas);
  const filename = `parcha-${current.rec.id}-${current.size}.png`;
  return { blob, file: new File([blob], filename, { type: "image/png" }), filename };
}

async function shareTo(target) {
  const { rec, lang } = current;
  const { blob, file, filename } = await currentFile();
  const link = permalink(rec, lang);

  if ((target === "whatsapp" || target === "instagram") &&
      navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name(rec, lang), text: link });
      return;
    } catch { /* fall through */ }
  }
  if (target === "copy" && navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash(`[data-share-to="copy"]`, lang === "hi" ? "कॉपी हो गया" : "Copied");
      return;
    } catch { /* fall through to download */ }
  }
  // Download fallback (also used by Instagram where no web intent exists).
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  if (target === "whatsapp") window.open(`https://wa.me/?text=${encodeURIComponent(link)}`, "_blank", "noopener");
}

function flash(sel, text) {
  const el = document.querySelector(sel);
  if (!el) return;
  const prev = el.innerHTML; // preserve the bilingual .l spans
  el.textContent = text;
  setTimeout(() => { el.innerHTML = prev; }, 1800);
}

// ---- Modal ---------------------------------------------------------------
const modal = () => document.getElementById("share-modal");

export function openShare(rec, lang) {
  current = { rec, lang, size: "card", canvas: null };
  const m = modal();
  m.hidden = false;
  document.body.style.overflow = "hidden";
  document.querySelectorAll(".size-btn").forEach((b) => b.classList.toggle("active", b.dataset.size === "card"));
  document.getElementById("share-preview").innerHTML = `<p style="padding:2rem;color:${INK3};">…</p>`;
  render("card").catch(() => {
    document.getElementById("share-preview").innerHTML = `<p style="padding:2rem;color:${INK3};">Preview unavailable.</p>`;
  });
}
function closeShare() { modal().hidden = true; document.body.style.overflow = ""; }

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-close-share]")) { closeShare(); return; }
  const sizeBtn = e.target.closest(".size-btn");
  if (sizeBtn) {
    current.size = sizeBtn.dataset.size;
    current.canvas = null;
    document.querySelectorAll(".size-btn").forEach((b) => b.classList.toggle("active", b === sizeBtn));
    document.getElementById("share-preview").innerHTML = `<p style="padding:2rem;color:${INK3};">…</p>`;
    render(current.size);
    return;
  }
  const act = e.target.closest("[data-share-to]");
  if (act && current.rec) shareTo(act.dataset.shareTo);
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal().hidden) closeShare(); });
