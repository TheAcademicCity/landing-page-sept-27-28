const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  captureFromSearch,
  getAttributionSearchParams,
  resetSurveyAttribution,
  SURVEY_ENTRY_SEARCH_KEY,
} = require('./surveyEntryAttribution');

function memoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

describe('surveyEntryAttribution', () => {
  test('captures Google Ads campaign snapshot on survey entry', () => {
    const storage = memoryStorage();
    captureFromSearch(
      storage,
      '?utm_source=google&utm_medium=cpc&utm_campaign=boarding2027&utm_term=boarding_school&gclid=TEST_GCLID',
    );
    const resolved = getAttributionSearchParams(storage, '');
    assert.equal(resolved.get('utm_source'), 'google');
    assert.equal(resolved.get('gclid'), 'TEST_GCLID');
    assert.ok(storage.getItem(SURVEY_ENTRY_SEARCH_KEY).includes('utm_source=google'));
  });

  test('report URL with only r= does not erase stored attribution', () => {
    const storage = memoryStorage();
    captureFromSearch(
      storage,
      '?utm_source=google&utm_medium=cpc&utm_campaign=boarding2027&gclid=TEST_GCLID',
    );
    captureFromSearch(storage, '?r=reportPayloadOnly');
    const resolved = getAttributionSearchParams(
      storage,
      '?r=reportPayloadOnly',
    );
    assert.equal(resolved.get('utm_source'), 'google');
    assert.equal(resolved.get('gclid'), 'TEST_GCLID');
    assert.ok(!storage.getItem(SURVEY_ENTRY_SEARCH_KEY).includes('r='));
  });

  test('new utm_source replaces previous campaign snapshot', () => {
    const storage = memoryStorage();
    captureFromSearch(
      storage,
      '?utm_source=google&utm_medium=cpc&utm_campaign=boarding2027&gclid=OLD',
    );
    captureFromSearch(
      storage,
      '?utm_source=facebook&utm_medium=paid_social&utm_campaign=boarding_leads&fbclid=TEST_FBCLID',
    );
    const resolved = getAttributionSearchParams(storage, '');
    assert.equal(resolved.get('utm_source'), 'facebook');
    assert.equal(resolved.get('fbclid'), 'TEST_FBCLID');
    assert.equal(resolved.get('utm_campaign'), 'boarding_leads');
    assert.equal(resolved.get('gclid'), null);
  });

  test('navigation without campaign params retains snapshot', () => {
    const storage = memoryStorage();
    captureFromSearch(storage, '?utm_source=google&utm_campaign=boarding2027');
    captureFromSearch(storage, '');
    const resolved = getAttributionSearchParams(storage, '');
    assert.equal(resolved.get('utm_source'), 'google');
  });

  test('empty session yields empty resolved params', () => {
    const storage = memoryStorage();
    resetSurveyAttribution(storage);
    const resolved = getAttributionSearchParams(storage, '');
    assert.equal(resolved.toString(), '');
  });
});