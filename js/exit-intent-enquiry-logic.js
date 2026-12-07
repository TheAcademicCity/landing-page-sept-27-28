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
   * @param {object} state
   * @param {number} now — timestamp ms
   * @param {object} [config]
   * @returns {{ trigger: boolean, state: object, reason?: string }}
   */
  function evaluateMobileScrollExit(state, now, config) {
    config = config || {};
    var minTime = config.minTimeMs != null ? config.minTimeMs : 30000;
    var minRatio = config.minScrollRatio != null ? config.minScrollRatio : 0.65;
    var upPx = config.scrollUpPx != null ? config.scrollUpPx : 200;
    var upWindow = config.scrollUpWindowMs != null ? config.scrollUpWindowMs : 2500;

    var next = {
      pageStart: state.pageStart,
      peakScrollY: state.peakScrollY,
      peakScrollRatio: state.peakScrollRatio || 0,
      lastScrollY: state.lastScrollY,
      upAnchorY: state.upAnchorY,
      upAnchorTime: state.upAnchorTime,
      scrollMax: state.scrollMax,
      suppressed: state.suppressed,
      currentScrollY: state.currentScrollY,
      upwardWindowExpireCount: state.upwardWindowExpireCount || 0,
      lastUpwardResetReason: state.lastUpwardResetReason || '',
      lastQualifyingUpPx: state.lastQualifyingUpPx || 0,
      lastQualifyingUpElapsedMs: state.lastQualifyingUpElapsedMs || 0,
    };

    if (next.suppressed) {
      return { trigger: false, state: next, reason: 'suppressed' };
    }

    var y = next.currentScrollY;
    var prevY = next.lastScrollY;
    var scrollMax = Math.max(next.scrollMax, 1);

    if (next.peakScrollY > 0 && next.peakScrollRatio <= 0) {
      next.peakScrollRatio = next.peakScrollY / scrollMax;
    }

    if (y > next.peakScrollY) {
      next.peakScrollY = y;
      next.peakScrollRatio = y / scrollMax;
      next.upAnchorY = null;
      next.upAnchorTime = 0;
      next.lastUpwardResetReason = 'peak_extended';
    }

    if (now - next.pageStart < minTime) {
      next.lastScrollY = y;
      return { trigger: false, state: next, reason: 'dwell_under_30s' };
    }

    if (next.peakScrollRatio < minRatio) {
      next.lastScrollY = y;
      return { trigger: false, state: next, reason: 'depth_under_65pct' };
    }

    if (y < prevY) {
      var windowExpiredThisFrame = false;
      if (
        next.upAnchorY !== null &&
        next.upAnchorTime > 0 &&
        now - next.upAnchorTime > upWindow
      ) {
        next.upwardWindowExpireCount += 1;
        next.lastUpwardResetReason = 'window_elapsed';
        next.upAnchorY = prevY;
        next.upAnchorTime = now;
        windowExpiredThisFrame = true;
      } else if (next.upAnchorY === null) {
        next.upAnchorY = prevY;
        next.upAnchorTime = now;
        next.lastUpwardResetReason = 'gesture_started';
      }
      var upDist = next.upAnchorY - y;
      var upElapsed = now - next.upAnchorTime;
      if (upDist >= upPx && upElapsed <= upWindow) {
        next.lastQualifyingUpPx = upDist;
        next.lastQualifyingUpElapsedMs = upElapsed;
        next.lastScrollY = y;
        return { trigger: true, state: next, reason: 'trigger_ok' };
      }
      next.lastScrollY = y;
      if (windowExpiredThisFrame) {
        return {
          trigger: false,
          state: next,
          reason: 'upward_window_expired',
        };
      }
      return { trigger: false, state: next, reason: 'upward_insufficient' };
    }
    if (y > prevY + 5) {
      next.upAnchorY = null;
      next.upAnchorTime = 0;
      next.lastUpwardResetReason = 'scrolled_down';
    }

    next.lastScrollY = y;
    return { trigger: false, state: next, reason: 'scrolling_down_or_flat' };
  }

  return {
    DEFAULT_TOP_THRESHOLD: DEFAULT_TOP_THRESHOLD,
    isPathExcluded: isPathExcluded,
    isTouchPrimaryDevice: isTouchPrimaryDevice,
    isMobileScrollExitMode: isMobileScrollExitMode,
    readPageScrollY: readPageScrollY,
    readPageScrollMax: readPageScrollMax,
    isDesktopExitIntentMouseEvent: isDesktopExitIntentMouseEvent,
    evaluateMobileScrollExit: evaluateMobileScrollExit,
  };
});