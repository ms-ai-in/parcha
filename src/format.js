// Formatting helpers. Pure, no DOM, safe to run at build time and in the browser.

// Indian digit grouping: 2300000 -> "23,00,000"
export function groupIndian(n) {
  if (n === null || n === undefined) return null;
  const s = String(Math.abs(Math.trunc(n)));
  if (s.length <= 3) return (n < 0 ? "-" : "") + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return (n < 0 ? "-" : "") + grouped + "," + last3;
}

// A large count with a plain-language scale suffix in the given language.
export function scaleLabel(n, lang) {
  if (n === null || n === undefined) return null;
  const crore = 1e7;
  const lakh = 1e5;
  if (n >= crore) {
    const v = +(n / crore).toFixed(2);
    return lang === "hi" ? `${v} करोड़` : `${v} crore`;
  }
  if (n >= lakh) {
    const v = +(n / lakh).toFixed(2);
    return lang === "hi" ? `${v} लाख` : `${v} lakh`;
  }
  return groupIndian(n);
}

export function rupees(n) {
  if (n === null || n === undefined) return null;
  return "₹" + groupIndian(n);
}

// Human date from ISO "YYYY-MM-DD". Returns null for null/empty.
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_HI = ["जन", "फ़र", "मार्च", "अप्रैल", "मई", "जून", "जुल", "अग", "सित", "अक्तू", "नव", "दिस"];
export function humanDate(iso, lang) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y) return null;
  const months = lang === "hi" ? MONTHS_HI : MONTHS_EN;
  if (!m) return String(y);
  if (!d) return `${months[m - 1]} ${y}`;
  return `${d} ${months[m - 1]} ${y}`;
}

// Full-month form, used for the dateline and elapsed-counter source dates.
const MONTHS_EN_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_HI_LONG = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्तूबर", "नवंबर", "दिसंबर"];
export function humanDateLong(iso, lang) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y) return null;
  const months = lang === "hi" ? MONTHS_HI_LONG : MONTHS_EN_LONG;
  if (!m) return String(y);
  if (!d) return `${months[m - 1]} ${y}`;
  return `${d} ${months[m - 1]} ${y}`;
}

export function yearOf(iso) {
  if (!iso) return null;
  return Number(iso.slice(0, 4)) || null;
}

// Days between two ISO dates (leak/cancel -> reschedule). null if either missing.
export function daysBetween(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  const a = Date.parse(fromIso);
  const b = Date.parse(toIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

// Escape for safe HTML injection at build time.
export function esc(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
