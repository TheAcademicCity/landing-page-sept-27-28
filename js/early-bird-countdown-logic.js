/**
 * Christmas offer countdown logic (fixed end: 26 Dec 2026 00:00 IST). Browser + Node tests.
 */
(function (root, factory) {
    var lib = factory();
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = lib;
    } else {
        root.TacsEarlyBirdCountdownLogic = lib;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    /** Offer valid through 25 Dec 2026 23:59:59 IST (exclusive end). */
    var CHRISTMAS_EXPIRY_MS = Date.parse('2026-12-26T00:00:00+05:30');

    var CHRISTMAS_DATES = {
        long: '25 December 2026',
        short: '25 Dec 2026',
        ribbon: '25 DEC',
    };

    function pad2(n) {
        return n < 10 ? '0' + n : String(n);
    }

    function formatHms(ms) {
        var clamped = Math.max(0, ms);
        var sec = Math.floor((clamped % 60000) / 1000);
        var min = Math.floor((clamped % 3600000) / 60000);
        var hr = Math.floor((clamped % 86400000) / 3600000);
        return pad2(hr) + 'h ' + pad2(min) + 'm ' + pad2(sec) + 's';
    }

    function formatCountdownLabel(msRemaining) {
        var ms = Math.max(0, msRemaining);
        var d = Math.floor(ms / 86400000);
        var hms = formatHms(ms);
        if (d >= 2) {
            return 'Only ' + d + ' days left · ' + hms;
        }
        if (d === 1) {
            return 'Only 1 day left · ' + hms;
        }
        return 'Last day · ' + hms;
    }

    function computeOfferCountdown(nowMs) {
        if (nowMs >= CHRISTMAS_EXPIRY_MS) {
            return {
                expired: true,
                msRemaining: 0,
                dates: CHRISTMAS_DATES,
                countdownText: 'Offer ended',
            };
        }
        var msRemaining = Math.max(0, CHRISTMAS_EXPIRY_MS - nowMs);
        return {
            expired: false,
            msRemaining: msRemaining,
            dates: CHRISTMAS_DATES,
            countdownText: formatCountdownLabel(msRemaining),
        };
    }

    return {
        CHRISTMAS_EXPIRY_MS: CHRISTMAS_EXPIRY_MS,
        CHRISTMAS_DATES: CHRISTMAS_DATES,
        computeOfferCountdown: computeOfferCountdown,
        formatCountdownLabel: formatCountdownLabel,
        formatHms: formatHms,
    };
});