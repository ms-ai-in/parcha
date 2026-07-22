# Parcha (पर्चा)

A public record of reported paper leaks and cancelled examinations in Indian
public examinations since 2014. Live at https://parcha.fyi. Mobile-first,
English by default with a Hindi toggle (URL-encoded), static, no backend, no
analytics, no cookies. Every figure on the page traces to a source link.

## Principles

- **No unsourced claim.** Every number renders next to, or expands to, a source.
- **Holes are named, not hidden.** A missing figure is `null` and renders as
  "No public accounting available", never `0`, never blank, never an estimate.
- **Arrests and convictions are kept apart.** They come from separate fields and
  separate sources and are never summed, merged, or ratioed.
- **Deaths are never summed.** Each death figure carries its own sources and is
  shown as a reported range, stating that no official count exists where that is
  the case.
- **No em dash appears anywhere in this project**, by rule.
- **`verified` is earned.** A record is `verified: true` only when a government
  or court source is attached (checked by `npm run validate`).

## Run

```bash
npm install
npm run dev        # http://localhost:5210
npm run build      # -> dist/  (static, mirrorable)
npm run preview    # serve the production build
npm run validate   # schema and integrity checks on data/records.json
```

## How it is built

- **Vite plus vanilla JS.** No framework.
- **Progressive enhancement.** The entire timeline, a full year spine from 2026
  down to 2014, is prerendered into `index.html` at build time (see the plugin
  in `vite.config.js`), so the record is fully readable with JavaScript disabled.
  Cards expand with native `<details>`, which works without JS too.
- **Lazy export.** `html2canvas` and `qrcode` load only on the first share.
  Initial JS is a few kB gzipped.
- **Fonts.** Latin uses the system grotesque stack (zero bytes). Hindi uses
  self-hosted Noto Sans Devanagari, subset-split.

## Data

All content lives in one file: [`data/records.json`](data/records.json). It is
the source of truth and is designed to be copied and mirrored (for example to
IPFS) intact. One record per exam event. Key fields, all numeric fields nullable:

| field | meaning |
|---|---|
| `id` | stable slug; the permalink is `#rec-<id>` |
| `exam_name`, `exam_name_hi` | name in English / Hindi |
| `conducting_body`, `conducting_body_code`, `state` | who ran it, its short code, where |
| `exam_date`, `leak_reported_date`, `cancellation_date`, `reschedule_announced_date`, `reschedule_date` | ISO dates; any may be `null` |
| `cancelled`, `exam_held`, `postponed_before_exam`, `never_reheld`, `official_acknowledgment` | booleans that derive the status tags |
| `candidates_affected`, `arrests_made`, `convictions`, `application_fee_inr`, `govt_expenditure_inr` | number or `null` |
| `deaths_by_suicide_reported_low`, `deaths_by_suicide_reported_high`, `deaths_official_count` | shown as a reported range, never summed |
| `firs_against_candidates`, `detentions_reported`, `internet_shutdowns_linked`, `days_to_official_acknowledgment` | number or `null` |
| `official_response`, `case_status`, `notes` | text; `_hi` variants optional, fall back to English |
| `sources[]` | `{ title, url, type, date }`, at least one required |
| `verified` | boolean; `true` requires a government or court source |

Status tags are computed from the booleans, never written per record. The
permitted values are: Never held again, Cancelled after the exam was held,
Postponed before the exam, Arrests no convictions recorded, No official
acknowledgment recorded.

### Totals and what not to enter

Where a total across all leaks is needed, use the Newslaundry count of 89
authenticated cases between 2014 and 2024, cited as such. Do not enter the
circulated figures of 152 leaks or 7.5 crore students; both originate from an
unverified party-affiliated graphic and are used only as a lead list.

## Life and motion

The page is kept feeling current only from the data file, with no network at
runtime. The `last_updated` field drives the hero dateline and the Method
"records last added" note (edit it in one place). The hero figure counts up once
on load; the arrests and convictions figures count up on first scroll into view
(convictions counts up and lands on zero, which is the point). All count-ups
respect `prefers-reduced-motion` and always rest on the correct final value.

The ticking elapsed counters ("time since the NEET-UG 2026 leak", "convictions
so far: zero") are **gated**: they only render when
`elapsed_counters.verified` is `true` in `data/records.json`. That flag is
currently `false` because the leak date is sourced to reporting, not to a primary
document. To enable the counters, attach a primary source (an NTA notice or a
court order) to `elapsed_counters.source` and set `verified: true`. Accuracy
outranks the effect.

## Submit a correction

There is deliberately no form on this site, so nothing is logged about who
submits what. Corrections go to `parchavala@proton.me` and should cite a
government, court, or agency document. If a figure here conflicts with a primary
source, the source wins.

## Deploy and mirror

`npm run build` emits fully static files to `dist/`. Host on any static host, or
pin `dist/` to IPFS. Nothing calls home. The `public/og.jpg` social card should
be regenerated whenever the dataset changes. Repo: https://github.com/ms-ai-in/parcha

## Status of this dataset

15 records seeded, each traced to real sources, spanning 7 of the 13 years from
2014 to 2026 and including NEET-UG 2024 and NEET-UG 2026. Verification is
source-gated: a record shows "Verified against primary source" only when a
government or court URL is attached; the rest read "Awaiting source
verification" until a primary document is linked.
