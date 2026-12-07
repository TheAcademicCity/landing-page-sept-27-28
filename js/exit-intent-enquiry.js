(function () {
  var logic = window.TacsExitIntentEnquiryLogic;
  var EXIT_DEBUG = /(?:^|[?&])exitdebug=1(?:&|$)/.test(location.search);

  var STORAGE_SHOWN = 'tacs_exit_intent_shown';
  var STORAGE_SUBMITTED = 'tacs_landing_enquiry_submitted';
  var GRACE_MS = 4000;
  var MOBILE_TIMER_MS = 30000;

  var diag = null;
  if (EXIT_DEBUG) {
    diag = {
      scriptsLoaded: { logic: !!logic, enquiryModal: false, exitMain: true },
      initCompleted: false,
      mobileModeSelected: false,
      matchMediaHoverNoneCoarse: false,
      matchMediaAnyPointerCoarse: false,
      maxTouchPoints: 0,
      scrollListenersAttached: false,
      scrollListenerTargets: '',
      windowScrollY: 0,
      documentElementScrollTop: 0,
      bodyScrollTop: 0,
      scrollingElementLabel: '',
      scrollMax: 0,
      peakScrollY: 0,
      peakScrollPercent: 0,
      currentScrollPercent: 0,
      secondsElapsed: 0,
      timerThresholdReached: false,
      scrollThresholdReached: false,
      lastAutoOpenTrigger: '',
      tacsExitIntentShown: null,
      tacsLandingEnquirySubmitted: null,
      enquiryModalOpen: false,
      enquiryModalApiPresent: false,
      lastSuppressReason: '',
      lastEvalReason: '',
      lastEvalTrigger: false,
      scrollEventCount: 0,
      armed: false,
      mobileDisabled: false,
    };
  }

  function patchDiag(partial) {
    if (!diag) return;
    for (var k in partial) {
      if (Object.prototype.hasOwnProperty.call(partial, k)) {
        diag[k] = partial[k];
      }
    }
  }

  function refreshSessionFlags() {
    if (!diag) return;
    patchDiag({
      tacsExitIntentShown: storageGet(STORAGE_SHOWN),
      tacsLandingEnquirySubmitted: storageGet(STORAGE_SUBMITTED),
      enquiryModalApiPresent:
        !!window.TacsEnquiryModal &&
        typeof window.TacsEnquiryModal.open === 'function',
      enquiryModalOpen: !!(
        window.TacsEnquiryModal &&
        window.TacsEnquiryModal.isOpen &&
        window.TacsEnquiryModal.isOpen()
      ),
    });
  }

  if (!logic) {
    if (diag) diag.scriptsLoaded.logic = false;
    return;
  }

  if (logic.isPathExcluded(location.pathname)) return;
  if (!document.getElementById('enquiryModal')) return;

  if (diag) {
    diag.scriptsLoaded.enquiryModal = true;
  }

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

  function getSuppressReason() {
    if (storageGet(STORAGE_SHOWN) === '1') return 'tacs_exit_intent_shown';
    if (storageGet(STORAGE_SUBMITTED) === '1') {
      return 'tacs_landing_enquiry_submitted';
    }
    var api = window.TacsEnquiryModal;
    if (api && api.isOpen && api.isOpen()) return 'enquiry_modal_open';
    if (isUserInteractingWithEnquiryForm()) return 'focus_in_enquiry_form';
    return '';
  }

  function isSuppressed() {
    var reason = getSuppressReason();
    if (diag && reason) {
      diag.lastSuppressReason = reason;
    }
    refreshSessionFlags();
    return reason !== '';
  }

  function openExitIntentModal(triggerReason) {
    if (isSuppressed()) return false;
    var api = window.TacsEnquiryModal;
    if (!api || typeof api.open !== 'function') {
      if (diag) diag.lastSuppressReason = 'modal_api_missing';
      return false;
    }
    storageSet(STORAGE_SHOWN, '1');
    api.open('general', {});
    if (diag && triggerReason) {
      diag.lastAutoOpenTrigger = triggerReason;
    }
    refreshSessionFlags();
    return true;
  }

  var armed = false;
  setTimeout(function () {
    armed = true;
    patchDiag({ armed: true });
  }, GRACE_MS);

  var mm = function (q) {
    return window.matchMedia(q);
  };
  var mobileMode = logic.isMobileScrollExitMode(mm, navigator);

  if (diag) {
    patchDiag({
      mobileModeSelected: mobileMode,
      matchMediaHoverNoneCoarse: mm('(hover: none) and (pointer: coarse)').matches,
      matchMediaAnyPointerCoarse: mm('(any-pointer: coarse)').matches,
      maxTouchPoints:
        typeof navigator.maxTouchPoints === 'number'
          ? navigator.maxTouchPoints
          : 0,
    });
  }

  function describeScrollingElement() {
    var se = document.scrollingElement;
    if (!se) return 'none';
    if (se === document.documentElement) return 'documentElement';
    if (se === document.body) return 'body';
    return se.tagName || 'unknown';
  }

  var pageStartForDiag = Date.now();
  var scrollState = null;
  var mobileTimerId = null;

  function syncScrollMetrics() {
    var docEl = document.documentElement;
    var body = document.body;
    var y = logic.readPageScrollY(document, window);
    var max = logic.readPageScrollMax(document, window);
    if (scrollState) {
      scrollState.currentScrollY = y;
      scrollState.scrollMax = max;
    }
    patchDiag({
      windowScrollY: window.scrollY || window.pageYOffset || 0,
      documentElementScrollTop: docEl ? docEl.scrollTop || 0 : 0,
      bodyScrollTop: body ? body.scrollTop || 0 : 0,
      scrollingElementLabel: describeScrollingElement(),
      scrollMax: max,
      secondsElapsed:
        Math.round(
          (Date.now() -
            (scrollState ? scrollState.pageStart : pageStartForDiag)) /
            100,
        ) / 10,
    });
    return { y: y, max: max };
  }

  function patchEvalDiag(result) {
    if (!result) return;
    patchDiag({
      peakScrollY: result.state.peakScrollY,
      peakScrollPercent: result.peakScrollPercent || 0,
      currentScrollPercent: result.currentScrollPercent || 0,
      secondsElapsed:
        result.elapsedMs != null
          ? Math.round(result.elapsedMs / 100) / 10
          : diag.secondsElapsed,
      timerThresholdReached: !!result.timerThresholdReached,
      scrollThresholdReached: !!result.scrollThresholdReached,
      lastEvalReason: result.reason || '',
      lastEvalTrigger: !!result.trigger,
    });
  }

  function disableMobileAutoPopup() {
    if (mobileTimerId != null) {
      clearTimeout(mobileTimerId);
      mobileTimerId = null;
    }
    detachScrollListeners();
    patchDiag({ mobileDisabled: true });
  }

  var mobileDisabled = false;
  var detachScrollListeners = function () {};

  function tryMobileAutoPopup() {
    if (mobileDisabled) return;
    refreshSessionFlags();
    syncScrollMetrics();

    if (isSuppressed()) {
      if (scrollState) scrollState.suppressed = true;
      return;
    }

    var result = logic.evaluateMobileAutoPopup(scrollState, Date.now());
    scrollState = result.state;
    patchEvalDiag(result);

    if (result.trigger && openExitIntentModal(result.reason)) {
      mobileDisabled = true;
      disableMobileAutoPopup();
    }
  }

  if (!mobileMode) {
    document.documentElement.addEventListener(
      'mouseout',
      function (event) {
        if (!armed) return;
        if (isSuppressed()) return;
        if (!logic.isDesktopExitIntentMouseEvent(event)) return;
        openExitIntentModal('desktop_mouse_exit');
      },
      true,
    );
  } else {
    scrollState = {
      pageStart: Date.now(),
      peakScrollY: 0,
      peakScrollRatio: 0,
      scrollMax: logic.readPageScrollMax(document, window),
      suppressed: false,
      currentScrollY: logic.readPageScrollY(document, window),
    };
    pageStartForDiag = scrollState.pageStart;

    var scrollTicking = false;

    function onScrollFrame() {
      scrollTicking = false;
      if (diag) diag.scrollEventCount += 1;
      patchDiag({ armed: armed, mobileDisabled: mobileDisabled });
      tryMobileAutoPopup();
    }

    function onScrollThrottled() {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(onScrollFrame);
    }

    var scrollTargets = [];
    function attachScrollListeners() {
      scrollTargets = [window];
      if (document.documentElement) scrollTargets.push(document.documentElement);
      if (window.visualViewport) scrollTargets.push(window.visualViewport);

      var names = [];
      for (var i = 0; i < scrollTargets.length; i++) {
        var t = scrollTargets[i];
        if (!t || typeof t.addEventListener !== 'function') continue;
        t.addEventListener('scroll', onScrollThrottled, { passive: true });
        if (t === window) names.push('window');
        else if (t === document.documentElement) names.push('documentElement');
        else if (t === window.visualViewport) names.push('visualViewport');
      }
      window.addEventListener('resize', onScrollThrottled, { passive: true });
      if (window.visualViewport) {
        window.visualViewport.addEventListener(
          'resize',
          onScrollThrottled,
          { passive: true },
        );
      }
      patchDiag({
        scrollListenersAttached: true,
        scrollListenerTargets: names.join(', ') + ', resize, vv.resize',
      });
    }

    detachScrollListeners = function () {
      for (var j = 0; j < scrollTargets.length; j++) {
        var tgt = scrollTargets[j];
        if (tgt && typeof tgt.removeEventListener === 'function') {
          tgt.removeEventListener('scroll', onScrollThrottled);
        }
      }
      window.removeEventListener('resize', onScrollThrottled);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener(
          'resize',
          onScrollThrottled,
        );
      }
    };

    attachScrollListeners();
    mobileTimerId = setTimeout(function () {
      tryMobileAutoPopup();
    }, MOBILE_TIMER_MS);
    requestAnimationFrame(function () {
      patchEvalDiag(
        logic.evaluateMobileAutoPopup(scrollState, Date.now()),
      );
    });
  }

  if (EXIT_DEBUG) {
    window.TacsExitIntentEnquiryDiagnostics = {
      getSnapshot: function () {
        refreshSessionFlags();
        syncScrollMetrics();
        if (scrollState) {
          var evalSnap = logic.evaluateMobileAutoPopup(
            scrollState,
            Date.now(),
          );
          patchEvalDiag(evalSnap);
        }
        return JSON.parse(JSON.stringify(diag));
      },
    };
    var cs = document.currentScript;
    var dbgBase = 'js/exit-intent-enquiry-debug.js?v=20261207mobor';
    if (cs && cs.src) {
      dbgBase = cs.src.replace(
        /exit-intent-enquiry\.js.*$/,
        'exit-intent-enquiry-debug.js?v=20261207mobor',
      );
    }
    var dbgScript = document.createElement('script');
    dbgScript.src = dbgBase;
    dbgScript.async = true;
    document.head.appendChild(dbgScript);
  }

  patchDiag({ initCompleted: true });
  refreshSessionFlags();
})();