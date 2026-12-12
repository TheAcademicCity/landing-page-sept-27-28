const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const {
    classifyZohoLandingPageLeadOutcome,
    CRM_OUTCOMES,
} = require('./zohoLeadOutcome');
const { classifyPartialZohoResponse } = require('./partialEnquiry');
const {
    getOrCreateConversionEventId,
    __clearForTests: clearConversionCache,
} = require('./leadConversionIdempotency');
const {
    markRecentFullEnquiry,
    shouldSkipPartialAfterRecentFull,
    isFullEnquiryWithRealNames,
    __clearForTests: clearFullGuard,
} = require('./recentFullEnquiryGuard');

const fixturesDir = path.join(__dirname, 'fixtures');

function loadFixture(name) {
    return JSON.parse(fs.readFileSync(path.join(fixturesDir, name), 'utf8'));
}

describe('partial production safety — CRM response classification', () => {
    it('partial-first: Zoho create fixture is partial-route success, not a conversion on partial API', () => {
        const zohoBody = loadFixture('zoho-execute-created.json');
        const partial = classifyPartialZohoResponse(zohoBody);
        assert.equal(partial.success, true);
        assert.equal(partial.crm_outcome, CRM_OUTCOMES.CREATED);

        const fullClassified = classifyZohoLandingPageLeadOutcome(zohoBody);
        assert.equal(fullClassified.conversion_eligible, true);
    });

    it('full-after-partial: partial_upgrade is conversion-eligible on full route only', () => {
        const zohoBody = loadFixture('zoho-execute-partial-upgraded.json');
        const full = classifyZohoLandingPageLeadOutcome(zohoBody);
        assert.equal(full.crm_outcome, CRM_OUTCOMES.CREATED);
        assert.equal(full.conversion_eligible, true);
        assert.equal(full.partialUpgrade, true);

        const partial = classifyPartialZohoResponse(zohoBody);
        assert.equal(partial.success, true);
    });

    it('completed-lead partial retry: DUPLICATE_DATA is success on partial route without conversion', () => {
        const zohoBody = loadFixture('zoho-execute-duplicate.json');
        const partial = classifyPartialZohoResponse(zohoBody);
        assert.equal(partial.success, true);
        assert.equal(partial.crm_outcome, CRM_OUTCOMES.DUPLICATE);

        const full = classifyZohoLandingPageLeadOutcome(zohoBody);
        assert.equal(full.conversion_eligible, false);
        assert.equal(full.crm_outcome, CRM_OUTCOMES.DUPLICATE);
    });

    it('completed-lead re-enquiry on full: DUPLICATE stays non-conversion-eligible', () => {
        const zohoBody = loadFixture('zoho-execute-duplicate.json');
        const full = classifyZohoLandingPageLeadOutcome(zohoBody);
        assert.equal(full.crm_outcome, CRM_OUTCOMES.DUPLICATE);
        assert.equal(full.conversion_eligible, false);
    });
});

describe('partial production safety — recent full enquiry guard', () => {
    beforeEach(() => {
        clearFullGuard();
    });

    it('skips partial Zoho when same mobile had recent successful full with real names', () => {
        markRecentFullEnquiry('+91', '9876543210', 1_000_000);
        assert.equal(
            shouldSkipPartialAfterRecentFull('+91', '9876543210', 1_000_000 + 1000),
            true,
        );
    });

    it('does not skip partial when no prior full mark', () => {
        assert.equal(shouldSkipPartialAfterRecentFull('+91', '9876543210'), false);
    });

    it('expires guard after TTL', () => {
        markRecentFullEnquiry('+91', '9876543210', 0);
        assert.equal(
            shouldSkipPartialAfterRecentFull('+91', '9876543210', 16 * 60 * 1000),
            false,
        );
    });

    it('isFullEnquiryWithRealNames rejects placeholder-only names', () => {
        assert.equal(isFullEnquiryWithRealNames('Unknown', 'Unknown'), false);
        assert.equal(isFullEnquiryWithRealNames('Aarav', 'Patel'), true);
    });
});

describe('partial production safety — conversion idempotency (rapid full submits)', () => {
    beforeEach(() => {
        clearConversionCache();
    });

    it('issues one conversion_event_id per mobile within TTL (replay on duplicate)', () => {
        const key = '+91|9876543210';
        const first = getOrCreateConversionEventId(key, () => 'evt-001');
        const second = getOrCreateConversionEventId(key, () => 'evt-002');
        assert.equal(first.replay, false);
        assert.equal(second.replay, true);
        assert.equal(first.eventId, second.eventId);
        assert.equal(second.eventId, 'evt-001');
    });
});

describe('partial production safety — client coordination hooks', () => {
    const partialSrc = fs.readFileSync(
        path.join(__dirname, '../js/partial-enquiry.js'),
        'utf8',
    );
    const enquirySrc = fs.readFileSync(
        path.join(__dirname, '../js/enquiry-modal.js'),
        'utf8',
    );

    it('partial script defers while full enquiry submit is in flight', () => {
        assert.match(partialSrc, /__tacs_full_enquiry_in_flight/);
    });

    it('enquiry modal sets full enquiry in-flight flag during submit', () => {
        assert.match(enquirySrc, /__tacs_full_enquiry_in_flight/);
    });

    it('partial script does not skip capture solely because name fields are filled', () => {
        assert.doesNotMatch(partialSrc, /hasStartedFullEnquiryNames/);
        assert.doesNotMatch(
            partialSrc,
            /fname[\s\S]{0,120}return;\s*\n\s*if \(window\.TacsEnquiryForm\.validateMobileOnly/,
        );
    });

    it('full and partial flows share indiaMobileValidationError via validateMobileOnly', () => {
        assert.match(enquirySrc, /function indiaMobileValidationError/);
        assert.match(enquirySrc, /INDIAN_MOBILE_RE = \/\^\[6-9\]\\d\{9\}\$\//);
        assert.match(enquirySrc, /validateMobileOnly:\s*validateMobileOnly/);
    });
});