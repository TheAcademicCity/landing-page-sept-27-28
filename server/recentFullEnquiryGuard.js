/**
 * In-process guard: skip partial Zoho writes shortly after a successful full enquiry
 * with real names (defense in depth if partial races after full submit).
 */

const {
    buildLeadMobileCacheKey,
    isIncompletePlaceholderLead,
} = require('./partialLeadIdentity');

const DEFAULT_TTL_MS = 15 * 60 * 1000;
const store = new Map();

function markRecentFullEnquiry(countryCode, nationalMobile, now = Date.now()) {
    const key = buildLeadMobileCacheKey(countryCode, nationalMobile);
    if (!key || key === '|') return;
    store.set(key, now);
}

function shouldSkipPartialAfterRecentFull(
    countryCode,
    nationalMobile,
    now = Date.now(),
    ttlMs = DEFAULT_TTL_MS,
) {
    const key = buildLeadMobileCacheKey(countryCode, nationalMobile);
    if (!key) return false;
    const at = store.get(key);
    if (at == null) return false;
    if (now - at > ttlMs) {
        store.delete(key);
        return false;
    }
    return true;
}

/** Full submit carried real student names (not placeholder-only partial). */
function isFullEnquiryWithRealNames(fname, lname) {
    const first = String(fname ?? '').trim();
    const last = String(lname ?? '').trim();
    if (!first || !last) return false;
    return !isIncompletePlaceholderLead(first, last);
}

function __clearForTests() {
    store.clear();
}

module.exports = {
    DEFAULT_TTL_MS,
    markRecentFullEnquiry,
    shouldSkipPartialAfterRecentFull,
    isFullEnquiryWithRealNames,
    __clearForTests,
};