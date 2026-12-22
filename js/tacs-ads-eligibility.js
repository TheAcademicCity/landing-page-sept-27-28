/**
 * Pure advertising user-data eligibility (shared browser + Node tests).
 * Parent/guardian contact only — never student identifiers.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TacsAdsEligibility = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var INTL_CONSENT_GRANTED = 'granted';
  var INTL_CONSENT_DENIED = 'denied';

  function isPrivacyApproved(policy) {
    return policy && policy.privacyDisclosureApproved === true;
  }

  function isHybridPolicyConfigured(policy) {
    if (!isPrivacyApproved(policy)) return false;
    return (
      policy.indiaOnlyAdvertisingEnabled === true ||
      policy.internationalAdvertisingOptInEnabled === true
    );
  }

  function isVerifiedIndiaVisitor(countryIso) {
    return countryIso === 'IN';
  }

  function needsInternationalConsentPath(policy, countryIso) {
    if (!policy || policy.internationalAdvertisingOptInEnabled !== true) {
      return false;
    }
    if (!isPrivacyApproved(policy)) return false;
    return countryIso !== 'IN';
  }

  /**
   * @param {{ privacyDisclosureApproved?: boolean, indiaOnlyAdvertisingEnabled?: boolean, internationalAdvertisingOptInEnabled?: boolean }} policy
   * @param {string|null} countryIso trusted CDN country or null if unknown
   * @param {'granted'|'denied'|null|undefined} intlConsent persisted end-user choice
   * @returns {boolean}
   */
  function computeAdUserDataGranted(policy, countryIso, intlConsent) {
    if (!isPrivacyApproved(policy)) return false;

    if (
      policy.indiaOnlyAdvertisingEnabled === true &&
      isVerifiedIndiaVisitor(countryIso)
    ) {
      return true;
    }

    if (needsInternationalConsentPath(policy, countryIso)) {
      return intlConsent === INTL_CONSENT_GRANTED;
    }

    return false;
  }

  function shouldShowInternationalPrompt(policy, countryIso, intlConsent) {
    if (!needsInternationalConsentPath(policy, countryIso)) return false;
    if (intlConsent === INTL_CONSENT_GRANTED) return false;
    if (intlConsent === INTL_CONSENT_DENIED) return false;
    return true;
  }

  return {
    INTL_CONSENT_GRANTED: INTL_CONSENT_GRANTED,
    INTL_CONSENT_DENIED: INTL_CONSENT_DENIED,
    isPrivacyApproved: isPrivacyApproved,
    isHybridPolicyConfigured: isHybridPolicyConfigured,
    isVerifiedIndiaVisitor: isVerifiedIndiaVisitor,
    needsInternationalConsentPath: needsInternationalConsentPath,
    computeAdUserDataGranted: computeAdUserDataGranted,
    shouldShowInternationalPrompt: shouldShowInternationalPrompt,
  };
});