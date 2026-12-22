# Google Ads Enhanced Conversions — TACS website + GTM contract

## Website flow

1. **After confirmed CRM success** (`POST /api/enquiry`, `success: true`), `TacsAdsEc.tryStorePending` may write **SHA-256 hex only** to `sessionStorage` key `tacs_ads_ec_pending` (10-minute TTL, expected `thankYouPath`).
2. **Thank-you `<head>`** loads `js/tacs-ads-policy-config.js` → `js/tacs-ads-eligibility.js` → `js/tacs-ads-consent-bridge.js` → `js/tacs-ads-ec.js` with `data-tacs-ads-ec-bootstrap="1"` **before** GTM → synchronous `dataLayer` push, then storage cleared.
3. **Fail-closed eligibility:** hashes stored/pushed only when `window.TacsAdsConsent.adUserDataGranted() === true`.

### Hybrid eligibility

| Visitor | Policy | Enhanced conversion hashes |
|---------|--------|----------------------------|
| Trusted **IN** | `privacyDisclosureApproved` + `indiaOnlyAdvertisingEnabled` | **Yes** (organizational — no popup) |
| **Non-IN** or **unknown** country | + `internationalAdvertisingOptInEnabled` | **Only** after popup **Accept** (persisted `localStorage`) |
| Decline / dismiss / ignore popup | — | **No** |
| Any path, flags off | defaults | **No** |

**Enquiry pages** also load `js/tacs-ads-consent-popup.js` + `css/tacs-ads-consent-popup.css`. Footer **Preferences** reopens the notice (withdraw via Decline).

**Consent Mode:** `js/tacs-ads-consent-gtag-default.js` (before GTM) + `js/tacs-ads-consent-bridge.js` sync **`ad_user_data` only** — see `TACS-ADS-CONSENT-GTM.md`. This stack does **not** set `ad_storage`, `analytics_storage`, or `ad_personalization`. GA4, remarketing, and the existing Google Ads **conversion tag (Window Loaded)** are unchanged. `tacs_ads_ec_ready` is a **data-readiness** event for hashed fields — not an additional conversion trigger.

### When hashes are prepared

| Surface | Store hashes after CRM success? | Notes |
|---------|----------------------------------|--------|
| **Standard enquiry LPs** (5 variants) | **Yes** for every `success: true` full enquiry | Includes duplicate re-enquiries where `conversion_eligible: false` |
| **Boarding survey report** enquiry | **Only** when `conversion_eligible: true` | Unchanged survey semantics |
| **Partial capture** | Never | |
| **Failed validate/CRM** | Never | |
| **Survey assessment (`index.html`)** | Never | |

Parent/guardian mobile (+ optional email) only — never student identifiers.

## Consent timing (critical)

Thank-you **head bootstrap runs synchronously before GTM**. International consent is read from `localStorage` in `tacs-ads-consent-bridge.js` at parse time (`readIntlConsentSync`) so `adUserDataGranted()` is available before `consumePendingToDataLayer()`.

Do **not** rely on CMP tags loaded inside GTM for EC hash gating.

## GTM data layer (thank-you)

| Field | Description |
|-------|-------------|
| `event` | `tacs_ads_ec_ready` |
| `tacs_ads_ec.sha256_phone_number` | SHA-256 hex, normalized E.164 phone |
| `tacs_ads_ec.sha256_email_address` | Optional SHA-256 hex email |

**DLV examples:** `tacs_ads_ec.sha256_phone_number`, `tacs_ads_ec.sha256_email_address`

## Trusted visitor country & spoofing

`GET /api/visitor-country` reads CDN geo headers only when the trust channel is valid — **`TACS-VISITOR-COUNTRY-INFRA.md`**. Client `cf-ray` / `cf-ipcountry` alone does not establish trust. Direct-to-origin without edge secret or trusted peer CIDR → `country: null`.

## Enablement checklist

1. Approve and publish `privacy-policy.html`.
2. Set in `js/tacs-ads-policy-config.js`: `privacyDisclosureApproved`, `indiaOnlyAdvertisingEnabled`, `internationalAdvertisingOptInEnabled` to `true`.
3. CDN forwards geo headers + `VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY=true` on API host.
4. GTM: keep conversion on Window Loaded; wire EC user-data from `tacs_ads_ec_ready` hashed DLVs only.

## Exclusions

- Partial capture, CRM failure, survey assessment-only
- No eligibility (policy off, no intl accept, non-IN without consent, unknown without accept)
- Raw PII in Ads EC `dataLayer`