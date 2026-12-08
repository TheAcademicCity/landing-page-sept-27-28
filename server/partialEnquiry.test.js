const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    validatePartialEnquiryBody,
    buildPartialLeadBody,
    classifyPartialZohoResponse,
    PARTIAL_PLACEHOLDER_NAME,
} = require('./partialEnquiry');
const { CRM_OUTCOMES, classifyZohoLandingPageLeadOutcome } =
    require('./zohoLeadOutcome');
const { buildZohoLeadPayload } = require('./zohoLeadPayload');

describe('validatePartialEnquiryBody', () => {
    it('requires mobile-field disclosure consent basis', () => {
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
            consent_basis: 'mobile_field_disclosure',
            disclosure_version: '20261207',
        });
        assert.equal(r.ok, true);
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
                consent_basis: 'mobile_field_disclosure',
                disclosure_version: '20261207',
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
    it('rejects invalid number', () => {
        const r = validatePartialEnquiryBody({
            mobile: '123',
            country_code: '+91',
            consent_basis: 'mobile_field_disclosure',
            disclosure_version: '20261207',
        });
        assert.equal(r.ok, false);
    });
});

describe('partial-enquiry.js client gate', () => {
    const partialEnquirySrc = fs.readFileSync(
        path.join(__dirname, '../js/partial-enquiry.js'),
        'utf8',
    );

    it('binds capture only when .enquiry-partial-disclosure with matching version is in the form', () => {
        assert.match(partialEnquirySrc, /function hasPartialDisclosure/);
        assert.match(
            partialEnquirySrc,
            /if \(!hasPartialDisclosure\(form\)\) return;/,
        );
        assert.match(
            partialEnquirySrc,
            /enquiry-partial-disclosure\[data-partial-disclosure-version="/,
        );
    });

    it('does not push GTM/dataLayer or conversion events', () => {
        assert.doesNotMatch(partialEnquirySrc, /dataLayer/);
        assert.doesNotMatch(partialEnquirySrc, /gtag/);
        assert.match(partialEnquirySrc, /DEBOUNCE_MS = 800/);
    });
});

describe('landing pages partial disclosure markup', () => {
    const landingHtmlPaths = [
        '../index.html',
        '../best-boarding-school-india-v1/index.html',
        '../best-boarding-school-india-v1-fb/index.html',
        '../best-boarding-school-india-fb/index.html',
        '../best-boarding-school-sship/index.html',
    ];

    for (const rel of landingHtmlPaths) {
        it(`${rel} has no on-page partial capture disclosure`, () => {
            const html = fs.readFileSync(path.join(__dirname, rel), 'utf8');
            assert.doesNotMatch(html, /enquiry-partial-disclosure/);
        });
    }
});