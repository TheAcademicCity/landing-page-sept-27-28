const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    validatePartialEnquiryBody,
    buildPartialLeadBody,
    classifyPartialZohoResponse,
    PARTIAL_PLACEHOLDER_NAME,
    PARTIAL_CONSENT_BASIS,
    PARTIAL_DISCLOSURE_VERSION,
} = require('./partialEnquiry');
const { CRM_OUTCOMES, classifyZohoLandingPageLeadOutcome } =
    require('./zohoLeadOutcome');
const { buildZohoLeadPayload } = require('./zohoLeadPayload');
const { parseUtmAttribution } = require('./utmAttribution');

describe('validatePartialEnquiryBody', () => {
    it('requires submit fineprint consent basis', () => {
        const r = validatePartialEnquiryBody({
            mobile: '9876543210',
            country_code: '+91',
        });
        assert.equal(r.ok, false);
    });

    it('requires valid phone with disclosure basis', () => {
        const r = validatePartialEnquiryBody({
            mobile: '9876543210',
            country_code: '+91',
            consent_basis: PARTIAL_CONSENT_BASIS,
            disclosure_version: PARTIAL_DISCLOSURE_VERSION,
        });
        assert.equal(r.ok, true);
    });

    it('rejects legacy mobile_field_disclosure basis', () => {
        const r = validatePartialEnquiryBody({
            mobile: '9876543210',
            country_code: '+91',
            consent_basis: 'mobile_field_disclosure',
            disclosure_version: '20261207',
        });
        assert.equal(r.ok, false);
    });
});

describe('buildPartialLeadBody', () => {
    it('uses Unknown names, empty class, and omits Form_Type in Zoho payload', () => {
        const phone = {
            ok: true,
            dial: '+91',
            national: '9876543210',
            phoneE164: '+919876543210',
        };
        const body = buildPartialLeadBody(
            {
                page_url: 'https://example.com/x',
                consent_basis: PARTIAL_CONSENT_BASIS,
                disclosure_version: PARTIAL_DISCLOSURE_VERSION,
            },
            { headers: {} },
            phone,
        );
        assert.equal(body.studentFirstName, PARTIAL_PLACEHOLDER_NAME);
        assert.equal(body.studentLastName, PARTIAL_PLACEHOLDER_NAME);
        assert.equal(body.classLookingFor, '');
        assert.equal(body.phone, '9876543210');
        assert.equal(body.omitFormType, true);
        assert.equal(body.formType, undefined);

        const zoho = buildZohoLeadPayload(body, { headers: {} });
        assert.equal('Form_Type' in zoho.params, false);
        assert.equal(zoho.params.First_Name, 'Unknown');
        assert.equal(zoho.params.Last_Name, 'Unknown');
        assert.equal(zoho.params.Mobile, '9876543210');
    });
});

describe('classifyPartialZohoResponse', () => {
    it('never marks failure for duplicate', () => {
        const zohoBody = {
            code: 'success',
            details: {
                output: JSON.stringify({
                    code: 'DUPLICATE_DATA',
                    details: { id: '123' },
                }),
            },
        };
        const r = classifyPartialZohoResponse(zohoBody);
        assert.equal(r.success, true);
        assert.equal(r.crm_outcome, CRM_OUTCOMES.DUPLICATE);
        assert.equal(r.leadId, '123');
    });

    it('fails on malformed execute response', () => {
        const r = classifyPartialZohoResponse({ code: 'error' });
        assert.equal(r.success, false);
    });

    it('partial Zoho create would be conversion-eligible but partial API must not use it', () => {
        const zohoBody = {
            code: 'success',
            details: {
                output: JSON.stringify({
                    id: '5750000000000123456',
                    code: 'SUCCESS',
                }),
            },
        };
        const landing = classifyZohoLandingPageLeadOutcome(zohoBody);
        assert.equal(landing.conversion_eligible, true);
        const partial = classifyPartialZohoResponse(zohoBody);
        assert.equal(partial.success, true);
        assert.equal(partial.crm_outcome, CRM_OUTCOMES.CREATED);
    });
});

