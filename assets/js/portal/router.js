// Tabs, driven by the URL hash: #overview, #schedule, #grades, #map.
(function () {
  var P = window.Portal;
  var TABS = ["overview", "schedule", "grades", "map"];
  var MAP_SRC = "assets/map/index.html";

  function show() {
    var current = (location.hash || "#overview").slice(1);
    if (TABS.indexOf(current) < 0) current = "overview";
    TABS.forEach(function (t) {
      P.$(t).hidden = t !== current;
      var link = document.querySelector('nav a[data-tab="' + t + '"]');
      if (t === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    // The map loads only when its tab is first opened (it needs a visible, sized box),
    // and the page gets wider while the map is showing.
    P.$("app").classList.toggle("wide", current === "map");
    if (current === "map") {
      var frame = P.$("map-iframe");
      if (!frame.getAttribute("src")) frame.setAttribute("src", MAP_SRC);
    }
  }

  window.addEventListener("hashchange", show);
  P.router = { show: show };
  show();
})();
