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

// Canonical live origin. QR codes and the footer always point here, regardless
// of where the card is generated (localhost, preview, etc.).
const SITE = "https://parcha.fyi";

let current = { rec: null, lang: "en", size: "card", canvas: null };

function permalink(rec, lang) {
  const q = lang === "hi" ? "?lang=hi" : "";
  return `${SITE}/${q}#rec-${rec.id}`;
}
function t(lang, key) { return S[lang][key]; }
function name(rec, lang) { return lang === "hi" ? rec.exam_name_hi || rec.exam_name : rec.exam_name; }
function caption(rec, lang) { return `${name(rec, lang)} · Parcha\n${permalink(rec, lang)}`; }
// The card always shows a truncated preview: it ALWAYS ends with an ellipsis,
// signalling the text continues in the full record. Intentional, never a bug.
function clampEllipsis(str, max) {
  if (!str) return "…";
  const base = (str.length > max ? str.slice(0, max) : str).trimEnd().replace(/[.,;:]+$/, "");
  return base + "…";
}
function faceSource(rec, lang) {
  const f = rec.face_source;
  if (!f) return null;
  return lang === "hi" ? f.hi || f.en : f.en;
}
// One status tag only, by importance. Accountability first, then disposition.
const TAG_PRIORITY = ["tag_arrests_noconv", "tag_never_reheld", "tag_cancelled_after", "tag_postponed_before", "tag_no_ack"];
function oneTag(rec) {
  const all = statusTags(rec);
  return TAG_PRIORITY.map((k) => all.find((tg) => tg.key === k)).find(Boolean) || all[0] || null;
}

