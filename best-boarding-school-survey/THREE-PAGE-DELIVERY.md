# Three-page Boarding Readiness Survey — delivery

**Flow:** `index.html` → `report.html` → (enquiry modal) → `thank-you.html`

No commit, deploy, GTM publish, Deluge, PM2, or Nginx changes from this task.

## Files changed

| File | Change |
|------|--------|
| `best-boarding-school-survey/report.html` | **New** — former report content from `thank-you.html`; enquiry modal; no fake report without `tacs_brc`; no lead conversions on load |
| `best-boarding-school-survey/thank-you.html` | **Replaced** — standard LP enquiry confirmation (sship pattern); gated success via `tacs_survey_enquiry_ok` |
| `best-boarding-school-survey/index.html` | Navigate to `report.html`; `REPORT_URL` |
| `js/boarding-survey-integration.js` | Default handoff `report.html`; preserve query string |
| `js/enquiry-modal.js` | Survey scope = `report.html` only; on CRM success → `tacs_survey_enquiry_ok` + redirect to `thank-you.html` (not in-modal success) |
| `js/thank-you-page.js` | Skip conversions/page_view on `report.html`; survey `thank-you.html` only with valid `tacs_survey_enquiry_ok` |
| `js/survey-thank-you.js` | Report: legacy key cleanup; enquiry thank-you: UI gate + one-time `tacs_survey_enquiry_success` |

## Routing

1. **Survey** — `/best-boarding-school-survey/` — questions, completion screen (no score), `View My Readiness Report` → `sessionStorage.tacs_brc` + UTMs.
2. **Report** — `/best-boarding-school-survey/report.html` — full report; voluntary WhatsApp/call; **Book a Campus Visit** → shared enquiry modal → `POST /api/enquiry`.
3. **Enquiry thank-you** — `/best-boarding-school-survey/thank-you.html` — confirmation only; **Back to My Readiness Report** → `report.html` (report state in `tacs_brc`).

## Enquiry modal reuse

Unchanged shared stack on `report.html`: `enquiry-modal.css`, `enquiry-modal.js`, country codes, UTM/OAI attribution, `LandingAnalytics.sendFormSubmission` (enhanced conversion + `form_submission` before navigation).

## CRM

Voluntary modal only → `/api/enquiry` → `LandingPageCreateLead`. No survey fields. `page_url` = survey variant landing URL + stored UTMs.

## UTM

`tacs_survey_entry_search`, query on survey→report navigation, enquiry payload uses variant URL + params (not `Direct-GAds` when entry had campaign params).

## Conversions

| Stage | Lead conversion |
|--------|------------------|
| Survey / report view / modal open | **No** |
| CRM success | `form_submission` on report; redirect sets `tacs_oai_lead_pending` + `tacs_survey_enquiry_ok` |
| Enquiry thank-you (verified) | `thank_you` page_view, OpenAI `lead_created` (if eligible), one-time `tacs_survey_enquiry_success` for GTM |
| Direct enquiry thank-you / refresh | No false success UI; no duplicate `tacs_survey_enquiry_success` |

### Manual GTM (required before relying on prod numbers)

1. **Exclude** `/best-boarding-school-survey/report.html` from any thank-you URL triggers.
2. For survey enquiry thank-you, **do not** rely on `Page URL contains thank-you` alone for FormFills — fire on **`tacs_survey_enquiry_success`** (custom event) **or** `form_submission` with path exception.
3. Keep other LPs on existing URL-based thank-you FormFills.

## Tests

```text
cd server && npm test  → 41 passing
```

**Code-verified:** three-page routing, report without `tacs_brc`, enquiry redirect + flags, shared LP enquiry unchanged for `report.html` pathname guard.

**Needs GTM Preview / live Zoho:** FormFills timing, OpenAI pixel `oaiq`, production duplicate policy.

## Regression risks

- Shared `enquiry-modal.js` / `thank-you-page.js` — survey paths are regex-scoped; other variants unchanged.
- Large `report.html` — deploy must include new file + replace `thank-you.html`.