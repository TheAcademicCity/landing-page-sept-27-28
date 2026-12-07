(function () {
  var logic = window.TacsExitIntentEnquiryLogic;
  if (!logic) return;

  var STORAGE_SHOWN = 'tacs_exit_intent_shown';
  var STORAGE_SUBMITTED = 'tacs_landing_enquiry_submitted';
  var GRACE_MS = 4000;

  if (logic.isPathExcluded(location.pathname)) return;
  if (!document.getElementById('enquiryModal')) return;

  function storageGet(key) {
    try {
      return sessionStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function storageSet(key, val) {
    try {
      sessionStorage.setItem(key, val);
    } catch (e) {
      /* ignore */
    }
  }

  function isUserInteractingWithEnquiryForm() {
    var el = document.activeElement;
    if (!el || !el.closest) return false;
    return !!el.closest('#enquire-now-form, #enquiry-form, #enquiryModal');
  }

  function isSuppressed() {
    if (storageGet(STORAGE_SHOWN) === '1') return true;
    if (storageGet(STORAGE_SUBMITTED) === '1') return true;
    var api = window.TacsEnquiryModal;
    if (api && api.isOpen && api.isOpen()) return true;
    if (isUserInteractingWithEnquiryForm()) return true;
    return false;
  }

  function openExitIntentModal() {
    if (isSuppressed()) return false;
    var api = window.TacsEnquiryModal;
    if (!api || typeof api.open !== 'function') return false;
    storageSet(STORAGE_SHOWN, '1');
    api.open('general', {});
    return true;
  }

  var armed = false;
  setTimeout(function () {
    armed = true;
  }, GRACE_MS);

  var touchPrimary = logic.isTouchPrimaryDevice(function (q) {
    return window.matchMedia(q);
  });

  if (!touchPrimary) {
    document.documentElement.addEventListener(
      'mouseout',
      function (event) {
        if (!armed) return;
        if (isSuppressed()) return;
        if (!logic.isDesktopExitIntentMouseEvent(event)) return;
        openExitIntentModal();
      },
      true,
    );
  } else {
    var scrollState = {
      pageStart: Date.now(),
      peakScrollY: 0,
      lastScrollY: window.scrollY || 0,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 0,
      suppressed: false,
      currentScrollY: window.scrollY || 0,
    };
    var scrollTicking = false;
    var mobileDisabled = false;

    function scrollMaxPx() {
      var docEl = document.documentElement;
      var body = document.body;
      var docH = docEl ? docEl.scrollHeight : 0;
      var bodyH = body ? body.scrollHeight : 0;
      var viewH = window.innerHeight || 0;
      return Math.max(docH, bodyH) - viewH > 0
        ? Math.max(docH, bodyH) - viewH
        : 1;
    }

    function onScrollFrame() {
      scrollTicking = false;
      if (!armed || mobileDisabled) return;
      if (isSuppressed()) {
        scrollState.suppressed = true;
        return;
      }

      var docEl = document.documentElement;
      scrollState.currentScrollY =
        window.scrollY ||
        window.pageYOffset ||
        (docEl && docEl.scrollTop) ||
        0;
      scrollState.scrollMax = scrollMaxPx();

      var result = logic.evaluateMobileScrollExit(scrollState, Date.now());
      scrollState = result.state;
      if (result.trigger && openExitIntentModal()) {
        mobileDisabled = true;
        window.removeEventListener('scroll', onScrollThrottled);
      }
    }

    function onScrollThrottled() {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(onScrollFrame);
    }

    window.addEventListener('scroll', onScrollThrottled, { passive: true });
  }
})();
