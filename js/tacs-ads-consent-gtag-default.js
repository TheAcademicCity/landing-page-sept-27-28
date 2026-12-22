/**
 * Consent Mode default — ad_user_data only (before GTM / Ads tags).
 * Bridge updates to granted when hybrid eligibility allows.
 */
(function (global) {
  if (typeof global.gtag !== 'function') return;
  global.gtag('consent', 'default', {
    ad_user_data: 'denied',
  });
})(window);