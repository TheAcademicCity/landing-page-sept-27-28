(function () {
  'use strict';

  var SURVEY_PATH = '/best-boarding-school-survey/';
  var DEBOUNCE_MS = 800;
  var SESSION_KEY = 'tacs_partial_lead_phones';
  var DISCLOSURE_VERSION = '20261208';
  var CONSENT_BASIS = 'submit_fineprint_contact';

  function isExcludedPage() {
    var path = window.location.pathname || '';
    if (path.indexOf(SURVEY_PATH) === 0) return true;
    if (/\/thank-you\.html$/i.test(path)) return true;
    return false;
  }

  function getPartialApiUrl() {
    if (
      typeof window.LANDING_PARTIAL_ENQUIRY_API === 'string' &&
      window.LANDING_PARTIAL_ENQUIRY_API
    ) {
      return window.LANDING_PARTIAL_ENQUIRY_API;
    }
    var host = (location.hostname || '').toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1') {
      var port = window.LANDING_API_PORT || '3010';
      return 'http://localhost:' + port + '/api/enquiry-partial';
    }
    return location.origin.replace(/\/$/, '') + '/api/enquiry-partial';
  }

  var PARTIAL_API = getPartialApiUrl();

  function getUtmParams() {
    if (window.TacsUtmAttribution && window.TacsUtmAttribution.parse) {
      return window.TacsUtmAttribution.parse(
        new URLSearchParams(window.location.search),
      );
    }
    return {};
  }

  function readSentPhones() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function markPhoneSent(phoneE164, leadId) {
    var map = readSentPhones();
    map[phoneE164] = { at: Date.now(), leadId: leadId || null };
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(map));
    } catch (e) {
      /* ignore quota */
    }
  }

  function hasPhoneBeenSent(phoneE164) {
    return Object.prototype.hasOwnProperty.call(readSentPhones(), phoneE164);
  }

  /** Partial capture requires visible submit fineprint with matching version id. */
  function hasStartedFullEnquiryNames(form) {
    var first = form.fname && form.fname.value ? String(form.fname.value).trim() : '';
    var last = form.lname && form.lname.value ? String(form.lname.value).trim() : '';
    return !!(first || last);
  }

  function hasPartialDisclosure(form) {
    var el = form.querySelector(
      '.enquiry-form-fineprint[data-partial-disclosure-version="' +
        DISCLOSURE_VERSION +
        '"]',
    );
    return !!el;
  }

  function buildPartialPayload(form) {
    var utm = getUtmParams();
    var phoneE164 =
      window.TacsEnquiryForm && window.TacsEnquiryForm.formatMobileForCrm
        ? window.TacsEnquiryForm.formatMobileForCrm(form)
        : '';
    var dial =
      window.TacsEnquiryForm && window.TacsEnquiryForm.getDialCode
        ? window.TacsEnquiryForm.getDialCode(form)
        : '+91';
    return {
      mobile: phoneE164,
      country_code: dial,
      campus: (form.campus && form.campus.value) || 'Bangalore',
      consent_basis: CONSENT_BASIS,
      disclosure_version: DISCLOSURE_VERSION,
      page_url: window.location.href,
      utm_source: utm.utm_source,
      utm_medium: utm.utm_medium,
      utm_campaign: utm.utm_campaign,
      adgroup: utm.adgroup,
      utm_term: utm.utm_term,
      utm_content: utm.utm_content,
      utm_device: utm.utm_device,
      A: utm.A,
      G: utm.G,
      HI: utm.HI,
    };
  }

  function bindPartialCapture(form) {
    if (!form || !window.TacsEnquiryForm) return;
    if (!hasPartialDisclosure(form)) return;

    var debounceTimer = null;
    var inFlight = false;
    var lastAttemptKey = '';
    var mobileFieldEngaged = false;

    function clearDebounce() {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
    }

    function scheduleAttempt() {
      clearDebounce();
      debounceTimer = setTimeout(tryPartialCapture, DEBOUNCE_MS);
    }

    function tryPartialCapture() {
      debounceTimer = null;
      if (window.__tacs_full_enquiry_in_flight) return;
      if (!mobileFieldEngaged) return;
      if (hasStartedFullEnquiryNames(form)) return;
      if (window.TacsEnquiryForm.validateMobileOnly(form)) return;

      var phoneE164 = window.TacsEnquiryForm.formatMobileForCrm(form);
      if (!phoneE164 || hasPhoneBeenSent(phoneE164)) return;

      var attemptKey = phoneE164 + '|' + CONSENT_BASIS;
      if (inFlight && lastAttemptKey === attemptKey) return;

      inFlight = true;
      lastAttemptKey = attemptKey;

      fetch(PARTIAL_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPartialPayload(form)),
      })
        .then(function (res) {
          return res.json().then(function (body) {
            return { ok: res.ok, status: res.status, body: body };
          });
        })
        .then(function (result) {
          if (
            result.ok &&
            result.body &&
            result.body.success === true &&
            result.body.partial === true
          ) {
            markPhoneSent(phoneE164, result.body.leadId);
          }
        })
        .catch(function () {
          /* no UI — visitor can still submit full form */
        })
        .finally(function () {
          inFlight = false;
        });
    }

    var mobile = form.elements.namedItem('mobile');
    if (mobile) {
      mobile.addEventListener('focus', function () {
        mobileFieldEngaged = true;
      });
      mobile.addEventListener('input', scheduleAttempt);
      mobile.addEventListener('change', scheduleAttempt);
      mobile.addEventListener('blur', scheduleAttempt);
    }
    var country = form.elements.namedItem('country_code');
    if (country) {
      country.addEventListener('change', scheduleAttempt);
    }
  }

  if (isExcludedPage()) return;

  document.querySelectorAll('#enquire-now-form, #enquiry-form').forEach(bindPartialCapture);
})();