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

    it('normalizes leading 0 and 91 for +91', () => {
        assert.equal(
            validateLandingPagePhone('09876543210', '+91').national,
            '9876543210',
        );
        assert.equal(
            validateLandingPagePhone('919876543210', '+91').national,
            '9876543210',
        );
    });

    it('rejects +91 numbers not starting with 6–9', () => {
        const r = validateLandingPagePhone('5876543210', '+91');
        assert.equal(r.ok, false);
        assert.equal(
            validateLandingPagePhone('1234567890', '+91').ok,
            false,
        );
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