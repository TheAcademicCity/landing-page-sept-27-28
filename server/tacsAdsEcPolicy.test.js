const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const bridgeSrc = fs.readFileSync(
    path.join(root, 'js/tacs-ads-consent-bridge.js'),
    'utf8',
);
const policySrc = fs.readFileSync(
    path.join(root, 'js/tacs-ads-policy-config.js'),
    'utf8',
);
const popupSrc = fs.readFileSync(
    path.join(root, 'js/tacs-ads-consent-popup.js'),
    'utf8',
);
const eligSrc = fs.readFileSync(
    path.join(root, 'js/tacs-ads-eligibility.js'),
    'utf8',
);
const ecSrc = fs.readFileSync(path.join(root, 'js/tacs-ads-ec.js'), 'utf8');
const popupCss = fs.readFileSync(
    path.join(root, 'css/tacs-ads-consent-popup.css'),
    'utf8',
);

const PRIVACY_POLICY_HREF = '/best-boarding-school-india/privacy-policy.html';

describe('tacs-ads-policy-config', () => {
    it('production activation flags enabled after privacy approval', () => {
        assert.match(policySrc, /privacyDisclosureApproved:\s*true/);
        assert.match(policySrc, /indiaOnlyAdvertisingEnabled:\s*true/);
        assert.match(policySrc, /internationalAdvertisingOptInEnabled:\s*true/);
    });
});

