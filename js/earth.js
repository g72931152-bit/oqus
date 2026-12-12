(function () {
  var box = document.getElementById("earth"), edge = document.getElementById("edge");
  if (!window.THREE || !box || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  var HOLD = 5000, st = 0, since = null, lost = 0, S = null, bad = false, raf = 0, mx = -1, needLeave = false, dr = null;
  var NZ = "float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p,int o){float a=.5,s=0.,w=0.;for(int i=0;i<6;i++){if(i>=o)break;s+=a*nz(p);w+=a;p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/w;}";
  var VS = "uniform vec3 uL;varying vec3 vP,vN,vV,vL;void main(){vP=position;vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);vV=-m.xyz;vL=vec3(dot(modelViewMatrix[0].xyz,uL),dot(modelViewMatrix[1].xyz,uL),dot(modelViewMatrix[2].xyz,uL));gl_Position=projectionMatrix*m;}";
  var EARTH = "uniform float uT;uniform vec3 uL;varying vec3 vP,vN,vV,vL;" + NZ + "void main(){vec3 p=normalize(vP),n=normalize(vN),V=normalize(vV);" +
    "float h=fbm(p*2.1+4.,6)+(fbm(p*7.,3)-.5)*.1,lat=abs(p.y),land=smoothstep(.54,.56,h),mo=fbm(p*3.+11.,4);" +
    "vec3 oc=mix(vec3(.008,.04,.15),vec3(.03,.22,.45),smoothstep(.3,.55,h)),gr=mix(vec3(.08,.24,.07),vec3(.3,.36,.14),mo);" +
    "vec3 lc=mix(gr,vec3(.66,.52,.32),smoothstep(.5,.72,1.-mo)*(1.-smoothstep(.15,.6,lat)));lc=mix(lc,vec3(.32,.29,.26),smoothstep(.64,.78,h));lc=mix(lc,vec3(.95),smoothstep(.74,.9,h)*.6);" +
    "float ice=smoothstep(.82,.9,lat+(fbm(p*5.,3)-.5)*.12);vec3 al=mix(mix(oc,lc,land),vec3(.93,.96,1.),ice);" +
    "float a=uT*.012;vec3 q=vec3(p.x*cos(a)-p.z*sin(a),p.y,p.x*sin(a)+p.z*cos(a));" +
    "float cl=smoothstep(.5,.8,fbm(q*3.2+7.,5))*(.35+.65*smoothstep(0.,.5,fbm(q*1.3,3)+.3));" +
    "float d=dot(n,uL),df=max(d,0.),day=smoothstep(-.1,.2,d);vec3 c=al*(df*vec3(1.,.97,.9)*1.3+.015);" +
    "vec3 lm=normalize(vL),ps=p+lm*.07,qs=vec3(ps.x*cos(a)-ps.z*sin(a),ps.y,ps.x*sin(a)+ps.z*cos(a));" +
    "float sh=smoothstep(.5,.8,fbm(qs*3.2+7.,4))*(.35+.65*smoothstep(0.,.5,fbm(qs*1.3,3)+.3));c*=1.-.42*sh*day;" +
    "float sp=pow(max(dot(n,normalize(uL+V)),0.),110.)*(1.-land)*(1.-ice);c+=vec3(1.,.93,.8)*sp*(1.-cl)*1.1;c+=vec3(.22,.42,.78)*pow(1.-max(dot(n,V),0.),4.)*(1.-land)*(1.-ice)*day*.3;" +
    "vec3 cc=vec3(1.,.985,.96)*(smoothstep(-.14,.55,d)*1.12+.02)+vec3(.6,.28,.12)*smoothstep(-.1,.1,d)*(1.-smoothstep(.1,.35,d))*.18;c=mix(c,cc,cl*(.78+.2*cl));" +
    "float ct=smoothstep(.6,.8,fbm(p*13.,4))*smoothstep(.5,.6,fbm(p*3.5+2.,3))*land*(1.-ice);c+=vec3(1.,.7,.32)*ct*(1.-day)*(1.-cl*.85)*1.7;" +
    "float fr=pow(1.-max(dot(n,V),0.),3.);vec3 at=mix(vec3(.2,.45,1.),vec3(1.,.5,.25),1.-smoothstep(0.,.3,abs(d)));c+=at*fr*(.1+1.1*smoothstep(-.3,.4,d));gl_FragColor=vec4(c,1.);}";
  var MOON = "uniform vec3 uL;varying vec3 vP,vN,vV;" + NZ + "void main(){vec3 p=normalize(vP),n=normalize(vN);float m=smoothstep(.48,.6,fbm(p*1.7+5.,4)),g=fbm(p*8.,4),cr=1.-smoothstep(0.,.16,abs(fbm(p*15.,2)-.5));" +
    "vec3 al=mix(vec3(.6,.59,.57),vec3(.27,.27,.29),m)*(.72+.5*g)*(1.-.22*cr);float d=dot(n,uL);gl_FragColor=vec4(al*(smoothstep(-.05,.38,d)*1.45+vec3(.012,.016,.026)),1.);}";
  var ATM = "uniform vec3 uL;varying vec3 vP,vN,vV;void main(){vec3 n=normalize(vN);float i=pow(clamp(-n.z,0.,1.),1.3)*2.;float s=.3+.9*clamp(dot(n,uL)+.5,0.,1.);gl_FragColor=vec4(vec3(.3,.6,1.)*s,clamp(i*s*.5,0.,1.));}";
  function go(h) {
    if (h !== "#top" && window.__oqOpen && window.__oqOpen(h)) return;
    if (window.__oqShut) window.__oqShut(true);
    close();
    setTimeout(function () {
      var el = h.length > 1 && document.getElementById(h.slice(1));
      if (el) el.scrollIntoView({ behavior: "smooth" });
      else { location.hash = h; var p = document.getElementById("panel"); if (p) p.scrollIntoView({ behavior: "smooth" }); }
    }, 350);
  }
  function build() {
    if (S || bad) return;
    try {
      var r = new THREE.WebGLRenderer({ canvas: box.querySelector("canvas"), alpha: true, antialias: true });
      var pr0 = Math.min(devicePixelRatio || 1, 1.25); r.setPixelRatio(pr0); r.setClearColor(0, 0);
      var sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 200); cam.position.z = 14;
      var L = new THREE.Vector3(-.8, .28, .4).normalize();
      var mat = function (fs, back) { return new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uL: { value: L } }, vertexShader: VS, fragmentShader: fs,
        side: back ? THREE.BackSide : THREE.FrontSide, transparent: !!back, blending: back ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !back }); };
      var N = 2600, pp = new Float32Array(N * 3), cc = new Float32Array(N * 3);
      for (var i = 0; i < N; i++) {
        var u = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - u * u), b = .4 + Math.random() * .6, t = Math.random();
        pp.set([q * Math.cos(a) * 90, u * 90, q * Math.sin(a) * 90], i * 3);
        cc.set(t < .15 ? [.7 * b, .82 * b, b] : t < .25 ? [b, .85 * b, .7 * b] : [b, b, b], i * 3);
      }
      var sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); sg.setAttribute("color", new THREE.BufferAttribute(cc, 3));
      sc.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .9, depthWrite: false })));
      var g = new THREE.Group(); sc.add(g);
      var tilt = new THREE.Group(); tilt.rotation.z = -.41; g.add(tilt);
      var em = mat(EARTH), earth = new THREE.Mesh(new THREE.SphereGeometry(1.5, 128, 128), em); tilt.add(earth);
      var items = [["Home", "#top"], ["Каталог", "#catalog", "Семейства, поколения и размеры"], ["Совместимость", "#device", "Подбор по вашей ОЗУ"], ["Проверка устройства", "#device", "Ядра, видеокарта, память"], ["GGUF", "#catalog", "Формат файлов моделей"], ["Локально", "#top", "Без облака, на вашем железе"]];
      if (typeof DATA !== "undefined") (DATA.families || []).forEach(function (f) { if (f.generations && f.generations.length) items.push([f.name, "#" + f.generations[0].id]); });
      var pinsEl = document.getElementById("pins"), pins = items.map(function (it, i) {
        var b = document.createElement("button"); b.type = "button"; b.className = "pin"; var pw = document.createElement("span"), p1 = document.createElement("span"); pw.className = "pw"; p1.className = "pt"; p1.textContent = it[0]; pw.appendChild(p1); if (it[2]) { var p2 = document.createElement("span"); p2.className = "ps"; p2.textContent = it[2]; pw.appendChild(p2); } b.appendChild(pw);
        b.addEventListener("click", function () { go(it[1]); }); pinsEl.appendChild(b);
        var la = (i % 2 ? -1 : 1) * (14 + (i * 11) % 22) * Math.PI / 180, lo = .6 + i * 2.2;
        return { b: b, p: new THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)).multiplyScalar(1.51) };
      });
      pinsEl.addEventListener("pointerover", function (e) { if (S) S.hold = !!(e.target.closest && e.target.closest(".pin")); });
      pinsEl.addEventListener("pointerout", function () { if (S) S.hold = false; });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(1.5 * 1.12, 64, 64), mat(ATM, true)));
      var pivot = new THREE.Group(); pivot.rotation.set(.3, 0, -.12); g.add(pivot);
      var moon = new THREE.Mesh(new THREE.SphereGeometry(.4, 64, 64), mat(MOON)); pivot.add(moon);
      var pts = []; for (var k = 0; k <= 128; k++) pts.push(new THREE.Vector3(Math.cos(k / 128 * 6.2832) * 4.6, 0, Math.sin(k / 128 * 6.2832) * 4.6));
      pivot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x9fb0d6, transparent: true, opacity: .16 })));
      S = { pins: pins, hold: false, pr: pr0, n: 0, e: .016, r: r, sc: sc, cam: cam, L: L, em: em, g: g, earth: earth, pivot: pivot, moon: moon, t: 0, spin: 0, yaw: 0, ma: 1, w: 0, h: 0, on: false, last: 0, x: .6, y: -.05, s: .9 };
    } catch (e) { bad = true; S = null; }
  }
  function loop(now) {
    if (!S || !S.on) { raf = 0; return; }
    raf = requestAnimationFrame(loop);
    var dt = Math.min((now - S.last) / 1000, .05); S.last = now; S.t += dt; S.e = S.e * .95 + dt * .05;
    if (++S.n % 60 === 0 && S.e > .03 && S.pr > .75) { S.pr = Math.max(.75, S.pr - .25); S.r.setPixelRatio(S.pr); S.w = 0; }
    if (S.w !== innerWidth || S.h !== innerHeight) { S.w = innerWidth; S.h = innerHeight; S.r.setSize(S.w, S.h, false); S.cam.aspect = S.w / S.h; S.cam.updateProjectionMatrix(); }
    var hw = Math.tan(.2793) * 14 * S.cam.aspect, k = Math.min(1, dt * 2.2), full = st === 2;
    S.x += ((full ? .3 : .6) * hw - S.x) * k; S.y += ((full ? 0 : -.05) - S.y) * k; S.s += ((full ? 1.35 : .9) - S.s) * k;
    S.g.position.set(S.x, S.y, 0); S.g.scale.setScalar(S.s);
    S.L.set(-.8, .28 + Math.sin(S.t * .05) * .1, .4 + Math.sin(S.t * .03) * .25).normalize();
    S.em.uniforms.uT.value = S.t; if (!S.hold) S.spin += dt * .06; S.earth.rotation.y = S.spin + S.yaw;
    S.ma += dt * .12; S.moon.position.set(Math.cos(S.ma) * 4.6, 0, Math.sin(S.ma) * 4.6); S.moon.rotation.y = -S.ma;
    S.r.render(S.sc, S.cam);
    if (full) S.pins.forEach(function (P) {
      var w = S.earth.localToWorld(P.p.clone()), n = w.clone().sub(S.g.position), c = w.clone().project(S.cam);
      P.b.style.visibility = n.dot(S.cam.position.clone().sub(w)) > 0 ? "" : "hidden";
      P.b.style.transform = "translate(" + (c.x * .5 + .5) * S.w + "px," + (-c.y * .5 + .5) * S.h + "px)";
    });
  }
  function set(n) {
    st = n; box.className = n ? "s" + n : ""; box.setAttribute("aria-hidden", String(n !== 2));
    document.body.classList.toggle("e1", n > 0); document.documentElement.dataset.full = n === 2 ? "1" : ""; document.documentElement.style.overflow = n === 2 ? "hidden" : "";
    if (n) { build(); if (S) { S.on = true; if (!raf) { S.last = performance.now(); raf = requestAnimationFrame(loop); } } }
    else setTimeout(function () { if (!st && S) S.on = false; }, 1700);
    if (n === 2) { edge.className = ""; box.querySelector(".ex").focus({ preventScroll: true }); }
  }
  var close = function () { set(0); since = null; needLeave = true; };
  var zone = function () { return mx >= innerWidth * .85 && innerWidth >= 900; };
  addEventListener("pointermove", function (e) { mx = e.clientX; if (!S && !bad && zone()) build(); }, { passive: true });
  document.documentElement.addEventListener("mouseleave", function () { mx = -1; });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && st === 2) close(); });
  box.querySelector(".ex").addEventListener("click", close);
  box.addEventListener("pointerdown", function (e) { if (st === 2 && e.target.tagName === "CANVAS") { dr = e.clientX; box.setPointerCapture(e.pointerId); } });
  box.addEventListener("pointermove", function (e) { if (dr != null && S) { S.yaw += (e.clientX - dr) * .006; dr = e.clientX; } });
  box.addEventListener("pointerup", function () { dr = null; });
  setInterval(function () {
    if (st === 2 || bad) return;
    var now = performance.now(), z = zone() && !document.hidden;
    if (needLeave) { if (!z) needLeave = false; return; }
    if (z) {
      lost = 0; if (since == null) since = now;
      var p = Math.min((now - since) / HOLD, 1);
      edge.style.setProperty("--p", p); edge.className = "on";
      if (p >= 1) { set(st + 1); since = now; }
    } else {
      since = null; edge.style.setProperty("--p", 0); edge.className = "";
      if (st === 1 && (lost += 100) > 1600) set(0);
    }
  }, 100);
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement;
  addEventListener("scroll", function () { root.style.setProperty("--sp", Math.min(scrollY / Math.max(1, root.scrollHeight - innerHeight), 1)); }, { passive: true });
  function meteor() {
    if (!document.hidden && st !== 2 && !reduce) {
      var m = document.createElement("i"); m.className = "met" + (Math.random() < .2 ? " big" : "");
      m.style.cssText = "left:" + (5 + Math.random() * 70) + "vw;top:" + (3 + Math.random() * 40) + "vh;--r:" + (18 + Math.random() * 22) + "deg";
      document.body.appendChild(m); setTimeout(function () { m.remove(); }, 2600);
    }
    setTimeout(meteor, 7000 + Math.random() * 8000);
  }
  setTimeout(meteor, 4000);
})();
