(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fams = DATA.families.filter(f => f.generations && f.generations.length);
  const FAM = ["семейство", "семейства", "семейств"], GEN = ["поколение", "поколения", "поколений"], MOD = ["модель", "модели", "моделей"], CORE = ["поток", "потока", "потоков"];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";
  const num = n => n.toLocaleString(LOCALE[LANG], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const gb = n => Number.isFinite(n) ? num(n) + " " + T("ГБ") : "—";
  const plural = (n, f) => { const q = LANG !== "ru" && PLU[f[0]]; if (q) return n + " " + q[LANG][n === 1 ? 0 : 1]; const a = Math.abs(n) % 100, b = a % 10; return n + " " + (a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]); };
  const monthYear = s => { const p = String(s).split("-"); return p.length < 2 ? s : new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(LOCALE[LANG], { month: "long", year: "numeric" }).replace(/\s?г\.$/, ""); };
  const STATUS = { "new": ["Новое", "chip-new", "st-new"], stable: ["Стабильное", "chip-good", "st-stable"], archive: ["Архив", "", ""] };
  const ICON_DL = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/></svg>';
  const tabsEl = $("#tabs"), panel = $("#panel"), device = $("#device");
  let famId = fams.length ? fams[0].id : "", genId = fams.length ? fams[0].generations[0].id : "";
  const famOf = id => fams.find(f => f.id === id);
  const findGen = id => { for (const f of fams) { const g = f.generations.find(x => x.id === id); if (g) return [f, g]; } return null; };
  const RAMS = [4, 8, 16, 32, 64];
  const auto = navigator.deviceMemory || 0; let est = 0, info = {}; const CAP = { 4: 3, 8: 7, 16: 13, 32: 32, 64: 70 };
  const cores = navigator.hardwareConcurrency || 0;
  const mobile = !!(navigator.userAgentData ? navigator.userAgentData.mobile : /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent));
  let ram = 0;
  try { const v = +localStorage.getItem("oqus-ram"); if (RAMS.includes(v)) ram = v; } catch (e) {}
  const mem = () => ram || est || auto;
  const need = m => { const n = parseFloat(String(m.ram).replace(",", ".")); return isFinite(n) ? n : 0; };
  const fit = m => { const e = mem(), n = need(m); return !e || !n ? "" : n <= e * 0.75 ? "ok" : n <= e ? "tight" : "no"; };
  const FIT = { ok: "Подходит", tight: "Впритык", no: "Не хватит ОЗУ" };
  const score = m => ({ ok: 2e3, tight: 1e3 }[fit(m)] || 0) + need(m);
  const best = g => g.models.filter(m => score(m) >= 1e3).sort((a, b) => score(b) - score(a))[0] || null;
  const recommend = () => { for (const f of fams) for (const g of f.generations) { const m = best(g); if (m) return { f, g, m }; } return null; };
  function renderDevice() {
    const E = ram || est || auto;
    $("#dev-v").textContent = [E ? (est && !ram && est !== auto ? "≈ " : "") + E + " " + T("ГБ") + " " + T("ОЗУ") : T("Not detected"), cores ? plural(cores, CORE) : "", mobile ? T("Мобильное устройство") : T("Компьютер")].filter(Boolean).join(" · ");
    $("#dev-n").textContent = ram ? T("Chosen manually.") : !E ? T("Pick your RAM on the right.") : est && est !== auto ? T("Estimated from your hardware — browsers hide RAM above 8 GB. Adjust it on the right if it's off.") : T("Exact — reported by your browser.");
    $("#dev-x").textContent = [info.gpu && "GPU: " + info.gpu, screen.width + "×" + screen.height + (devicePixelRatio > 1 ? " @" + devicePixelRatio + "x" : ""), E && T("Rule of thumb: models up to ≈{0}B parameters (4-bit).").replace("{0}", CAP[E] || "")].filter(Boolean).join(" · ");
    $("#ram-b").innerHTML = [0, ...RAMS].map(v => `<button class="fit-o" type="button" data-ram="${v}" aria-pressed="${v === ram}">${v ? v + " " + T("ГБ") : T("Авто")}</button>`).join("");
    const box = $("#reco"), r = recommend();
    box.hidden = !fams.length;
    if (!fams.length) return;
    box.innerHTML = r
      ? `<span class="reco-k">Рекомендовано</span><strong>${esc(r.m.name)}</strong><span class="reco-d">${esc(r.f.name)} · ${esc(r.g.name)} · ${gb(r.m.sizeGB)}</span><button class="btn sm" type="button" data-goto="${esc(r.g.id)}">Показать</button>`
      : `<span class="reco-d">${mem() ? "Для вашего объёма ОЗУ подходящих моделей пока нет." : "Укажите объём ОЗУ, чтобы получить рекомендацию."}</span>`;
  }
  const gensTotal = fams.reduce((n, f) => n + f.generations.length, 0);
  const modelsTotal = fams.reduce((n, f) => n + f.generations.reduce((k, g) => k + g.models.length, 0), 0);
  const renderStats = () => { $("#stats").innerHTML = `<span class="opt">${plural(fams.length, FAM)}</span><span class="opt">${plural(gensTotal, GEN)}</span><span>${plural(modelsTotal, MOD)}</span>`; };
  renderStats();
  function renderTabs() {
    tabsEl.hidden = !fams.length;
    tabsEl.innerHTML = fams.map(f => {
      const on = f.id === famId;
      return `<button class="tab" type="button" role="tab" id="tab-${esc(f.id)}" aria-selected="${on}" aria-controls="panel" data-fam="${esc(f.id)}" tabindex="${on ? 0 : -1}"><span class="dot" style="--c1:${esc((f.tint || [])[0] || "#9aa1b4")}"></span><span>${esc(f.name)}</span><span class="tab-sub">${plural(f.generations.length, GEN)}</span></button>`;
    }).join("");
  }
  function rowHtml(m, max, isBest) {
    const url = safeUrl(m.url), f = fit(m);
    const dl = url ? `<a class="btn primary sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ICON_DL}Скачать</a>` : '<span class="btn primary sm" aria-disabled="true">Скоро</span>';
    const run = m.run ? '<button class="btn sm" type="button" data-run aria-expanded="false">Запуск</button>' : "";
    const runBox = m.run ? `<div class="m-run" hidden><code>${esc(m.run)}</code><button class="btn sm" type="button" data-copy data-cmd="${esc(m.run)}">Копировать</button></div>` : "";
    const tags = (isBest ? '<span class="chip chip-new">Рекомендовано</span>' : "") + (f ? `<span class="chip chip-${f}">${FIT[f]}</span>` : "") + (m.status ? `<span class="chip">${esc(m.status)}</span>` : "");
    const bar = Number.isFinite(m.sizeGB) ? `<div class="bar" aria-hidden="true"><i style="width:${Math.max(6, Math.round(m.sizeGB / max * 100))}%"></i></div>` : "";
    return `<li class="row${f === "no" ? " over" : ""}${isBest ? " best" : ""}">
      <div class="m-name"><strong>${esc(m.name)}</strong><span>${esc(m.desc)}</span>${tags ? `<div class="tags">${tags}</div>` : ""}</div>
      <dl class="m-specs"><div><dt>Параметры</dt><dd>${esc(m.params)}</dd></div><div><dt>Формат</dt><dd>${esc(m.format)}</dd></div><div><dt>Размер</dt><dd>${gb(m.sizeGB)}${bar}</dd></div><div><dt>ОЗУ</dt><dd>${need(m) ? gb(need(m)) : "—"}</dd></div></dl>
      <div class="m-actions">${dl}${run}</div>${runBox}</li>`;
  }
  function renderPanel(anim) {
    if (!fams.length) {
      panel.innerHTML = '<div class="empty"><h3>Каталог пополняется</h3><p>Первые модели появятся здесь. Совместимость с вашим устройством проверяется автоматически — по объёму оперативной памяти.</p></div>';
      return;
    }
    const f = famOf(famId), g = f.generations.find(x => x.id === genId);
    panel.setAttribute("aria-labelledby", "tab-" + f.id);
    const sizes = g.models.map(m => m.sizeGB).filter(Number.isFinite), max = Math.max(...sizes), lo = Math.min(...sizes);
    const range = !sizes.length ? "—" : lo === max ? gb(lo) : num(lo) + "–" + gb(max);
    const famModels = f.generations.reduce((n, x) => n + x.models.length, 0);
    const st = STATUS[g.status] || ["", "", ""], top = best(g);
    panel.innerHTML = `<div class="fam"><div><h3>${esc(f.name)}</h3><p>${esc(f.blurb)}</p></div><div class="fam-meta">${plural(f.generations.length, GEN)}<br>${plural(famModels, MOD)}</div></div>
      <div class="gens" role="tablist" aria-label="Поколения ${esc(f.name)}">${f.generations.map(x => {
        const s = STATUS[x.status] || ["", "", ""], on = x.id === genId;
        return `<button class="gen${on ? " on" : ""}" type="button" role="tab" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-gen="${esc(x.id)}">${esc(x.name)}<span class="st ${s[2]}"></span></button>`;
      }).join("")}</div>
      <div class="gen-info"><div><div class="gen-title"><h4>${esc(g.name)}</h4>${st[0] ? `<span class="chip ${st[1]}">${st[0]}</span>` : ""}</div><ul class="notes">${(g.notes || []).map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>
        <dl class="gen-meta"><div><dt>Выпуск</dt><dd>${esc(monthYear(g.date))}</dd></div><div><dt>Моделей</dt><dd>${g.models.length}</dd></div><div><dt>Размер</dt><dd>${range}</dd></div></dl></div>
      <ul class="models">${g.models.map(m => rowHtml(m, max, m === top)).join("")}</ul>`;
    if (anim && !reduce && panel.animate) panel.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
  function select(f, g, silent) {
    famId = f; genId = g;
    renderTabs(); renderPanel(true);
    if (!silent) { try { history.replaceState(null, "", "#" + g); } catch (e) {} }
  }
  const focusOn = sel => { const el = $(sel); if (el) el.focus(); };
  function flash(btn, text) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = text; clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = btn.dataset.label; }, 1700);
  }
  function copy(btn) {
    const fallback = () => { const r = document.createRange(); r.selectNodeContents(btn.closest(".m-run").querySelector("code")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); flash(btn, T("Выделено")); };
    try { navigator.clipboard.writeText(btn.dataset.cmd || "").then(() => flash(btn, T("Скопировано")), fallback); } catch (e) { fallback(); }
  }
  panel.addEventListener("click", e => {
    const g = e.target.closest("[data-gen]");
    if (g) { select(famId, g.dataset.gen); focusOn(".gen.on"); return; }
    const r = e.target.closest("[data-run]");
    if (r) { const box = r.closest(".row").querySelector(".m-run"); box.hidden = !box.hidden; r.setAttribute("aria-expanded", String(!box.hidden)); return; }
    const c = e.target.closest("[data-copy]");
    if (c) copy(c);
  });
  device.addEventListener("click", e => {
    const q = e.target.closest("[data-ram]");
    if (!q) return;
    ram = +q.dataset.ram;
    try { localStorage.setItem("oqus-ram", String(ram)); } catch (x) {}
    renderDevice(); renderPanel(false); focusOn(`[data-ram="${ram}"]`);
  });
  $("#reco").addEventListener("click", e => {
    const t = e.target.closest("[data-goto]"), m = t && findGen(t.dataset.goto);
    if (m) { select(m[0].id, m[1].id); panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }
  });
  tabsEl.addEventListener("click", e => { const t = e.target.closest("[data-fam]"); if (t) { const f = famOf(t.dataset.fam); select(f.id, f.generations[0].id); } });
  const arrows = (box, sel, activate) => box.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const items = [...box.querySelectorAll(sel)].filter(b => !b.disabled), i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    activate(items[e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length]);
  });
  arrows(tabsEl, "[data-fam]", b => { const f = famOf(b.dataset.fam); select(f.id, f.generations[0].id); focusOn(`[data-fam="${f.id}"]`); });
  arrows(panel, "[data-gen]", b => { select(famId, b.dataset.gen); focusOn(".gen.on"); });
  addEventListener("hashchange", () => { const m = findGen(location.hash.slice(1)); if (m && m[1].id !== genId) select(m[0].id, m[1].id, true); });
  const fromHash = findGen(location.hash.slice(1));
  if (fromHash) { famId = fromHash[0].id; genId = fromHash[1].id; setTimeout(() => panel.scrollIntoView(), 60); }
  const detect = () => {
    let gpu = "";
    try {
      const c = document.createElement("canvas"), g = c.getContext("webgl") || c.getContext("experimental-webgl"), x = g && g.getExtension("WEBGL_debug_renderer_info");
      if (x) { const p = String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)).replace(/^ANGLE \(|\)$/g, "").split(","); gpu = (p[1] || p[0]).replace(/\s*(Direct3D|vs_|OpenGL|Metal).*$/i, "").trim(); }
      const l = g && g.getExtension("WEBGL_lose_context"); if (l) l.loseContext();
    } catch (x) {}
    const big = /RTX (30[89]0|40[789]0|50[789]0)|RX 7[89]00|M\d (Max|Ultra)|Quadro|Tesla/i.test(gpu), mid = /RTX|GTX 1[06]|RX [5-9]\d00|Arc|Apple M/i.test(gpu), exact = auto && auto < 8;
    let v = exact ? auto : mobile ? (auto || 4) : 8;
    if (!mobile && !exact) { if (cores >= 12 || mid) v = 16; if (cores >= 20 || big) v = 32; }
    est = v; info = { gpu };
  };
  window.__oqusRender = () => { renderStats(); renderTabs(); renderPanel(false); renderDevice(); };
  window.__oqusCheck = () => {
    const d = $("#device"); $("#dev-v").textContent = T("Checking…"); $("#dev-n").textContent = $("#dev-x").textContent = ""; d.setAttribute("aria-busy", "true");
    setTimeout(() => { ram = 0; try { localStorage.removeItem("oqus-ram"); } catch (e) {} detect(); renderDevice(); renderPanel(false); d.removeAttribute("aria-busy"); d.classList.add("done"); setTimeout(() => d.classList.remove("done"), 1300); }, 650);
  };
  detect(); renderTabs(); renderPanel(false); renderDevice();
})();
