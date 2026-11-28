/**
 * Boarding Readiness Survey — report page cleanup + enquiry thank-you conversion gating.
 */
(function () {
  var path = location.pathname || '';
  var isSurveyReport = /\/best-boarding-school-survey\/report\.html$/i.test(path);
  var isSurveyEnquiryThankYou =
    /\/best-boarding-school-survey\/thank-you\.html$/i.test(path);

  if (
    isSurveyReport &&
    window.TacsBoardingSurvey &&
    window.TacsBoardingSurvey.clearLegacyLeadConversionKeys
  ) {
    window.TacsBoardingSurvey.clearLegacyLeadConversionKeys();
  }

  if (!isSurveyEnquiryThankYou) return;

  var OK_KEY = 'tacs_survey_enquiry_ok';
  var EC_PENDING_KEY = 'tacs_survey_ec_pending';
  var FIRED_KEY = 'tacs_survey_enquiry_success_fired';
  var OK_TTL_MS = 30 * 60 * 1000;

  function readEnquiryOk() {
    try {
      var raw = sessionStorage.getItem(OK_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.at) return null;
      if (Date.now() - data.at > OK_TTL_MS) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function readEcPending() {
    try {
      var raw = sessionStorage.getItem(EC_PENDING_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.at) return null;
      if (Date.now() - data.at > OK_TTL_MS) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function clearEcPending() {
    try {
      sessionStorage.removeItem(EC_PENDING_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  var enquiryOk = readEnquiryOk();
  var confirmed = document.getElementById('surveyEnquiryConfirmed');
  var direct = document.getElementById('surveyEnquiryDirect');

  if (!enquiryOk) {
    if (confirmed) confirmed.hidden = true;
    if (direct) direct.hidden = false;
    return;
  }

  if (direct) direct.hidden = true;
  if (confirmed) confirmed.hidden = false;

  if (!enquiryOk.conversion_eligible) return;

  try {
    var dedupeKey = enquiryOk.eventId || String(enquiryOk.at);
    if (sessionStorage.getItem(FIRED_KEY) === dedupeKey) return;
    sessionStorage.setItem(FIRED_KEY, dedupeKey);

    var ecPending = readEcPending();
    if (
      ecPending &&
      window.LandingAnalytics &&
      window.LandingAnalytics.sendEnhancedConversion
    ) {
      window.LandingAnalytics.sendEnhancedConversion(ecPending.email, ecPending.phone);
    }
    clearEcPending();

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'tacs_survey_enquiry_success',
      tacs_conversion_event_id: enquiryOk.eventId || '',
      tacs_crm_outcome: enquiryOk.crm_outcome || '',
    });
  } catch (pushErr) {
    /* ignore */
  }
})();