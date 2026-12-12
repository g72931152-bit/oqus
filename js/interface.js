(function () {
  var header = document.querySelector(".top");
  var cards = ".device,.reco,.panel";

  function syncHeader() {
    header.classList.toggle("scrolled", window.scrollY > 8);
  }

  addEventListener("scroll", syncHeader, { passive: true });
  syncHeader();

  document.addEventListener("pointermove", function (e) {
    var card = e.target.closest && e.target.closest(cards);
    if (!card) return;
    var box = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - box.left + "px");
    card.style.setProperty("--my", e.clientY - box.top + "px");
  }, { passive: true });
})();

(function () {
  var panel = document.getElementById("panel");
  var field = document.getElementById("q");
  if (!panel || !field) return;
  var wrap = field.closest(".find");

  function apply() {
    var needle = field.value.trim().toLowerCase();
    var rows = panel.querySelectorAll(".row");
    rows.forEach(function (row) {
      row.hidden = needle !== "" && row.textContent.toLowerCase().indexOf(needle) === -1;
    });
    wrap.hidden = rows.length === 0;
  }

  field.addEventListener("input", apply);
  new MutationObserver(apply).observe(panel, { childList: true, subtree: true });
  apply();
})();
