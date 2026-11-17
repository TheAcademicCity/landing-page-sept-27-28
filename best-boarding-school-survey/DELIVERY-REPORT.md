# Boarding Readiness Survey — delivery report (local implementation)

**Date:** 2026-03-17
**Scope:** New variant `best-boarding-school-survey/` only. No production deploy, git push, GTM publish, or Deluge changes applied from this repo.

---

## 1. Summary

The approved survey HTML (`index.html`, `thank-you.html`) lives under `best-boarding-school-survey/` with **unchanged layout, flow, scoring, and report UI**. Integration adds:

- **`POST /api/survey`** on the existing Express app (`landing-enquiry-api` PM2 process).
- Reuse of **`landingpagecreatelead`** with `Form_Type: "Boarding Readiness Survey"` — **lead fields only** (names, class, phone, consent, attribution).
- **No survey content to CRM or analytics** — answers, scores, readiness band/classification, goal, and budget/fee selections stay in the browser (`sessionStorage.tacs_brc` after verified CRM success). They are **not** sent in the API body, Zoho payload, `dataLayer`, or conversion events.
- UTM / Direct-GAds via shared `utm-attribution.js` + `utmAttribution.js`.
- GTM `GTM-579PCB3X`, gtag `AW-10985996264` on thank-you; **survey-specific** Google Ads path documented in `GTM-MANUAL-SETUP.md` (`survey_lead_success`).
- Thank-you redirect only after `success: true` and `conversion_eligible` from **`classifySurveyZohoOutcome`**; idempotency via `idempotency_key` (10-minute server cache).

See **`PRE-DEPLOYMENT-HARDENING.md`** for duplicate safety, conversion gating, and deploy order.

---

## 2. Data policy (approved)

| Data | CRM (Zoho) | Analytics (GTM / gtag / dataLayer) |
|------|------------|-------------------------------------|
| Parent first / last name, class, phone, consent | Yes (standard lead fields) | Enhanced conversion user data (phone only, gated thank-you) |
| UTM / page URL / OpenAI oppref·obref | Yes | Attribution params only where existing LPs do |
| Survey answers, scores, bands, budget/fee choices | **No** | **No** |
| Report narrative shown on thank-you | **No** (client `sessionStorage` only) | **No** |

There is **no** `Questions` field payload, **no** Zoho Notes from survey answers, and **no** plan to add them.

---

## 3. Changed files

| Path | Change |
|------|--------|
| `best-boarding-school-survey/index.html` | GTM, shared JS, live API submit |
| `best-boarding-school-survey/thank-you.html` | GTM, tracking scripts |
| `js/boarding-survey-integration.js` | API submit, attribution, conversion handoff flags |
| `js/survey-thank-you.js` | `survey_lead_success`, gated EC, survey GA page_view |
| `js/thank-you-page.js` | Skip generic `thank_you` page_view on survey pathname only |
| `server/server.js` | `POST /api/survey` |
| `server/surveyValidation.js` | Lead capture validation only |
| `server/surveyScoring.js` | Server mirror of client scoring (tests / parity; not sent to CRM) |
| `server/surveyIdempotency.js` | In-memory dedupe |
| `server/surveyZohoOutcome.js` | Survey-only CRM outcome + success messages |
| `server/survey.test.js`, `server/surveyZohoOutcome.test.js` | Tests |
| `server/package.json`, `server/env.example` | Test script + variant path |
| `best-boarding-school-survey/GTM-MANUAL-SETUP.md`, `DELUGE-PROPOSAL.md`, `PRE-DEPLOYMENT-HARDENING.md` | Manual ops docs |

**Not modified:** Other landing variants, live GTM container, Deluge in Zoho, nginx, PM2.

---

## 4. Survey field → Zoho mapping

| Lead capture field | Zoho API param | Notes |
|--------------------|----------------|--------|
| Parent First Name | `First_Name` | Mandatory |
| Parent Last Name | `Last_Name` | Mandatory |
| Looking for Which Class? | `Class_Looking_For` | `Class 5` … `Class 12` |
| Country code | `Country_Code` | Same as enquiry |
| Phone | `Mobile` | National digits for +91 |
| Parent full name | `Parent_Guardian_Name` | First + Last |
| Preferred campus | `Preferred_Campus` = Bangalore | Default |
| Attribution | UTM_*, URL, lead source fields | Same pattern as enquiry |
| `Lead_Medium` = **Form** | Deluge only | Not set in Node |

`Form_Type`: **Boarding Readiness Survey**.

---

## 5. Deluge changes

Duplicate handling contract for **survey** is in **`DELUGE-PROPOSAL.md`** (not applied from this repo). Until `re_enquiry_success` or explicit duplicate codes are returned, duplicate mobiles on the survey **fail closed** (no thank-you, no conversions).

`/api/enquiry` behaviour is unchanged.

---

## 6. Conversion-tracking architecture

| Layer | Survey behaviour |
|-------|------------------|
| CRM gate | Thank-you only when `submission_success` + eligible outcome |
| Google Ads FormFills | Manual GTM: `survey_lead_success` event; exclude survey from URL-only thank-you trigger |
| Enhanced conversions | Deferred to gated thank-you (`tacs_survey_ec_pending`) |
| OpenAI | Same pending-lead pattern as other LPs (`thank-you-page.js`); independent of GAds event |
| GA4 | `survey_thank_you` from `survey-thank-you.js`; generic `thank_you` skipped on survey path |

---

## 7. Test results

| Area | Result |
|------|--------|
| `npm test` (server) | Run after each change — see cleanup report |
| Live Zoho | **UNVERIFIED** without production keys |
| GTM Preview | **UNVERIFIED** until manual container update |

---

## 8. Production configuration

**Environment:** append `/best-boarding-school-survey` to `LANDING_VARIANT_PATHS` in `server/.env`.

**Nginx:** SPA `location` for `best-boarding-school-survey/` (see prior nginx snippet in deploy runbook).

**PM2:** Restart `landing-enquiry-api` after code deploy.

---

## 9. Manual steps after code deploy

1. Apply **Deluge** proposal if survey duplicates should succeed.
2. Publish **GTM** per `GTM-MANUAL-SETUP.md`.
3. Smoke: new lead, verified duplicate, direct thank-you (no ads conversion), enquiry LP regression.

---

## 10. QA checklist (manual)

- [ ] All question branches including goal step
- [ ] Score bands strong / good / explore (display only; not in API)
- [ ] Invalid phone / consent / class
- [ ] CRM failure → no redirect
- [ ] Unverified duplicate → error (until Deluge contract live)
- [ ] Verified duplicate → thank-you + duplicate success copy
- [ ] Direct thank-you → no `survey_lead_success`
- [ ] Refresh thank-you → no duplicate conversion events

---

## 11. Local preview

```powershell
# Terminal 1
Set-Location "...\server"
npm run dev

# Terminal 2
Set-Location "...\Landing Page 1 - Sept"
python -m http.server 8765
```

Open: `http://localhost:8765/best-boarding-school-survey/`
API: `http://localhost:3010/api/survey`