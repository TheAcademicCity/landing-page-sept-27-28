/**
 * Boarding Readiness Survey — CRM submit (lead fields only), attribution, conversion handoff.
 */
(function (global) {
  var EC_PENDING_KEY = 'tacs_survey_ec_pending';
  var CONV_PENDING_KEY = 'tacs_survey_gads_pending';
  var CRM_OK_KEY = 'tacs_survey_crm_ok';

  function getSurveyApiUrl() {
    if (typeof global.LANDING_SURVEY_API === 'string' && global.LANDING_SURVEY_API) {
      return global.LANDING_SURVEY_API;
    }
    var host = (location.hostname || '').toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1') {
      var port = global.LANDING_API_PORT || '3010';
      return 'http://localhost:' + port + '/api/survey';
    }
    return location.origin.replace(/\/$/, '') + '/api/survey';
  }

  function uuidV4() {
    if (global.crypto && global.crypto.randomUUID) {
      return global.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getUtmPayload() {
    try {
      if (global.TacsUtmAttribution && global.TacsUtmAttribution.parse) {
        return global.TacsUtmAttribution.parse(new URLSearchParams(location.search));
      }
    } catch (e) {
      /* ignore */
    }
    return { utm_source: 'Direct-GAds', utm_medium: 'unknown', utm_campaign: 'unknown' };
  }

  function getOaiAttribution() {
    if (global.TacsOaiAttribution && global.TacsOaiAttribution.getForEnquiry) {
      return global.TacsOaiAttribution.getForEnquiry();
    }
    return { oppref: '', obref: '' };
  }

  function storeConversionPending(eventId) {
    try {
      if (!eventId) return;
      global.sessionStorage.setItem(
        'tacs_oai_lead_pending',
        JSON.stringify({ eventId: eventId, at: Date.now() }),
      );
      global.sessionStorage.setItem(
        CONV_PENDING_KEY,
        JSON.stringify({ eventId: eventId, at: Date.now() }),
      );
    } catch (e) {
      /* ignore */
    }
  }

  function storeEnhancedConversionPending(crmPayload, eventId) {
    try {
      global.sessionStorage.setItem(
        EC_PENDING_KEY,
        JSON.stringify({
          eventId: eventId,
          at: Date.now(),
          studentFirstName: crmPayload.parent_first_name,
          studentLastName: crmPayload.parent_last_name,
          phone: crmPayload.mobile_national,
          class: crmPayload.class_looking_for,
          preferredCampus: 'Bangalore',
        }),
      );
    } catch (e) {
      /* ignore */
    }
  }

  function clearConversionPending() {
    try {
      global.sessionStorage.removeItem('tacs_oai_lead_pending');
      global.sessionStorage.removeItem(CONV_PENDING_KEY);
      global.sessionStorage.removeItem(EC_PENDING_KEY);
      global.sessionStorage.removeItem(CRM_OK_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  function markCrmSuccess() {
    try {
      global.sessionStorage.setItem(CRM_OK_KEY, JSON.stringify({ at: Date.now() }));
    } catch (e) {
      /* ignore */
    }
  }

  /**
   * @param {object} crmPayload — lead capture only (no survey answers)
   * @param {object} reportView — thank-you report (sessionStorage only)
   */
  function submitSurveyLead(crmPayload, reportView) {
    var apiUrl = getSurveyApiUrl();
    var idempotencyKey = uuidV4();
    var utm = getUtmPayload();
    var oai = getOaiAttribution();
    var body = Object.assign({}, crmPayload, utm, {
      idempotency_key: idempotencyKey,
      oppref: oai.oppref,
      obref: oai.obref,
    });

    clearConversionPending();

    return fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
      .then(function (res) {
        return res.json().then(function (result) {
          return { httpOk: res.ok, result: result };
        });
      })
      .then(function (wrapped) {
        var result = wrapped.result || {};
        if (!wrapped.httpOk || !result.success) {
          clearConversionPending();
          var msg = result.message || 'We could not save your details. Please try again.';
          var err = new Error(msg);
          err.crm_outcome = result.crm_outcome;
          throw err;
        }

        markCrmSuccess();
        try {
          global.sessionStorage.setItem('tacs_brc', JSON.stringify(reportView));
        } catch (storageErr) {
          /* report personalization best-effort */
        }

        if (result.conversion_eligible && result.conversion_event_id) {
          storeConversionPending(result.conversion_event_id);
          storeEnhancedConversionPending(crmPayload, result.conversion_event_id);
        }

        return result;
      });
  }

  global.TacsBoardingSurvey = {
    getSurveyApiUrl: getSurveyApiUrl,
    submitSurveyLead: submitSurveyLead,
    clearConversionPending: clearConversionPending,
  };
})(window);