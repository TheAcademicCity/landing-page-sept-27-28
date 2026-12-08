# Proposed Zoho Deluge — partial mobile capture (no Form_Type)

**Status:** For CRM admin review only. **Not applied from this repository.**
Keep `PARTIAL_ENQUIRY_ZOHO_ENABLED=false` on Node until sandbox + legal sign-off.

## Identification rule (no Form_Type)

Incomplete mobile-only leads are recognized **only** when **both** stored names match the placeholder after **trim + lowercase**:

- `First_Name` → `unknown`
- `Last_Name` → `unknown`

**Do not** use `Form_Type` or any new CRM flag for partial status.

### Collision risk (documented)

A real parent/guardian named **Unknown Unknown** would be treated as an incomplete enquiry and could be upgraded on the next full form for the same mobile. Mitigation: rare names; CRM admin awareness; optional manual review queue.

## 1. Partial capture (Node → Deluge)

Node `POST /api/enquiry-partial` sends:

| Field | Value |
|-------|--------|
| `First_Name` | `Unknown` |
| `Last_Name` | `Unknown` |
| `Mobile` / `Country_Code` | Normalised |
| Lead source + UTM fields | As today |
| `Form_Type` | **Not sent** (omit from create map) |

- Create one Leads record if mobile is new.
- Do **not** increment `Enquired_Count` on partial-only create.
- Do **not** return signals that trigger Ads / OpenAI conversions (Node forces `conversion_eligible: false`).

## 2. Existing lead on partial retry

Search by normalised mobile:

| Stored names | Action |
|--------------|--------|
| Both `unknown` (normalized) | Return `DUPLICATE_DATA` + existing `id`. **Do not** update fields or increment `Enquired_Count`. |
| Either name not `unknown` | Return `DUPLICATE_DATA` (completed lead). **Never** overwrite real names with `Unknown`. |

## 3. Full enquiry — partial completion

On full submit (`Form_Type` = `General Inquiry` / `Brochure Download` as today):

1. Find lead by normalised mobile.
2. If **both** names are placeholder (`unknown`), **update same `id`** with real first/last, parent, class, email, campus, and full payload fields.
3. Set `Form_Type` from the full submission (existing scholarship / enquiry values unchanged).
4. Preserve first-touch attribution unless your org rules say otherwise.
5. **Do not** increment `Enquired_Count` for this first completion from placeholder state.
6. On successful `zoho.crm.updateRecord`, return
   `{"code":"SUCCESS","id":"<same_id>","partial_upgrade":true,"status":"success"}`
   If update fails, return error — **no** `partial_upgrade`.

If **either** stored name is not placeholder → existing **re-enquiry** / duplicate handling (unchanged counters and fields).

## 4. Concurrency

Re-search by mobile inside one execution. If partial create and full submit race, prefer **single lead id** — upgrade placeholder if full wins after partial.

## Node contract

| Deluge return | Full `/api/enquiry` |
|---------------|---------------------|
| `SUCCESS` + `id` (new) | `conversion_eligible: true` |
| `SUCCESS` + `id` + `partial_upgrade: true` | `conversion_eligible: true` (one conversion; Node idempotency by mobile) |
| `DUPLICATE_DATA` | `conversion_eligible: false` |
| Error | `conversion_eligible: false` |

Partial route: always `conversion_eligible: false`; never schedules OpenAI CAPI.

## Deluge template (review)

```deluge
string PLACEHOLDER = "Unknown";

string normalizedFirst = normalizeName(input.get("First_Name"));
string normalizedLast = normalizeName(input.get("Last_Name"));
bool requestIsIncompleteNames =
	normalizedFirst == "unknown" && normalizedLast == "unknown";

bool recordIsIncomplete(record)
{
	return normalizeName(record.get("First_Name")) == "unknown"
		&& normalizeName(record.get("Last_Name")) == "unknown";
}

bool recordIsCompleted(record)
{
	return !recordIsIncomplete(record);
}

existing = searchLeadByMobile(normalizedMobile);
bool requestIsFullForm = !requestIsIncompleteNames;

if(existing != null)
{
	leadId = existing.get("id");

	if(requestIsFullForm && recordIsIncomplete(existing))
	{
		updateMap = buildFullUpdateMap(input);
		upd = zoho.crm.updateRecord("Leads", leadId, updateMap);
		if(upd.get("id") == null)
		{
			return {"code":"CRM_ERROR","status":"error"};
		}
		return {"code":"SUCCESS","id":leadId,"partial_upgrade":true,"status":"success"};
	}

	if(requestIsIncompleteNames && recordIsIncomplete(existing))
	{
		return {"code":"DUPLICATE_DATA","details":{"id":leadId},"status":"success"};
	}

	if(recordIsCompleted(existing))
	{
		return handleDuplicateReEnquiry(existing, input);
	}

	return handleDuplicateReEnquiry(existing, input);
}

if(requestIsIncompleteNames)
{
	createMap = buildPartialCreateMap(input);
	createMap.put("First_Name", PLACEHOLDER);
	createMap.put("Last_Name", PLACEHOLDER);
	// omit Form_Type on create
	newLead = zoho.crm.createRecord("Leads", createMap);
	return {"code":"SUCCESS","id":newLead.get("id"),"status":"success"};
}

createMap = buildFullCreateMap(input);
newLead = zoho.crm.createRecord("Leads", createMap);
return {"code":"SUCCESS","id":newLead.get("id"),"status":"success"};
```

## Client / legal

- 800 ms debounce; visible submit fineprint `data-partial-disclosure-version="20261208"`; `consent_basis: submit_fineprint_contact`; no checkbox.
- Legal review still required before `PARTIAL_ENQUIRY_ZOHO_ENABLED=true`.

## Production activation

1. Sandbox: partial create without `Form_Type`; full upgrade; completed duplicate; concurrent partial+full.
2. Legal sign-off.
3. Staging flag on; regression on five LPs + exit-intent + tracking.
4. Production flag after CRM + legal approval.