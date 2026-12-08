/**
 * Shared landing-page phone validation (keep in sync with js/enquiry-modal.js).
 */

function normalizeCountryCode(countryCode) {
    const raw = (countryCode || '+91').trim().replace(/\s+/g, '');
    if (!raw) return '+91';
    return raw.startsWith('+') ? raw : `+${raw.replace(/\D/g, '')}`;
}

function normalizeEnquiryPhone(mobile, countryCode) {
    const raw = (mobile || '').trim();
    if (!raw) return '';
    if (raw.startsWith('+')) return raw.replace(/\s+/g, '');
    const dial = normalizeCountryCode(countryCode);
    const national = raw.replace(/\D/g, '');
    return `${dial}${national}`;
}

function nationalMobileForCrm(phoneE164, countryCode) {
    const dial = normalizeCountryCode(countryCode);
    const full = (phoneE164 || '').replace(/\s+/g, '');
    if (!full) return '';
    if (full.startsWith(dial)) return full.slice(dial.length);
    const digits = full.replace(/\D/g, '');
    const dialDigits = dial.replace(/\D/g, '');
    if (dialDigits && digits.startsWith(dialDigits)) {
        return digits.slice(dialDigits.length);
    }
    return digits;
}

/**
 * @returns {{ ok: true, dial: string, national: string, phoneE164: string } | { ok: false, error: string }}
 */
function validateLandingPagePhone(mobile, countryCode) {
    const dial = normalizeCountryCode(countryCode);
    const phoneE164 = normalizeEnquiryPhone(mobile, dial);
    const national = nationalMobileForCrm(phoneE164, dial);
    if (!national) {
        return { ok: false, error: 'Please enter your mobile number.' };
    }
    if (dial === '+91' && national.length !== 10) {
        return {
            ok: false,
            error: 'Please enter a valid 10-digit Indian mobile number.',
        };
    }
    if (national.length < 6 || national.length > 14) {
        return { ok: false, error: 'Please enter a valid mobile number.' };
    }
    return { ok: true, dial, national, phoneE164 };
}

module.exports = {
    normalizeCountryCode,
    normalizeEnquiryPhone,
    nationalMobileForCrm,
    validateLandingPagePhone,
};