/** In-memory idempotency cache for survey POSTs (single PM2 process). */

const TTL_MS = 10 * 60 * 1000;
const store = new Map();

function prune() {
    const now = Date.now();
    for (const [key, entry] of store) {
        if (now - entry.at > TTL_MS) store.delete(key);
    }
}

/**
 * @returns {object|null} cached JSON response or null
 */
function getCachedResponse(idempotencyKey) {
    if (!idempotencyKey) return null;
    prune();
    const entry = store.get(idempotencyKey);
    if (!entry) return null;
    if (Date.now() - entry.at > TTL_MS) {
        store.delete(idempotencyKey);
        return null;
    }
    return entry.body;
}

function setCachedResponse(idempotencyKey, body) {
    if (!idempotencyKey) return;
    store.set(idempotencyKey, { at: Date.now(), body });
}

module.exports = { getCachedResponse, setCachedResponse, TTL_MS };