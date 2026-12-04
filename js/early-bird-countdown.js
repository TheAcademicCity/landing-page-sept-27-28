/**
 * Early Bird countdown (IST).
 * Limit steps: 10 Dec → 20 Dec → 31 Dec 2026.
 * Hidden from 1 Jan 2027 00:00 IST.
 * Updates [data-eb-days] and [data-eb-date] (ribbon, pass, coupon, modal).
 */
(function () {
  var FINAL_END = Date.parse('2027-01-01T00:00:00+05:30');
  var intervalId = null;

  function istDay(now) {
    var t = new Date(now + 330 * 60 * 1000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  function windowFor(now) {
    if (now >= FINAL_END) return null;
    var p = istDay(now);
    var inDec = p.y === 2026 && p.m === 12;
    if (!inDec || p.d <= 10) {
      return {
        end: Date.parse('2026-12-11T00:00:00+05:30'),
        long: '10 December 2026',
        short: '10 Dec 2026',
        ribbon: '10 DEC'
      };
    }
    if (p.d <= 20) {
      return {
        end: Date.parse('2026-12-21T00:00:00+05:30'),
        long: '20 December 2026',
        short: '20 Dec 2026',
        ribbon: '20 DEC'
      };
    }
    return {
      end: FINAL_END,
      long: '31 December 2026',
      short: '31 Dec 2026',
      ribbon: '31 DEC'
    };
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatHms(ms) {
    var sec = Math.floor((ms % 60000) / 1000);
    var min = Math.floor((ms % 3600000) / 60000);
    var hr = Math.floor((ms % 86400000) / 3600000);
    return pad2(hr) + 'h ' + pad2(min) + 'm ' + pad2(sec) + 's';
  }

  function setDates(win) {
    var nodes = document.querySelectorAll('[data-eb-date]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-eb-date');
      if (win[key]) nodes[i].textContent = win[key];
    }
  }

  function tick() {
    var win = windowFor(Date.now());
    if (!win) {
      document.documentElement.classList.add('eb-expired');
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      return;
    }
    var ms = win.end - Date.now();
    if (ms < 0) ms = 0;
    setDates(win);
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