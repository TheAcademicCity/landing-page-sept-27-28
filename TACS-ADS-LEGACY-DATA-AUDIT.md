# Legacy Google Ads / GA4 user-data paths (eligibility bypass audit)

**Not modified in this hardening pass** — document only. Review GTM live container against this list.

## Can bypass `TacsAdsConsent` / hashed thank-you flow

| Path | Risk | Mitigation |
|------|------|------------|
| **GTM `enhanced_conversion` custom event** | Raw email/phone from old tags | Remove or disable; migrate to `tacs_ads_ec_ready` + hashed DLVs (`TACS-ADS-EC-GTM.md`) |
| **GTM User-Provided Data on `form_submission`** | Raw `email` / `phone` on pre-CRM event (`js/enhanced-conversions.js`) | Audit tags firing on `form_submission`; remove UPV from Ads EC if present |
| **GA4 `form_submission` parameters** | Raw PII in GA4 (not Ads EC) | Policy/GA4 retention; not gated by `ad_user_data` unless GA4 tag uses consent |
| **URL-only FormFills** on thank-you | Counts conversion without hashed UPV | Expected for standard conversions; EC still needs `tacs_ads_ec_ready` |
| **Survey GTM doc legacy `enhanced_conversion` + `tacs_survey_ec_pending`** | Outdated vs current code | `best-boarding-school-survey/GTM-MANUAL-SETUP.md` still references legacy shapes — **do not** re-enable raw EC on report submit |
| **Hardcoded `gtag('config', 'AW-…')` on thank-you pages** | May send page_view / remarketing independent of EC | Unchanged; consent for **ad_user_data** does not auto-enable personalization |
| **`server/enhancedConversions.js`** | Server-side legacy helper | Not used by browser bundle; confirm no production job calls it with raw PII to Google |

## Correctly gated by hybrid eligibility

| Path | Gate |
|------|------|
| `TacsAdsEc.tryStorePending` / thank-you `tacs_ads_ec_ready` | `TacsAdsConsent.adUserDataGranted()` + approved privacy |
| Consent Mode `ad_user_data` | Bridge `syncGoogleAdUserDataConsent()` |

## Repo status

- Client **does not** push `event: 'enhanced_conversion'` (`js/enhanced-conversions.js` no-op for Ads EC).
- Partial capture **does not** call `TacsAdsEc`.