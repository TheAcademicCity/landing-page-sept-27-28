/**
 * Google Ads Enhanced Conversions — normalization (testable, no PII persistence).
 * Browser: js/tacs-ads-ec.js mirrors these rules.
 */

/** Trim + lowercase per Google enhanced conversions email guidance. */
function normalizeEmailForAdsEc(email) {
    const normalized = String(email || '').trim().toLowerCase();
    return normalized;
}

/**
 * E.164-style input for hashing: digits with leading +.
 * Caller should pass CRM E.164 from validated enquiry phone (e.g. +919876543210).
 */
function normalizePhoneForAdsEc(phoneE164) {
    const compact = String(phoneE164 || '').replace(/\s/g, '');
    if (!compact) return '';
    const digits = compact.replace(/\D/g, '');
    if (!digits) return '';
    return `+${digits}`;
}

function isValidAdsEcEmailNormalized(normalized) {
    if (!normalized) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

module.exports = {
    normalizeEmailForAdsEc,
    normalizePhoneForAdsEc,
    isValidAdsEcEmailNormalized,
};