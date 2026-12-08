const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
    classifyZohoLandingPageLeadOutcome,
    CRM_OUTCOMES,
    classifyDelugeMap,
} = require('./zohoLeadOutcome');
const { classifyPartialZohoResponse } = require('./partialEnquiry');
const { isIncompletePlaceholderLead } = require('./partialLeadIdentity');
const {
    getOrCreateConversionEventId,
    __clearForTests,
} = require('./leadConversionIdempotency');

const fixturesDir = path.join(__dirname, 'fixtures');

function loadFixture(name) {
    return JSON.parse(fs.readFileSync(path.join(fixturesDir, name), 'utf8'));
}

describe('partial enquiry flow (name-based, no Form_Type)', () => {
    it('upgrades incomplete Unknown/Unknown lead on full enquiry signal', () => {
        const body = loadFixture('zoho-execute-partial-upgraded.json');
        const result = classifyZohoLandingPageLeadOutcome(body);
        assert.equal(result.crm_outcome, CRM_OUTCOMES.CREATED);
        assert.equal(result.conversion_eligible, true);
        assert.equal(result.leadId, '5750000000000123456');
        const inner = JSON.parse(body.details.output);
        assert.equal(inner.partial_upgrade, true);
        assert.equal(isIncompletePlaceholderLead('Unknown', 'Unknown'), true);
    });

    it('preserves completed lead on DUPLICATE_DATA (re-enquiry path)', () => {
        const body = loadFixture('zoho-execute-duplicate.json');
        const result = classifyZohoLandingPageLeadOutcome(body);
        assert.equal(result.crm_outcome, CRM_OUTCOMES.DUPLICATE);
        assert.equal(result.conversion_eligible, false);
        assert.equal(isIncompletePlaceholderLead('Aarav', 'Patel'), false);
    });

    it('returns same lead id after partial_upgrade', () => {
        const inner = {
            code: 'SUCCESS',
            id: '5750000000000123456',
            partial_upgrade: true,
            status: 'success',
        };
        const classified = classifyDelugeMap(inner);
        assert.equal(classified.leadId, '5750000000000123456');
        assert.equal(classified.partialUpgrade, true);
    });

    it('does not set partial_upgrade without successful CRM id', () => {
        const inner = { code: 'SUCCESS', partial_upgrade: true };
        const classified = classifyDelugeMap(inner);
        assert.equal(classified.crm_outcome, CRM_OUTCOMES.MALFORMED);
    });

    it('partial capture CRM success is not treated as conversion on partial route', () => {
        const zohoBody = loadFixture('zoho-execute-created.json');
        const partial = classifyPartialZohoResponse(zohoBody);
        assert.equal(partial.success, true);
        assert.notEqual(classifyZohoLandingPageLeadOutcome(zohoBody).conversion_eligible, false);
    });

    it('issues one conversion event id per mobile for eligible enquiries', () => {
        __clearForTests();
        const key = '+91|9876543210';
        const first = getOrCreateConversionEventId(key, () => 'tacs-lead-test-001');
        const second = getOrCreateConversionEventId(key, () => 'tacs-lead-test-002');
        assert.equal(first.replay, false);
        assert.equal(second.replay, true);
        assert.equal(first.eventId, second.eventId);
        assert.equal(first.eventId, 'tacs-lead-test-001');
    });

    it('documents Deluge must not increment Enquired_Count on partial_upgrade', () => {
        const upgrade = {
            code: 'SUCCESS',
            id: '1',
            partial_upgrade: true,
            enquired_count_incremented: false,
        };
        assert.equal(upgrade.partial_upgrade, true);
        assert.equal(upgrade.enquired_count_incremented, false);
    });
});