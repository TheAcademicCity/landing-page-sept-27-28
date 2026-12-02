/**
 * Early Bird countdown — deadline end of 31 Dec 2026 (IST), i.e. 1 Jan 2027 00:00 IST.
 * Updates all [data-eb-days] elements (hero, inline form, modal).
 */
(function () {
  var end = Date.parse('2027-01-01T00:00:00+05:30');
  var intervalId = null;

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatHms(ms) {
    var sec = Math.floor((ms % 60000) / 1000);
    var min = Math.floor((ms % 3600000) / 60000);
    var hr = Math.floor((ms % 86400000) / 3600000);
    return pad2(hr) + 'h ' + pad2(min) + 'm ' + pad2(sec) + 's';
  }

  function tick() {
    var ms = end - Date.now();
    if (ms <= 0) {
      document.documentElement.classList.add('eb-expired');
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      return;
    }
    var d = Math.floor(ms / 86400000);
    var hms = formatHms(ms);
    var txt =
      d >= 2
        ? 'Only ' + d + ' days left · ' + hms
        : d === 1
          ? 'Only 1 day left · ' + hms
          : 'Last day · ' + hms;
    var els = document.querySelectorAll('[data-eb-days]');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = txt;
    }
  }

  tick();
  intervalId = setInterval(tick, 1000);
})();