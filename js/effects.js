(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: .08, rootMargin: "0px 0px -6% 0px" });
    document.querySelectorAll(".device,.panel,.foot,.facts").forEach(function (el) { el.classList.add("rv"); io.observe(el); });
  }
  document.addEventListener("pointermove", function (e) {
    var r = e.target.closest && e.target.closest(".row"); if (!r) return;
    var b = r.getBoundingClientRect(); r.style.setProperty("--mx", e.clientX - b.left + "px"); r.style.setProperty("--my", e.clientY - b.top + "px");
  }, { passive: true });
})();
