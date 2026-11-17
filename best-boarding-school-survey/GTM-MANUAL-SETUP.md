# Manual GTM setup — Boarding Readiness Survey conversions

**Do not publish from the repo.** Apply in container `GTM-579PCB3X` after code deploy.

## Problem

The existing **GAds — Conversions — FormFills** tag uses a trigger:

- **Condition:** `Page URL` **contains** `thank-you`

That fires on direct visits and refreshes of `…/best-boarding-school-survey/thank-you.html` even without a CRM submission.

## Code-side fix (already deployed in repo)

After verified CRM success, the browser sets session flags and, **only on the gated thank-you load**, pushes:

```js
dataLayer.push({
  event: 'survey_lead_success',
  form_type: 'boarding_readiness_survey',
  tacs_conversion_event_id: '<server-issued-id>',
});
```

One-time protection: `sessionStorage.tacs_survey_lead_success_fired` (see `js/survey-thank-you.js`).

Enhanced conversion user-provided data fires in the **same gated block** (not on the survey index, not on direct thank-you).

OpenAI `lead_created` remains separate via `js/thank-you-page.js` + `tacs_oai_lead_pending` (unchanged pattern).

---

## Step 1 — Exclude survey thank-you from the legacy FormFills trigger

Edit the existing **FormFills** trigger (or add an **exception** on the FormFills **tag**):

| Setting | Value |
|---------|--------|
| **Trigger type** | Page View (unchanged if already Page View on thank-you) |
| **Fire on** | Some Page Views |
| **Condition 1** | `Page URL` **contains** `thank-you` |
| **Exception / blocking rule** | `Page URL` **contains** `best-boarding-school-survey` |

**Result:** Other landing thank-you pages keep the URL-only FormFills behaviour. Survey thank-you is **excluded**.

---

## Step 2 — Create survey FormFills trigger (custom event)

| Setting | Value |
|---------|--------|
| **Trigger name** | `Survey — CRM success — survey_lead_success` |
| **Trigger type** | Custom Event |
| **Event name** | `survey_lead_success` |
| **This trigger fires on** | All Custom Events |

**Optional refinement (recommended):**

- `form_type` **equals** `boarding_readiness_survey` (Data Layer Variable)

---

## Step 3 — Duplicate the FormFills tag for the survey (same conversion)

1. Duplicate **GAds — Conversions — FormFills** → name e.g. `GAds — Conversions — FormFills (Survey)`.
2. **Do not create a new conversion ID or label** — reuse the same Google Ads conversion settings as the original tag.
3. **Firing trigger:** `Survey — CRM success — survey_lead_success` (Step 2).
4. **Blocking trigger / exception:** None required if the tag only uses the custom-event trigger.
5. Ensure the original FormFills tag **does not** also listen to `survey_lead_success` (only the duplicate should).

---

## Step 4 — Prevent double counting

| Risk | Mitigation |
|------|------------|
| URL FormFills + survey event both fire | Survey path excluded in Step 1 |
| Refresh on thank-you | `tacs_survey_lead_success_fired` + pending TTL 30s in `js/survey-thank-you.js` |
| Enhanced conversion + FormFills | EC runs once in gated thank-you block; align GTM EC tag to fire on `survey_lead_success` if you currently use `form_submission` on survey only |

---

## Step 5 — GA4 (optional)

If a thank-you GA4 event uses URL contains `thank-you`, add the same **exception** for `best-boarding-school-survey`, or map a GA4 event to `survey_lead_success` for survey only.

---

## Preview checklist

1. Complete survey → CRM success → thank-you → **one** `survey_lead_success`, **one** FormFills (survey tag).
2. Open thank-you URL directly → **no** `survey_lead_success`, **no** FormFills (survey or legacy).
3. Refresh thank-you after success → **no** second `survey_lead_success`.
4. Submit enquiry on **v1** thank-you → legacy FormFills still fires (URL trigger, not excluded path).