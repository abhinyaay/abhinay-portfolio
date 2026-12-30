/* abhinaykumar.dev visitor engagement beacon.
   Only runs for a visitor who arrived through a tracked /go/<id> link, so
   ordinary traffic is never measured and nothing personal is collected.
   Records: time on page, how far they scrolled, which outbound links they
   used. That turns "clicked" into something you can actually judge. */
(function () {
  'use strict';

  var KEY = 'ak_visit_id';
  var id  = null;

  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('v')) {
      id = qs.get('v').slice(0, 64);
      sessionStorage.setItem(KEY, id);
      // Tidy the address bar so the id is not visible or shareable.
      history.replaceState({}, '', location.pathname + location.hash);
    } else {
      id = sessionStorage.getItem(KEY);
    }
  } catch (e) { /* storage blocked, carry on without it */ }

  if (!id) return;                     // not a tracked visitor, do nothing

  var start    = Date.now();
  var maxDepth = 0;
  var actions  = {};
  var sentFinal = false;

  function seconds() { return Math.round((Date.now() - start) / 1000); }

  function send(event, extra) {
    var payload = {
      id: id, event: event,
      seconds: seconds(),
      depth: maxDepth,
      actions: Object.keys(actions).join(',')
    };
    if (extra) for (var k in extra) payload[k] = extra[k];
    var body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/e', new Blob([body], {type: 'text/plain'}));
      } else {
        fetch('/e', {method:'POST', body: body, keepalive: true,
                     headers: {'Content-Type':'text/plain'}});
      }
    } catch (e) {}
  }

  function depthNow() {
    var h = document.documentElement;
    var total = Math.max(h.scrollHeight - h.clientHeight, 1);
    return Math.min(100, Math.round((h.scrollTop / total) * 100));
  }

  var ticking = false;
  addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var d = depthNow();
      if (d > maxDepth) maxDepth = d;
      ticking = false;
    });
  }, {passive: true});

  // Outbound clicks are the strongest in page signal: resume, GitHub, LinkedIn.
  addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var label = /\.pdf($|\?)/i.test(href)       ? 'resume'
              : /github\.com/i.test(href)       ? 'github'
              : /linkedin\.com/i.test(href)     ? 'linkedin'
              : /^mailto:/i.test(href)          ? 'email'
              : /^tel:/i.test(href)             ? 'phone'
              : null;
    if (label && !actions[label]) {
      actions[label] = 1;
      send('action', {action: label});
    }
  }, true);

  // Dwell milestones. A 90 second visit is a lead; a 3 second visit is not.
  [15, 45, 120].forEach(function (t) {
    setTimeout(function () { if (!sentFinal) send('dwell'); }, t * 1000);
  });

  function finish() {
    if (sentFinal) return;
    sentFinal = true;
    send('leave');
  }
  addEventListener('pagehide', finish);
  addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') finish();
  });

  send('arrive');
})();