// Build a fully inline-styled export node. Nothing under 32px; rules are 3px+.
// The QR and footer sit in a fixed bottom block that is laid out first; the
// response text flows into the remaining space and is clamped to two lines.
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
    boxSizing: "border-box", overflow: "hidden",
  });
  // The footer (QR + line) is absolutely pinned to the bottom and can never be
  // pushed off. The content region above it clips (via overflow) so the response
  // flows into whatever space remains, per the brief.
  const PAD = 80, TOP = 84, FOOT_RESERVE = 500, QRSIZE = 168;

  const wordmarkSize = 40, standingSize = 32, seriesSize = 32, metaSize = 34, labelSize = 34;
  const nm = name(rec, lang);
  const titleSize = nm.length > 40 ? (size === "status" ? 58 : 54)
    : nm.length > 26 ? (size === "status" ? 70 : 66)
    : (size === "status" ? 84 : 78);
  const figCand = size === "status" ? 104 : 94;
  const figAcc = 68;
  const respFont = size === "status" ? 54 : 42;
  const respLine = Math.round(respFont * 1.32);

  // A figure sizes to its content: a compact number stays large; a phrase like
  // "Not reported" shrinks (never below 34px) and wraps so nothing overflows.
  const pickSize = (value, numeric, base) => {
    if (!numeric) return Math.max(34, Math.round(base * 0.46));
    const longest = Math.max(...String(value).split(/\s+/).map((w) => w.length));
    return longest <= 4 ? base : Math.max(Math.round(base * 0.55), Math.round((base * 4.4) / longest));
  };

  const candNumeric = rec.candidates_affected != null;
  const candVal = candNumeric ? scaleLabel(rec.candidates_affected, lang) : t(lang, "no_accounting");
  const arrNumeric = typeof rec.arrests_made === "number";
  const arrVal = arrNumeric ? groupIndian(rec.arrests_made) : t(lang, "not_reported");
  const convNumeric = typeof rec.convictions === "number";
  const convVal = convNumeric ? groupIndian(rec.convictions) : t(lang, "not_reported");

  // Primary figure: candidates affected, directly under the exam name.
  const candFig = `
    <div style="margin-top:${size === "status" ? "40px" : "32px"};">
      <div style="font-size:${labelSize}px;text-transform:uppercase;letter-spacing:0.03em;color:${INK3};margin-bottom:12px;">${t(lang, "col_candidates")}</div>
      <div style="font-size:${pickSize(candVal, candNumeric, figCand)}px;font-weight:700;line-height:1.0;letter-spacing:-0.03em;color:${INK};font-variant-numeric:tabular-nums;overflow-wrap:break-word;">${candVal}</div>
    </div>`;

  // Footer figure pair: arrests and convictions, adjacent, apart from candidates.
  const accFig = (label, value, { accent = false, numeric = true } = {}) => `
    <div style="min-width:0;">
      <div style="font-size:${labelSize}px;text-transform:uppercase;letter-spacing:0.03em;color:${INK3};margin-bottom:10px;">${label}</div>
      <div style="font-size:${pickSize(value, numeric, figAcc)}px;font-weight:${numeric ? 700 : 600};line-height:1.02;letter-spacing:-0.02em;color:${accent ? ACCENT : numeric ? INK : INK2};font-variant-numeric:tabular-nums;overflow-wrap:break-word;">${value}</div>
    </div>`;

  const tg = oneTag(rec);
  const tagHTML = tg
    ? `<span style="display:inline-block;font-size:34px;font-weight:600;padding:8px 20px;border:3px solid ${tg.accent ? ACCENT : HAIR};color:${tg.accent ? ACCENT : INK2};border-radius:8px;">${t(lang, tg.key)}</span>`
    : "";

  // Official response: Story only. Always ends with the intentional ellipsis.
  const respRaw = lang === "hi" && rec.official_response_hi ? rec.official_response_hi : (rec.official_response || t(lang, "no_accounting"));
  const respText = clampEllipsis(respRaw, 320);

  const dateLine = humanDate(rec.exam_date, lang) || humanDate(rec.leak_reported_date, lang) || "";
  const bodyLine = `${rec.conducting_body_code || ""} · ${rec.state}`;
  const face = faceSource(rec, lang);

  const qr = await QRCode.toDataURL(permalink(rec, lang), {
    width: 300, margin: 0, color: { dark: INK, light: PAPER }, errorCorrectionLevel: "M",
  });

  const responseBlock = size === "status" ? `
      <div style="margin-top:34px;padding-top:28px;border-top:3px solid ${HAIR};">
        <div style="font-size:${metaSize}px;color:${INK3};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:16px;">${t(lang, "field_response")}</div>
        <div data-resp style="font-size:${respFont}px;color:${INK2};line-height:1.32;overflow:hidden;">${respText}</div>
      </div>` : "";

  node.innerHTML = `
    <div data-region style="position:absolute;top:${TOP}px;left:${PAD}px;right:${PAD}px;bottom:${FOOT_RESERVE}px;overflow:hidden;">
      <div style="font-size:${wordmarkSize}px;font-weight:700;letter-spacing:-0.01em;">${lang === "hi" ? "पर्चा" : "Parcha"}</div>
      <div style="font-size:${standingSize}px;color:${INK2};margin-top:12px;line-height:1.25;">${t(lang, "card_standing")}</div>
      <div style="height:6px;background:${INK};margin:24px 0 20px;"></div>
      <div style="font-size:${seriesSize}px;color:${INK3};line-height:1.25;margin-bottom:32px;">${t(lang, "card_series")}</div>

      <div style="font-size:${metaSize}px;color:${INK3};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:16px;">${dateLine} · ${bodyLine}</div>
      <div style="font-size:${titleSize}px;font-weight:700;line-height:1.02;letter-spacing:-0.025em;">${nm}</div>

      ${candFig}
      ${tagHTML ? `<div style="margin-top:30px;">${tagHTML}</div>` : ""}
      ${responseBlock}
    </div>

    <div data-foot style="position:absolute;left:${PAD}px;right:${PAD}px;bottom:${TOP}px;">
      <div style="display:flex;gap:72px;margin-bottom:30px;align-items:flex-start;">
        ${accFig(t(lang, "field_arrests"), arrVal, { numeric: arrNumeric })}
        ${accFig(t(lang, "field_convictions"), convVal, { numeric: convNumeric, accent: true })}
      </div>
      ${face ? `<div style="font-size:${labelSize + 4}px;color:${INK};font-weight:600;margin-bottom:22px;">${t(lang, "share_source_label")} ${face}</div>` : ""}
      <div style="padding-top:30px;border-top:6px solid ${INK};display:flex;justify-content:space-between;align-items:flex-end;gap:40px;">
        <div style="flex:1 1 0;min-width:0;">
          <div style="font-size:${labelSize}px;color:${INK3};text-transform:uppercase;letter-spacing:0.04em;margin-bottom:12px;">${t(lang, "field_sources")} · ${(rec.sources || []).length}</div>
          <div style="font-size:${labelSize + 6}px;color:${INK};font-weight:700;line-height:1.25;">${t(lang, "share_footer")}</div>
        </div>
        <img src="${qr}" width="${QRSIZE}" height="${QRSIZE}" style="width:${QRSIZE}px;height:${QRSIZE}px;flex:0 0 auto;" alt="" />
      </div>
    </div>`;

  document.body.appendChild(node);

  // The footer block (arrests/convictions + source + footer + QR) is pinned to
  // the bottom. Measure its real height and pull the content region up to clear
  // it, so the footer is never overlapped or pushed off at any size or content.
  const region = node.querySelector("[data-region]");
  const foot = node.querySelector("[data-foot]");
  if (region && foot) region.style.bottom = TOP + foot.offsetHeight + 26 + "px";

  // Story only: let the response fill the remaining middle space, clamped to
  // whole lines, then trim the text so the intentional ellipsis stays visible
  // (a line-height clip alone would cut the "…" off). Post omits the response.
  const resp = node.querySelector("[data-resp]");
  if (region && resp) {
    const avail = region.clientHeight - resp.offsetTop;
    const lines = Math.max(1, Math.floor(avail / respLine));
    resp.style.maxHeight = lines * respLine + "px";
    let n = respRaw.length;
    resp.innerHTML = clampEllipsis(respRaw, n);
    while (resp.scrollHeight > resp.clientHeight + 2 && n > 12) {
      n -= 8;
      resp.innerHTML = clampEllipsis(respRaw, n);
    }
  }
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

