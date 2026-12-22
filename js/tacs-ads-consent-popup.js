/**
 * International / unknown-country enhanced conversion preferences UI.
 */
(function (global, doc) {
  'use strict';

  var rootEl = null;
  var manageMode = false;

  function ensureRoot() {
    if (rootEl) return rootEl;
    if (!doc || !doc.body) return null;

    rootEl = doc.createElement('div');
    rootEl.className = 'tacs-ads-consent-popup';
    rootEl.setAttribute('role', 'dialog');
    rootEl.setAttribute('aria-labelledby', 'tacsAdsConsentTitle');
    rootEl.setAttribute('aria-live', 'polite');
    rootEl.hidden = true;
    rootEl.innerHTML =
      '<div class="tacs-ads-consent-popup__head">' +
      '<h2 class="tacs-ads-consent-popup__title" id="tacsAdsConsentTitle">Privacy preferences</h2>' +
      '<button type="button" class="tacs-ads-consent-popup__close" aria-label="Close">&times;</button>' +
      '</div>' +
      '<p class="tacs-ads-consent-popup__hint" hidden></p>' +
      '<p class="tacs-ads-consent-popup__body">' +
      'With your permission, we share your parent or guardian contact details with Google to understand how families discover our school and measure advertising effectiveness.' +
      '<a class="tacs-ads-consent-popup__policy" href="/best-boarding-school-india/privacy-policy.html">Privacy Policy</a>' +
      '</p>' +
      '<div class="tacs-ads-consent-popup__actions">' +
      '<button type="button" class="tacs-ads-consent-popup__btn" data-tacs-consent="decline">Decline</button>' +
      '<button type="button" class="tacs-ads-consent-popup__btn tacs-ads-consent-popup__btn--accept" data-tacs-consent="accept">Accept</button>' +
      '</div>';

    rootEl.querySelector('.tacs-ads-consent-popup__close').addEventListener(
      'click',
      function () {
        closeAsDeclined();
      },
    );
    rootEl.querySelector('[data-tacs-consent="decline"]').addEventListener(
      'click',
      function () {
        setChoice(false);
      },
    );
    rootEl.querySelector('[data-tacs-consent="accept"]').addEventListener(
      'click',
      function () {
        setChoice(true);
      },
    );

    doc.body.appendChild(rootEl);
    return rootEl;
  }

  function hide() {
    manageMode = false;
    if (rootEl) {
      rootEl.hidden = true;
      rootEl.classList.remove('tacs-ads-consent-popup--manage');
      var hint = rootEl.querySelector('.tacs-ads-consent-popup__hint');
      if (hint) hint.hidden = true;
    }
  }

  function setChoice(granted) {
    if (global.TacsAdsConsent && global.TacsAdsConsent.setInternationalConsent) {
      global.TacsAdsConsent.setInternationalConsent(granted);
    }
    hide();
  }

  function closeAsDeclined() {
    if (manageMode) {
      hide();
      return;
    }
    setChoice(false);
  }

  function maybeAutoShow() {
    if (
      !global.TacsAdsConsent ||
      !global.TacsAdsConsent.shouldShowInternationalPrompt ||
      !global.TacsAdsConsent.shouldShowInternationalPrompt()
    ) {
      return;
    }
    manageMode = false;
    var el = ensureRoot();
    if (el) el.hidden = false;
  }

  function openManage() {
    if (!global.TacsAdsConsent || !global.TacsAdsConsent.isHybridPolicyConfigured()) {
      return;
    }
  if (
      global.TacsAdsConsent.isVerifiedIndiaVisitor &&
      global.TacsAdsConsent.isVerifiedIndiaVisitor()
    ) {
      return;
    }
    manageMode = true;
    var el = ensureRoot();
    if (!el) return;
    el.classList.add('tacs-ads-consent-popup--manage');
    var hint = el.querySelector('.tacs-ads-consent-popup__hint');
    var consent = global.TacsAdsConsent.getInternationalConsent
      ? global.TacsAdsConsent.getInternationalConsent()
      : null;
    if (hint) {
      hint.hidden = false;
      hint.textContent =
        consent === 'granted'
          ? 'You allowed sharing hashed parent/guardian contact details for ad measurement. Decline to withdraw.'
          : 'Choose Accept to allow hashed parent/guardian contact details for ad measurement, or Decline to withdraw.';
    }
    el.hidden = false;
  }

  function bindFooterLinks() {
    if (!doc) return;
    doc.querySelectorAll('[data-tacs-privacy-preferences]').forEach(function (node) {
      if (node.getAttribute('data-tacs-prefs-bound') === '1') return;
      node.setAttribute('data-tacs-prefs-bound', '1');
      node.addEventListener('click', function (ev) {
        ev.preventDefault();
        openManage();
      });
    });
  }

  global.TacsAdsConsentPopup = {
    openManage: openManage,
    hide: hide,
  };

  function init() {
    bindFooterLinks();
    if (
      global.TacsAdsConsent &&
      global.TacsAdsConsent.refreshTrustedVisitorCountry
    ) {
      global.TacsAdsConsent.refreshTrustedVisitorCountry().finally(maybeAutoShow);
    } else {
      maybeAutoShow();
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);