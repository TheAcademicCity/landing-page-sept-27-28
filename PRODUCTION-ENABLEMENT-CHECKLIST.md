# Hybrid Enhanced Conversions — production deployment

**Privacy notice approved.** Site flags in `js/tacs-ads-policy-config.js` are **enabled** in this release. GTM changes remain manual.

## Pre-deploy (server)

- [ ] `server/.env` present on host, **not** in git (`git pull` must not overwrite).
- [ ] `VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY=true` + GeoIP2/DB-IP nginx header (`TACS-VISITOR-COUNTRY-INFRA.md`).
- [ ] Zoho, OpenAI CAPI keys only in `.env`.

## Post-deploy verification

- [ ] `https://admission-enquiry.theacademiccity.com/best-boarding-school-india/privacy-policy.html` loads.
- [ ] Footer Privacy links on all variants + thank-you pages use `/best-boarding-school-india/privacy-policy.html`.
- [ ] `/consent-popup-preview.html` and `/dev-only/*` return **404** from Node.
- [ ] IN visitor: organizational EC eligibility; intl: popup Accept/Decline.
- [ ] `cd server && npm test` on release tag.

## GTM (manual — not from repo)

- [ ] `TACS-ADS-CONSENT-GTM.md`, `TACS-ADS-LEGACY-DATA-AUDIT.md`.