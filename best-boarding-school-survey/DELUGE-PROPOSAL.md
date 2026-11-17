# Proposed Deluge change — duplicate re-enquiry contract

**Not applied in this repo.** Requires your approval and deployment in Zoho CRM.

**Unchanged:** `leadData.put("Lead_Medium","Form");` — do not alter.

**Unchanged for other landing pages:** `/api/enquiry` continues to use `classifyZohoLandingPageLeadOutcome` (existing behaviour).

---

## Problem

Today, `DUPLICATE_DATA` in the Deluge return map does not prove the **re-enquiry update** succeeded. The survey API (`/api/survey`) now treats plain `DUPLICATE_DATA` as **not** a successful submission until the contract below is satisfied.

**Until Deluge is updated:** duplicate mobile submissions on the survey may receive an error and will **not** redirect to the thank-you page or fire conversions.

---

## Minimum return-map contract

Return JSON in `details.output` (execute function) using these `code` values:

### 1. Newly created lead

```json
{
  "code": "SUCCESS",
  "id": "<new_lead_id>",
  "status": "success"
}
```

*(Already supported.)*

### 2. Successfully updated existing lead (re-enquiry)

**Preferred (explicit code):**

```json
{
  "code": "DUPLICATE_UPDATED",
  "id": "<existing_lead_id>",
  "re_enquiry_success": true,
  "status": "success"
}
```

**Alternate (backward-compatible flag on existing code):**

```json
{
  "code": "DUPLICATE_DATA",
  "re_enquiry_success": true,
  "details": { "id": "<existing_lead_id>", "api_name": "Mobile" },
  "status": "success"
}
```

### 3. Failed re-enquiry update

**Preferred:**

```json
{
  "code": "DUPLICATE_FAILED",
  "id": "<existing_lead_id>",
  "re_enquiry_success": false,
  "status": "error",
  "message": "Re-enquiry update failed"
}
```

**Alternate:**

```json
{
  "code": "DUPLICATE_DATA",
  "re_enquiry_success": false,
  "details": { "id": "<existing_lead_id>" },
  "status": "error"
}
```

---

## Suggested Deluge logic (pseudocode)

```
// After duplicate detection and re-enquiry field update attempt:
if (duplicate && updateSucceeded) {
  return {"code":"DUPLICATE_UPDATED","re_enquiry_success":true,"id":existingId,"status":"success"};
}
if (duplicate && !updateSucceeded) {
  return {"code":"DUPLICATE_FAILED","re_enquiry_success":false,"id":existingId,"status":"error"};
}
// new lead path unchanged
leadData.put("Lead_Medium","Form");
...
```

---

## Node survey handler (already implemented)

`server/surveyZohoOutcome.js` → `classifySurveyZohoOutcome()`:

| Deluge signal | `submission_success` | `conversion_eligible` |
|---------------|----------------------|------------------------|
| `SUCCESS` + id | true | true |
| `DUPLICATE_UPDATED` or `DUPLICATE_DATA` + `re_enquiry_success: true` | true | true |
| `DUPLICATE_FAILED` or `DUPLICATE_DATA` + `re_enquiry_success: false` | false | false |
| `DUPLICATE_DATA` without `re_enquiry_success` | false | false |
| CRM / execute errors | false | false |

---

## Rollout order

1. Deploy Node/survey front-end (this repo).
2. Publish Deluge with `re_enquiry_success` or `DUPLICATE_UPDATED` / `DUPLICATE_FAILED`.
3. Publish GTM changes in `GTM-MANUAL-SETUP.md`.
4. Smoke-test create + duplicate on survey path.