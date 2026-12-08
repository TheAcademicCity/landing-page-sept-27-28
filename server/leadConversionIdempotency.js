/**
 * One conversion_event_id per mobile for eligible landing enquiries (in-process TTL cache).
 */

const TTL_MS = 10 * 60 * 1000;
const store = new Map();

function getCachedConversionEventId(cacheKey) {
    if (!cacheKey) return null;
    const entry = store.get(cacheKey);
    if (!entry) return null;
    if (Date.now() - entry.at > TTL_MS) {
        store.delete(cacheKey);
        return null;
    }
    return entry.eventId;
}

function setCachedConversionEventId(cacheKey, eventId) {
    if (!cacheKey || !eventId) return;
    store.set(cacheKey, { at: Date.now(), eventId });
}

/**
 * @param {string} cacheKey
 * @param {() => string} createEventId
 * @returns {{ eventId: string, replay: boolean }}
 */
function getOrCreateConversionEventId(cacheKey, createEventId) {
    const existing = getCachedConversionEventId(cacheKey);
    if (existing) {
        return { eventId: existing, replay: true };
    }
    const eventId = createEventId();
    setCachedConversionEventId(cacheKey, eventId);
    return { eventId, replay: false };
}

function __clearForTests() {
    store.clear();
}

module.exports = {
    TTL_MS,
    getOrCreateConversionEventId,
    getCachedConversionEventId,
    setCachedConversionEventId,
    __clearForTests,
};