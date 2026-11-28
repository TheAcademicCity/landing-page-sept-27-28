# Campus Visit enquiry popup — survey report (`thank-you.html`)

**Scope:** Restore Book a Campus Visit using the shared landing-page enquiry modal + `POST /api/enquiry`. Survey remains ungated. **No** commit, deploy, GTM publish, Deluge, or PM2 changes from this task.

## Files changed

| File | Change |
|------|--------|
| `best-boarding-school-survey/thank-you.html` | Removed call-only `connect-modal`; added shared `enquiry-modal` markup + CSS; `btn-secondary` for campus-visit CTAs; `data-enquiry-open`; tracking scripts |
| `best-boarding-school-survey/index.html` | Persist `tacs_survey_entry_search`; append query string on report navigation fallback |
| `js/boarding-survey-integration.js` | Preserve `location.search` when handing off to `thank-you.html` |
| `js/enquiry-modal.js` | Survey report: UTM from URL or `tacs_survey_entry_search`; CRM `page_url` → `/best-boarding-school-survey/` + params; inline success (no redirect); OpenAI trigger after eligible submit |
| `js/thank-you-page.js` | OpenAI `lead_created` runs on survey report when `tacs_oai_lead_pending` exists (post-enquiry only); skip generic `thank_you` page_view on survey; export `TacsThankYouConversions.fireOpenAiLeadPending` |

**Unchanged:** Survey questions/scoring/report content, `sessionStorage.tacs_brc`, `/api/survey` server code, other landing variants’ HTML.

## Why the button looked broken

Campus-visit actions used `btn-line` (white outline for dark panels). On the forest `.final` block the same pattern read as disabled. Secondary actions now use **`btn-secondary`** (white fill, forest text, hover/focus).

The old **`connect-modal`** only offered “Call us” — not the CRM enquiry flow.

## Popup reuse

Same assets as `best-boarding-school-india-v1/` / `best-boarding-school-sship/`:

- `css/enquiry-modal.css`
- `js/enquiry-modal.js` (validation, `POST /api/enquiry`, `LandingAnalytics.sendFormSubmission` → `form_submission` + enhanced conversion data)
- `js/country-codes*.js`, `js/utm-attribution.js`, `js/oai-attribution.js`

Triggers: `data-enquiry-open` with optional `data-enquiry-title` / `data-enquiry-subtitle` for campus visit copy.

## UTM preservation

1. Survey entry: `index.html` stores `sessionStorage.tacs_survey_entry_search` when the landing URL has query params.
2. Report navigation: `boarding-survey-integration.js` appends the current `location.search` to `thank-you.html`.
3. Thank-you load: also refreshes `tacs_survey_entry_search` if params are present.
4. Enquiry submit: `getUtmParams()` uses live thank-you search, else stored entry search — avoids overwriting real UTMs with `Direct-GAds` when params were only on the survey URL.

CRM **`page_url` / variant URL** on survey report submits: `https://…/best-boarding-school-survey/` + attribution query (not `thank-you.html`).

## CRM flow

- **Only** voluntary enquiry modal submit → `POST /api/enquiry` → existing Zoho `LandingPageCreateLead` path (`Lead_Medium = "Form"` via server).
- No survey answers, scores, or `tacs_brc` in payload.
- Duplicate / conversion eligibility: unchanged `classifyZohoLandingPageLeadOutcome` rules.

Local API: `http://localhost:3010/api/enquiry` when static preview on port 8765 (same as other LPs).

## Google Ads + OpenAI

| Event | When |
|--------|------|
| Popup open | No conversion |
| Report page load | **Risk:** GTM “Page URL contains thank-you” may still fire FormFills until container is updated (see `GTM-MANUAL-SETUP.md`) |
| Successful eligible enquiry | `form_submission` + enhanced conversion (contact from form); server may return `conversion_event_id` |
| OpenAI `lead_created` | After eligible submit: `tacs_oai_lead_pending` → `thank-you-page.js` / `TacsThankYouConversions.fireOpenAiLeadPending()` (deduped by `tacs_oai_lead_fired`) |
| Failed submit | No success UI; no pending keys; no lead conversion |

### Manual GTM (not applied from repo)

1. **Exclude** `/best-boarding-school-survey/thank-you.html` from URL-based **FormFills** thank-you trigger (or gate on `form_submission` only).
2. Keep OpenAI tags from firing `lead_created` on survey thank-you **page load**; rely on `tacs_openai_lead_created_handled` / script path after enquiry.
3. Optional: EC tag on `form_submission` for survey report (same as other LPs).

## Success UX

On survey `thank-you.html`, successful CRM response shows **`#enquirySuccessPanel`** inside the modal (“Back to your report” closes modal; report stays visible). Failed responses show `#enquiryFormError` only.

## Tests

```text
cd server && npm test
→ 41 passing (existing suite; enquiry/Zoho classifiers unchanged)
```

### Manual checklist (local)

1. Complete survey → report; confirm **Book a campus visit** is white/forest secondary (or gold when sole CTA on HOT).
2. Click opens enquiry modal; Escape / × / backdrop close; report unchanged.
3. Validation errors on empty submit.
4. Mock/dev `POST /api/enquiry`: payload includes UTM fields from entry URL; `page_url` under `/best-boarding-school-survey/`; no survey fields.
5. Open modal → no `form_submission` in dataLayer (GTM Preview).
6. Successful mock → inline success; dataLayer `form_submission` once; pending OpenAI only if `conversion_eligible`.
7. Regression: open `best-boarding-school-sship/` enquiry still redirects to thank-you on success.

## Unverified live

- GTM container triggers on production thank-you URL
- Live Zoho + OpenAI CAPI with real keys
- OpenAI pixel `oaiq` availability on survey report (loaded via GTM in prod)