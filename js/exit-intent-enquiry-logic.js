/**
 * Pure exit-intent rules (browser + Node tests).
 */
(function (root, factory) {
  var lib = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = lib;
  } else {
    root.TacsExitIntentEnquiryLogic = lib;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var DEFAULT_TOP_THRESHOLD = 12;

  function isPathExcluded(pathname) {
    var p = String(pathname || '').toLowerCase();
    if (/thank-you\.html$/i.test(p)) return true;
    if (/\/best-boarding-school-survey\//i.test(p)) return true;
    return false;
  }

  function isTouchPrimaryDevice(matchMediaFn) {
    if (typeof matchMediaFn !== 'function') return false;
    return matchMediaFn('(hover: none) and (pointer: coarse)').matches;
  }

  /**
   * Mobile scroll-exit path (desktop keeps mouse-out only).
   * Broader than hover:none+coarse alone for real-device variance.
   */
  function isMobileScrollExitMode(matchMediaFn, nav) {
    if (typeof matchMediaFn !== 'function') return false;
    if (matchMediaFn('(hover: none) and (pointer: coarse)').matches) return true;
    if (matchMediaFn('(any-pointer: coarse) and (any-hover: none)').matches) {
      return true;
    }
    var maxTouch =
      nav && typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
    if (maxTouch > 0 && matchMediaFn('(max-width: 767px)').matches) {
      return true;
    }
    return false;
  }

  function readPageScrollY(doc, win) {
    var w = win || (typeof window !== 'undefined' ? window : null);
    var documentRef = doc || (typeof document !== 'undefined' ? document : null);
    if (!documentRef) return 0;
    var se = documentRef.scrollingElement || documentRef.documentElement;
    var fromWin = w ? w.scrollY || w.pageYOffset || 0 : 0;
    var fromSe = se ? se.scrollTop || 0 : 0;
    var body = documentRef.body ? documentRef.body.scrollTop || 0 : 0;
    return Math.max(fromWin, fromSe, body, 0);
  }

  function readPageScrollMax(doc, win) {
    var w = win || (typeof window !== 'undefined' ? window : null);
    var documentRef = doc || (typeof document !== 'undefined' ? document : null);
    if (!w || !documentRef) return 1;
    var se = documentRef.scrollingElement || documentRef.documentElement;
    var docH = se ? se.scrollHeight : 0;
    var bodyH = documentRef.body ? documentRef.body.scrollHeight : 0;
    var viewH = w.innerHeight || 0;
    if (w.visualViewport && w.visualViewport.height) {
      viewH = Math.max(viewH, w.visualViewport.height);
    }
    var max = Math.max(docH, bodyH) - viewH;
    return max > 0 ? max : 1;
  }

  function isDesktopExitIntentMouseEvent(event, topThreshold) {
    var edge = topThreshold == null ? DEFAULT_TOP_THRESHOLD : topThreshold;
    if (!event || event.relatedTarget !== null) return false;
    if (typeof event.clientY === 'number' && event.clientY > edge) return false;
    if (event.pointerType === 'touch') return false;
    return true;
  }

  /**
   * Mobile auto-popup: open when 30s on page OR 65% scroll depth (whichever is first).
   *
   * @param {object} state
   * @param {number} now — timestamp ms
   * @param {object} [config]
   * @returns {{
   *   trigger: boolean,
   *   state: object,
   *   reason?: string,
   *   timerThresholdReached?: boolean,
   *   scrollThresholdReached?: boolean,
   *   elapsedMs?: number,
   *   currentScrollPercent?: number,
   *   peakScrollPercent?: number,
   * }}
   */
  function evaluateMobileAutoPopup(state, now, config) {
    config = config || {};
    var minTime = config.minTimeMs != null ? config.minTimeMs : 30000;
    var minRatio = config.minScrollRatio != null ? config.minScrollRatio : 0.65;

    var next = {
      pageStart: state.pageStart,
      peakScrollY: state.peakScrollY,
      peakScrollRatio: state.peakScrollRatio || 0,
      scrollMax: state.scrollMax,
      suppressed: state.suppressed,
      currentScrollY: state.currentScrollY,
    };

    if (next.suppressed) {
      return {
        trigger: false,
        state: next,
        reason: 'suppressed',
        timerThresholdReached: false,
        scrollThresholdReached: false,
      };
    }

    var y = next.currentScrollY;
    var scrollMax = Math.max(next.scrollMax, 1);
    var elapsed = now - next.pageStart;

    if (next.peakScrollY > 0 && next.peakScrollRatio <= 0) {
      next.peakScrollRatio = next.peakScrollY / scrollMax;
    }

    if (y > next.peakScrollY) {
      next.peakScrollY = y;
      next.peakScrollRatio = y / scrollMax;
    }

    var currentRatio = y / scrollMax;
    var timerReached = elapsed >= minTime;
    var scrollReached =
      currentRatio >= minRatio || next.peakScrollRatio >= minRatio;

    var meta = {
      timerThresholdReached: timerReached,
      scrollThresholdReached: scrollReached,
      elapsedMs: elapsed,
      currentScrollPercent: Math.round(currentRatio * 1000) / 10,
      peakScrollPercent: Math.round(next.peakScrollRatio * 1000) / 10,
    };

    if (scrollReached && elapsed < minTime) {
      return Object.assign(
        { trigger: true, state: next, reason: 'scroll_65pct' },
        meta,
      );
    }
    if (timerReached) {
      return Object.assign(
        { trigger: true, state: next, reason: 'timer_30s' },
        meta,
      );
    }
    if (scrollReached) {
      return Object.assign(
        { trigger: true, state: next, reason: 'scroll_65pct' },
        meta,
      );
    }

    return Object.assign(
      {
        trigger: false,
        state: next,
        reason: 'waiting_for_timer_or_depth',
      },
      meta,
    );
  }

  return {
    DEFAULT_TOP_THRESHOLD: DEFAULT_TOP_THRESHOLD,
    isPathExcluded: isPathExcluded,
    isTouchPrimaryDevice: isTouchPrimaryDevice,
    isMobileScrollExitMode: isMobileScrollExitMode,
    readPageScrollY: readPageScrollY,
    readPageScrollMax: readPageScrollMax,
    isDesktopExitIntentMouseEvent: isDesktopExitIntentMouseEvent,
    evaluateMobileAutoPopup: evaluateMobileAutoPopup,
  };
});