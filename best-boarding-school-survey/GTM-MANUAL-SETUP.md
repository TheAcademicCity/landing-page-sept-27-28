# Manual GTM setup — Boarding Readiness Survey conversions

**Do not publish from the repo.** Apply in container `GTM-579PCB3X` after code deploy.

## Architecture (code)

| Surface | Lead / FormFills signal | Enhanced conversion (user-provided data) |
|---------|-------------------------|------------------------------------------|
| **Landing pages** (shared `js/enquiry-modal.js`) | `form_submission` (+ `enhanced_conversion`) on **valid submit, before** `/api/enquiry` — unchanged | Same push as `form_submission` |
| **Survey report** | **No** `form_submission` / `enhanced_conversion` on submit or CRM failure | Stored in `sessionStorage.tacs_survey_ec_pending` **only after** CRM success **and** `conversion_eligible: true` |
| **Survey enquiry thank-you** | One `tacs_survey_enquiry_success` when gated + eligible | `enhanced_conversion` pushed **immediately before** `tacs_survey_enquiry_success` (same page load, thank-you only) |

OpenAI `lead_created`: `js/thank-you-page.js` + `tacs_oai_lead_pending` (set only when CRM returns `conversion_eligible` + `conversion_event_id`). Survey path also requires eligible enquiry in session; dedupe via `tacs_oai_lead_fired` / server `event_id`.

**Do not** use URL-only FormFills on `…/best-boarding-school-survey/thank-you.html`.

---

## Step 1 — Exclude survey thank-you from legacy FormFills (URL trigger)

Edit the existing **GAds — Conversions — FormFills** trigger (or add a **blocking exception** on the tag):

| Setting | Value |
|---------|--------|
| **Fire on** | `Page URL` **contains** `thank-you` |
| **Exception** | `Page URL` **contains** `best-boarding-school-survey` |

Other landing thank-you pages keep URL-only FormFills.

---

## Step 2 — Survey FormFills trigger (custom event)

| Setting | Value |
|---------|--------|
| **Trigger name** | `Survey — CRM success — tacs_survey_enquiry_success` |
| **Trigger type** | Custom Event |
| **Event name** | `tacs_survey_enquiry_success` |

**Recommended condition:** `tacs_conversion_event_id` Data Layer Variable **does not equal** (empty).

---

## Step 3 — Survey FormFills tag

1. Duplicate **GAds — Conversions — FormFills** → e.g. `GAds — Conversions — FormFills (Survey)`.
2. **Reuse** the same conversion ID / label (no second conversion action).
3. **Firing trigger:** Step 2 only.
4. Legacy URL FormFills must **not** fire on survey thank-you (Step 1).

---

## Step 4 — Enhanced conversion (User-Provided Data)

**Data source for survey:** Custom Event `enhanced_conversion` on the **same thank-you page load**, pushed **immediately before** `tacs_survey_enquiry_success`.

| GTM piece | Suggested setup |
|-----------|-----------------|
| **Trigger** | Custom Event `enhanced_conversion` |
| **Condition** | `Page Path` **contains** `best-boarding-school-survey/thank-you` **OR** fire the existing EC tag on `tacs_survey_enquiry_success` using **User-Provided Data** variables that read `enhanced_conversions_data.email` / `enhanced_conversions_data.phone_number` from the **most recent** `enhanced_conversion` event in the chain (same tag sequencing as other LPs). |

**Variables (if not already in container):**

- `DLV - enhanced_conversions_data.email` → `enhanced_conversions_data.email`
- `DLV - enhanced_conversions_data.phone_number` → `enhanced_conversions_data.phone_number`

**Do not** rely on `form_submission` on the survey report path for survey FormFills or EC.

---

## Step 5 — Event sequences (GTM Preview)

### Survey report

| Action | dataLayer (client) |
|--------|-------------------|
| Page load | GTM bootstrap only — no `form_submission`, no `tacs_survey_enquiry_success` |
| Open enquiry modal | No conversion events |
| Invalid submit (client validation) | No `form_submission` / `enhanced_conversion` |
| Valid submit, **CRM failure** | No `form_submission` / `enhanced_conversion`; user stays on report |
| Valid submit, CRM success, **ineligible** | No lead events; thank-you UI may show; no `tacs_survey_enquiry_success` |
| Valid submit, CRM success, **eligible** | Still **no** events on report; redirect to survey thank-you |

### Survey enquiry thank-you (gated, eligible)

1. `enhanced_conversion` (`enhanced_conversions_data.email`, `enhanced_conversions_data.phone_number`)
2. `tacs_survey_enquiry_success` (`tacs_conversion_event_id`, `tacs_crm_outcome`)
3. `page_view` (`page_name: thank_you`)
4. OpenAI (if `oaiq` present): `lead_created` with `event_id` = `conversion_event_id`; then `tacs_openai_lead_created_handled`

### Failure / abuse cases

| Case | Expected |
|------|----------|
| Direct thank-you URL | No `tacs_survey_enquiry_success`, no `enhanced_conversion`, no gated `page_view`, no OpenAI |
| Refresh after success | No second `tacs_survey_enquiry_success` (`tacs_survey_enquiry_success_fired`); EC pending cleared after first fire |
| LP thank-you | Legacy URL FormFills unchanged |

---

## Step 6 — Preview checklist

1. Survey → eligible CRM → thank-you → **one** `enhanced_conversion` then **one** `tacs_survey_enquiry_success` → survey FormFills tag fires **once**.
2. CRM fail on report → **no** conversion tags.
3. Ineligible duplicate → thank-you **without** `tacs_survey_enquiry_success`.
4. Direct / refresh survey thank-you → **no** duplicate FormFills.
5. LP enquiry thank-you → legacy FormFills still fires (not excluded path).

---

## GA4 (optional)

If thank-you page views use URL contains `thank-you`, add the same **exception** for `best-boarding-school-survey`, or map survey leads to `tacs_survey_enquiry_success` only.