describe('tacs-ads-consent-bridge', () => {
    it('uses shared eligibility module', () => {
        assert.match(bridgeSrc, /TacsAdsEligibility/);
        assert.match(bridgeSrc, /computeAdUserDataGranted/);
    });

    it('persists international consent in localStorage synchronously', () => {
        assert.match(bridgeSrc, /localStorage\.getItem\(INTL_CONSENT_KEY\)/);
        assert.match(bridgeSrc, /readIntlConsentSync\(\)/);
        assert.match(bridgeSrc, /localStorage\.setItem\(INTL_CONSENT_KEY/);
    });

    it('fetches /api/visitor-country (not phone or language)', () => {
        assert.match(bridgeSrc, /\/api\/visitor-country/);
        assert.doesNotMatch(bridgeSrc, /navigator\.language/);
    });

    it('thank-you pages load gtag default before policy scripts and GTM', () => {
        const html = fs.readFileSync(path.join(root, 'thank-you.html'), 'utf8');
        const defIdx = html.indexOf('tacs-ads-consent-gtag-default.js');
        const polIdx = html.indexOf('tacs-ads-policy-config.js');
        const gtmIdx = html.indexOf('GTM-579PCB3X');
        assert.ok(defIdx > -1 && polIdx > -1 && gtmIdx > -1);
        assert.ok(defIdx < polIdx && polIdx < gtmIdx);
    });

    it('syncs only ad_user_data via gtag consent (no storage or personalization)', () => {
        assert.match(bridgeSrc, /syncGoogleAdUserDataConsent/);
        assert.match(bridgeSrc, /ad_user_data/);
        assert.doesNotMatch(bridgeSrc, /gtag\([^)]*ad_storage/);
        assert.doesNotMatch(bridgeSrc, /gtag\([^)]*analytics_storage/);
        assert.doesNotMatch(bridgeSrc, /gtag\([^)]*ad_personalization/);
    });
});

describe('consent popup UI contract', () => {
    it('uses required copy and equal prominence buttons', () => {
        assert.match(popupSrc, /Privacy preferences/);
        assert.match(
            popupSrc,
            /parent or guardian contact details with Google/,
        );
        assert.match(popupSrc, /data-tacs-consent="decline"/);
        assert.match(popupSrc, /data-tacs-consent="accept"/);
        assert.match(popupSrc, /closeAsDeclined/);
    });

    it('popup CSS is fixed bottom-right ~290px without overlay backdrop', () => {
        assert.match(popupCss, /position:\s*fixed/);
        assert.match(popupCss, /290px/);
        assert.match(popupCss, /height:\s*44px/);
        assert.doesNotMatch(popupCss, /backdrop-filter/);
        assert.doesNotMatch(popupCss, /::backdrop/);
    });

    it('mentions parent or guardian not student', () => {
        assert.doesNotMatch(popupSrc, /student contact/i);
        assert.match(eligSrc, /never student identifiers/);
    });
});

describe('hashed data layer contract unchanged', () => {
    it('pushes tacs_ads_ec_ready with sha256 fields', () => {
        assert.match(ecSrc, /tacs_ads_ec_ready/);
        assert.match(ecSrc, /sha256_phone_number/);
        assert.match(ecSrc, /sha256_email_address/);
    });
});

describe('privacy policy page', () => {
    it('contains finalized Foundation details and disclosures', () => {
        const html = fs.readFileSync(
            path.join(root, 'privacy-policy.html'),
            'utf8',
        );
        assert.match(html, /The Academic City Foundation/);
        assert.match(html, /admissions@theacademiccity\.com/);
        assert.match(html, /five \(5\) years/);
        assert.match(html, /SHA-256 hashes/);
        assert.match(html, /Nginx GeoIP2/);
        assert.match(html, /DB-IP Country Lite/);
        assert.match(html, /Meta Pixel/);
        assert.match(html, /Zoho SalesIQ/);
        assert.match(html, /OpenAI Ads pixel/);
        assert.doesNotMatch(html, /For organizational approval/);
        assert.doesNotMatch(html, /LEGAL ENTITY NAME/);
    });

    const enquirySurfaces = [
        'index.html',
        'best-boarding-school-india-v1/index.html',
        'best-boarding-school-india-v1-fb/index.html',
        'best-boarding-school-india-fb/index.html',
        'best-boarding-school-sship/index.html',
        'best-boarding-school-survey/report.html',
    ];

    for (const rel of enquirySurfaces) {
        it(`${rel} links to privacy policy and preferences in footer`, () => {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            assert.match(html, new RegExp(`href="${PRIVACY_POLICY_HREF.replace(/\//g, '\\/')}"`));
            assert.match(html, /data-tacs-privacy-preferences/);
        });

        it(`${rel} loads policy → eligibility → bridge → popup → ec`, () => {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            const policyIdx = html.indexOf('tacs-ads-policy-config.js');
            const eligIdx = html.indexOf('tacs-ads-eligibility.js');
            const bridgeIdx = html.indexOf('tacs-ads-consent-bridge.js');
            const popupIdx = html.indexOf('tacs-ads-consent-popup.js');
            const ecIdx = html.indexOf('tacs-ads-ec.js');
            assert.ok(
                policyIdx > -1 &&
                    eligIdx > -1 &&
                    bridgeIdx > -1 &&
                    popupIdx > -1 &&
                    ecIdx > -1,
            );
            assert.ok(policyIdx < eligIdx && eligIdx < bridgeIdx);
            assert.ok(bridgeIdx < popupIdx && popupIdx < ecIdx);
        });
    }

    const thankYouPaths = [
        'thank-you.html',
        'best-boarding-school-india-v1/thank-you.html',
        'best-boarding-school-survey/thank-you.html',
    ];

    for (const rel of thankYouPaths) {
        it(`${rel} loads eligibility + bridge before ec bootstrap (sync consent)`, () => {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            const eligIdx = html.indexOf('tacs-ads-eligibility.js');
            const bridgeIdx = html.indexOf('tacs-ads-consent-bridge.js');
            const bootstrapIdx = html.indexOf('data-tacs-ads-ec-bootstrap="1"');
            assert.ok(eligIdx > -1 && bridgeIdx > -1 && bootstrapIdx > -1);
            assert.ok(eligIdx < bridgeIdx && bridgeIdx < bootstrapIdx);
            assert.doesNotMatch(html, /tacs-ads-consent-popup\.js/);
        });
    }
});

describe('visitor eligibility matrix (trusted country)', () => {
    it('IN header yields country IN', () => {
        const { getTrustedVisitorCountry } = require('./visitorCountry');
        assert.equal(
            getTrustedVisitorCountry({ headers: { 'cf-ipcountry': 'IN' } }).country,
            'IN',
        );
    });

    it('US header blocks India-only eligibility at API layer', () => {
        const { getTrustedVisitorCountry } = require('./visitorCountry');
        assert.equal(
            getTrustedVisitorCountry({ headers: { 'cf-ipcountry': 'US' } }).country,
            'US',
        );
    });

    it('missing header remains unknown (fail-closed for EC)', () => {
        const { getTrustedVisitorCountry } = require('./visitorCountry');
        assert.equal(getTrustedVisitorCountry({ headers: {} }).country, null);
    });
});