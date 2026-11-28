# Boarding Readiness Survey — ungated assessment (2026-11-27)

## Model

Parents complete the questionnaire **without** contact fields. The report is computed in the browser, stored in `sessionStorage.tacs_brc`, and shown on `report.html`. Voluntary enquiry confirmation uses `thank-you.html`. **No** `POST /api/survey`, **no** Zoho CRM, **no** lead conversion events from survey code.

## User flow

1. Answer questions on `index.html` (unchanged questions, scoring, branching).
2. Final screen: **Your report is ready!** → **View My Readiness Report**.
3. `TacsBoardingSurvey.navigateToReport()` writes `tacs_brc` and navigates to `thank-you.html`.
4. Thank-you reads `tacs_brc`, validates fields, renders the existing report UI.
5. Refresh on thank-you reuses `sessionStorage` until the tab/session ends.
6. Direct thank-you visit without data: banner + link to retake; sample layout shown for structure only.

## Contact information

| Collected | Sent to CRM | Sent in analytics payloads from survey JS |
|-----------|-------------|-------------------------------------------|
| None | No | No (no scores/answers in dataLayer pushes from survey code) |

Optional WhatsApp / Call CTAs on the report are **click-only**; they do not create leads or fire OpenAI `lead_created`.

## Retained backend (unused by survey UI)

These remain for compatibility and other landing pages; the ungated survey **does not call** them:

- `POST /api/survey` in `server/server.js`
- `server/surveyValidation.js`, `surveyZohoOutcome.js`, `surveyIdempotency.js`, etc.
- Deluge `LandingPageCreateLead` — **unchanged**

## Tracking (repository vs GTM container)

### Still installed on survey pages (not removed)

- GTM `GTM-579PCB3X`
- gtag / Google Ads config `AW-10985996264` on thank-you where already present
- `js/enhanced-conversions.js` on thank-you (no survey code calls `sendFormSubmission`)
- `js/thank-you-page.js` — skips OpenAI `lead_created` on survey path; skips generic `thank_you` page_view on survey path
- `js/survey-thank-you.js` — clears legacy gated conversion session keys only

### Not fired by survey code (ungated)

- `survey_lead_success`
- `form_submission` / enhanced conversion from survey
- `generate_lead`
- `tacs_oai_lead_pending` / OpenAI `lead_created`
- Server OpenAI CAPI for survey completion

### GTM container behaviour (UNVERIFIED from repo — manual check required)

The live container may still have a **FormFills** (or similar) trigger:

`Page URL contains thank-you`

That URL matches `/best-boarding-school-survey/thank-you.html`, so a **Google Ads conversion may still fire on thank-you page load** until the container is reconfigured. This is **not** controlled by this codebase. See `GTM-MANUAL-SETUP.md` for prior exclusion notes (URL trigger vs event-based survey conversions).

Future survey-completion tracking should use a dedicated custom event (e.g. after product approval), not URL-only thank-you for this path.

## Other landing pages

Enquiry variants, `/api/enquiry`, Zoho, enhanced conversions, and OpenAI `lead_created` on gated thank-you pages are **unchanged** except `thank-you-page.js` adds an explicit OpenAI skip when `pathname` contains `/best-boarding-school-survey/` (survey-only).

## Manual deploy

Deploy static files + JS only. **No** PM2/env change required for ungated mode. `LANDING_VARIANT_PATHS` entry still needed for path routing if not already live.

## QA checklist (local)

- [ ] Full survey path → report shows real score
- [ ] Network tab: no `/api/survey`
- [ ] No `tacs_oai_lead_pending` after completion
- [ ] Thank-you refresh keeps report
- [ ] Direct thank-you shows retake banner
- [ ] Enquiry LP still submits to `/api/enquiry`