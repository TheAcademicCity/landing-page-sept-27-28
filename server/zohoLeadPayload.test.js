const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { buildZohoLeadPayload } = require('./zohoLeadPayload');

describe('buildZohoLeadPayload', () => {
    it('includes Form_Type for full enquiry bodies', () => {
        const payload = buildZohoLeadPayload(
            {
                studentFirstName: 'A',
                studentLastName: 'B',
                phone: '9876543210',
                countryCode: '+91',
                formType: 'Brochure Download',
            },
            { headers: {} },
        );
        assert.equal(payload.params.Form_Type, 'Brochure Download');
    });

    it('defaults Form_Type to General Inquiry when not provided', () => {
        const payload = buildZohoLeadPayload(
            {
                studentFirstName: 'A',
                studentLastName: 'B',
                phone: '9876543210',
                countryCode: '+91',
            },
            { headers: {} },
        );
        assert.equal(payload.params.Form_Type, 'General Inquiry');
    });

    it('omits Form_Type when omitFormType is true (partial mobile capture)', () => {
        const payload = buildZohoLeadPayload(
            {
                studentFirstName: 'Unknown',
                studentLastName: 'Unknown',
                phone: '9876543210',
                countryCode: '+91',
                omitFormType: true,
            },
            { headers: {} },
        );
        assert.equal('Form_Type' in payload.params, false);
    });
});