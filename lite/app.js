/* Искра: основная логика. Написано на старом JavaScript (ES5), чтобы работать на старых устройствах. */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  var log = $("log"), input = $("q");

  /* ---------- Разбор текста ---------- */
  var STOP = {};
  ("что такое такой такая такие кто как где когда почему зачем сколько какой какая какое какие это этот и в во на с со по о об а ли же бы то " +
   "мне меня я ты тебя мой моя мое у к за из для не ну пожалуйста расскажи скажи объясни подскажи про делать сделать если можно есть " +
   "очень сильно все всё вообще знаешь найди").split(" ").forEach(function (w) { STOP[w] = 1; });

  var ENDINGS = ("иями ями ами ией ого его ому ему ыми ими ешь ете ить ать ять еть ый ий ой ая яя ое ее ые ие ом ем ах ях ов ев ей ам ям " +
    "ую юю ия ию ии ит ет ут ют ат ят ал ил ел а я о е ы и у ю ь й").split(" ");

  function norm(s) {
    return String(s).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").replace(/^ +| +$/g, "");
  }
  function stem(w) {
    if (w.length > 5) w = w.replace(/(ся|сь)$/, "");
    for (var i = 0; i < ENDINGS.length; i++) {
      var e = ENDINGS[i];
      if (w.length - e.length >= 3 && w.slice(-e.length) === e) return w.slice(0, w.length - e.length);
    }
    return w;
  }
  /* Разные формы одного действия */
  var SAME = { "свар": "вар", "приготов": "вар", "готов": "вар", "лага": "тормоз", "туп": "тормоз" };

  function tokens(s) {
    var parts = norm(s).split(" "), out = [], seen = {};
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i] || STOP.hasOwnProperty(parts[i])) continue;
      var t = stem(parts[i]);
      if (SAME.hasOwnProperty(t)) t = SAME[t];
      if (!seen.hasOwnProperty(t)) { seen[t] = 1; out.push(t); }
    }
    return out;
  }

  /* ---------- Хранилище скачанного и выученного ---------- */
  var learned = [], db = null, LS = "iskra-learned";

  function loadStore(done) {
    function fromLocal() {
      try { learned = JSON.parse(localStorage.getItem(LS)) || []; } catch (e) { learned = []; }
      done();
    }
    if (!window.indexedDB) return fromLocal();
    try {
      var open = indexedDB.open("iskra", 1);
      open.onupgradeneeded = function () { open.result.createObjectStore("kv"); };
      open.onerror = fromLocal;
      open.onsuccess = function () {
        db = open.result;
        var get = db.transaction("kv").objectStore("kv").get("learned");
        get.onsuccess = function () { learned = get.result || []; done(); };
        get.onerror = fromLocal;
      };
    } catch (e) { fromLocal(); }
  }
  function saveStore() {
    try {
      if (db) db.transaction("kv", "readwrite").objectStore("kv").put(learned, "learned");
      else localStorage.setItem(LS, JSON.stringify(learned));
    } catch (e) { say("Память браузера заполнена, новая запись не сохранилась."); }
  }
  function remember(title, answer, src) {
    var key = norm(title.split("|")[0]);
    learned = learned.filter(function (x) { return norm(x.t.split("|")[0]) !== key; });
    learned.push({ t: title, a: answer, src: src || "" });
  }

  /* ---------- Поиск по базе ---------- */
  var variants = [], df = {}, total = 0;

  function rebuild() {
    variants = []; df = {};
    var docs = [], base = window.ISKRA_BASE || [], i;
    /* Свои и скачанные записи идут первыми: при равной оценке они важнее встроенных */
    for (i = learned.length - 1; i >= 0; i--) docs.push(learned[i]);
    for (i = 0; i < base.length; i++) docs.push({ t: base[i][0], a: base[i][1], builtin: true });
    docs.forEach(function (doc) {
      doc.t.split("|").forEach(function (v) {
        var tk = tokens(v);
        variants.push({ n: norm(v), tk: tk, doc: doc });
        tk.forEach(function (t) { df["_" + t] = (df["_" + t] || 0) + 1; });
      });
    });
    total = variants.length;
    var own = learned.length;
    $("count").textContent = "В базе: " + base.length + " встроенных записей и " + own + " скачанных или своих.";
  }
  function idf(t) { return Math.log(1 + total / (1 + (df["_" + t] || 0))); }

  /* Отличаются ли два слова не больше чем одной буквой */
  function oneTypo(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0;
    while (i < a.length && a.charAt(i) === b.charAt(i)) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }
  function fixTypo(t) {
    if (df["_" + t] || t.length < 5) return t;
    for (var k in df) if (df.hasOwnProperty(k) && oneTypo(t, k.slice(1))) return k.slice(1);
    return t;
  }

  function search(q) {
    var nq = norm(q), qt = tokens(q).map(fixTypo), qsum = 0, hits = [], seen = [];
    qt.forEach(function (t) { qsum += idf(t); });
    variants.forEach(function (v) {
      var score = 0, recall = 0;
      if (v.n === nq) { score = 2; recall = 1; }
      else if (qt.length && v.tk.length) {
        var m = 0, vsum = 0;
        v.tk.forEach(function (t) { vsum += idf(t); if (qt.indexOf(t) >= 0) m += idf(t); });
        if (m) { recall = m / qsum; var p = m / vsum; score = 2 * p * recall / (p + recall); }
      }
      if (!score) return;
      var at = seen.indexOf(v.doc);
      if (at < 0) { seen.push(v.doc); hits.push({ doc: v.doc, score: score, recall: recall }); }
      else if (score > hits[at].score) { hits[at].score = score; hits[at].recall = recall; }
    });
    hits.sort(function (a, b) { return b.score - a.score; });
    return hits.filter(function (h) { return h.score >= 0.3; }).slice(0, 3);
  }
  function isGood(h) { return h && h.score >= 0.62 && h.recall >= 0.6; }

  /* ---------- Калькулятор и время ---------- */
  function calc(q) {
    var s = q.toLowerCase().replace(/^\s*(сколько будет|посчитай|вычисли|реши)\s*/, "").replace(/[=?\s]+$/, "");
    s = s.replace(/(\d)\s*%\s*от\s*/g, "$1%*").replace(/,/g, ".").replace(/[×хx]/g, "*").replace(/[÷:]/g, "/").replace(/\s+/g, "");
    if (!/^[\d.+\-*\/^()%]+$/.test(s) || !/\d/.test(s) || !/[+\-*\/^%]/.test(s.slice(1))) return null;
    var i = 0, bad = false;
    function expr() {
      var v = term();
      while (s.charAt(i) === "+" || s.charAt(i) === "-") v = s.charAt(i++) === "+" ? v + term() : v - term();
      return v;
    }
    function term() {
      var v = unary();
      while (s.charAt(i) === "*" || s.charAt(i) === "/") v = s.charAt(i++) === "*" ? v * unary() : v / unary();
      return v;
    }
    function unary() {
      if (s.charAt(i) === "-") { i++; return -unary(); }
      var v = primary();
      if (s.charAt(i) === "^") { i++; v = Math.pow(v, unary()); }
      return v;
    }
    function primary() {
      var v;
      if (s.charAt(i) === "(") { i++; v = expr(); if (s.charAt(i++) !== ")") bad = true; }
      else {
        var m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
        if (!m) { bad = true; i++; return 0; }
        i += m[0].length; v = parseFloat(m[0]);
      }
      if (s.charAt(i) === "%") { i++; v /= 100; }
      return v;
    }
    var r = expr();
    if (bad || i < s.length) return null;
    if (!isFinite(r)) return "Так посчитать нельзя (например, деление на ноль).";
    return "= " + String(parseFloat(r.toPrecision(12))).replace(".", ",");
  }
  function clock(q) {
    var n = norm(q), d = new Date();
    function two(x) { return (x < 10 ? "0" : "") + x; }
    if (/^(сколько (сейчас )?времени|который (сейчас )?час)( сейчас)?$/.test(n)) return "Сейчас " + two(d.getHours()) + ":" + two(d.getMinutes()) + " (по часам устройства).";
    if (/^(какое |какой )?(сегодня )(число|день|дата)$|^(какое|какая) число сегодня$|^какая сегодня дата$/.test(n)) {
      var days = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
      return "Сегодня " + two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear() + ", " + days[d.getDay()] + ".";
    }
    return null;
  }

  /* ---------- Вывод сообщений ---------- */
  function say(text, cls) {
    var box = document.createElement("div");
    box.className = "msg " + (cls || "bot");
    var body = document.createElement("div");
    body.textContent = text;
    box.appendChild(body);
    log.appendChild(box);
    window.scrollTo(0, document.body.scrollHeight);
    return { box: box, set: function (t) { body.textContent = t; window.scrollTo(0, document.body.scrollHeight); } };
  }
  function meta(msg, label) {
    var m = document.createElement("div");
    m.className = "meta";
    m.appendChild(document.createTextNode(label + " "));
    msg.box.appendChild(m);
    return {
      link: function (text, url) {
        var a = document.createElement("a");
        a.textContent = text; a.href = url; a.target = "_blank"; a.rel = "noopener";
        m.appendChild(a);
      },
      button: function (text, fn) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = text; b.onclick = fn;
        m.appendChild(b);
      }
    };
  }
  function webLink(m, q) { m.link("Искать во всём интернете", "https://duckduckgo.com/?q=" + encodeURIComponent(q)); }
  function online() { return navigator.onLine !== false; }

  /* ---------- Википедия ---------- */
  function cleanQuery(q) {
    return q.replace(/^\s*(а |и )?(что такое|кто такой|кто такая|кто такие|что значит|расскажи мне про|расскажи про|расскажи о|расскажи об|найди в интернете|найди|что ты знаешь о|что ты знаешь про)\s+/i, "")
      .replace(/[?!.\s]+$/, "");
  }
  function shorten(t, max) {
    if (t.length <= max) return t;
    var cut = t.slice(0, max), dot = cut.lastIndexOf(". ");
    return dot > max / 3 ? cut.slice(0, dot + 1) : cut + "…";
  }
  function wiki(q, done) {
    var url = "https://ru.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3" +
      "&prop=extracts%7Cinfo&exintro=1&explaintext=1&exlimit=3&inprop=url&gsrsearch=" + encodeURIComponent(cleanQuery(q) || q);
    var x = new XMLHttpRequest(), finished = false;
    function end(res) { if (!finished) { finished = true; done(res); } }
    x.open("GET", url);
    x.timeout = 9000;
    x.onerror = x.ontimeout = function () { end(null); };
    x.onload = function () {
      var list = [];
      try {
        var pages = JSON.parse(x.responseText).query.pages;
        for (var k in pages) if (pages.hasOwnProperty(k) && pages[k].extract) list.push(pages[k]);
      } catch (e) {}
      list.sort(function (a, b) { return a.index - b.index; });
      end(list.length ? list : null);
    };
    x.send();
  }
  function saveArticle(page, question) {
    var title = page.title, words = tokens(title);
    /* Запоминаем и сам вопрос, но только если статья явно про него */
    if (question && tokens(question).some(function (t) { return words.indexOf(t) >= 0; })) title += "|" + question.replace(/\|/g, " ");
    remember(title, shorten(page.extract, 1200), page.fullurl);
  }

  /* ---------- Ответы ---------- */
  var smart = null, busy = false, history = [];

  function setBusy(b) { busy = b; $("send").disabled = b; }

  function showHit(hit, q) {
    var msg = say(hit.doc.a);
    var m = meta(msg, hit.doc.builtin ? "Из базы." : "Из сохранённой базы.");
    if (hit.doc.src) m.link("Источник", hit.doc.src);
    if (!hit.doc.builtin) m.button("Удалить из базы", function () {
      learned = learned.filter(function (x) { return x !== hit.doc; });
      saveStore(); rebuild(); msg.set("Удалено.");
    });
    if (online()) webLink(m, q);
  }
  function showPage(page, q, others, fromBase) {
    var msg = say(page.title + "\n" + shorten(page.extract, 900));
    var m = meta(msg, "Из Википедии, сохранено в базу.");
    m.link("Статья", page.fullurl);
    if (fromBase) m.button("Ответ из базы", function () { showHit(fromBase, q); });
    others.forEach(function (o) {
      m.button("Ещё: " + o.title, function () { saveArticle(o); saveStore(); rebuild(); showPage(o, q, []); });
    });
    webLink(m, q);
  }
  function noAnswer(q, hits) {
    var msg = say(online() ? "Не нашёл ответа. Попробуйте спросить короче." : "Без интернета я этого не знаю.");
    var m = meta(msg, hits.length ? "Может быть, вы об этом:" : "");
    hits.forEach(function (h) {
      m.button(h.doc.t.split("|")[0], function () { showHit(h, q); });
    });
    if (online()) webLink(m, q);
  }

  function askSmart(q, context, source) {
    var msg = say("Думаю…");
    setBusy(true);
    smart.ask(q, context, history, function (t) { msg.set(t); }).then(function (text) {
      msg.set(text || "Не получилось составить ответ.");
      history = [{ role: "user", content: q.slice(0, 300) }, { role: "assistant", content: text.slice(0, 400) }];
      var m = meta(msg, source ? "Ответ нейросети по справке." : "Ответ нейросети без справки — может ошибаться.");
      if (source && source.url) m.link("Источник", source.url);
      if (online()) webLink(m, q);
      setBusy(false);
    })["catch"](function (e) {
      msg.set("Нейросеть не справилась: " + (e && e.message || e));
      setBusy(false);
    });
  }

  function reply(q) {
    var teach = /^\s*запомни[:,]?\s+([^=]+?)\s*=\s*([\s\S]+)$/i.exec(q);
    if (teach) {
      remember(teach[1].replace(/\|/g, " "), teach[2]); saveStore(); rebuild();
      return say("Запомнил.");
    }
    if (/^(помощь|что ты умеешь|что ты можешь)$/.test(norm(q))) {
      return say("Что я умею:\n• отвечать на вопросы по базе (без интернета)\n• искать в Википедии (с интернетом) и запоминать найденное\n• считать: 25*4+10, 15% от 200\n• говорить время и дату\n• учиться: запомни мой город = Стамбул");
    }
    var quick = calc(q) || clock(q);
    if (quick) return say(quick);

    var hits = search(q), best = isGood(hits[0]) ? hits[0] : null;

    /* Очень точное совпадение: отвечаем сразу из базы */
    if (best && best.score >= (best.doc.builtin ? 0.85 : 0.95)) return showHit(best, q);

    function offline() {
      if (smart) {
        var near = hits[0] && hits[0].score >= 0.45 ? hits[0].doc : null;
        return askSmart(q, near ? near.a : "", near ? { url: near.src } : null);
      }
      if (best) return showHit(best, q);
      noAnswer(q, hits);
    }
    if (!online()) return offline();

    var wait = say("Ищу в интернете…");
    setBusy(true);
    wiki(q, function (list) {
      setBusy(false);
      log.removeChild(wait.box);
      if (!list) return offline();
      saveArticle(list[0], q); saveStore(); rebuild();
      if (smart) return askSmart(q, shorten(list[0].extract, 1200), { url: list[0].fullurl });
      showPage(list[0], q, list.slice(1), best);
    });
  }

  $("form").onsubmit = function (e) {
    e.preventDefault();
    var q = input.value.replace(/^\s+|\s+$/g, "");
    if (!q || busy) return;
    input.value = "";
    say(q, "user");
    reply(q);
  };

  /* ---------- Панели ---------- */
  function toggle(id) {
    var el = $(id), open = el.style.display === "block";
    $("pBase").style.display = $("pSmart").style.display = "none";
    el.style.display = open ? "none" : "block";
    window.scrollTo(0, 0);
  }
  $("btnBase").onclick = function () { toggle("pBase"); };
  $("btnSmart").onclick = function () { toggle("pSmart"); };

  $("btnLoad").onclick = function () {
    var list = $("topics").value.split("\n").map(function (s) { return s.replace(/^\s+|\s+$/g, ""); }).filter(Boolean);
    var i = 0, ok = 0, btn = this;
    if (!online()) { $("loadStatus").textContent = "Нужен интернет."; return; }
    btn.disabled = true;
    (function next() {
      if (i >= list.length) {
        saveStore(); rebuild(); btn.disabled = false;
        $("loadStatus").textContent = "Готово: скачано " + ok + " из " + list.length + ".";
        return;
      }
      var topic = list[i++];
      $("loadStatus").textContent = "Скачиваю " + i + " из " + list.length + ": " + topic;
      wiki(topic, function (pages) {
        if (pages) { saveArticle(pages[0], topic); ok++; }
        setTimeout(next, 300);
      });
    })();
  };

  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    if (window.navigator.msSaveBlob) return window.navigator.msSaveBlob(blob, name);
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  $("btnExport").onclick = function () { download("iskra-base.json", JSON.stringify(learned), "application/json"); };
  $("btnImport").onclick = function () { $("fileBase").click(); };
  $("fileBase").onchange = function () {
    var file = this.files[0], el = this;
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var n = 0;
        JSON.parse(r.result).forEach(function (x) {
          if (x && typeof x.t === "string" && typeof x.a === "string") {
            remember(x.t, x.a, /^https:\/\//.test(x.src) ? x.src : ""); n++;
          }
        });
        saveStore(); rebuild(); say("Загружено записей: " + n + ".");
      } catch (e) { say("Это не файл базы."); }
      el.value = "";
    };
    r.readAsText(file);
  };
  $("btnClear").onclick = function () {
    if (!window.confirm("Удалить все скачанные и свои записи?")) return;
    learned = []; saveStore(); rebuild();
  };

  /* Один HTML-файл со всем внутри: открывается на любом устройстве без сайта */
  $("btnSingle").onclick = function () {
    function get(url, done) {
      var x = new XMLHttpRequest();
      x.open("GET", url);
      x.onload = function () { if (x.status === 200) done(x.responseText); else say("Не удалось скачать файл."); };
      x.onerror = function () { say("Не удалось скачать файл."); };
      x.send();
    }
    get("./", function (html) {
      get("base.js", function (base) {
        get("app.js", function (app) {
          function inline(page, name, code) {
            return page.split('<script src="' + name + '"></scr' + 'ipt>').join("<scr" + "ipt>\n" + code.replace(/<\/script/gi, "<\\/script") + "\n</scr" + "ipt>");
          }
          html = html.replace(/<link rel="manifest"[^>]*>/, "");
          download("iskra-offline.html", inline(inline(html, "base.js", base), "app.js", app), "text/html");
        });
      });
    });
  };
  if (location.protocol === "file:") $("btnSingle").style.display = "none";

  /* ---------- Нейросеть (загружается только по кнопке) ---------- */
  var canSmart = location.protocol !== "file:" && !!window.WebAssembly && !!window.caches && "noModule" in document.createElement("script");

  function smartStatus(t) { $("smartStatus").textContent = t; }
  function withSmart(done) {
    if (window.IskraSmart) return done(window.IskraSmart);
    var s = document.createElement("script");
    s.type = "module"; s.src = "smart.js";
    s.onload = function () { done(window.IskraSmart); };
    s.onerror = function () { smartStatus("Не удалось загрузить модуль нейросети."); };
    document.body.appendChild(s);
  }
  function enable(source) {
    smartStatus("Готовлю…");
    $("btnOn").disabled = true;
    withSmart(function (mod) {
      mod.load(source, smartStatus).then(function () {
        smart = mod;
        $("btnOn").disabled = false;
        smartStatus("Нейросеть включена.");
        say("Нейросеть включена. Ответы будут медленнее, зато своими словами.");
      })["catch"](function (e) {
        $("btnOn").disabled = false;
        smartStatus("Не получилось: " + (e && e.message || e) + ". Без нейросети всё продолжает работать.");
      });
    });
  }
  if (!canSmart) {
    $("btnOn").disabled = true; $("fileModel").disabled = true; $("btnDel").disabled = true;
    smartStatus(location.protocol === "file:" ? "Из файла нейросеть не запускается — откройте приложение на сайте." : "Этот браузер слишком старый для нейросети. Остальное работает.");
  }
  $("btnOn").onclick = function () { enable($("model").value); };
  $("fileModel").onchange = function () { if (this.files[0]) enable(this.files[0]); };
  $("btnDel").onclick = function () {
    withSmart(function (mod) { mod.remove().then(function () { smartStatus("Скачанная модель удалена."); }); });
  };

  /* ---------- Старт ---------- */
  function netStatus() { $("net").textContent = online() ? "есть интернет" : "без интернета"; }
  window.addEventListener("online", netStatus);
  window.addEventListener("offline", netStatus);
  netStatus();

  loadStore(function () {
    rebuild();
    say("Привет! Я Искра. Спросите что-нибудь или напишите «помощь».");
    var want = location.hash.slice(1);
    if (want === "mini" || want === "plus") { $("model").value = want; toggle("pSmart"); }
  });

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js");
  }
})();
