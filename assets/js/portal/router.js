// Tabs, driven by the URL hash: #overview, #schedule, #grades.
(function () {
  var P = window.Portal;
  var TABS = ["overview", "schedule", "grades"];

  function show() {
    var current = (location.hash || "#overview").slice(1);
    if (TABS.indexOf(current) < 0) current = "overview";
    TABS.forEach(function (t) {
      P.$(t).hidden = t !== current;
      var link = document.querySelector('nav a[data-tab="' + t + '"]');
      if (t === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  window.addEventListener("hashchange", show);
  P.router = { show: show };
  show();
})();
