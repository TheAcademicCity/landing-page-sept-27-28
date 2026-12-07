(function () {
  var logic = window.TacsExitIntentEnquiryLogic;
  var EXIT_DEBUG = /(?:^|[?&])exitdebug=1(?:&|$)/.test(location.search);

  var STORAGE_SHOWN = 'tacs_exit_intent_shown';
  var STORAGE_SUBMITTED = 'tacs_landing_enquiry_submitted';
  var GRACE_MS = 4000;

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
      timeOnPageMs: 0,
      upwardScrollPx: 0,
      upwardScrollWindowMs: 0,
      upwardGestureStartTime: 0,
      upwardWindowExpireCount: 0,
      lastUpwardResetReason: '',
      lastQualifyingUpPx: 0,
      lastQualifyingUpElapsedMs: 0,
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

  function openExitIntentModal() {
    if (isSuppressed()) return false;
    var api = window.TacsEnquiryModal;
    if (!api || typeof api.open !== 'function') {
      if (diag) diag.lastSuppressReason = 'modal_api_missing';
      return false;
    }
    storageSet(STORAGE_SHOWN, '1');
    api.open('general', {});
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

  function captureScrollMetrics() {
    var docEl = document.documentElement;
    var body = document.body;
    var y = logic.readPageScrollY(document, window);
    var max = logic.readPageScrollMax(document, window);
    patchDiag({
      windowScrollY: window.scrollY || window.pageYOffset || 0,
      documentElementScrollTop: docEl ? docEl.scrollTop || 0 : 0,
      bodyScrollTop: body ? body.scrollTop || 0 : 0,
      scrollingElementLabel: describeScrollingElement(),
      scrollMax: max,
      timeOnPageMs: Date.now() - (scrollState && scrollState.pageStart
        ? scrollState.pageStart
        : pageStartForDiag),
    });
    return { y: y, max: max };
  }

  var pageStartForDiag = Date.now();
  var scrollState = null;

  if (!mobileMode) {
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
    scrollState = {
      pageStart: Date.now(),
      peakScrollY: 0,
      peakScrollRatio: 0,
      lastScrollY: logic.readPageScrollY(document, window),
      upAnchorY: null,
      upAnchorTime: 0,
      upwardWindowExpireCount: 0,
      lastUpwardResetReason: '',
      lastQualifyingUpPx: 0,
      lastQualifyingUpElapsedMs: 0,
      scrollMax: logic.readPageScrollMax(document, window),
      suppressed: false,
      currentScrollY: logic.readPageScrollY(document, window),
    };
    pageStartForDiag = scrollState.pageStart;

    var scrollTicking = false;
    var mobileDisabled = false;
    var upwardPxDiag = 0;
    var upwardWindowDiag = 0;

    function onScrollFrame() {
      scrollTicking = false;
      if (diag) diag.scrollEventCount += 1;
      patchDiag({ armed: armed, mobileDisabled: mobileDisabled });
      refreshSessionFlags();

      if (mobileDisabled) return;

      var metrics = captureScrollMetrics();
      scrollState.currentScrollY = metrics.y;
      scrollState.scrollMax = metrics.max;

      if (isSuppressed()) {
        scrollState.suppressed = true;
        return;
      }

      var nowTs = Date.now();
      var result = logic.evaluateMobileScrollExit(scrollState, nowTs);
      scrollState = result.state;

      var upPx = 0;
      if (
        scrollState.upAnchorY !== null &&
        scrollState.currentScrollY < scrollState.upAnchorY
      ) {
        upPx = scrollState.upAnchorY - scrollState.currentScrollY;
      }
      upwardPxDiag = upPx;
      upwardWindowDiag =
        scrollState.upAnchorTime > 0 ? nowTs - scrollState.upAnchorTime : 0;

      patchDiag({
        peakScrollY: scrollState.peakScrollY,
        peakScrollPercent: Math.round(
          (scrollState.peakScrollRatio || 0) * 1000,
        ) / 10,
        upwardScrollPx: upwardPxDiag,
        upwardScrollWindowMs: upwardWindowDiag,
        upwardGestureStartTime: scrollState.upAnchorTime || 0,
        upwardWindowExpireCount: scrollState.upwardWindowExpireCount || 0,
        lastUpwardResetReason: scrollState.lastUpwardResetReason || '',
        lastQualifyingUpPx: scrollState.lastQualifyingUpPx || 0,
        lastQualifyingUpElapsedMs: scrollState.lastQualifyingUpElapsedMs || 0,
        lastEvalReason: result.reason || '',
        lastEvalTrigger: !!result.trigger,
      });

      if (result.trigger && openExitIntentModal()) {
        mobileDisabled = true;
        detachScrollListeners();
        patchDiag({ mobileDisabled: true });
      }
    }

    function onScrollThrottled() {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(onScrollFrame);
    }

    var scrollTargets = [];
    function attachScrollListeners() {
      scrollTargets = [window, document];
      if (document.documentElement) scrollTargets.push(document.documentElement);
      if (document.body) scrollTargets.push(document.body);
      if (window.visualViewport) scrollTargets.push(window.visualViewport);

      var names = [];
      for (var i = 0; i < scrollTargets.length; i++) {
        var t = scrollTargets[i];
        if (!t || typeof t.addEventListener !== 'function') continue;
        t.addEventListener('scroll', onScrollThrottled, { passive: true });
        if (t === window) names.push('window');
        else if (t === document) names.push('document');
        else if (t === document.documentElement) names.push('documentElement');
        else if (t === document.body) names.push('body');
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

    function detachScrollListeners() {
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
    }

    attachScrollListeners();
    requestAnimationFrame(onScrollFrame);
  }

  if (EXIT_DEBUG) {
    window.TacsExitIntentEnquiryDiagnostics = {
      getSnapshot: function () {
        refreshSessionFlags();
        if (scrollState) {
          var m = logic.readPageScrollY(document, window);
          var mx = logic.readPageScrollMax(document, window);
          patchDiag({
            windowScrollY: window.scrollY || 0,
            documentElementScrollTop: document.documentElement
              ? document.documentElement.scrollTop || 0
              : 0,
            bodyScrollTop: document.body ? document.body.scrollTop || 0 : 0,
            scrollingElementLabel: describeScrollingElement(),
            scrollMax: mx,
            peakScrollY: scrollState.peakScrollY,
            peakScrollPercent: Math.round(
              (scrollState.peakScrollRatio || 0) * 1000,
            ) / 10,
            timeOnPageMs: Date.now() - scrollState.pageStart,
          });
        }
        return JSON.parse(JSON.stringify(diag));
      },
    };
    var cs = document.currentScript;
    var dbgBase = 'js/exit-intent-enquiry-debug.js?v=20261207upwin';
    if (cs && cs.src) {
      dbgBase = cs.src.replace(/exit-intent-enquiry\.js.*$/, 'exit-intent-enquiry-debug.js?v=20261207upwin');
    }
    var dbgScript = document.createElement('script');
    dbgScript.src = dbgBase;
    dbgScript.async = true;
    document.head.appendChild(dbgScript);
  }

  patchDiag({ initCompleted: true });
  refreshSessionFlags();
})();