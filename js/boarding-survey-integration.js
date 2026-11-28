/**
 * Boarding Readiness Survey — ungated report handoff (sessionStorage only, no CRM).
 */
(function (global) {
  var REPORT_KEY = 'tacs_brc';
  var LEGACY_KEYS = [
    'tacs_oai_lead_pending',
    'tacs_survey_gads_pending',
    'tacs_survey_ec_pending',
    'tacs_survey_crm_ok',
    'tacs_survey_lead_success_fired',
  ];

  function clearLegacyLeadConversionKeys() {
    LEGACY_KEYS.forEach(function (key) {
      try {
        global.sessionStorage.removeItem(key);
      } catch (e) {
        /* ignore */
      }
    });
  }

  /**
   * @param {object} reportView — thank-you report payload (no PII)
   * @param {string} [thankYouPath]
   */
  function navigateToReport(reportView, thankYouPath) {
    clearLegacyLeadConversionKeys();
    try {
      global.sessionStorage.setItem(REPORT_KEY, JSON.stringify(reportView));
    } catch (e) {
      return false;
    }
    if (
      global.TacsSurveyAttribution &&
      global.TacsSurveyAttribution.captureFromLocation
    ) {
      global.TacsSurveyAttribution.captureFromLocation();
    }
    var dest = thankYouPath || 'report.html';
    var attributionQuery =
      global.TacsSurveyAttribution &&
      global.TacsSurveyAttribution.attributionQueryString
        ? global.TacsSurveyAttribution.attributionQueryString()
        : global.location.search || '';
    if (attributionQuery) {
      dest +=
        (dest.indexOf('?') >= 0 ? '&' : '') +
        String(attributionQuery).replace(/^\?/, '');
    }
    global.location.href = dest;
    return true;
  }

  global.TacsBoardingSurvey = {
    navigateToReport: navigateToReport,
    clearLegacyLeadConversionKeys: clearLegacyLeadConversionKeys,
  };

  clearLegacyLeadConversionKeys();
})(window);