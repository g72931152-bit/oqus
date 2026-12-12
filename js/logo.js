(function () {
  var brand = document.querySelector(".brand"), mark = brand && brand.querySelector(".mark"), root = document.getElementById("oqus"), cv = document.getElementById("oq-c");
  if (!brand || !root || !cv || !window.THREE) return;
  var T3 = THREE, R, scene, cam, ball, text, glow, beads = [], ready = false, isOpen = false, raf = 0, last = 0, timer = 0, closeT = 0, lastClose = 0, justOpened = false;
  var B = { o: null, ry: 0, rx: .12, vy: 0, vx: 0 }, N = { o: null, ry: 0, rx: 0, vy: 0, vx: 0 };
  var P = { x: 0, y: 0, tx: 0, ty: 0 }, intro = 0, idle = 0, drag = null, lastT = 0, lX = 0, lY = 0, tap = null, rc = new T3.Raycaster();
  function envTex() {
    var c = document.createElement("canvas"); c.width = 1024; c.height = 512; var g = c.getContext("2d");
    var gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, "#222733"); gr.addColorStop(.46, "#aab3c4"); gr.addColorStop(.5, "#eef2fa"); gr.addColorStop(.55, "#2a2e38"); gr.addColorStop(1, "#07080b");
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    g.shadowColor = "#fff"; g.shadowBlur = 36; g.fillStyle = "#fff";
    [[60, 70, 260, 110], [400, 40, 70, 210], [600, 120, 300, 70], [930, 60, 60, 250], [200, 300, 190, 40], [720, 330, 140, 36]].forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); });
    g.shadowColor = "#fff"; g.fillStyle = "#c9ced8"; g.fillRect(500, 220, 110, 130);
    var t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding;
    var s = new T3.Scene(); s.add(new T3.Mesh(new T3.SphereGeometry(10, 48, 24), new T3.MeshBasicMaterial({ map: t, side: T3.BackSide })));
    var pm = new T3.PMREMGenerator(R), rt = pm.fromScene(s); pm.dispose(); t.dispose();
    return rt.texture;
  }
  function V(x, y) { return new T3.Vector3(x, y, 0); }
  function arc(cx, cy, r, a0, a1, n) { var o = []; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push(V(cx + r * Math.cos(a), cy + r * Math.sin(a))); } return o; }
  function line(x0, y0, x1, y1, n) { var o = []; for (var i = 0; i <= n; i++) { var u = i / n; o.push(V(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)); } return o; }
  function ell(rx, ry, n) { var o = []; for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; o.push(V(rx * Math.cos(a), ry * Math.sin(a))); } return o; }
  function build() {
    R = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.outputEncoding = T3.sRGBEncoding; R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setClearColor(0x000000, 0);
    var env = envTex(); scene = new T3.Scene(); cam = new T3.PerspectiveCamera(30, 1, .1, 60);
    function steel(color, rough) { return new T3.MeshPhysicalMaterial({ color: color, metalness: 1, roughness: rough, clearcoat: .4, clearcoatRoughness: .15, envMap: env, envMapIntensity: 1.25 }); }
    ball = new T3.Group(); ball.rotation.order = "YXZ"; ball.position.y = .95; scene.add(ball); B.o = ball;
    ball.add(new T3.Mesh(new T3.SphereGeometry(1, 128, 96), steel(0xd5dae3, .17)));
    var tilt = new T3.Group(); tilt.rotation.z = -.78; ball.add(tilt);
    [[1.56, 1.25, 0], [1.7, 1.08, .1]].forEach(function (d, i) {
      var m = new T3.Mesh(new T3.TorusGeometry(d[0], .03, 20, 220), steel(0x9aa1ae, .14)); m.rotation.x = d[1]; m.rotation.y = d[2]; tilt.add(m);
    });
    text = new T3.Group(); text.rotation.order = "YXZ"; text.position.set(0, -1.55, 0); text.scale.setScalar(.714); scene.add(text); N.o = text;
    var tm = new T3.MeshPhysicalMaterial({ color: 0xd9dce3, metalness: .9, roughness: .3, clearcoat: .35, clearcoatRoughness: .2, envMap: env, envMapIntensity: 1.2 });
    function tube(p, closed, r) { return new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(p, closed), closed ? 120 : 200, r || .14, 28, closed), tm); }
    function cap(p, r) { var m = new T3.Mesh(new T3.SphereGeometry(r || .14, 28, 20), tm); m.position.copy(p); return m; }
    var half = Math.PI / 2;
    var U = line(-.38, .5, -.38, -.12, 10).concat(arc(0, -.12, .38, Math.PI, 2 * Math.PI, 36).slice(1), line(.38, -.12, .38, .5, 10).slice(1));
    var S = arc(0, .25, .25, .436, 4.712, 40).concat(arc(0, -.25, .25, half, -2.79, 40).slice(1));
    var letters = [
      [1.12, function (g) { g.add(tube(ell(.42, .5, 72), true)); }],
      [1.12, function (g) { g.add(tube(ell(.42, .5, 72), true)); g.add(tube(line(.14, -.12, .5, -.55, 12), false, .12)); g.add(cap(V(.14, -.12), .12)); g.add(cap(V(.5, -.55), .12)); }],
      [1.04, function (g) { g.add(tube(U, false)); g.add(cap(U[0])); g.add(cap(U[U.length - 1])); }],
      [.78, function (g) { g.add(tube(S, false)); g.add(cap(S[0])); g.add(cap(S[S.length - 1])); }]
    ], GAP = .14, tot = GAP * 3, x = 0;
    letters.forEach(function (l) { tot += l[0]; });
    letters.forEach(function (l) { var g = new T3.Group(); g.position.x = x + l[0] / 2 - tot / 2; l[1](g); text.add(g); x += l[0] + GAP; });
    scene.add(new T3.AmbientLight(0xffffff, .25));
    var key = new T3.DirectionalLight(0xffffff, 1.1); key.position.set(-4, 5, 6); scene.add(key);
    glow = new T3.PointLight(0xffffff, 1.1, 0, 2); glow.position.set(1.5, 3.2, 5); scene.add(glow);
    ready = true; snapshot();
  }
  function snapshot() {
    try {
      var c2 = new T3.PerspectiveCamera(30, 1, .1, 60); c2.position.set(0, .95, 5.6); c2.lookAt(0, .95, 0);
      R.setPixelRatio(1); R.setSize(192, 192, false); text.visible = false; ball.rotation.set(.12, -.25, 0);
      R.render(scene, c2); var url = cv.toDataURL("image/png"); text.visible = true;
      if (mark && url.length > 2000) { mark.style.backgroundImage = "url(" + url + ")"; mark.classList.add("m3d"); }
    } catch (e) { text.visible = true; }
  }
  function fit() {
    var w = cv.clientWidth || 400, h = cv.clientHeight || 400, a = w / h, t = Math.tan(15 * Math.PI / 180);
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.setSize(w, h, false);
    var d = Math.max(2.5 / t, 1.95 / (t * a)) * 1.12;
    cam.aspect = a; cam.position.set(0, .25, d); cam.lookAt(0, .25, 0); cam.updateProjectionMatrix();
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    var dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    intro = Math.max(0, intro - dt / 1.7); var e = intro * intro * intro;
    [B, N].forEach(function (s) { if (s !== drag) { s.ry += s.vy * dt; s.rx += s.vx * dt; var k = Math.exp(-2.6 * dt); s.vy *= k; s.vx *= k; } });
    if (!drag) idle += dt; var f = Math.min(1, Math.max(0, idle - 1.2));
    B.ry += .25 * f * dt; B.rx = Math.max(-1.3, Math.min(1.3, B.rx));
    if (drag !== N) { N.rx += (0 - N.rx) * (1 - Math.exp(-2 * dt)); N.ry += (Math.round(N.ry / (2 * Math.PI)) * 2 * Math.PI - N.ry) * (1 - Math.exp(-1.1 * dt)) * f; }
    N.rx = Math.max(-.9, Math.min(.9, N.rx));
    ball.rotation.set(B.rx, B.ry - e * 2.8, 0);
    text.rotation.set(N.rx, N.ry + Math.sin(now / 1000 * .8) * .28 * f - e * 1.2, 0);
    P.x += (P.tx - P.x) * .08; P.y += (P.ty - P.y) * .08; glow.position.set(P.x * 4.5, P.y * 3.5 + 1.5, 5);
    R.render(scene, cam);
  }
  function ndc(ev) { var r = cv.getBoundingClientRect(); return new T3.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height * 2 - 1)); }
  cv.addEventListener("pointerdown", function (ev) {
    var p = ndc(ev); rc.setFromCamera(p, cam); var hit = rc.intersectObjects([ball, text], true)[0], s = p.y < -.25 ? N : B;
    if (hit) for (var o = hit.object; o; o = o.parent) { if (o === text) { s = N; break; } if (o === ball) { s = B; break; } }
    drag = s; s.vy = s.vx = 0; lastT = ev.timeStamp; lX = ev.clientX; lY = ev.clientY; tap = { h: !!hit, x: ev.clientX, y: ev.clientY, t: ev.timeStamp }; idle = 0; cv.classList.add("g");
    try { cv.setPointerCapture(ev.pointerId); } catch (x) {}
  });
  cv.addEventListener("pointermove", function (ev) {
    var p = ndc(ev); P.tx = p.x; P.ty = p.y;
    if (!drag) return;
    var dx = ev.clientX - lX, dy = ev.clientY - lY, dt = Math.max(.008, (ev.timeStamp - lastT) / 1000); lastT = ev.timeStamp; lX = ev.clientX; lY = ev.clientY;
    drag.ry += dx * .009; drag.rx += dy * .009;
    drag.vy = Math.max(-12, Math.min(12, .6 * drag.vy + .4 * dx * .009 / dt)); drag.vx = Math.max(-12, Math.min(12, .6 * drag.vx + .4 * dy * .009 / dt));
  });
  function release() { drag = null; idle = 0; cv.classList.remove("g"); }
  cv.addEventListener("pointerup", function (ev) { var k = tap; tap = null; release(); if (k && !k.h && Math.hypot(ev.clientX - k.x, ev.clientY - k.y) < 6 && ev.timeStamp - k.t < 400) close(); }); cv.addEventListener("pointercancel", release);
  function open() {
    if (isOpen || !ready) return;
    var ee = document.getElementById("earth"); if (ee && ee.classList.contains("s2")) return;
    isOpen = true; clearTimeout(closeT); root.setAttribute("aria-hidden", "false");
    fit(); intro = 1; idle = 0; B.vy = N.vy = 0; B.ry = -.5; N.ry = 0; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    requestAnimationFrame(function () { root.classList.add("on"); });
    setTimeout(function () { var b = root.querySelector(".oq-x"); if (isOpen && b) b.focus({ preventScroll: true }); }, 700);
  }
  function close() {
    if (!isOpen) return; isOpen = false; lastClose = performance.now(); root.classList.remove("on"); root.setAttribute("aria-hidden", "true"); release();
    closeT = setTimeout(function () { cancelAnimationFrame(raf); }, 950);
    try { brand.focus({ preventScroll: true }); } catch (x) {}
  }
  root.addEventListener("click", function (ev) { if (ev.target === root || ev.target.closest(".oq-x")) close(); });
  root.addEventListener("wheel", function (ev) { ev.preventDefault(); }, { passive: false });
  addEventListener("keydown", function (ev) { if (ev.key === "Escape" && isOpen) close(); });
  addEventListener("resize", function () { if (isOpen) fit(); });
  function disarm() { clearTimeout(timer); brand.classList.remove("charging"); }
  function go() { disarm(); justOpened = true; setTimeout(function () { justOpened = false; }, 900); open(); }
  brand.addEventListener("pointerenter", function (ev) {
    if (ev.pointerType === "touch" || performance.now() - lastClose < 1500) return;
    disarm(); brand.classList.add("charging"); timer = setTimeout(go, 2000);
  });
  brand.addEventListener("pointerleave", disarm);
  brand.addEventListener("pointerdown", function (ev) { if (ev.pointerType === "touch") { clearTimeout(timer); timer = setTimeout(go, 550); } });
  ["pointerup", "pointercancel"].forEach(function (n) { brand.addEventListener(n, function (ev) { if (ev.pointerType === "touch") clearTimeout(timer); }); });
  brand.addEventListener("contextmenu", function (ev) { if (ev.pointerType === "touch" || justOpened) ev.preventDefault(); });
  brand.addEventListener("click", function (ev) { ev.preventDefault(); if (!justOpened) go(); });
  var UI2 = "a,button,input,select,textarea,.row,.panel,.device,.reco,.tabs,.top,.foot,.copy,#earth,#oqus";
  document.addEventListener("selectstart", function (ev) { var t = ev.target.nodeType === 3 ? ev.target.parentElement : ev.target; if (t && t.closest && !t.closest(UI2)) ev.preventDefault(); });
  document.addEventListener("mousedown", function (ev) { if (ev.detail > 1 && ev.target.closest && !ev.target.closest(UI2)) ev.preventDefault(); });
  function init() { try { build(); } catch (e) { ready = false; } }
  function later() { (window.requestIdleCallback || function (f) { setTimeout(f, 400); })(init, { timeout: 2500 }); }
  if (document.readyState === "complete") later(); else addEventListener("load", later);
})();
