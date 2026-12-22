/**
 * Google Ads Enhanced Conversions — hashed identifiers only (thank-you dataLayer).
 *
 * Eligibility: fail-closed unless TacsAdsConsent.adUserDataGranted() (India-only policy + trusted country IN).
 * TacsAdsConsent must be defined in an inline/sync script BEFORE this file on thank-you
 * (head bootstrap runs before GTM — not available from GTM-loaded CMP later).
 * Storage: sessionStorage hashes only; consumed on matching thank-you page load.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'tacs_ads_ec_pending';
  var PENDING_TTL_MS = 10 * 60 * 1000;
  var CONSENT_MISSING_FLAG = 'tacs_ads_ec_consent_missing_logged';

  function normalizeEmailForAdsEc(email) {
    return String(email || '').trim().toLowerCase();
  }

  function normalizePhoneForAdsEc(phoneE164) {
    var compact = String(phoneE164 || '').replace(/\s/g, '');
    if (!compact) return '';
    var digits = compact.replace(/\D/g, '');
    if (!digits) return '';
    return '+' + digits;
  }

  function isValidAdsEcEmailNormalized(normalized) {
    if (!normalized) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  }

  function hasAdUserDataConsent() {
    if (
      global.TacsAdsConsent &&
      typeof global.TacsAdsConsent.adUserDataGranted === 'function'
    ) {
      return global.TacsAdsConsent.adUserDataGranted() === true;
    }
    return false;
  }

  function logConsentMissingOnce() {
    try {
      if (sessionStorage.getItem(CONSENT_MISSING_FLAG) === '1') return;
      sessionStorage.setItem(CONSENT_MISSING_FLAG, '1');
    } catch (e) {
      /* ignore */
    }
    if (typeof console !== 'undefined' && console.warn) {
      console.warn(
        '[TACS Ads EC] Advertising user-data not eligible ' +
          '(policy disabled, visitor country unknown/non-IN, or missing TacsAdsConsent). Hashes withheld.',
      );
    }
  }

  function sha256Hex(text) {
    if (!global.crypto || !global.crypto.subtle || !global.TextEncoder) {
      return Promise.reject(new Error('web_crypto_unavailable'));
    }
    var enc = new TextEncoder();
    return global.crypto.subtle
      .digest('SHA-256', enc.encode(text))
      .then(function (buf) {
        return Array.from(new Uint8Array(buf))
          .map(function (b) {
            return b.toString(16).padStart(2, '0');
          })
          .join('');
      });
  }

  function clearPendingStorage() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* ignore */
    }
    try {
      sessionStorage.removeItem('tacs_survey_ec_pending');
    } catch (e2) {
      /* legacy raw EC bucket — remove if present */
    }
  }

  function readPendingRecord() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      if (!data.thankYouPath || !data.exp || !data.sha256_phone_number) return null;
      if (Date.now() > data.exp) {
        clearPendingStorage();
        return null;
      }
      return data;
    } catch (e) {
      clearPendingStorage();
      return null;
    }
  }

  function pathsMatch(storedPath, currentPath) {
    var stored = String(storedPath || '');
    var current = String(currentPath || '');
    if (!stored || !current) return false;
    if (stored === current) return true;
    try {
      var base = global.location && global.location.origin;
      if (base) {
        var storedUrl = new URL(stored, base);
        var currentUrl = new URL(current, base);
        return (
          storedUrl.pathname === currentUrl.pathname &&
          storedUrl.search === currentUrl.search
        );
      }
    } catch (e) {
      /* ignore */
    }
    return false;
  }

  /**
   * @param {{ thankYouPath: string, phoneE164: string, email?: string }} input
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  function tryStorePending(input) {
    return new Promise(function (resolve) {
      try {
        if (!hasAdUserDataConsent()) {
          logConsentMissingOnce();
          resolve({ ok: false, reason: 'consent_denied' });
          return;
        }

        var thankYouPath = input && input.thankYouPath ? String(input.thankYouPath) : '';
        var phoneNorm = normalizePhoneForAdsEc(input && input.phoneE164);
        var emailNorm = normalizeEmailForAdsEc(input && input.email);

        if (!thankYouPath || !phoneNorm) {
          resolve({ ok: false, reason: 'invalid_input' });
          return;
        }

        var emailPromise =
          emailNorm && isValidAdsEcEmailNormalized(emailNorm)
            ? sha256Hex(emailNorm)
            : Promise.resolve('');

        sha256Hex(phoneNorm)
          .then(function (phoneHash) {
            return emailPromise.then(function (emailHash) {
              var record = {
                v: 1,
                exp: Date.now() + PENDING_TTL_MS,
                thankYouPath: thankYouPath,
                sha256_phone_number: phoneHash,
              };
              if (emailHash) {
                record.sha256_email_address = emailHash;
              }
              try {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify(record));
                resolve({ ok: true });
              } catch (storageErr) {
                resolve({ ok: false, reason: 'storage_failed' });
              }
            });
          })
          .catch(function () {
            resolve({ ok: false, reason: 'hash_failed' });
          });
      } catch (err) {
        resolve({ ok: false, reason: 'storage_failed' });
      }
    });
  }

  function consumePendingToDataLayer() {
    try {
      if (!hasAdUserDataConsent()) {
        clearPendingStorage();
        return false;
      }

      var pending = readPendingRecord();
      if (!pending) return false;

      var currentPath =
        (global.location && global.location.pathname
          ? global.location.pathname
          : '') +
        (global.location && global.location.search ? global.location.search : '');

      if (!pathsMatch(pending.thankYouPath, currentPath)) {
        clearPendingStorage();
        return false;
      }

      global.dataLayer = global.dataLayer || [];
      var payload = {
        event: 'tacs_ads_ec_ready',
        tacs_ads_ec: {
          sha256_phone_number: pending.sha256_phone_number,
        },
      };
      if (pending.sha256_email_address) {
        payload.tacs_ads_ec.sha256_email_address = pending.sha256_email_address;
      }
      global.dataLayer.push(payload);
      clearPendingStorage();
      return true;
    } catch (e) {
      clearPendingStorage();
      return false;
    }
  }

  global.TacsAdsEc = {
    tryStorePending: tryStorePending,
    consumePendingToDataLayer: consumePendingToDataLayer,
    clearPendingStorage: clearPendingStorage,
    _test: {
      normalizeEmailForAdsEc: normalizeEmailForAdsEc,
      normalizePhoneForAdsEc: normalizePhoneForAdsEc,
      pathsMatch: pathsMatch,
    },
  };

  var scriptEl =
    global.document &&
    global.document.currentScript &&
    global.document.currentScript.getAttribute
      ? global.document.currentScript
      : null;
  if (
    scriptEl &&
    scriptEl.getAttribute('data-tacs-ads-ec-bootstrap') === '1'
  ) {
    consumePendingToDataLayer();
  }
})(window);