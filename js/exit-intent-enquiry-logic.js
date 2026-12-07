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
   * @returns {{ trigger: boolean, state: object }}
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
      lastScrollY: state.lastScrollY,
      upAnchorY: state.upAnchorY,
      upAnchorTime: state.upAnchorTime,
      scrollMax: state.scrollMax,
      suppressed: state.suppressed,
      currentScrollY: state.currentScrollY,
    };

    if (next.suppressed) return { trigger: false, state: next };
    if (now - next.pageStart < minTime) return { trigger: false, state: next };

    var y = next.currentScrollY;
    var prevY = next.lastScrollY;

    /* Peak must reflect current position before depth check (fixes mobile never passing 65%). */
    if (y > next.peakScrollY) {
      next.peakScrollY = y;
      next.upAnchorY = null;
      next.upAnchorTime = 0;
    }

    var scrollMax = Math.max(next.scrollMax, 1);
    if (next.peakScrollY / scrollMax < minRatio) {
      next.lastScrollY = y;
      return { trigger: false, state: next };
    }

    if (y < prevY) {
      if (next.upAnchorY === null) {
        next.upAnchorY = prevY;
        next.upAnchorTime = now;
      }
      if (next.upAnchorY - y >= upPx && now - next.upAnchorTime <= upWindow) {
        next.lastScrollY = y;
        return { trigger: true, state: next };
      }
    } else if (y > prevY + 5) {
      next.upAnchorY = null;
      next.upAnchorTime = 0;
    }

    next.lastScrollY = y;
    return { trigger: false, state: next };
  }

  return {
    DEFAULT_TOP_THRESHOLD: DEFAULT_TOP_THRESHOLD,
    isPathExcluded: isPathExcluded,
    isTouchPrimaryDevice: isTouchPrimaryDevice,
    isDesktopExitIntentMouseEvent: isDesktopExitIntentMouseEvent,
    evaluateMobileScrollExit: evaluateMobileScrollExit,
  };
});
