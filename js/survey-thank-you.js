/**
 * Survey thank-you: survey_lead_success (GTM), enhanced conversion, gated page_view.
 * OpenAI lead_created remains in thank-you-page.js (tacs_oai_lead_pending).
 */
(function () {
  var crmKey = 'tacs_survey_crm_ok';
  var convPendingKey = 'tacs_survey_gads_pending';
  var ecPendingKey = 'tacs_survey_ec_pending';
  var surveyLeadFiredKey = 'tacs_survey_lead_success_fired';
  var ttlMs = 30000;

  function readJson(key) {
    try {
      var raw = sessionStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function remove(key) {
    try {
      sessionStorage.removeItem(key);
    } catch (e) {
      /* ignore */
    }
  }

  var crmOk = readJson(crmKey);
  if (!crmOk || !crmOk.at || Date.now() - crmOk.at > ttlMs) {
    remove(crmKey);
    return;
  }
  remove(crmKey);

  var convPending = readJson(convPendingKey);
  if (!convPending || !convPending.eventId || Date.now() - convPending.at > ttlMs) {
    remove(convPendingKey);
    remove(ecPendingKey);
    return;
  }

  var eventId = convPending.eventId;

  try {
    if (sessionStorage.getItem(surveyLeadFiredKey) === eventId) {
      remove(convPendingKey);
      remove(ecPendingKey);
      return;
    }
  } catch (e2) {
    return;
  }

  var ecData = readJson(ecPendingKey);
  if (ecData && ecData.eventId === eventId && window.LandingAnalytics) {
    if (window.LandingAnalytics.sendFormSubmission) {
      window.LandingAnalytics.sendFormSubmission({
        studentFirstName: ecData.studentFirstName || '',
        studentLastName: ecData.studentLastName || '',
        phone: ecData.phone || '',
        class: ecData.class || '',
        formType: 'boarding_readiness_survey',
        preferredCampus: ecData.preferredCampus || 'Bangalore',
      });
    }
  }

  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'survey_lead_success',
      form_type: 'boarding_readiness_survey',
      tacs_conversion_event_id: eventId,
    });
  } catch (dlErr) {
    /* ignore */
  }

  if (window.LandingAnalytics && window.LandingAnalytics.sendPageView) {
    window.LandingAnalytics.sendPageView('survey_thank_you');
  }

  try {
    sessionStorage.setItem(surveyLeadFiredKey, eventId);
    sessionStorage.removeItem(convPendingKey);
    sessionStorage.removeItem(ecPendingKey);
  } catch (e3) {
    /* ignore */
  }
})();