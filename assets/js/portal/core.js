// Shared helpers. Everything else hangs off window.Portal.
(function () {
  var P = (window.Portal = window.Portal || {});

  P.$ = function (id) { return document.getElementById(id); };

  P.el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // Small wrapper over localStorage that never throws.
  P.store = {
    get: function (key, fallback) {
      try {
        var v = localStorage.getItem("portal:" + key);
        return v == null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem("portal:" + key, JSON.stringify(value)); return true; }
      catch (e) { return false; }
    },
    remove: function (key) {
      try { localStorage.removeItem("portal:" + key); } catch (e) {}
    }
  };
})();
