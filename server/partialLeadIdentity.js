/**
 * Incomplete mobile-only leads are identified by placeholder names only — not Form_Type.
 */

const INCOMPLETE_PLACEHOLDER_NAME = 'Unknown';

function normalizeLeadNameForMatch(name) {
    return String(name ?? '')
        .trim()
        .toLowerCase();
}

/**
 * Both names must match the placeholder after trim + case normalization.
 * @param {string} firstName
 * @param {string} lastName
 * @param {string} [placeholder]
 */
function isIncompletePlaceholderLead(
    firstName,
    lastName,
    placeholder = INCOMPLETE_PLACEHOLDER_NAME,
) {
    const expected = normalizeLeadNameForMatch(placeholder);
    return (
        normalizeLeadNameForMatch(firstName) === expected &&
        normalizeLeadNameForMatch(lastName) === expected
    );
}

function buildLeadMobileCacheKey(countryCode, nationalMobile) {
    const dial = String(countryCode ?? '')
        .trim()
        .replace(/\s+/g, '');
    const mobile = String(nationalMobile ?? '').replace(/\D/g, '');
    return `${dial}|${mobile}`;
}

module.exports = {
    INCOMPLETE_PLACEHOLDER_NAME,
    normalizeLeadNameForMatch,
    isIncompletePlaceholderLead,
    buildLeadMobileCacheKey,
};