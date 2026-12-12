(function () {
  var MAINTENANCE = fasle;
  if (MAINTENANCE || /[?&]status=down\b/.test(location.search)) {
    location.replace("offline.html" + (MAINTENANCE ? "?m=1" : "?preview=1"));
    return;
  }
  var KEY = "oqus-theme", mq = matchMedia("(prefers-color-scheme: light)");
  function pref() {
    try { var v = localStorage.getItem(KEY); return v === "light" || v === "system" ? v : "dark"; } catch (e) { return "dark"; }
  }
  function apply() {
    var p = pref(), t = p === "system" ? (mq.matches ? "light" : "dark") : p, m = document.querySelector("meta[name=theme-color]");
    document.documentElement.dataset.theme = t;
    if (m) m.content = t === "light" ? "#f6f7f9" : "#04050a";
  }
  window.OQUS_THEME = { get: pref, set: function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} apply(); } };
  apply();
  if (mq.addEventListener) mq.addEventListener("change", function () { if (pref() === "system") apply(); });
  if ("serviceWorker" in navigator) {
    addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
