/**
 * Hybrid advertising user-data eligibility for TacsAdsEc.
 * Syncs Google Consent Mode ad_user_data only (no ad_storage / analytics / personalization).
 */
(function (global) {
  'use strict';

  var Elig = global.TacsAdsEligibility;
  var COUNTRY_CACHE_KEY = 'tacs_trusted_visitor_country';
  var INTL_CONSENT_KEY = 'tacs_ads_intl_user_data_consent';
  var COUNTRY_CACHE_TTL_MS = 30 * 60 * 1000;

  var syncIntlConsent = null;

  function readPolicy() {
    return global.TacsAdsPolicy || {};
  }

  function readIntlConsentSync() {
    if (syncIntlConsent !== null) return syncIntlConsent;
    try {
      var v = localStorage.getItem(INTL_CONSENT_KEY);
      if (v === Elig.INTL_CONSENT_GRANTED || v === Elig.INTL_CONSENT_DENIED) {
        syncIntlConsent = v;
        return v;
      }
    } catch (e) {
      /* ignore */
    }
    syncIntlConsent = null;
    return null;
  }

  function syncGoogleAdUserDataConsent() {
    if (typeof global.gtag !== 'function') return;
    if (!Elig || !Elig.isPrivacyApproved(readPolicy())) {
      global.gtag('consent', 'update', { ad_user_data: 'denied' });
      return;
    }
    var granted = Elig.computeAdUserDataGranted(
      readPolicy(),
      currentCountryIso(),
      readIntlConsentSync(),
    );
    global.gtag('consent', 'update', {
      ad_user_data: granted ? 'granted' : 'denied',
    });
  }

  function writeIntlConsent(value) {
    syncIntlConsent = value;
    try {
      if (value === Elig.INTL_CONSENT_GRANTED || value === Elig.INTL_CONSENT_DENIED) {
        localStorage.setItem(INTL_CONSENT_KEY, value);
      } else {
        localStorage.removeItem(INTL_CONSENT_KEY);
      }
    } catch (e2) {
      /* ignore */
    }
    syncGoogleAdUserDataConsent();
    try {
      global.dispatchEvent(
        new CustomEvent('tacs_ads_consent_changed', { detail: { consent: value } }),
      );
    } catch (e3) {
      /* ignore */
    }
  }

  function readCountryCache() {
    try {
      var raw = sessionStorage.getItem(COUNTRY_CACHE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.at) return null;
      if (Date.now() - data.at > COUNTRY_CACHE_TTL_MS) {
        sessionStorage.removeItem(COUNTRY_CACHE_KEY);
        return null;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function writeCountryCache(payload) {
    try {
      sessionStorage.setItem(
        COUNTRY_CACHE_KEY,
        JSON.stringify({
          iso: payload.country || null,
          source: payload.source || null,
          at: Date.now(),
        }),
      );
    } catch (e) {
      /* ignore */
    }
    syncGoogleAdUserDataConsent();
  }

  function currentCountryIso() {
    var cache = readCountryCache();
    return cache && cache.iso ? cache.iso : null;
  }

  function adUserDataGranted() {
    if (!Elig) return false;
    return Elig.computeAdUserDataGranted(
      readPolicy(),
      currentCountryIso(),
      readIntlConsentSync(),
    );
  }

  function refreshTrustedVisitorCountry() {
    if (!Elig || !Elig.isHybridPolicyConfigured(readPolicy())) {
      return Promise.resolve(null);
    }

    var api =
      typeof global.TACS_VISITOR_COUNTRY_API === 'string' &&
      global.TACS_VISITOR_COUNTRY_API
        ? global.TACS_VISITOR_COUNTRY_API
        : global.location &&
            (global.location.hostname === 'localhost' ||
              global.location.hostname === '127.0.0.1')
          ? 'http://localhost:' + (global.LANDING_API_PORT || '3010') +
            '/api/visitor-country'
          : global.location.origin.replace(/\/$/, '') + '/api/visitor-country';

    return fetch(api, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (body) {
        if (!body || typeof body !== 'object') {
          writeCountryCache({ country: null, source: null });
          return null;
        }
        writeCountryCache({
          country: body.country || null,
          source: body.source || null,
        });
        return body;
      })
      .catch(function () {
        writeCountryCache({ country: null, source: null });
        return null;
      });
  }

  readIntlConsentSync();
  syncGoogleAdUserDataConsent();

  global.TacsAdsConsent = {
    adUserDataGranted: adUserDataGranted,
    getAdUserDataConsentState: function () {
      return adUserDataGranted() ? 'granted' : 'denied';
    },
    syncGoogleAdUserDataConsent: syncGoogleAdUserDataConsent,
    isHybridPolicyConfigured: function () {
      return Elig ? Elig.isHybridPolicyConfigured(readPolicy()) : false;
    },
    isVerifiedIndiaVisitor: function () {
      return Elig ? Elig.isVerifiedIndiaVisitor(currentCountryIso()) : false;
    },
    refreshTrustedVisitorCountry: refreshTrustedVisitorCountry,
    readCountryCache: readCountryCache,
    getInternationalConsent: readIntlConsentSync,
    setInternationalConsent: function (granted) {
      writeIntlConsent(
        granted === true
          ? Elig.INTL_CONSENT_GRANTED
          : Elig.INTL_CONSENT_DENIED,
      );
    },
    withdrawInternationalConsent: function () {
      writeIntlConsent(Elig.INTL_CONSENT_DENIED);
    },
    clearInternationalConsentForPreferences: function () {
      writeIntlConsent(null);
    },
    shouldShowInternationalPrompt: function () {
      if (!Elig) return false;
      return Elig.shouldShowInternationalPrompt(
        readPolicy(),
        currentCountryIso(),
        readIntlConsentSync(),
      );
    },
    openPrivacyPreferences: function () {
      if (global.TacsAdsConsentPopup && global.TacsAdsConsentPopup.openManage) {
        global.TacsAdsConsentPopup.openManage();
      }
    },
  };

  if (Elig && Elig.isHybridPolicyConfigured(readPolicy())) {
    refreshTrustedVisitorCountry();
  }
})(window);