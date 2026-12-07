/**
 * Live diagnostics UI — only loaded when exit-intent bootstraps with ?exitdebug=1.
 * Does not send data off-page.
 */
(function () {
  if (!/(?:^|[?&])exitdebug=1(?:&|$)/.test(location.search)) return;

  var root = document.createElement('div');
  root.id = 'tacs-exit-intent-debug';
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText =
    'position:fixed;bottom:0;left:0;right:0;max-height:42vh;overflow:auto;' +
    'z-index:2147483000;background:rgba(10,10,12,0.94);color:#e8e8ea;' +
    'font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;padding:8px 10px;' +
    'border-top:2px solid #4a9eff;box-sizing:border-box;pointer-events:auto;';

  var title = document.createElement('div');
  title.textContent = 'Exit-intent debug (?exitdebug=1) — local only';
  title.style.cssText = 'font-weight:bold;margin-bottom:6px;color:#4a9eff;';
  root.appendChild(title);

  var pre = document.createElement('pre');
  pre.style.cssText = 'margin:0;white-space:pre-wrap;word-break:break-word;';
  root.appendChild(pre);

  function mount() {
    if (!document.body) {
      requestAnimationFrame(mount);
      return;
    }
    document.body.appendChild(root);
    tick();
  }

  function formatBool(v) {
    return v ? 'yes' : 'no';
  }

  function tick() {
    var api = window.TacsExitIntentEnquiryDiagnostics;
    var snap = api && api.getSnapshot ? api.getSnapshot() : null;
    if (!snap) {
      pre.textContent =
        'Waiting for TacsExitIntentEnquiryDiagnostics…\nEnsure exit-intent scripts loaded.';
    } else {
      var lines = [
        'scriptsLoaded.logic: ' + formatBool(snap.scriptsLoaded && snap.scriptsLoaded.logic),
        'scriptsLoaded.enquiryModal: ' +
          formatBool(snap.scriptsLoaded && snap.scriptsLoaded.enquiryModal),
        'initCompleted: ' + formatBool(snap.initCompleted),
        'mobileModeSelected: ' + formatBool(snap.mobileModeSelected),
        'matchMedia (hover:none)+(pointer:coarse): ' +
          formatBool(snap.matchMediaHoverNoneCoarse),
        'matchMedia any-pointer coarse: ' +
          formatBool(snap.matchMediaAnyPointerCoarse),
        'navigator.maxTouchPoints: ' + snap.maxTouchPoints,
        'scrollListenersAttached: ' + formatBool(snap.scrollListenersAttached),
        'scrollListenerTargets: ' + (snap.scrollListenerTargets || '—'),
        'scrollEventCount: ' + snap.scrollEventCount,
        'armed (4s desktop grace; mobile eval when armed): ' +
          formatBool(snap.armed),
        'window.scrollY: ' + snap.windowScrollY,
        'documentElement.scrollTop: ' + snap.documentElementScrollTop,
        'body.scrollTop: ' + snap.bodyScrollTop,
        'scrollingElement: ' + (snap.scrollingElementLabel || '—'),
        'scrollMax: ' + snap.scrollMax,
        'peakScrollY: ' + snap.peakScrollY,
        'peakScrollPercent: ' + snap.peakScrollPercent + '%',
        'timeOnPageMs: ' + snap.timeOnPageMs,
        'upwardScrollPx (current window): ' + snap.upwardScrollPx,
        'upwardScrollWindowMs (current window): ' + snap.upwardScrollWindowMs,
        'upwardGestureStartTime (epoch ms): ' + snap.upwardGestureStartTime,
        'upwardWindowExpireCount: ' + (snap.upwardWindowExpireCount || 0),
        'lastUpwardResetReason: ' + (snap.lastUpwardResetReason || '—'),
        'lastQualifyingUpPx: ' + (snap.lastQualifyingUpPx || 0),
        'lastQualifyingUpElapsedMs: ' + (snap.lastQualifyingUpElapsedMs || 0),
        'tacs_exit_intent_shown: ' + String(snap.tacsExitIntentShown),
        'tacs_landing_enquiry_submitted: ' +
          String(snap.tacsLandingEnquirySubmitted),
        'TacsEnquiryModal API: ' + formatBool(snap.enquiryModalApiPresent),
        'TacsEnquiryModal.isOpen(): ' + formatBool(snap.enquiryModalOpen),
        'mobileDisabled (trigger fired): ' + formatBool(snap.mobileDisabled),
        'lastSuppressReason: ' + (snap.lastSuppressReason || '—'),
        'lastEvalReason: ' + (snap.lastEvalReason || '—'),
        'lastEvalTrigger: ' + formatBool(snap.lastEvalTrigger),
      ];
      pre.textContent = lines.join('\n');
    }
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();