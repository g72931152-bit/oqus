(function () {
  var $ = function (s) { return document.querySelector(s); }, b = $("#lg-b"), m = $("#lgm"), cosmos = $("#cosmos"), col = $("#lg-col"), bri = $("#lg-bri");
  function openM() { m.classList.add("on"); b.setAttribute("aria-expanded", "true"); m.setAttribute("aria-hidden", "false"); var a = m.querySelector("[aria-pressed=true]"); if (a) a.focus({ preventScroll: true }); }
  function shutM() { m.classList.remove("on"); b.setAttribute("aria-expanded", "false"); m.setAttribute("aria-hidden", "true"); b.focus({ preventScroll: true }); }
  b.addEventListener("click", function () { m.classList.contains("on") ? shutM() : openM(); });
  m.addEventListener("click", function (e) { if (e.target === m) shutM(); });
  function paint() {
    cosmos.style.filter = "saturate(" + col.value + ") brightness(" + bri.value + ")";
    $("#lg-cv").textContent = Math.round(col.value * 100) + "%"; $("#lg-bv").textContent = Math.round(bri.value * 100) + "%";
  }
  try { col.value = localStorage.getItem("oqus-col") || col.value; bri.value = localStorage.getItem("oqus-bri") || bri.value; } catch (e) {}
  [[col, "oqus-col"], [bri, "oqus-bri"]].forEach(function (p) { p[0].addEventListener("input", function () { paint(); try { localStorage.setItem(p[1], p[0].value); } catch (e) {} }); });
  paint();
  var sec = $("#catalog"), wrap = sec.querySelector(".wrap"), earth = $("#earth"), open = false;
  var dr = document.createElement("aside"); dr.className = "cdr"; dr.setAttribute("aria-label", "Каталог");
  dr.innerHTML = '<button class="cdr-x" type="button" aria-label="Закрыть">\u00d7</button>'; document.body.appendChild(dr);
  function shut(now) {
    if (!open) return; open = false; dr.classList.remove("on");
    if (now) sec.appendChild(wrap); else setTimeout(function () { if (!open) sec.appendChild(wrap); }, 650);
  }
  window.__oqShut = shut;
  window.__oqOpen = function (h) {
    if (!earth.classList.contains("s2")) return false;
    if (!open) { dr.appendChild(wrap); open = true; requestAnimationFrame(function () { dr.classList.add("on"); }); }
    if (h !== "#catalog" && h !== "#device") { if (location.hash !== h) location.hash = h; dr.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (h === "#device") $("#device").scrollIntoView({ behavior: "smooth", block: "start" });
    else dr.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  };
  dr.querySelector(".cdr-x").addEventListener("click", function () { shut(); });
  new MutationObserver(function () { if (!earth.classList.contains("s2")) shut(true); }).observe(earth, { attributes: true, attributeFilter: ["class"] });
  addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (m.classList.contains("on")) { shutM(); e.stopImmediatePropagation(); }
    else if (open) { shut(); e.stopImmediatePropagation(); }
  }, true);
})();

(function () {
  var $ = function (s) { return document.querySelector(s); }, T = window.OQUS_THEME, seg = [].slice.call(document.querySelectorAll(".seg button"));
  function mark() { seg.forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.t === T.get())); }); }
  seg.forEach(function (x) { x.addEventListener("click", function () { T.set(x.dataset.t); mark(); }); });
  mark();

  var ab = $("#acc-b"), am = $("#acm"), note = $("#ac-n"), fields = am.querySelectorAll("input,button[type=submit]");
  function sync() { var on = !!window.OQUS_AUTH; [].forEach.call(fields, function (n) { n.disabled = !on; }); note.hidden = on; }
  function show() {
    sync(); am.classList.add("on"); am.setAttribute("aria-hidden", "false"); ab.setAttribute("aria-expanded", "true");
    var f = am.querySelector("input:not(:disabled)"); if (f) f.focus({ preventScroll: true });
  }
  function hide() { am.classList.remove("on"); am.setAttribute("aria-hidden", "true"); ab.setAttribute("aria-expanded", "false"); ab.focus({ preventScroll: true }); }
  ab.addEventListener("click", function () { am.classList.contains("on") ? hide() : show(); });
  am.addEventListener("click", function (e) { if (e.target === am) hide(); });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && am.classList.contains("on")) { hide(); e.stopImmediatePropagation(); } }, true);
  $("#acf").addEventListener("submit", function (e) {
    e.preventDefault(); if (!window.OQUS_AUTH) return;
    var f = e.target; note.hidden = true;
    Promise.resolve(window.OQUS_AUTH.signIn(f.email.value.trim(), f.password.value)).then(hide, function (err) {
      note.textContent = (err && err.message) || "Error"; note.hidden = false;
    });
  });
})();
