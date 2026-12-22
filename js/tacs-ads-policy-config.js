/**
 * Hybrid advertising measurement policy — production (approved privacy notice).
 * India: organizational eligibility when trusted country is IN.
 * International / unknown: affirmative popup opt-in when international flag is on.
 */
(function (global) {
  global.TacsAdsPolicy = {
    /** Published privacy notice approved by The Academic City Foundation. */
    privacyDisclosureApproved: true,
    /** India visitors (trusted country IN): no extra opt-in for hashed ad user data. */
    indiaOnlyAdvertisingEnabled: true,
    /** Non-IN and unknown country: require popup Accept for hashed ad user data. */
    internationalAdvertisingOptInEnabled: true,
  };
})(window);