/**
 * Boarding survey campaign attribution snapshot (sessionStorage).
 * Keep in sync with js/survey-attribution.js.
 */

const SURVEY_ENTRY_SEARCH_KEY = 'tacs_survey_entry_search';

const ATTRIBUTION_PARAM_KEYS = [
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

function normalizeSearchString(search) {
  if (search == null) return '';
  return String(search).replace(/^\?/, '');
}

function toParams(search) {
  return new URLSearchParams(normalizeSearchString(search));
}

function extractAttributionParams(searchParams) {
  const out = new URLSearchParams();
  for (const key of ATTRIBUTION_PARAM_KEYS) {
    const value = searchParams.get(key);
    if (value != null && String(value).trim() !== '') {
      out.set(key, String(value).trim());
    }
  }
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
  const query = params.toString();
  return query ? `?${query}` : '';
}

function readStored(storage) {
  try {
    const raw = storage.getItem(SURVEY_ENTRY_SEARCH_KEY);
    if (!raw) return new URLSearchParams();
    return toParams(raw);
  } catch {
    return new URLSearchParams();
  }
}

function writeStored(storage, params) {
  const serialized = serializeSnapshot(params);
  try {
    if (serialized) {
      storage.setItem(SURVEY_ENTRY_SEARCH_KEY, serialized);
    } else {
      storage.removeItem(SURVEY_ENTRY_SEARCH_KEY);
    }
  } catch {
    /* ignore */
  }
}

/**
 * @param {{ getItem: (k:string)=>string|null, setItem:(k:string,v:string)=>void, removeItem:(k:string)=>void }} storage
 */
function captureFromSearch(storage, search) {
  const extracted = extractAttributionParams(toParams(search));
  if (!extracted.toString()) return;

  if (hasCampaignSnapshot(extracted)) {
    writeStored(storage, extracted);
    return;
  }

  const merged = readStored(storage);
  extracted.forEach((value, key) => {
    merged.set(key, value);
  });
  if (merged.toString()) writeStored(storage, merged);
}

/**
 * Resolved attribution params for CRM / page_url (ignores report `r`, etc.).
 */
function getAttributionSearchParams(storage, locationSearch) {
  const fromUrl = extractAttributionParams(toParams(locationSearch));
  const stored = readStored(storage);

  if (hasCampaignSnapshot(fromUrl)) {
    return fromUrl;
  }

  const merged = new URLSearchParams(stored.toString());
  fromUrl.forEach((value, key) => {
    merged.set(key, value);
  });

  if (merged.toString()) return merged;
  return new URLSearchParams();
}

function resetSurveyAttribution(storage) {
  try {
    storage.removeItem(SURVEY_ENTRY_SEARCH_KEY);
  } catch {
    /* ignore */
  }
}

module.exports = {
  SURVEY_ENTRY_SEARCH_KEY,
  ATTRIBUTION_PARAM_KEYS,
  extractAttributionParams,
  hasCampaignSnapshot,
  captureFromSearch,
  getAttributionSearchParams,
  resetSurveyAttribution,
  serializeSnapshot,
};