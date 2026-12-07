'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../js/exit-intent-enquiry-logic.js');

function mobileState(overrides) {
  return Object.assign(
    {
      pageStart: 1000,
      peakScrollY: 0,
      peakScrollRatio: 0,
      scrollMax: 1000,
      suppressed: false,
      currentScrollY: 0,
    },
    overrides,
  );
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

  it('mobile timer opens at 30 seconds without scrolling', () => {
    const state = mobileState({ currentScrollY: 0, scrollMax: 1000 });
    const r = logic.evaluateMobileAutoPopup(state, 31000);
    assert.equal(r.trigger, true);
    assert.equal(r.reason, 'timer_30s');
    assert.equal(r.timerThresholdReached, true);
  });

  it('mobile scroll opens at 65% before 30 seconds', () => {
    const state = mobileState({
      currentScrollY: 650,
      peakScrollY: 650,
      peakScrollRatio: 0.65,
      scrollMax: 1000,
    });
    const r = logic.evaluateMobileAutoPopup(state, 11000);
    assert.equal(r.trigger, true);
    assert.equal(r.reason, 'scroll_65pct');
    assert.equal(r.scrollThresholdReached, true);
    assert.equal(r.timerThresholdReached, false);
  });

  it('mobile does not open at 64% before 30 seconds', () => {
    const state = mobileState({
      currentScrollY: 640,
      peakScrollY: 640,
      peakScrollRatio: 0.64,
      scrollMax: 1000,
    });
    const r = logic.evaluateMobileAutoPopup(state, 15000);
    assert.equal(r.trigger, false);
    assert.equal(r.scrollThresholdReached, false);
  });

  it('mobile opens at 30 seconds with only 60% scroll (timer OR)', () => {
    const state = mobileState({
      currentScrollY: 600,
      peakScrollY: 600,
      peakScrollRatio: 0.6,
      scrollMax: 1000,
    });
    const r = logic.evaluateMobileAutoPopup(state, 29000);
    assert.equal(r.trigger, false);
    const r2 = logic.evaluateMobileAutoPopup(r.state, 31000);
    assert.equal(r2.trigger, true);
    assert.equal(r2.reason, 'timer_30s');
  });

  it('mobile does not open at 29s with 60% scroll', () => {
    const state = mobileState({
      currentScrollY: 600,
      peakScrollY: 600,
      peakScrollRatio: 0.6,
      scrollMax: 1000,
    });
    const r = logic.evaluateMobileAutoPopup(state, 29000);
    assert.equal(r.trigger, false);
  });

  it('mobile records peak depth without opening below 65%', () => {
    const state = mobileState({ currentScrollY: 400, scrollMax: 1000 });
    const r = logic.evaluateMobileAutoPopup(state, 5000);
    assert.equal(r.trigger, false);
    assert.equal(r.state.peakScrollY, 400);
    assert.equal(r.state.peakScrollRatio, 0.4);
    assert.equal(r.scrollThresholdReached, false);
  });

  it('mobile scroll at 80% before 30s opens with scroll_65pct', () => {
    const state = mobileState({ currentScrollY: 800, scrollMax: 1000 });
    const r = logic.evaluateMobileAutoPopup(state, 20000);
    assert.equal(r.trigger, true);
    assert.equal(r.reason, 'scroll_65pct');
  });

  it('peakScrollRatio frozen when scrollMax shrinks still qualifies depth', () => {
    const state = mobileState({
      currentScrollY: 450,
      peakScrollY: 700,
      peakScrollRatio: 0.7,
      scrollMax: 2000,
    });
    const r = logic.evaluateMobileAutoPopup(state, 12000);
    assert.equal(r.trigger, true);
    assert.equal(r.reason, 'scroll_65pct');
  });

  it('suppressed state blocks mobile auto popup', () => {
    const state = mobileState({
      currentScrollY: 700,
      suppressed: true,
    });
    const r = logic.evaluateMobileAutoPopup(state, 50000);
    assert.equal(r.trigger, false);
    assert.equal(r.reason, 'suppressed');
  });

  it('openEnquiryModal path does not live in logic (no conversion side effects)', () => {
    assert.equal(typeof logic.evaluateMobileAutoPopup, 'function');
    assert.equal('evaluateMobileScrollExit' in logic, false);
  });
});