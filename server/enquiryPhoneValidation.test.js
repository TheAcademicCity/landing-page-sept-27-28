const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    validateLandingPagePhone,
    INDIAN_MOBILE_RE,
} = require('./enquiryPhoneValidation');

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

    it('rejects international numbers outside 6–14 digit national length', () => {
        assert.equal(validateLandingPagePhone('12345', '+44').ok, false);
        assert.equal(
            validateLandingPagePhone('123456789012345', '+44').ok,
            false,
        );
    });
});

describe('validateLandingPagePhone — Indian mobile regression', () => {
    for (const first of ['6', '7', '8', '9']) {
        it(`accepts +91 mobile starting with ${first}`, () => {
            const national = `${first}123456789`;
            const r = validateLandingPagePhone(national, '+91');
            assert.equal(r.ok, true);
            assert.equal(r.national, national);
        });
    }

    for (const first of ['0', '1', '2', '3', '4', '5']) {
        it(`rejects +91 ten-digit national starting with ${first}`, () => {
            const national = `${first}123456789`;
            const r = validateLandingPagePhone(national, '+91');
            assert.equal(r.ok, false);
        });
    }

    it('rejects 9-digit +91 national', () => {
        assert.equal(validateLandingPagePhone('987654321', '+91').ok, false);
    });

    it('rejects 11-digit +91 national without valid 0/91 prefix', () => {
        assert.equal(validateLandingPagePhone('98765432101', '+91').ok, false);
    });

    it('accepts E.164 +91 payload when country_code is +91', () => {
        const r = validateLandingPagePhone('+919876543210', '+91');
        assert.equal(r.ok, true);
        assert.equal(r.national, '9876543210');
        assert.equal(r.phoneE164, '+919876543210');
    });

    it('rejects invalid E.164 +91 (first digit 5)', () => {
        assert.equal(
            validateLandingPagePhone('+915876543210', '+91').ok,
            false,
        );
    });
});

describe('shared Indian mobile rules — server/client parity', () => {
    it('enquiry-modal.js documents same INDIAN_MOBILE_RE pattern as server', () => {
        const clientSrc = fs.readFileSync(
            path.join(__dirname, '../js/enquiry-modal.js'),
            'utf8',
        );
        assert.equal(INDIAN_MOBILE_RE.source, '^[6-9]\\d{9}$');
        assert.match(clientSrc, /INDIAN_MOBILE_RE = \/\^\[6-9\]\\d\{9\}\$\//);
        assert.match(clientSrc, /function normalizeIndianNationalDigits/);
    });
});