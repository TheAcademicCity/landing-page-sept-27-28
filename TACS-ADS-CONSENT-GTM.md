# Consent Mode — ad_user_data only (GTM + site code)

**Do not publish GTM from this repo.** Apply in container `GTM-579PCB3X` after site deploy and legal approval.

## Site code (already implemented)

| Script | Role |
|--------|------|
| `js/tacs-ads-consent-gtag-default.js` | `gtag('consent','default',{ ad_user_data:'denied' })` immediately after the `gtag` stub, **before** GTM |
| `js/tacs-ads-consent-bridge.js` | `gtag('consent','update',{ ad_user_data:'granted' \| 'denied' })` from hybrid eligibility + international popup |

**Not set by TACS:** `ad_storage`, `analytics_storage`, `ad_personalization` — leave these to your existing CMP/GTM defaults.

## GTM container settings

1. **Admin → Container settings → Enable consent overview** (Consent Mode).
2. Ensure Google tags use consent checks for **Ad user data** (`ad_user_data`) where offered in tag UI.

## Recommended tags

### Consent Initialization (optional redundancy)

| Field | Value |
|-------|--------|
| **Tag type** | Consent Initialization — Google tags |
| **Consent types** | Enable **Ad user data** only |
| **Default** | Denied |
| **Trigger** | Consent Initialization — All pages |

Site code already defaults `ad_user_data` to denied; this tag aligns GTM-internal state if Consent Initialization is required by your workspace policy.

### Custom Event — sync on preference change (optional)

| Field | Value |
|-------|--------|
| **Trigger** | Custom Event `tacs_ads_consent_changed` |
| **Tag** | Custom HTML (or template) calling `gtag('consent','update',{ ad_user_data: … })` **only if** you disable site-bridge updates (not recommended — bridge already updates) |

Prefer **site bridge** as source of truth; use GTM only for tag consent wiring.

## Google Ads Enhanced Conversions tag

| Setting | Value |
|---------|--------|
| **Conversion trigger** | Keep existing **Window Loaded** (or your current FormFills trigger) — **do not** add `tacs_ads_ec_ready` as a conversion trigger |
| **User-provided data** | Map hashed fields from Custom Event `tacs_ads_ec_ready`: `tacs_ads_ec.sha256_phone_number`, optional `tacs_ads_ec.sha256_email_address` |
| **Consent** | Tag must respect **Ad user data** = granted (Consent Mode) |

## Verification (Preview)

1. International visitor, Decline → `ad_user_data` denied; no `tacs_ads_ec_ready` with hashes on thank-you.
2. Accept → `ad_user_data` granted; hashes on thank-you when CRM success + eligibility.
3. Trusted IN + approved policy → `ad_user_data` granted without popup.
4. `form_submission` / URL FormFills still fire per existing triggers (separate from EC hashes).