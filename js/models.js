(function () {
  function start() {
    var script = document.createElement("script");
    script.src = "js/catalog.js";
    document.body.appendChild(script);
  }

  fetch("models/index.json", { cache: "no-cache" })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (data && Array.isArray(data.families)) DATA.families = data.families;
    })
    .catch(function () {})
    .then(start);
})();
