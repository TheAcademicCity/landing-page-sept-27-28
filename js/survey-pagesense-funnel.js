/**
 * Boarding Readiness Survey — PageSense / GTM funnel signals (no PII).
 * PageSense JS loads via GTM-579PCB3X (Zoho - PageSense_Snippet). Do not add pagesenseCode in HTML.
 */
(function (global) {
  var SESSION_PREFIX = 'tacs_survey_ps_funnel_';

  function pushFunnel(step, options) {
    var opts = options || {};
    if (!step) return;
    if (opts.oncePerSession) {
      var key = SESSION_PREFIX + step;
      try {
        if (global.sessionStorage.getItem(key) === '1') return;
        global.sessionStorage.setItem(key, '1');
      } catch (e) {
        /* continue without dedupe */
      }
    }
    try {
      global.dataLayer = global.dataLayer || [];
      global.dataLayer.push({
        event: 'tacs_survey_funnel',
        tacs_survey_funnel_step: String(step),
        tacs_pagesense_surface: 'boarding_readiness_survey',
      });
    } catch (e2) {
      /* ignore */
    }
  }

  global.TacsSurveyPageSenseFunnel = {
    pushFunnel: pushFunnel,
    step: {
      START: 'survey_start',
      COMPLETED: 'survey_completed',
      REPORT_HANDOFF: 'survey_report_handoff',
      REPORT_VIEWED: 'survey_report_viewed',
    },
  };
})(window);