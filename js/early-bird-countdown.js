/**
 * Live offer countdown (1s tick). Load early-bird-countdown-logic.js first.
 */
(function () {
    var logic = window.TacsEarlyBirdCountdownLogic;
    if (!logic) {
        return;
    }

    function setDates(dates) {
        var nodes = document.querySelectorAll('[data-eb-date]');
        for (var i = 0; i < nodes.length; i++) {
            var key = nodes[i].getAttribute('data-eb-date');
            if (dates[key]) {
                nodes[i].textContent = dates[key];
            }
        }
    }

    var intervalId = null;

    function tick() {
        var state = logic.computeOfferCountdown(Date.now());
        if (state.expired) {
            document.documentElement.classList.add('eb-expired');
            var expiredNodes = document.querySelectorAll('[data-eb-days]');
            for (var j = 0; j < expiredNodes.length; j++) {
                expiredNodes[j].textContent = state.countdownText;
            }
            if (intervalId !== null) {
                clearInterval(intervalId);
                intervalId = null;
            }
            return;
        }
        document.documentElement.classList.remove('eb-expired');
        setDates(state.dates);
        var els = document.querySelectorAll('[data-eb-days]');
        for (var k = 0; k < els.length; k++) {
            els[k].textContent = state.countdownText;
        }
    }

    tick();
    intervalId = setInterval(tick, 1000);
})();