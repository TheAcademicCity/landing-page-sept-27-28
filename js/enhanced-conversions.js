/**
 * Google Tag Manager dataLayer events (mirrors school-story-makers enhancedConversions.js).
 *
 * Google Ads Enhanced Conversions (hashed): see js/tacs-ads-ec.js — thank-you dataLayer only.
 *
 * RAW PII in this file (unchanged for GA4 / legacy GTM dependencies):
 * - form_submission: email, phone (digits), student_name, parent_name
 * GTM tags keyed on form_submission or enhanced_conversion legacy events must be
 * migrated to tacs_ads_ec_ready + tacs_ads_ec.* on thank-you (TACS-ADS-EC-GTM.md).
 */
(function (global) {
  function pushDataLayer(payload) {
    global.dataLayer = global.dataLayer || [];
    global.dataLayer.push(payload);
  }

  /** Google Ads EC: hashed identifiers on thank-you via js/tacs-ads-ec.js (no raw push here). */
  function sendEnhancedConversion() {
    /* intentionally empty — preserves LandingAnalytics API for callers */
  }

  function sendFormSubmission(formData) {
    try {
      var firstName =
        formData.studentFirstName || formData.firstName || formData.parentName || '';
      var lastName = formData.studentLastName || formData.lastName || '';
      var phone = formData.phone || formData.phoneValue || '';
      var email = formData.email || '';

      pushDataLayer({
        event: 'form_submission',
        form_type: formData.formType || 'general_inquiry',
        student_name: (firstName + ' ' + lastName).trim(),
        parent_name: formData.parentGuardianName || formData.parentName || '',
        phone: phone ? String(phone).replace(/\D/g, '') : '',
        email: email,
        class: formData.class || formData.classLookingFor || '',
        preferred_campus: formData.preferredCampus || '',
        questions: formData.questions || '',
        selected_reasons: formData.selectedReasons || [],
        child_age: formData.childAge || '',
        visit_date: formData.visitDate || '',
      });
    } catch (error) {
      console.error('Form submission tracking error:', error);
    }
  }

  function sendPageView(pageName) {
    try {
      pushDataLayer({
        event: 'page_view',
        page_name: pageName,
        page_location: global.location.href,
        page_title: document.title,
      });
    } catch (error) {
      console.error('Page view tracking error:', error);
    }
  }

  function sendEvent(eventName, eventData) {
    try {
      var payload = { event: eventName };
      if (eventData && typeof eventData === 'object') {
        Object.keys(eventData).forEach(function (key) {
          payload[key] = eventData[key];
        });
      }
      pushDataLayer(payload);
    } catch (error) {
      console.error('Event tracking error:', error);
    }
  }

  global.LandingAnalytics = {
    sendEnhancedConversion: sendEnhancedConversion,
    sendFormSubmission: function (formData) {
      sendFormSubmission(formData);
      return Promise.resolve();
    },
    sendPageView: sendPageView,
    sendEvent: sendEvent,
  };
})(window);
