const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { validateLandingPagePhone } = require('./enquiryPhoneValidation');

describe('validateLandingPagePhone', () => {
    it('rejects empty mobile', () => {
        const r = validateLandingPagePhone('', '+91');
        assert.equal(r.ok, false);
    });

    it('rejects incomplete +91', () => {
        const r = validateLandingPagePhone('98765', '+91');
        assert.equal(r.ok, false);
    });

    it('accepts valid +91 ten digits', () => {
        const r = validateLandingPagePhone('9876543210', '+91');
        assert.equal(r.ok, true);
        assert.equal(r.national, '9876543210');
        assert.equal(r.phoneE164, '+919876543210');
    });

    it('rejects alphabetic input', () => {
        const r = validateLandingPagePhone('98abc43210', '+91');
        assert.equal(r.ok, false);
    });

    it('accepts other country within length bounds', () => {
        const r = validateLandingPagePhone('7123456789', '+44');
        assert.equal(r.ok, true);
        assert.equal(r.dial, '+44');
    });
});