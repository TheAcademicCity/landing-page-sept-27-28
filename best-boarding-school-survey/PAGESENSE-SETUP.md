# Zoho PageSense — Boarding Readiness Survey

**Do not publish GTM from this repo.** Apply goals/triggers in `GTM-579PCB3X` after HTML deploy.

## Production URLs

| Page | Path | URL |
|------|------|-----|
| Survey | `index.html` | `https://admission-enquiry.theacademiccity.com/best-boarding-school-survey/` |
| Report | `report.html` | `https://admission-enquiry.theacademiccity.com/best-boarding-school-survey/report.html` |
| Enquiry thank-you (optional) | `thank-you.html` | `…/best-boarding-school-survey/thank-you.html` |

## How PageSense loads (no duplicate snippet)

Same model as admission landing pages:

- **Container:** `GTM-579PCB3X`
- **Tag:** `Zoho - PageSense_Snippet` — **All Pages** trigger (per Oct 2026 audit)
- **Project script:** `https://cdn-in.pagesense.io/js/9344eb37733b48599fee7a37cbc6a154/9344eb37733b48599fee7a37cbc6a154.js` (confirm in GTM / PageSense UI)
- **HTML:** `dns-prefetch` to `cdn-in.pagesense.io` only — **no** `<script id="pagesenseCode">` in survey HTML (avoids double load with GTM)

Legacy tag `Zoho - Page Sense` (URL contains `/neet-repeaters-batch-apply`) must remain isolated; do not broaden to survey paths.

## Funnel events (code → dataLayer)

Client: `js/survey-pagesense-funnel.js` pushes **no PII** (no scores, answers, names, phone, email).

| `tacs_survey_funnel_step` | When | Meaning |
|---------------------------|------|---------|
| `survey_start` | First answer selected | Started questionnaire |
| `survey_completed` | All questions answered; “Assessment complete” screen | **Successful completion** (not a lead submit) |
| `survey_report_handoff` | “View My Readiness Report” → `sessionStorage` write + navigation | Completed survey → report transition |
| `survey_report_viewed` | `report.html` with valid `tacs_brc` | Personalized report rendered |

Existing `survey_start` custom event on `index.html` is unchanged for backward compatibility.

### dataLayer shape (for GTM Custom Event triggers)

Every funnel push uses the **same event name**; steps are distinguished by `tacs_survey_funnel_step`:

```javascript
{
  event: 'tacs_survey_funnel',
  tacs_survey_funnel_step: '<step>',  // see table below
  tacs_pagesense_surface: 'boarding_readiness_survey'
}
```

Legacy (survey `index.html` only, optional for non-PageSense tags):

```javascript
{ event: 'survey_start' }  // no tacs_survey_funnel_step; prefer tacs_survey_funnel for PageSense
```

**GTM Data Layer Variables (create if missing)**

| Variable name | Type | Data Layer Variable Name |
|---------------|------|---------------------------|
| `DLV - tacs_survey_funnel_step` | Data Layer Variable | `tacs_survey_funnel_step` |
| `DLV - tacs_pagesense_surface` | Data Layer Variable | `tacs_pagesense_surface` |

### GTM triggers (container `GTM-579PCB3X`)

Use **Custom Event** triggers. Do **not** add a second PageSense loader tag.

| Trigger name | Event name | Extra conditions (recommended) |
|--------------|------------|----------------------------------|
| `Survey funnel — survey_start` | `tacs_survey_funnel` | `DLV - tacs_survey_funnel_step` **equals** `survey_start` |
| `Survey funnel — survey_completed` | `tacs_survey_funnel` | `DLV - tacs_survey_funnel_step` **equals** `survey_completed` |
| `Survey funnel — survey_report_handoff` | `tacs_survey_funnel` | `DLV - tacs_survey_funnel_step` **equals** `survey_report_handoff` |
| `Survey funnel — survey_report_viewed` | `tacs_survey_funnel` | `DLV - tacs_survey_funnel_step` **equals** `survey_report_viewed` |

Optional guard on all four: `DLV - tacs_pagesense_surface` **equals** `boarding_readiness_survey`.

### GTM tags → PageSense custom goals (placeholders)

In **Zoho PageSense**, create one **Custom Event** goal per funnel step. PageSense will generate the official tracking snippet (API / function names vary by project and UI version). **Do not hand-write PageSense API calls**—copy what PageSense shows.

For each goal, in GTM:

1. **Tag type:** Custom HTML (or the tag type PageSense documents for your project).
2. **HTML:** paste the snippet PageSense generates for that goal, e.g.  
   `{{PAGESENSE_SNIPPET_SURVEY_START}}`  
   `{{PAGESENSE_SNIPPET_SURVEY_COMPLETED}}`  
   `{{PAGESENSE_SNIPPET_SURVEY_REPORT_HANDOFF}}`  
   `{{PAGESENSE_SNIPPET_SURVEY_REPORT_VIEWED}}`
3. **Firing trigger:** matching row from the table above.
4. **Tag sequencing (recommended):** fire **after** existing tag `Zoho - PageSense_Snippet` (PageSense base script must be on the page first).

Do **not** duplicate `Zoho - PageSense_Snippet` or embed `pagesenseCode` in survey HTML.

### Once-per-lifecycle behaviour (code)

| Step | Dedupe | Notes |
|------|--------|--------|
| `survey_start` | `sessionStorage` key `tacs_survey_ps_funnel_survey_start` + in-page `started` flag for legacy `survey_start` | New browser tab/session can start again. Legacy `survey_start` can repeat on full page reload before first answer; funnel step does **not** repeat in same session. |
| `survey_completed` | `sessionStorage` `…_survey_completed` | Fires when all questions are done (completion screen), not on “View report” click. |
| `survey_report_handoff` | `sessionStorage` `…_survey_report_handoff` | Fires when user clicks **View My Readiness Report** (before navigation). |
| `survey_report_viewed` | `sessionStorage` `…_survey_report_viewed` | Only when `readResult()` returns data passing `valid()` (not the empty-report sample state). |

### PageSense funnel report (UI)

Compare goals in order: `survey_start` → `survey_completed` → `survey_report_handoff` → `survey_report_viewed`. Do **not** use URL-only report goals for completion (empty `report.html` visits would skew data).

## Privacy / session recordings

- Do **not** map survey answers, score, band, or fee choice into dataLayer or PageSense custom attributes.
- In PageSense, enable **field masking** on report enquiry modal inputs (`#enquire-now-form`, parent/mobile/email fields).
- Treat `sessionStorage.tacs_brc` as sensitive; it is not pushed to analytics by survey funnel code.
- Optional name on report (`R.n`) is display-only from storage; not sent in funnel events.

## Verification checklist

1. GTM Preview on survey URL → `Zoho - PageSense_Snippet` fires once; Network shows single `9344eb….js` request.
2. No `pagesenseCode` in page source.
3. Complete survey → dataLayer shows `survey_completed` then `survey_report_handoff` → report shows `survey_report_viewed`.
4. Direct open `report.html` without data → sample banner only; **no** `survey_report_viewed`.
5. Enquiry modal on report still works; CRM path unchanged (`GTM-MANUAL-SETUP.md`).