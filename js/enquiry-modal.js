(function () {
  /**
   * Enquiry API — must match the host where server/server.js is proxied (or served).
   * Production landing: https://admission-enquiry.theacademiccity.com/... → same-origin /api/enquiry
   * Local static preview: http://localhost:8765 → Node on port 3010
   */
  function getEnquiryApiUrl() {
    if (typeof window.LANDING_ENQUIRY_API === 'string' && window.LANDING_ENQUIRY_API) {
      return window.LANDING_ENQUIRY_API;
    }
    var host = (location.hostname || '').toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1') {
      var port = window.LANDING_API_PORT || '3010';
      return 'http://localhost:' + port + '/api/enquiry';
    }
    return location.origin.replace(/\/$/, '') + '/api/enquiry';
  }

  var ENQUIRY_API = getEnquiryApiUrl();

  var enquiryModal = document.getElementById('enquiryModal');
  var enquiryForm = document.getElementById('enquire-now-form');
  var enquirySubtitle = document.getElementById('enquiryModalSubtitle');
  var enquirySubmit = document.getElementById('enquirySubmitBtn');
  var enquiryError = document.getElementById('enquiryFormError');
  var brochureNote = document.getElementById('enquiryBrochureNote');

  var currentIntent = 'general';
  var previousOverflow = '';
  var enquirySuccessPanel = document.getElementById('enquirySuccessPanel');
  var enquirySuccessMessage = document.getElementById('enquirySuccessMessage');
  var enquiryModalTitle = document.getElementById('enquiryModalTitle');
  var enquiryModalLabel = document.querySelector('.enquiry-modal-label');
  var SURVEY_VARIANT_PATH = '/best-boarding-school-survey/';
  function isSurveyReportPage() {
    return /\/best-boarding-school-survey\/report\.html$/i.test(
      window.location.pathname || '',
    );
  }

  function getSurveyAttributionSearchParams() {
    if (
      isSurveyReportPage() &&
      window.TacsSurveyAttribution &&
      window.TacsSurveyAttribution.getSearchParams
    ) {
      return window.TacsSurveyAttribution.getSearchParams();
    }
    if (!isSurveyReportPage()) {
      return new URLSearchParams(window.location.search);
    }
    try {
      var stored = sessionStorage.getItem('tacs_survey_entry_search');
      if (stored) {
        return new URLSearchParams(String(stored).replace(/^\?/, ''));
      }
    } catch (e) {
      /* ignore */
    }
    return new URLSearchParams();
  }

  function getSurveyVariantPageUrl() {
    var url = new URL(SURVEY_VARIANT_PATH, window.location.origin);
    getSurveyAttributionSearchParams().forEach(function (value, key) {
      url.searchParams.set(key, value);
    });
    return url.href;
  }

  function resetEnquiryModalView() {
    if (enquiryForm) enquiryForm.hidden = false;
    if (enquirySuccessPanel) enquirySuccessPanel.hidden = true;
    if (enquirySubtitle) enquirySubtitle.hidden = false;
    if (enquiryModalLabel) enquiryModalLabel.hidden = false;
    if (enquiryModalTitle) {
      enquiryModalTitle.hidden = false;
      if (enquiryModalTitle.getAttribute('data-default-title')) {
        enquiryModalTitle.textContent =
          enquiryModalTitle.getAttribute('data-default-title');
      }
    }
  }

  function showInlineEnquirySuccess(message) {
    if (!enquiryForm || !enquirySuccessPanel) return false;
    enquiryForm.hidden = true;
    enquirySuccessPanel.hidden = false;
    if (enquirySubtitle) enquirySubtitle.hidden = true;
    if (enquirySuccessMessage) {
      enquirySuccessMessage.textContent =
        message || 'Thank you. Our admissions team will be in touch soon.';
    }
    var closeBtn = document.getElementById('enquirySuccessCloseBtn');
    if (closeBtn) setTimeout(function () { closeBtn.focus(); }, 50);
    return true;
  }

  function setIntent(intent) {
    currentIntent = intent === 'brochure' ? 'brochure' : 'general';
    if (!enquiryForm) return;

    enquiryForm.classList.toggle('is-brochure', currentIntent === 'brochure');

    if (enquirySubtitle) {
      enquirySubtitle.textContent =
        currentIntent === 'brochure'
          ? 'Complete the form below and your brochure download will begin automatically.'
          : 'Share your details and our admissions team will reach out with guidance on grades, campus visits and boarding.';
    }

    if (enquirySubmit) {
      enquirySubmit.textContent =
        currentIntent === 'brochure' ? 'Submit & Download Brochure' : 'Submit Enquiry';
    }
  }

  function openEnquiryModal(intent, options) {
    if (!enquiryModal) return;
    options = options || {};
    resetEnquiryModalView();
    setIntent(intent || 'general');
    if (enquiryModalTitle && !enquiryModalTitle.getAttribute('data-default-title')) {
      enquiryModalTitle.setAttribute('data-default-title', enquiryModalTitle.textContent);
    }
    if (options.title && enquiryModalTitle) {
      enquiryModalTitle.textContent = options.title;
    }
    if (options.subtitle && enquirySubtitle) {
      enquirySubtitle.textContent = options.subtitle;
    }
    enquiryModal.classList.add('is-open');
    enquiryModal.setAttribute('aria-hidden', 'false');
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (enquiryError) enquiryError.textContent = '';
    var firstField = enquiryForm && enquiryForm.querySelector('input, select');
    if (firstField) setTimeout(function () { firstField.focus(); }, 50);
  }

  function closeEnquiryModal() {
    if (!enquiryModal) return;
    enquiryModal.classList.remove('is-open');
    enquiryModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = previousOverflow || '';
    if (window.location.hash.indexOf('enquiry') !== -1) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    resetEnquiryModalView();
  }

  function getThankYouPageUrl(intent) {
    var url = new URL('thank-you.html', window.location.href);
    if (intent === 'brochure') {
      url.searchParams.set('brochure', '1');
    }
    if (isSurveyReportPage()) {
      getSurveyAttributionSearchParams().forEach(function (value, key) {
        if (!url.searchParams.has(key)) url.searchParams.set(key, value);
      });
    }
    return url.pathname + url.search;
  }

  function clearSurveyAdsEcPending() {
    if (window.TacsAdsEc && window.TacsAdsEc.clearPendingStorage) {
      window.TacsAdsEc.clearPendingStorage();
    }
  }

  function markSurveyEnquirySuccess(result) {
    try {
      sessionStorage.setItem(
        'tacs_survey_enquiry_ok',
        JSON.stringify({
          at: Date.now(),
          conversion_eligible: result.conversion_eligible === true,
          eventId: result.conversion_event_id || '',
          crm_outcome: result.crm_outcome || '',
        }),
      );
    } catch (e) {
      /* storage unavailable — thank-you page will show direct-access state */
    }
  }

  function goToThankYouPage(intent) {
    closeEnquiryModal();
    window.location.assign(getThankYouPageUrl(intent));
  }

  function parseIntentFromHref(href) {
    if (!href) return 'general';
    try {
      var url = new URL(href, window.location.origin);
      return url.searchParams.get('intent') === 'brochure' ? 'brochure' : 'general';
    } catch (e) {
      return href.indexOf('intent=brochure') !== -1 ? 'brochure' : 'general';
    }
  }

  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-enquiry-open], a[href="#enquiry"], a[href^="#enquiry?"]');
    if (!trigger) return;

    event.preventDefault();
    var intent = trigger.getAttribute('data-enquiry-intent') || parseIntentFromHref(trigger.getAttribute('href'));
    openEnquiryModal(intent, {
      title: trigger.getAttribute('data-enquiry-title') || '',
      subtitle: trigger.getAttribute('data-enquiry-subtitle') || '',
    });
  });

  document.querySelectorAll('[data-enquiry-close]').forEach(function (el) {
    el.addEventListener('click', function () {
      closeEnquiryModal();
    });
  });

  if (enquiryModal) {
    enquiryModal.addEventListener('click', function (event) {
      if (event.target === enquiryModal || event.target.classList.contains('enquiry-modal-backdrop')) {
        closeEnquiryModal();
      }
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (enquiryModal && enquiryModal.classList.contains('is-open')) closeEnquiryModal();
  });

  if (window.location.hash.replace('#', '').split('?')[0] === 'enquiry') {
    var params = new URLSearchParams(window.location.hash.split('?')[1] || '');
    openEnquiryModal(params.get('intent') === 'brochure' ? 'brochure' : 'general');
  }

  var enquiryPageForm = document.getElementById('enquiry-form');
  var enquiryPageSubmit = document.getElementById('enquiryPageSubmitBtn');
  var enquiryPageError = document.getElementById('enquiryPageFormError');

  function getUtmParams() {
    var searchParams = isSurveyReportPage()
      ? getSurveyAttributionSearchParams()
      : new URLSearchParams(window.location.search);
    if (window.TacsUtmAttribution && window.TacsUtmAttribution.parse) {
      return window.TacsUtmAttribution.parse(searchParams);
    }
    return {
      utm_source: 'Direct-GAds',
      utm_medium: 'unknown',
      utm_campaign: 'unknown',
      adgroup: '',
      utm_term: 'none',
      utm_content: 'none',
      utm_device: '',
      A: '',
      G: '',
      HI: '',
    };
  }

  function getDialCode(form) {
    var el = form.elements.namedItem('country_code');
    var dial = el && el.value ? String(el.value).trim() : '+91';
    if (dial.indexOf('+') !== 0) {
      dial = '+' + dial.replace(/\D/g, '');
    }
    return dial;
  }

  function getNationalPhoneDigits(form) {
    return String(form.mobile.value || '').replace(/\D/g, '');
  }

  var INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

  function normalizeIndianNationalDigits(digits) {
    var d = String(digits || '').replace(/\D/g, '');
    if (d.length === 10) return d;
    if (d.length === 12 && d.indexOf('91') === 0) return d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') return d.slice(1);
    return d;
  }

  function indiaMobileValidationError(form) {
    var national = normalizeIndianNationalDigits(getNationalPhoneDigits(form));
    if (!national) {
      return 'Please enter your mobile number.';
    }
    if (!INDIAN_MOBILE_RE.test(national)) {
      return 'Please enter a valid 10-digit Indian mobile number.';
    }
    return '';
  }

  function sanitizeMobileInputEl(input) {
    if (!input) return;
    var digits = String(input.value || '').replace(/\D/g, '');
    var form = input.form;
    if (form && form.elements.namedItem('country_code')) {
      var dial = getDialCode(form);
      if (dial === '+91' && digits.length > 10) {
        var normalized = normalizeIndianNationalDigits(digits);
        digits =
          normalized.length === 10 && INDIAN_MOBILE_RE.test(normalized)
            ? normalized
            : digits.slice(0, 10);
      } else if (digits.length > 14) {
        digits = digits.slice(0, 14);
      }
    } else if (digits.length > 14) {
      digits = digits.slice(0, 14);
    }
    if (input.value !== digits) {
      input.value = digits;
    }
  }

  function bindMobileNumericInputs() {
    var forms = document.querySelectorAll('#enquire-now-form, #enquiry-form');
    forms.forEach(function (form) {
      var mobile = form.elements.namedItem('mobile');
      if (!mobile || mobile.type === 'hidden') return;
      mobile.addEventListener('input', function () {
        sanitizeMobileInputEl(mobile);
      });
      var country = form.elements.namedItem('country_code');
      if (country) {
        country.addEventListener('change', function () {
          sanitizeMobileInputEl(mobile);
        });
      }
    });
  }

  bindMobileNumericInputs();

  function formatMobileForCrm(form) {
    var dial = getDialCode(form);
    var national = getNationalPhoneDigits(form);
    if (dial === '+91') {
      national = normalizeIndianNationalDigits(national);
    }
    return dial + national;
  }

  function validateMobileOnly(form) {
    var dial = getDialCode(form);
    if (dial === '+91') {
      return indiaMobileValidationError(form);
    }
    var national = getNationalPhoneDigits(form);
    if (!national) {
      return 'Please enter your mobile number.';
    }
    if (national.length < 6 || national.length > 14) {
      return 'Please enter a valid mobile number.';
    }
    return '';
  }

  function validateEnquiryForm(form) {
    var fname = form.fname && form.fname.value ? form.fname.value.trim() : '';
    var lname = form.lname && form.lname.value ? form.lname.value.trim() : '';
    var classVal =
      form.selectclass && form.selectclass.value ? form.selectclass.value.trim() : '';

    if (!fname) {
      return 'Please enter the student\'s first name.';
    }
    if (!lname) {
      return 'Please enter the student\'s last name.';
    }
    if (!classVal) {
      return 'Please select a class.';
    }

    var dial = getDialCode(form);
    if (dial === '+91') {
      var indiaErr = indiaMobileValidationError(form);
      if (indiaErr) return indiaErr;
    } else {
      var national = getNationalPhoneDigits(form);
      if (!national) {
        return 'Please enter your mobile number.';
      }
      if (national.length < 6 || national.length > 14) {
        return 'Please enter a valid mobile number.';
      }
    }
    var email = form.email.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address or leave it blank.';
    }
    return '';
  }

  function buildTrackingData(form, intent) {
    return {
      studentFirstName: form.fname.value.trim(),
      studentLastName: form.lname.value.trim(),
      email: form.email.value.trim(),
      phone: formatMobileForCrm(form),
      class: form.selectclass.value,
      preferredCampus: (form.campus && form.campus.value) || 'Bangalore',
      formType: intent === 'brochure' ? 'brochure_download' : 'general_inquiry',
    };
  }

  function buildEnquiryPayload(form, intent) {
    var utm = getUtmParams();
    var oai =
      window.TacsOaiAttribution && window.TacsOaiAttribution.getForEnquiry
        ? window.TacsOaiAttribution.getForEnquiry()
        : { oppref: '', obref: '' };
    var payload = {
      fname: form.fname.value.trim(),
      lname: form.lname.value.trim(),
      mobile: formatMobileForCrm(form),
      country_code: getDialCode(form),
      selectclass: form.selectclass.value,
      campus: (form.campus && form.campus.value) || 'Bangalore',
      email: form.email.value.trim(),
      intent: intent,
      sourcePath: isSurveyReportPage()
        ? SURVEY_VARIANT_PATH
        : window.location.pathname,
      page_url: isSurveyReportPage()
        ? getSurveyVariantPageUrl()
        : window.location.href,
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
    if (oai.oppref) payload.oppref = oai.oppref;
    if (oai.obref) payload.obref = oai.obref;
    return payload;
  }

  function handleEnquirySubmit(form, options) {
    return function (event) {
      event.preventDefault();
      var submitBtn = options.submitBtn;
      var errorEl = options.errorEl;
      var intent = options.getIntent ? options.getIntent() : options.intent || 'general';
      var defaultLabel = options.getDefaultLabel
        ? options.getDefaultLabel()
        : options.defaultLabel || 'Submit Enquiry';

      if (errorEl) errorEl.textContent = '';
      var validationMessage = validateEnquiryForm(form);
      if (validationMessage) {
        if (errorEl) errorEl.textContent = validationMessage;
        return;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';
      }
      window.__tacs_full_enquiry_in_flight = true;

      var surveyReport = isSurveyReportPage();
      if (surveyReport) {
        clearSurveyAdsEcPending();
      }

      /* Landing pages: form_submission (GA4) before CRM. Google Ads EC hashes: after CRM success only (TacsAdsEc). */
      var trackingPromise =
        !surveyReport &&
        window.LandingAnalytics &&
        window.LandingAnalytics.sendFormSubmission
          ? window.LandingAnalytics.sendFormSubmission(buildTrackingData(form, intent))
          : Promise.resolve();

      trackingPromise.then(function () {
        return fetch(ENQUIRY_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildEnquiryPayload(form, intent)),
      });
      })
        .then(function (response) {
          return response.json().then(function (result) {
            return { ok: response.ok, result: result };
          });
        })
        .then(function (payload) {
          if (!payload.ok || !payload.result.success) {
            throw new Error(payload.result.message || 'Something went wrong. Please try again.');
          }

          if (
            isSurveyReportPage() &&
            payload.result.conversion_eligible !== true
          ) {
            clearSurveyAdsEcPending();
          }

          try {
            if (payload.result.conversion_eligible && payload.result.conversion_event_id) {
              sessionStorage.setItem(
                'tacs_oai_lead_pending',
                JSON.stringify({
                  eventId: payload.result.conversion_event_id,
                  at: Date.now(),
                }),
              );
            } else {
              sessionStorage.removeItem('tacs_oai_lead_pending');
            }
          } catch (storageErr) {
            /* sessionStorage unavailable — thank-you page skips OpenAI conversion */
          }

          var thankYouDest = getThankYouPageUrl(intent);
          var storeAdsEcHashes =
            window.TacsAdsEc &&
            window.TacsAdsEc.tryStorePending &&
            (isSurveyReportPage()
              ? payload.result.conversion_eligible === true
              : true);
          var countryPrefetch =
            storeAdsEcHashes &&
            window.TacsAdsConsent &&
            window.TacsAdsConsent.refreshTrustedVisitorCountry
              ? window.TacsAdsConsent.refreshTrustedVisitorCountry()
              : Promise.resolve();

          var adsEcStorePromise = storeAdsEcHashes
            ? countryPrefetch.then(function () {
                return window.TacsAdsEc.tryStorePending({
                  thankYouPath: thankYouDest,
                  phoneE164: formatMobileForCrm(form),
                  email:
                    form.email && form.email.value
                      ? form.email.value.trim()
                      : '',
                });
              })
            : Promise.resolve();

          Promise.race([
            adsEcStorePromise.catch(function () {
              return null;
            }),
            new Promise(function (resolve) {
              setTimeout(resolve, 500);
            }),
          ]).then(function () {
            form.reset();

            if (isSurveyReportPage()) {
              markSurveyEnquirySuccess(payload.result);
              goToThankYouPage(intent);
              return;
            }

            try {
              sessionStorage.setItem('tacs_landing_enquiry_submitted', '1');
            } catch (submitFlagErr) {
              /* exit-intent suppression may be unavailable */
            }

            goToThankYouPage(intent);
          });
        })
        .catch(function (error) {
          if (isSurveyReportPage()) {
            clearSurveyAdsEcPending();
          }
          if (errorEl) {
            errorEl.textContent = error.message || 'Something went wrong. Please try again.';
          }
        })
        .finally(function () {
          window.__tacs_full_enquiry_in_flight = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = options.getDefaultLabel
              ? options.getDefaultLabel()
              : defaultLabel;
          }
        });
    };
  }

  if (enquiryForm) {
    enquiryForm.addEventListener(
      'submit',
      handleEnquirySubmit(enquiryForm, {
        submitBtn: enquirySubmit,
        errorEl: enquiryError,
        getIntent: function () {
          return currentIntent;
        },
        getDefaultLabel: function () {
          return currentIntent === 'brochure' ? 'Submit & Download Brochure' : 'Submit Enquiry';
        },
      }),
    );
  }

  if (enquiryPageForm) {
    enquiryPageForm.addEventListener(
      'submit',
      handleEnquirySubmit(enquiryPageForm, {
        submitBtn: enquiryPageSubmit,
        errorEl: enquiryPageError,
        getIntent: function () {
          return 'general';
        },
        getDefaultLabel: function () {
          return 'Submit Enquiry';
        },
      }),
    );
  }

  window.TacsEnquiryModal = {
    open: function (intent, options) {
      openEnquiryModal(intent || 'general', options || {});
    },
    close: closeEnquiryModal,
    isOpen: function () {
      return !!(enquiryModal && enquiryModal.classList.contains('is-open'));
    },
  };

  window.TacsEnquiryForm = {
    validateMobileOnly: validateMobileOnly,
    formatMobileForCrm: formatMobileForCrm,
    getDialCode: getDialCode,
  };
})();
