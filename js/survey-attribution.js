/**
 * Boarding Readiness Survey — campaign attribution snapshot (sessionStorage).
 * Keep in sync with server/surveyEntryAttribution.js.
 */
(function (global) {
  var STORAGE_KEY = 'tacs_survey_entry_search';

  var ATTRIBUTION_PARAM_KEYS = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'utm_device',
    'utm_age_group',
    'utm_gender_group',
    'adgroup',
    'ad_group',
    'house_hold_income_group',
    'gclid',
    'gbraid',
    'wbraid',
    'fbclid',
    'A',
    'G',
    'HI',
  ];

  function sessionStore() {
    return global.sessionStorage;
  }

  function normalizeSearchString(search) {
    if (search == null) return '';
    return String(search).replace(/^\?/, '');
  }

  function toParams(search) {
    return new URLSearchParams(normalizeSearchString(search));
  }

  function extractAttributionParams(searchParams) {
    var out = new URLSearchParams();
    ATTRIBUTION_PARAM_KEYS.forEach(function (key) {
      var value = searchParams.get(key);
      if (value != null && String(value).trim() !== '') {
        out.set(key, String(value).trim());
      }
    });
    if (!out.get('adgroup') && searchParams.get('ad_group')) {
      out.set('adgroup', String(searchParams.get('ad_group')).trim());
    }
    return out;
  }

  function hasCampaignSnapshot(params) {
    return !!(
      (params.get('utm_source') && String(params.get('utm_source')).trim()) ||
      (params.get('utm_campaign') && String(params.get('utm_campaign')).trim())
    );
  }

  function serializeSnapshot(params) {
    var query = params.toString();
    return query ? '?' + query : '';
  }

  function readStored() {
    try {
      var raw = sessionStore().getItem(STORAGE_KEY);
      if (!raw) return new URLSearchParams();
      return toParams(raw);
    } catch (e) {
      return new URLSearchParams();
    }
  }

  function writeStored(params) {
    var serialized = serializeSnapshot(params);
    try {
      if (serialized) {
        sessionStore().setItem(STORAGE_KEY, serialized);
      } else {
        sessionStore().removeItem(STORAGE_KEY);
      }
    } catch (e) {
      /* ignore */
    }
  }

  function captureFromSearch(search) {
    var extracted = extractAttributionParams(toParams(search));
    if (!extracted.toString()) return;

    if (hasCampaignSnapshot(extracted)) {
      writeStored(extracted);
      return;
    }

    var merged = readStored();
    extracted.forEach(function (value, key) {
      merged.set(key, value);
    });
    if (merged.toString()) writeStored(merged);
  }

  function captureFromLocation() {
    captureFromSearch(global.location.search || '');
  }

  function getSearchParams() {
    return getAttributionSearchParams(global.location.search || '');
  }

  function getAttributionSearchParams(locationSearch) {
    var fromUrl = extractAttributionParams(toParams(locationSearch));
    var stored = readStored();

    if (hasCampaignSnapshot(fromUrl)) {
      return fromUrl;
    }

    var merged = new URLSearchParams(stored.toString());
    fromUrl.forEach(function (value, key) {
      merged.set(key, value);
    });

    if (merged.toString()) return merged;
    return new URLSearchParams();
  }

  function attributionQueryString() {
    var params = getSearchParams();
    var query = params.toString();
    return query ? '?' + query : '';
  }

  function resetSurveyAttribution() {
    try {
      sessionStore().removeItem(STORAGE_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  global.TacsSurveyAttribution = {
    STORAGE_KEY: STORAGE_KEY,
    captureFromLocation: captureFromLocation,
    captureFromSearch: captureFromSearch,
    getSearchParams: getSearchParams,
    getAttributionSearchParams: getAttributionSearchParams,
    attributionQueryString: attributionQueryString,
    reset: resetSurveyAttribution,
  };

  captureFromLocation();
})(window);