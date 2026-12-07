'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../js/exit-intent-enquiry-logic.js');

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
