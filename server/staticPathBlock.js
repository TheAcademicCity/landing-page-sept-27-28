/**
 * Paths that must not be served in production (git pull deploys entire repo).
 */
const BLOCKED_STATIC_EXACT = new Set([
    '/consent-popup-preview.html',
    '/consent-popup-preview',
]);

const BLOCKED_STATIC_PREFIXES = ['/dev-only'];

function isBlockedStaticPath(requestPath) {
    const raw = String(requestPath || '').split('?')[0];
    const normalized = raw.toLowerCase().replace(/\/+$/, '') || '/';
    if (BLOCKED_STATIC_EXACT.has(normalized)) return true;
    for (const prefix of BLOCKED_STATIC_PREFIXES) {
        if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
            return true;
        }
    }
    return false;
}

module.exports = {
    BLOCKED_STATIC_EXACT,
    BLOCKED_STATIC_PREFIXES,
    isBlockedStaticPath,
};