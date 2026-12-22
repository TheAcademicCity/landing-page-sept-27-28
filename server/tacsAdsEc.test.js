const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    normalizeEmailForAdsEc,
    normalizePhoneForAdsEc,
    isValidAdsEcEmailNormalized,
} = require('./tacsAdsEcNormalize');

const root = path.join(__dirname, '..');
const tacsAdsEcSrc = fs.readFileSync(path.join(root, 'js/tacs-ads-ec.js'), 'utf8');
const enquiryModalSrc = fs.readFileSync(
    path.join(root, 'js/enquiry-modal.js'),
    'utf8',
);
const enhancedSrc = fs.readFileSync(
    path.join(root, 'js/enhanced-conversions.js'),
    'utf8',
);
const partialSrc = fs.readFileSync(path.join(root, 'js/partial-enquiry.js'), 'utf8');
const surveyThankYouSrc = fs.readFileSync(
    path.join(root, 'js/survey-thank-you.js'),
    'utf8',
);

describe('tacsAdsEcNormalize', () => {
    it('normalizes email for Google Ads EC', () => {
        assert.equal(
            normalizeEmailForAdsEc('  Parent@Example.COM '),
            'parent@example.com',
        );
    });

    it('normalizes phone to E.164 plus-digits', () => {
        assert.equal(normalizePhoneForAdsEc('+91 98765 43210'), '+919876543210');
        assert.equal(normalizePhoneForAdsEc('919876543210'), '+919876543210');
    });

    it('validates optional email', () => {
        assert.equal(isValidAdsEcEmailNormalized('a@b.co'), true);
        assert.equal(isValidAdsEcEmailNormalized('not-an-email'), false);
    });
});

describe('tacs-ads-ec.js contract', () => {
    it('fail-closed consent via TacsAdsConsent.adUserDataGranted', () => {
        assert.match(tacsAdsEcSrc, /adUserDataGranted/);
        assert.match(tacsAdsEcSrc, /return false;/);
    });

    it('stores only hashed fields in sessionStorage record', () => {
        assert.match(tacsAdsEcSrc, /sha256_phone_number/);
        assert.match(tacsAdsEcSrc, /sha256_email_address/);
        assert.doesNotMatch(
            tacsAdsEcSrc,
            /sessionStorage\.setItem\([\s\S]*?email:\s*form/,
        );
    });

    it('pushes thank-you dataLayer with tacs_ads_ec_ready', () => {
        assert.match(tacsAdsEcSrc, /event:\s*'tacs_ads_ec_ready'/);
        assert.match(tacsAdsEcSrc, /tacs_ads_ec:/);
    });

    it('uses Web Crypto SHA-256', () => {
        assert.match(tacsAdsEcSrc, /crypto\.subtle/);
        assert.match(tacsAdsEcSrc, /SHA-256/);
    });

    it('clears pending after consume', () => {
        assert.match(tacsAdsEcSrc, /clearPendingStorage\(\)/);
    });

    it('thank-you bootstrap re-checks consent before dataLayer push', () => {
        assert.match(
            tacsAdsEcSrc,
            /function consumePendingToDataLayer[\s\S]*hasAdUserDataConsent/,
        );
    });
});

describe('enquiry-modal integration', () => {
    it('standard LPs store Ads EC on any CRM success (incl. re-enquiry)', () => {
        assert.match(enquiryModalSrc, /storeAdsEcHashes/);
        assert.match(
            enquiryModalSrc,
            /isSurveyReportPage\(\)\s*\?\s*payload\.result\.conversion_eligible === true\s*:\s*true/,
        );
        assert.match(enquiryModalSrc, /TacsAdsEc\.tryStorePending/);
        assert.match(enquiryModalSrc, /formatMobileForCrm\(form\)/);
    });

    it('survey report clears pending when not conversion_eligible', () => {
        assert.match(
            enquiryModalSrc,
            /isSurveyReportPage\(\)[\s\S]*conversion_eligible !== true[\s\S]*clearSurveyAdsEcPending/,
        );
    });

    it('prefetches trusted visitor country before storing hashes', () => {
        assert.match(enquiryModalSrc, /refreshTrustedVisitorCountry/);
    });

    it('does not store raw survey EC pending key', () => {
        assert.doesNotMatch(enquiryModalSrc, /tacs_survey_ec_pending/);
    });
});

describe('legacy enhanced_conversion consumers', () => {
    it('documents no client enhanced_conversion event in enhanced-conversions.js', () => {
        assert.doesNotMatch(enhancedSrc, /event:\s*'enhanced_conversion'/);
    });

    it('GA4 form_submission path unchanged', () => {
        assert.match(enhancedSrc, /event:\s*'form_submission'/);
    });
});

describe('enhanced-conversions raw GA4 dependency', () => {
    it('form_submission still pushed for GA4 (raw fields documented)', () => {
        assert.match(enhancedSrc, /event:\s*'form_submission'/);
        assert.match(enhancedSrc, /email: email/);
    });

    it('sendEnhancedConversion is a no-op (no raw enhanced_conversion event)', () => {
        assert.match(enhancedSrc, /function sendEnhancedConversion\(\)/);
        assert.doesNotMatch(
            enhancedSrc,
            /event:\s*'enhanced_conversion'/,
        );
    });
});

describe('exclusions', () => {
    it('partial capture does not reference TacsAdsEc', () => {
        assert.doesNotMatch(partialSrc, /TacsAdsEc/);
        assert.doesNotMatch(partialSrc, /tacs_ads_ec/);
    });

    it('survey thank-you does not push raw enhanced_conversion', () => {
        assert.doesNotMatch(surveyThankYouSrc, /sendEnhancedConversion/);
        assert.doesNotMatch(surveyThankYouSrc, /tacs_survey_ec_pending/);
    });
});

describe('thank-you HTML bootstrap', () => {
    const thankYouPaths = [
        'thank-you.html',
        'best-boarding-school-india-v1/thank-you.html',
        'best-boarding-school-sship/thank-you.html',
        'best-boarding-school-india-fb/thank-you.html',
        'best-boarding-school-india-v1-fb/thank-you.html',
        'best-boarding-school-survey/thank-you.html',
    ];

    for (const rel of thankYouPaths) {
        it(`${rel} loads policy + eligibility + bridge before ec bootstrap and GTM`, () => {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            const policyIdx = html.indexOf('tacs-ads-policy-config.js');
            const eligIdx = html.indexOf('tacs-ads-eligibility.js');
            const bridgeIdx = html.indexOf('tacs-ads-consent-bridge.js');
            const bootstrapIdx = html.indexOf('data-tacs-ads-ec-bootstrap="1"');
            const gtmIdx = html.indexOf('GTM-579PCB3X');
            assert.ok(policyIdx > -1, 'policy config');
            assert.ok(eligIdx > -1, 'eligibility');
            assert.ok(bridgeIdx > -1, 'consent bridge');
            assert.ok(bootstrapIdx > -1, 'bootstrap script');
            assert.ok(gtmIdx > -1, 'gtm');
            assert.ok(policyIdx < eligIdx && eligIdx < bridgeIdx);
            assert.ok(bridgeIdx < bootstrapIdx, 'bridge before bootstrap');
            assert.ok(bootstrapIdx < gtmIdx, 'bootstrap before GTM');
        });
    }
});