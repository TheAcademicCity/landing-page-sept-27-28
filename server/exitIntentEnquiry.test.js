'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../js/exit-intent-enquiry-logic.js');

function mobileExitBase(overrides) {
  return Object.assign(
    {
      pageStart: 1000,
      peakScrollY: 700,
      peakScrollRatio: 0.7,
      lastScrollY: 700,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 700,
      upwardWindowExpireCount: 0,
      lastUpwardResetReason: '',
    },
    overrides,
  );
}

function evalSteps(logic, initial, steps) {
  let state = mobileExitBase(initial);
  let last;
  for (const step of steps) {
    state.currentScrollY = step.y;
    if (step.lastY != null) state.lastScrollY = step.lastY;
    last = logic.evaluateMobileScrollExit(state, step.t);
    state = last.state;
  }
  return last;
}

describe('exitIntentEnquiryLogic', () => {
  it('excludes survey and thank-you paths', () => {
    assert.equal(logic.isPathExcluded('/best-boarding-school-survey/index.html'), true);
    assert.equal(logic.isPathExcluded('/best-boarding-school-survey/report.html'), true);
    assert.equal(logic.isPathExcluded('/thank-you.html'), true);
    assert.equal(logic.isPathExcluded('/best-boarding-school-sship/thank-you.html'), true);
    assert.equal(logic.isPathExcluded('/index.html'), false);
    assert.equal(logic.isPathExcluded('/best-boarding-school-sship/'), false);
  });

  it('detects desktop exit-intent mouse events at top edge', () => {
    assert.equal(
      logic.isDesktopExitIntentMouseEvent({ relatedTarget: null, clientY: 5 }),
      true,
    );
    assert.equal(
      logic.isDesktopExitIntentMouseEvent({ relatedTarget: null, clientY: 40 }),
      false,
    );
    assert.equal(
      logic.isDesktopExitIntentMouseEvent({
        relatedTarget: {},
        clientY: 2,
      }),
      false,
    );
    assert.equal(
      logic.isDesktopExitIntentMouseEvent({
        relatedTarget: null,
        clientY: 2,
        pointerType: 'touch',
      }),
      false,
    );
  });

  it('mobile scroll exit requires time, depth, and upward scroll', () => {
    const base = {
      pageStart: 1000,
      peakScrollY: 0,
      lastScrollY: 0,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 0,
    };

    let state = Object.assign({}, base, { currentScrollY: 700, peakScrollY: 700, lastScrollY: 700 });
    let r = logic.evaluateMobileScrollExit(state, 15000);
    assert.equal(r.trigger, false);

    state = r.state;
    state.currentScrollY = 450;
    state.lastScrollY = 700;
    r = logic.evaluateMobileScrollExit(state, 40000);
    assert.equal(r.trigger, true);
  });

  it('mobile scroll exit does not trigger before 65% depth', () => {
    const state = {
      pageStart: 1000,
      peakScrollY: 300,
      lastScrollY: 300,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 50,
    };
    const r = logic.evaluateMobileScrollExit(state, 50000);
    assert.equal(r.trigger, false);
  });

  it('records peak during dwell before 30s elapsed', () => {
    const state = {
      pageStart: 1000,
      peakScrollY: 0,
      peakScrollRatio: 0,
      lastScrollY: 0,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 700,
    };
    const r = logic.evaluateMobileScrollExit(state, 5000);
    assert.equal(r.trigger, false);
    assert.equal(r.reason, 'dwell_under_30s');
    assert.equal(r.state.peakScrollY, 700);
    assert.equal(r.state.peakScrollRatio, 0.7);
  });

  it('records peak from current scroll before depth ratio (no pre-seeded peak)', () => {
    const state = {
      pageStart: 1000,
      peakScrollY: 0,
      lastScrollY: 0,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 700,
    };
    const r = logic.evaluateMobileScrollExit(state, 40000);
    assert.equal(r.trigger, false);
    assert.equal(r.state.peakScrollY, 700);
  });

  it('isMobileScrollExitMode uses coarse pointer and touch fallbacks', () => {
    const coarse = (q) => ({
      matches:
        q === '(hover: none) and (pointer: coarse)' ||
        q === '(any-pointer: coarse) and (any-hover: none)',
    });
    assert.equal(logic.isMobileScrollExitMode(coarse, { maxTouchPoints: 0 }), true);

    const narrowTouch = (q) => ({
      matches: q === '(max-width: 767px)',
    });
    assert.equal(
      logic.isMobileScrollExitMode(narrowTouch, { maxTouchPoints: 5 }),
      true,
    );

    const desktop = (q) => ({ matches: false });
    assert.equal(
      logic.isMobileScrollExitMode(desktop, { maxTouchPoints: 0 }),
      false,
    );
  });

  it('depth uses peakScrollRatio so shrinking scrollMax does not revoke depth', () => {
    const state = {
      pageStart: 1000,
      peakScrollY: 700,
      peakScrollRatio: 0.7,
      lastScrollY: 700,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 2000,
      suppressed: false,
      currentScrollY: 450,
    };
    state.lastScrollY = 700;
    const r = logic.evaluateMobileScrollExit(state, 50000);
    assert.equal(r.trigger, true);
  });

  it('upward window expires after 2.5s and resets anchor (no permanent block)', () => {
    const state = mobileExitBase({
      currentScrollY: 500,
      lastScrollY: 510,
      upAnchorY: 700,
      upAnchorTime: 40000,
    });
    const r = logic.evaluateMobileScrollExit(state, 43000);
    assert.equal(r.trigger, false);
    assert.equal(r.reason, 'upward_window_expired');
    assert.equal(r.state.upAnchorY, 510);
    assert.equal(r.state.upAnchorTime, 43000);
    assert.equal(r.state.upwardWindowExpireCount, 1);
    assert.equal(r.state.lastUpwardResetReason, 'window_elapsed');
    assert.notEqual(r.state.upAnchorTime, 40000);
  });

  it('starts a new upward window after expiry on continued upward scroll', () => {
    let state = mobileExitBase({
      currentScrollY: 500,
      lastScrollY: 510,
      upAnchorY: 700,
      upAnchorTime: 40000,
    });
    let r = logic.evaluateMobileScrollExit(state, 43000);
    state = r.state;
    state.currentScrollY = 280;
    state.lastScrollY = 500;
    r = logic.evaluateMobileScrollExit(state, 43500);
    assert.equal(r.trigger, true);
    assert.equal(r.reason, 'trigger_ok');
    assert.ok(r.state.lastQualifyingUpPx >= 220);
  });

  it('220px upward within 1 second triggers', () => {
    const state = mobileExitBase({
      currentScrollY: 480,
      lastScrollY: 700,
      upAnchorY: 700,
      upAnchorTime: 40000,
    });
    const r = logic.evaluateMobileScrollExit(state, 40900);
    assert.equal(r.trigger, true);
    assert.equal(r.reason, 'trigger_ok');
  });

  it('220px spread over 15 seconds does NOT trigger', () => {
    const steps = [];
    let y = 700;
    for (let i = 0; i < 11; i += 1) {
      const lastY = y;
      y -= 20;
      steps.push({ y, lastY, t: 40000 + i * 1500 });
    }
    const r = evalSteps(logic, {}, steps);
    assert.equal(r.trigger, false);
    assert.ok(r.state.upwardWindowExpireCount >= 1);
  });

  it('slow upward scroll then fast flick triggers on the qualifying segment', () => {
    const slow = [];
    let y = 700;
    for (let i = 0; i < 8; i += 1) {
      const lastY = y;
      y -= 15;
      slow.push({ y, lastY, t: 40000 + i * 2000 });
    }
    let r = evalSteps(logic, {}, slow);
    assert.equal(r.trigger, false);
    const lastY = r.state.currentScrollY;
    r = logic.evaluateMobileScrollExit(
      Object.assign({}, r.state, { currentScrollY: lastY - 220, lastScrollY: lastY }),
      56000,
    );
    assert.equal(r.trigger, true);
  });

  it('downward scrolling resets upward distance accumulation', () => {
    const state = mobileExitBase({
      currentScrollY: 800,
      lastScrollY: 650,
      upAnchorY: 700,
      upAnchorTime: 40000,
    });
    const r = logic.evaluateMobileScrollExit(state, 40500);
    assert.equal(r.trigger, false);
    assert.equal(r.state.upAnchorY, null);
    assert.equal(r.state.lastUpwardResetReason, 'scrolled_down');
  });

  it('clears stale upAnchorTime after long expired upward scroll (prod regression)', () => {
    const state = mobileExitBase({
      currentScrollY: 126,
      lastScrollY: 140,
      upAnchorY: 700,
      upAnchorTime: 40000,
    });
    const r = logic.evaluateMobileScrollExit(state, 55500);
    assert.equal(r.reason, 'upward_window_expired');
    assert.equal(r.state.upAnchorTime, 55500);
    assert.equal(r.state.upAnchorY, 140);
    assert.ok(r.state.upwardWindowExpireCount >= 1);
  });

  it('suppressed state blocks mobile trigger (once-per-session path)', () => {
    const state = mobileExitBase({
      currentScrollY: 480,
      lastScrollY: 700,
      suppressed: true,
    });
    const r = logic.evaluateMobileScrollExit(state, 50000);
    assert.equal(r.trigger, false);
    assert.equal(r.reason, 'suppressed');
  });

  it('mobile scroll exit does not trigger at 60% depth', () => {
    const state = {
      pageStart: 1000,
      peakScrollY: 600,
      lastScrollY: 600,
      upAnchorY: null,
      upAnchorTime: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 350,
    };
    const r = logic.evaluateMobileScrollExit(state, 50000);
    assert.equal(r.trigger, false);
  });
});