// ---- Capability helpers --------------------------------------------------
async function copyImageAndCaption(blob, text) {
  if (!(navigator.clipboard && window.ClipboardItem)) return false;
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": blob, "text/plain": new Blob([text], { type: "text/plain" }) }),
    ]);
    return true;
  } catch {
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); return true; }
    catch { return false; }
  }
}
async function copyTextOnly(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function openInstagram() {
  const fallback = setTimeout(() => window.open("https://instagram.com", "_blank", "noopener"), 700);
  window.addEventListener("blur", () => clearTimeout(fallback), { once: true });
  window.location.href = "instagram://app";
}

// ---- Distinct button actions ---------------------------------------------
async function shareTo(target) {
  const { rec, lang } = current;
  const link = permalink(rec, lang);
  const cap = caption(rec, lang);

  // WhatsApp: open with the link prefilled. The link's og:image is the preview.
  if (target === "whatsapp") {
    window.open(`https://wa.me/?text=${encodeURIComponent(cap)}`, "_blank", "noopener");
    setMsg(t(lang, "msg_wa"));
    return;
  }

  // Facebook: share the record link via the sharer. og:image renders the preview.
  if (target === "facebook") {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, "_blank", "noopener");
    setMsg(t(lang, "msg_fb"));
    return;
  }

  const { blob, file, filename } = await currentFile();

  // Instagram: copy image (+caption), then open the app; paste there.
  if (target === "instagram") {
    const ok = await copyImageAndCaption(blob, cap);
    if (ok) setMsg(t(lang, "msg_instagram"));
    else { await copyTextOnly(link); setMsg(t(lang, "msg_copy_fallback")); }
    openInstagram();
    return;
  }

  // Copy: put the image itself on the clipboard. Never a download.
  if (target === "copy") {
    const ok = await copyImageAndCaption(blob, cap);
    if (ok) setMsg(t(lang, "msg_copied"));
    else { const linked = await copyTextOnly(link); setMsg(t(lang, linked ? "msg_copy_fallback" : "msg_downloaded")); if (!linked) downloadBlob(blob, filename); }
    return;
  }

  // Download: native share sheet so iOS/Android can Save to Photos/Gallery.
  if (target === "download") {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name(rec, lang), text: link });
        setMsg(t(lang, "msg_saved"));
        return;
      } catch { /* user cancelled or unsupported; fall through */ }
    }
    downloadBlob(blob, filename);
    setMsg(t(lang, "msg_downloaded"));
    return;
  }
}

function setMsg(text) {
  const el = document.getElementById("share-msg");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
}
function clearMsg() {
  const el = document.getElementById("share-msg");
  if (el) { el.textContent = ""; el.hidden = true; }
}

// ---- Modal ---------------------------------------------------------------
const modal = () => document.getElementById("share-modal");

export function openShare(rec, lang) {
  current = { rec, lang, size: "card", canvas: null };
  const m = modal();
  m.hidden = false;
  document.body.style.overflow = "hidden";
  clearMsg();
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
    clearMsg();
    document.querySelectorAll(".size-btn").forEach((b) => b.classList.toggle("active", b === sizeBtn));
    document.getElementById("share-preview").innerHTML = `<p style="padding:2rem;color:${INK3};">…</p>`;
    render(current.size);
    return;
  }
  const act = e.target.closest("[data-share-to]");
  if (act && current.rec) shareTo(act.dataset.shareTo);
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal().hidden) closeShare(); });
