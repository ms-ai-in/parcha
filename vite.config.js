import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  timelineHTML, statBandHTML, computeTotals, heroFigure, filterOptions,
} from "./src/render.js";
import { humanDateLong, esc } from "./src/format.js";
import { S, STATE_HI } from "./src/strings.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadData() {
  const raw = readFileSync(resolve(__dirname, "data/records.json"), "utf-8");
  return JSON.parse(raw);
}

function bi(en, hi) {
  return `<span class="l en">${en}</span><span class="l hi">${hi ?? en}</span>`;
}

function filterChips(records) {
  const { codes, codeMap, states } = filterOptions(records);
  const chip = (group, value, primary, secondary) =>
    `<button type="button" class="fchip" data-filter="${group}" data-value="${value}">
       <span class="fchip-primary">${primary}</span>${secondary ? `<span class="fchip-secondary">${secondary}</span>` : ""}
     </button>`;
  const allChip = (group) =>
    `<button type="button" class="fchip active" data-filter="${group}" data-value="">${bi(S.en.filter_all, S.hi.filter_all)}</button>`;

  const bodyChips = codes.map((c) => chip("code", c, c, codeMap.get(c))).join("");
  const stateChips = states
    .map((s) => chip("state", s, bi(s, STATE_HI[s] || s), ""))
    .join("");

  return `
    <div class="fgroup">
      <span class="fgroup-label">${bi(S.en.filter_body, S.hi.filter_body)}</span>
      <div class="fchips">${allChip("code")}${bodyChips}</div>
    </div>
    <div class="fgroup">
      <span class="fgroup-label">${bi(S.en.filter_state, S.hi.filter_state)}</span>
      <div class="fchips">${allChip("state")}${stateChips}</div>
    </div>`;
}

// Prerender plugin: replaces tokens in index.html with static, no-JS content.
function prerender() {
  return {
    name: "parcha-prerender",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        const data = loadData();
        const records = data.records;
        const totals = computeTotals(records);
        const hero = heroFigure(totals);
        const dateline = data.last_updated
          ? bi(esc(humanDateLong(data.last_updated, "en")), esc(humanDateLong(data.last_updated, "hi")))
          : "";
        return html
          .replace(/<!--HERO_FIGURE-->/g, hero.plain)
          .replace(/<!--HERO_FIGURE_SCALE-->/g, bi(hero.en, hero.hi))
          .replace(/<!--DATELINE-->/g, dateline)
          .replace("<!--STAT_BAND-->", statBandHTML(totals))
          .replace("<!--FILTER_CHIPS-->", filterChips(records))
          .replace("<!--TIMELINE-->", timelineHTML(records))
          .replace(
            "<!--DATA_JSON-->",
            `<script id="record-data" type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`
          );
      },
    },
  };
}

export default defineConfig({
  root: ".",
  plugins: [prerender()],
  build: {
    target: "es2019",
    cssMinify: true,
    assetsInlineLimit: 8192,
  },
});
