const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
    isIncompletePlaceholderLead,
    normalizeLeadNameForMatch,
    buildLeadMobileCacheKey,
} = require('./partialLeadIdentity');

describe('isIncompletePlaceholderLead', () => {
    it('matches Unknown/Unknown with trim and case normalization', () => {
        assert.equal(isIncompletePlaceholderLead('Unknown', 'Unknown'), true);
        assert.equal(isIncompletePlaceholderLead(' unknown ', ' UNKNOWN '), true);
    });

    it('does not match when either name is a real value', () => {
        assert.equal(isIncompletePlaceholderLead('Aarav', 'Unknown'), false);
        assert.equal(isIncompletePlaceholderLead('Unknown', 'Sharma'), false);
        assert.equal(isIncompletePlaceholderLead('Priya', 'Verma'), false);
    });

    it('treats legitimate Unknown Unknown pair as incomplete (documented collision risk)', () => {
        assert.equal(isIncompletePlaceholderLead('Unknown', 'Unknown'), true);
        assert.equal(normalizeLeadNameForMatch('Unknown'), 'unknown');
    });
});

describe('buildLeadMobileCacheKey', () => {
    it('keys by dial and national digits', () => {
        assert.equal(buildLeadMobileCacheKey('+91', '9876543210'), '+91|9876543210');
    });
});