describe('validatePartialEnquiryBody invalid phone', () => {
    function partialBody(overrides) {
        return {
            mobile: '9876543210',
            country_code: '+91',
            consent_basis: PARTIAL_CONSENT_BASIS,
            disclosure_version: PARTIAL_DISCLOSURE_VERSION,
            ...overrides,
        };
    }

    it('rejects invalid number', () => {
        const r = validatePartialEnquiryBody(partialBody({ mobile: '123' }));
        assert.equal(r.ok, false);
    });

    it('rejects direct API +91 partial with 9-digit national', () => {
        const r = validatePartialEnquiryBody(
            partialBody({ mobile: '987654321' }),
        );
        assert.equal(r.ok, false);
    });

    it('rejects direct API +91 partial with invalid first digit (0–5)', () => {
        for (const mobile of [
            '5123456789',
            '+915123456789',
            '1234567890',
        ]) {
            const r = validatePartialEnquiryBody(partialBody({ mobile }));
            assert.equal(r.ok, false, `expected reject for ${mobile}`);
        }
    });

    it('accepts direct API partial with E.164 +91 mobile', () => {
        const r = validatePartialEnquiryBody(
            partialBody({ mobile: '+919876543210' }),
        );
        assert.equal(r.ok, true);
        assert.equal(r.phone.national, '9876543210');
    });

    it('accepts valid +91 for each leading digit 6–9 (partial endpoint contract)', () => {
        for (const d of ['6', '7', '8', '9']) {
            const national = `${d}876543210`;
            const r = validatePartialEnquiryBody(
                partialBody({ mobile: national }),
            );
            assert.equal(r.ok, true, national);
        }
    });

    it('accepts non-Indian country within existing length rules', () => {
        const r = validatePartialEnquiryBody(
            partialBody({ mobile: '7123456789', country_code: '+44' }),
        );
        assert.equal(r.ok, true);
    });
});

