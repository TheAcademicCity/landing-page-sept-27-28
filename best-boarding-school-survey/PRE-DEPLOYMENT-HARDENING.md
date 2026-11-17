# Pre-deployment hardening — completion report

## A. Google Ads conversion safety — **PASS** (code); GTM manual steps required

| Item | Status |
|------|--------|
| `survey_lead_success` custom event | `js/survey-thank-you.js` — fires once when `tacs_survey_crm_ok` + `tacs_survey_gads_pending` within 30s |
| One-time dedupe | `sessionStorage.tacs_survey_lead_success_fired` keyed by `conversion_event_id` |
| No conversion on direct TY | No pending keys → script exits early |
| No conversion on refresh | Same `eventId` in `tacs_survey_lead_success_fired` blocks re-fire |
| Enhanced conversion deferred | `js/boarding-survey-integration.js` stores `tacs_survey_ec_pending`; EC fires only in gated thank-you block |
| Legacy URL FormFills | **Manual GTM** — see `GTM-MANUAL-SETUP.md` (exclude `best-boarding-school-survey` from URL trigger) |
| OpenAI separate | `js/thank-you-page.js` unchanged pattern; `tacs_oai_lead_pending` only when `conversion_eligible` |

## B. CRM duplicate response safety — **PASS** (Node survey-only); **Deluge pending**

| Item | Status |
|------|--------|
| `/api/enquiry` | Unchanged — `classifyZohoLandingPageLeadOutcome` |
| `/api/survey` | `classifySurveyZohoOutcome` in `server/surveyZohoOutcome.js` |
| Plain `DUPLICATE_DATA` | `submission_success: false`, `conversion_eligible: false` |
| Verified duplicate | Requires `re_enquiry_success: true` or `DUPLICATE_UPDATED` |
| Failed duplicate | `DUPLICATE_FAILED` or `re_enquiry_success: false` |
| Deluge proposal | `DELUGE-PROPOSAL.md` — **not applied** |

## C. Verification checklist

| Check | Result |
|-------|--------|
| Unit tests | **41 pass, 0 fail** (`npm test` in `server/`) |
| Survey answers/scores → CRM | **PASS** — not in `leadBody` (`server/server.js`) |
| Survey answers/scores → analytics | **PASS** — no score in `dataLayer`; `survey_lead_success` has only `form_type` + `tacs_conversion_event_id` |
| Mandatory lead fields | **PASS** — `index.html` + `server/surveyValidation.js` |
| `Lead_Medium` = Form | **PASS** — Deluge-only; Node does not set it |
| Other landing pages | **PASS** — enquiry route/classifier unchanged; `thank-you-page.js` only skips generic `page_view` on survey pathname |

---

## Changed files (this hardening)

- `server/surveyZohoOutcome.js` (new)
- `server/surveyZohoOutcome.test.js` (new)
- `server/fixtures/zoho-execute-duplicate-verified.json` (new)
- `server/fixtures/zoho-execute-duplicate-failed.json` (new)
- `server/server.js` — survey route uses `classifySurveyZohoOutcome`
- `server/package.json` — test entry
- `js/boarding-survey-integration.js` — deferred EC + conversion handoff
- `js/survey-thank-you.js` — `survey_lead_success` + gated EC
- `js/thank-you-page.js` — skip generic `thank_you` page_view on survey path only
- `best-boarding-school-survey/index.html` — script cache bust
- `best-boarding-school-survey/thank-you.html` — script cache bust
- `best-boarding-school-survey/GTM-MANUAL-SETUP.md` (new)
- `best-boarding-school-survey/DELUGE-PROPOSAL.md` (new)
- `best-boarding-school-survey/PRE-DEPLOYMENT-HARDENING.md` (this file)

---

## Deploy order

1. Ship code + PM2 restart.
2. Apply **Deluge** proposal (or duplicates on survey will error until `re_enquiry_success` is returned).
3. Publish **GTM** per `GTM-MANUAL-SETUP.md`.

No git commit, push, production deploy, or GTM publish was performed from this task.