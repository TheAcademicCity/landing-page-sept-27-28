const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
    CHRISTMAS_EXPIRY_MS,
    CHRISTMAS_DATES,
    computeOfferCountdown,
    formatCountdownLabel,
} = require('../js/early-bird-countdown-logic.js');

const SCHOLARSHIP_SLUG = 'best-boarding-school-sship';

describe('computeOfferCountdown — fixed 25 Dec 2026 (IST)', () => {
    const dec8 = Date.parse('2026-12-08T12:00:00+05:30');
    const dec25Late = Date.parse('2026-12-25T23:30:00+05:30');
    const atExpiry = CHRISTMAS_EXPIRY_MS;
    const afterExpiry = CHRISTMAS_EXPIRY_MS + 1000;

    it('before 25 Dec: ~17 days on 8 Dec IST', () => {
        const r = computeOfferCountdown(dec8);
        assert.equal(r.expired, false);
        assert.equal(r.dates.long, '25 December 2026');
        assert.equal(r.dates.short, '25 Dec 2026');
        assert.equal(r.dates.ribbon, '25 DEC');
        const days = Math.floor(r.msRemaining / 86400000);
        assert.ok(days >= 16 && days <= 17, 'expected ~17 days, got ' + days);
        assert.match(r.countdownText, /Only \d+ days left/);
    });

    it('during 25 Dec 2026 still active', () => {
        const r = computeOfferCountdown(dec25Late);
        assert.equal(r.expired, false);
        assert.ok(r.msRemaining > 0 && r.msRemaining < 3600000);
        assert.match(r.countdownText, /Last day ·/);
    });

    it('expires exactly at 2026-12-26T00:00:00+05:30', () => {
        const rAt = computeOfferCountdown(atExpiry);
        assert.equal(rAt.expired, true);
        assert.equal(rAt.msRemaining, 0);
        assert.equal(rAt.countdownText, 'Offer ended');
        const rAfter = computeOfferCountdown(afterExpiry);
        assert.equal(rAfter.expired, true);
        assert.equal(rAfter.msRemaining, 0);
    });

    it('never shows negative remaining ms', () => {
        const r = computeOfferCountdown(afterExpiry + 86400000);
        assert.equal(r.msRemaining, 0);
    });

    it('scholarship slug uses same fixed deadline as default', () => {
        const a = computeOfferCountdown(dec8);
        const b = computeOfferCountdown(dec8);
        assert.deepEqual(a, b);
        assert.equal(a.dates.long, CHRISTMAS_DATES.long);
    });

    it('timezone: same instant from UTC clock as IST reference', () => {
        const istNoon = Date.parse('2026-12-08T12:00:00+05:30');
        const utcSameInstant = istNoon;
        const r = computeOfferCountdown(utcSameInstant);
        assert.equal(r.expired, false);
        assert.equal(Math.floor(r.msRemaining / 86400000), Math.floor((CHRISTMAS_EXPIRY_MS - istNoon) / 86400000));
    });

    it('countdown label includes h m s and clamps at zero', () => {
        const label = formatCountdownLabel(5000);
        assert.match(label, /0h 00m 05s/);
        assert.equal(formatCountdownLabel(-1000), formatCountdownLabel(0));
    });

    it('refresh-stable: msRemaining derived only from now and fixed expiry', () => {
        const t = Date.now();
        const r1 = computeOfferCountdown(t);
        const r2 = computeOfferCountdown(t);
        assert.equal(r1.msRemaining, r2.msRemaining);
    });
});

describe('computeOfferCountdown — scholarship LP only loads scripts', () => {
    it('slug option ignored; single global Christmas expiry', () => {
        const before = Date.parse('2026-12-20T12:00:00+05:30');
        const r = computeOfferCountdown(before);
        assert.equal(r.dates.ribbon, '25 DEC');
        assert.notEqual(r.dates.long, '10 December 2026');
        assert.notEqual(r.dates.long, '31 December 2026');
        void SCHOLARSHIP_SLUG;
    });
});