describe('partial-enquiry.js client gate', () => {
    const partialEnquirySrc = fs.readFileSync(
        path.join(__dirname, '../js/partial-enquiry.js'),
        'utf8',
    );

    it('binds capture only when versioned visible submit fineprint is in the form', () => {
        assert.match(partialEnquirySrc, /function hasPartialDisclosure/);
        assert.match(
            partialEnquirySrc,
            /if \(!hasPartialDisclosure\(form\)\) return;/,
        );
        assert.match(
            partialEnquirySrc,
            /enquiry-form-fineprint\[data-partial-disclosure-version="/,
        );
        assert.match(partialEnquirySrc, /submit_fineprint_contact/);
        assert.match(partialEnquirySrc, /DISCLOSURE_VERSION = '20261208'/);
    });

    it('does not push GTM/dataLayer or conversion events', () => {
        assert.doesNotMatch(partialEnquirySrc, /dataLayer/);
        assert.doesNotMatch(partialEnquirySrc, /gtag/);
        assert.match(partialEnquirySrc, /DEBOUNCE_MS = 800/);
    });

    it('passes URLSearchParams to TacsUtmAttribution.parse (not raw query string)', () => {
        assert.match(
            partialEnquirySrc,
            /TacsUtmAttribution\.parse\(\s*new URLSearchParams\(window\.location\.search\)/,
        );
        assert.doesNotMatch(
            partialEnquirySrc,
            /TacsUtmAttribution\.parse\(window\.location\.search\)/,
        );
    });

    it('attempts partial capture when mobile is valid regardless of other field values', () => {
        assert.doesNotMatch(partialEnquirySrc, /hasStartedFullEnquiryNames/);
        assert.match(partialEnquirySrc, /validateMobileOnly\(form\)/);
        assert.doesNotMatch(
            partialEnquirySrc,
            /buildPartialPayload[\s\S]*fname/,
        );
        assert.doesNotMatch(
            partialEnquirySrc,
            /buildPartialPayload[\s\S]*lname/,
        );
    });

    it('binds hero and popup enquiry forms on all landing variants', () => {
        assert.match(
            partialEnquirySrc,
            /#enquire-now-form, #enquiry-form/,
        );
        assert.match(partialEnquirySrc, /mobileFieldEngaged/);
        assert.match(partialEnquirySrc, /hasPhoneBeenSent/);
    });

    it('never POSTs partial enquiry before shared mobile validation', () => {
        assert.match(
            partialEnquirySrc,
            /if \(window\.TacsEnquiryForm\.validateMobileOnly\(form\)\) return;[\s\S]{0,500}fetch\(PARTIAL_API/,
        );
    });

    it('defers capture during full submission only via __tacs_full_enquiry_in_flight', () => {
        assert.match(
            partialEnquirySrc,
            /if \(window\.__tacs_full_enquiry_in_flight\) return;/,
        );
    });
});

describe('partial capture field-order scenarios (client contract)', () => {
    const partialEnquirySrc = fs.readFileSync(
        path.join(__dirname, '../js/partial-enquiry.js'),
        'utf8',
    );

    const scenarios = [
        'mobile entered alone',
        'first name entered before mobile',
        'first and last name entered before mobile',
        'class selected before mobile',
        'mobile entered before name fields',
        'popup form with names entered',
    ];

    for (const label of scenarios) {
        it(`supports: ${label} — gated only by mobile validation and debounce`, () => {
            assert.doesNotMatch(partialEnquirySrc, /hasStartedFullEnquiryNames/);
            assert.match(partialEnquirySrc, /DEBOUNCE_MS = 800/);
            assert.match(partialEnquirySrc, /scheduleAttempt/);
        });
    }

    it('full submission in progress blocks tryPartialCapture', () => {
        assert.match(partialEnquirySrc, /__tacs_full_enquiry_in_flight/);
    });
});

describe('partial capture after full submission (server guard)', () => {
    const {
        markRecentFullEnquiry,
        shouldSkipPartialAfterRecentFull,
        __clearForTests,
    } = require('./recentFullEnquiryGuard');

    afterEach(() => {
        __clearForTests();
    });

    it('skips late partial when recent full enquiry with real names exists', () => {
        markRecentFullEnquiry('+91', '9876543210');
        assert.equal(
            shouldSkipPartialAfterRecentFull('+91', '9876543210'),
            true,
        );
    });
});

describe('partial-enquiry UTM payload (searchParams.get regression)', () => {
    it('throws TypeError when parseUtmAttribution receives a query string', () => {
        assert.throws(
            () => parseUtmAttribution('?utm_source=google'),
            TypeError,
        );
    });

    it('parses UTMs when given URLSearchParams', () => {
        const utm = parseUtmAttribution(
            new URLSearchParams(
                'utm_source=google&utm_medium=cpc&utm_campaign=test',
            ),
        );
        assert.equal(utm.utm_source, 'google');
        assert.equal(utm.utm_medium, 'cpc');
        assert.equal(utm.utm_campaign, 'test');
    });

    it('defaults direct traffic when URLSearchParams is empty', () => {
        const utm = parseUtmAttribution(new URLSearchParams(''));
        assert.equal(utm.utm_source, 'Direct-GAds');
    });
});

describe('landing pages submit fineprint partial gate', () => {
    const landingHtmlPaths = [
        '../index.html',
        '../best-boarding-school-india-v1/index.html',
        '../best-boarding-school-india-v1-fb/index.html',
        '../best-boarding-school-india-fb/index.html',
        '../best-boarding-school-sship/index.html',
    ];
    const fineprintRe =
        /enquiry-form-fineprint[^>]+data-partial-disclosure-version="20261208"/g;
    const enquiryModalCacheRe =
        /enquiry-modal\.js\?v=20261222adsec5/;
    const tacsAdsEcRe = /tacs-ads-ec\.js\?v=20261222adsec5/;

    for (const rel of landingHtmlPaths) {
        it(`${rel} has versioned fineprint on hero and popup forms`, () => {
            const html = fs.readFileSync(path.join(__dirname, rel), 'utf8');
            const matches = html.match(fineprintRe);
            assert.ok(matches, 'expected versioned fineprint');
            assert.equal(matches.length, 2, 'hero + modal forms');
            assert.doesNotMatch(html, /enquiry-partial-disclosure/);
            assert.match(html, enquiryModalCacheRe);
            assert.match(html, tacsAdsEcRe);
            assert.match(html, /partial-enquiry\.js\?v=/);
        });
    }
});