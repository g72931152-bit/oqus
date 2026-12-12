(function () {
  var canvas = document.getElementById("cosmos");
  if (!window.THREE) return;
  setTimeout(function () { try { init(); } catch (err) { console.warn("Cosmos disabled:", err); } }, 40);
  function init() {
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: (window.devicePixelRatio || 1) < 1.5, powerPreference: "default" }); }
    catch (e) { return; }
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var small = Math.min(innerWidth, innerHeight) < 700;
    var lite = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    var PR = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
    renderer.setPixelRatio(PR);
    renderer.setClearColor(0x050608, 1);
    renderer.outputEncoding = THREE.sRGBEncoding;
    var scene = new THREE.Scene();
    var CAM = 12;
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    camera.position.z = CAM;
    function hash(x, y, z) {
      var h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483629);
      h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }
    function sm(t) { return t * t * (3 - 2 * t); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function vnoise(x, y, z) {
      var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
      return lerp(
        lerp(lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), xf), lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), xf), yf),
        lerp(lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), xf), lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), xf), yf), zf);
    }
    function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
    function glowTex(stops) {
      var c = document.createElement("canvas"); c.width = c.height = 256;
      var g = c.getContext("2d"), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }
    function glow(stops, size, z) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(stops), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.scale.set(size, size, 1); s.position.z = z; return s;
    }
    var TAU = 6.28318;
    var shaded = [];
    var NOISE = [
      "float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}",
      "float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);",
      "return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),",
      "mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}",
      "float fbm(vec3 p,int o){float a=.5,s=0.,w=0.;for(int i=0;i<6;i++){if(i>=o)break;s+=a*nz(p);w+=a;p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/w;}"
    ].join("\n");
    var MAIN = [
      "void main(){vec3 p=normalize(vP),n=normalize(vN);float f=clamp(n.z,0.,1.);vec3 c=surface(p,f);",
      "if(SELF<.5){float d=dot(n,uL),l=smoothstep(-.2,.55,d),t=smoothstep(-.05,.22,d)*(1.-smoothstep(.18,.5,d));c*=(vec3(.02,.03,.055)+l*vec3(1.,.96,.9))*mix(.5,1.,pow(f,.3));c+=vec3(.55,.24,.12)*t*.07;c=c/(1.+.12*c)*1.08;}",
      "gl_FragColor=vec4(c,1.);}"
    ].join("\n");
    function shade(src, self) {
      var m = new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uL: { value: new THREE.Vector3(-6, 4, 8).normalize() } },
        vertexShader: "varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform float uT;uniform vec3 uL;varying vec3 vP;varying vec3 vN;\n" + NOISE + "\n" + src + "\n" + MAIN.replace("SELF", self ? "1." : "0.")
      });
      shaded.push(m); return m;
    }
    function gas(o) {
      return [
        "vec3 surface(vec3 p,float f){",
        "vec3 r=p;float a=uT*.0012*sin(p.y*7.);r.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*r.xz;",
        "float lat=p.y,w=fbm(vec3(r.x*2.2,lat*" + o.k + ",r.z*2.2),4)-.5;",
        "float t=fbm(vec3(r.x*6.,lat*" + o.tk + ",r.z*6.)+w*1.5,4);",
        "float b=lat*" + o.f + "+w*" + o.w + "+t*.8;",
        "float band=mix(sin(b)*.5+.5,sin(b*2.3+1.)*.5+.5,.3);",
        "vec3 c=mix(" + o.c0 + "," + o.c1 + ",smoothstep(.15,.55,band));",
        "c=mix(c," + o.c2 + ",smoothstep(.55,.95,band));",
        "c*=.9+.2*fbm(vec3(r.x*18.,lat*70.,r.z*18.),3);",
        o.extra,
        "return c;}"
      ].join("\n");
    }
    var JUPITER = gas({ k: "9.", tk: "34.", f: "20.", w: "2.2", c0: "vec3(.52,.34,.24)", c1: "vec3(.78,.60,.42)", c2: "vec3(.93,.86,.72)",
      extra: "float dl=mod(atan(p.z,p.x)-2.+3.14159,6.28318)-3.14159;vec2 s=vec2(dl/.2,(lat+.26)/.085);float q=dot(s,s);" +
             "c=mix(c,mix(vec3(.62,.27,.17),vec3(.82,.47,.32),fbm(vec3(s*2.,1.),3)),(1.-smoothstep(.15,1.,q))*.92);" });
    var SATURN = gas({ k: "6.", tk: "20.", f: "9.", w: "1.2", c0: "vec3(.66,.56,.40)", c1: "vec3(.80,.70,.50)", c2: "vec3(.94,.86,.66)",
      extra: "c=mix(c,vec3(.5,.55,.6),smoothstep(.7,1.,abs(lat))*.35);" });
    var MARS = [
      "vec3 surface(vec3 p,float f){float h=fbm(p*2.4+3.,5),g=fbm(p*7.+1.,4),d=fbm(p*24.,3);",
      "vec3 c=mix(vec3(.72,.38,.23),vec3(.35,.19,.14),smoothstep(.46,.62,h));",
      "c=mix(c,vec3(.88,.60,.42),smoothstep(.55,.78,g)*.55);c*=.78+.44*d;",
      "float cap=abs(p.y)-.9-(g-.5)*.06;return mix(c,vec3(.95,.93,.9),smoothstep(0.,.02,cap));}"
    ].join("\n");
    var SUN = [
      "vec3 surface(vec3 p,float f){float g=fbm(p*10.+uT*.04,4),m=fbm(p*3.-uT*.015,3);float k=clamp(g*.9+m*.6-.25,0.,1.);",
      "vec3 c=mix(vec3(1.,.42,.06),vec3(1.,.9,.62),k);float s=smoothstep(.64,.72,fbm(p*2.+vec3(9.,0.,4.),3));",
      "return c*mix(.62,1.,pow(f,.45))+vec3(1.,.45,.1)*pow(1.-f,3.)*.5;}"
    ].join("\n");
    function orbit(R) {
      var N = 256, pos = new Float32Array((N + 1) * 3), ang = new Float32Array(N + 1);
      for (var i = 0; i <= N; i++) { var a = i / N * TAU; pos.set([Math.cos(a) * R, Math.sin(a) * R, 0], i * 3); ang[i] = a; }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aA", new THREE.BufferAttribute(ang, 1));
      return new THREE.Line(g, new THREE.ShaderMaterial({
        uniforms: { uA: { value: 0 } },
        vertexShader: "attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform float uA;varying float vA;void main(){float d=mod(uA-vA,6.28318)/6.28318;gl_FragColor=vec4(.72,.78,.92,.07+.5*pow(1.-d,6.));}",
        transparent: true, depthWrite: false
      }));
    }
    function band(t, a, b, e) { return sm(clamp01((t - a) / e)) * sm(clamp01((b - t) / e)); }
    function ringTex() {
      var w = 4096, c = document.createElement("canvas"); c.width = w; c.height = 2;
      var g = c.getContext("2d");
      for (var x = 0; x < w; x++) {
        var t = x / w;
        var a = 0.22 * band(t, 0.02, 0.14, 0.02) + 0.82 * band(t, 0.14, 0.5, 0.015) + 0.62 * band(t, 0.57, 0.92, 0.015);
        a *= 1 - 0.85 * band(t, 0.86, 0.875, 0.004);
        var s = 0.72 + 0.28 * vnoise(t * 90, 1.5, 0) + 0.12 * vnoise(t * 1400, 7, 0);
        g.fillStyle = "rgba(" + Math.round(220 * s) + "," + Math.round(196 * s) + "," + Math.round(152 * s) + "," + clamp01(a * s).toFixed(3) + ")";
        g.fillRect(x, 0, 1, 2);
      }
      var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = renderer.capabilities.getMaxAnisotropy(); return tx;
    }
    var layers = [];
    function layer(app, z, sc) {
      var g = new THREE.Group(); scene.add(g);
      var L = { g: g, app: app, z: z, D: CAM - z, sc: sc, fx: 0, fy: 0, base: new THREE.Vector3(0, 0, z) };
      layers.push(L); return L;
    }
    function atmosphere(color, k, scale) {
      var m = new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color(color) }, k: { value: k }, uL: { value: new THREE.Vector3(-6, 4, 8).normalize() } },
        vertexShader: "varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform vec3 c;uniform float k;uniform vec3 uL;varying vec3 vN;void main(){float i=pow(clamp(-dot(vN,vec3(0.,0.,1.)),0.,1.),1.6)*k*(.3+.7*smoothstep(-.9,.4,dot(vN,uL)));gl_FragColor=vec4(c*i,i);}",
        side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
      });
      return new THREE.Mesh(new THREE.SphereGeometry(scale, 48, 48), m);
    }
    function stars(n, box, size, speed, tw) {
      var pos = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n), col = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * box[0]; pos[i * 3 + 1] = (Math.random() - 0.5) * box[1]; pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
        sz[i] = size[0] + Math.pow(Math.random(), 3) * (size[1] - size[0]);
        ph[i] = Math.random() * TAU;
        var t = Math.random(), c = t < 0.12 ? [0.68, 0.8, 1] : t < 0.2 ? [1, 0.84, 0.68] : [0.9, 0.93, 1];
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aS", new THREE.BufferAttribute(sz, 1));
      geo.setAttribute("aP", new THREE.BufferAttribute(ph, 1));
      geo.setAttribute("aC", new THREE.BufferAttribute(col, 3));
      var mat = new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uPR: { value: PR } },
        vertexShader: "attribute float aS;attribute float aP;attribute vec3 aC;uniform float uT;uniform float uPR;varying vec3 vC;varying float vA;void main(){vC=aC;vA=.6+.4*sin(uT*" + (reduce ? "0.0" : speed.toFixed(2)) + "+aP);gl_PointSize=aS*uPR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.05,.5,d));gl_FragColor=vec4(vC,a*vA*" + tw.toFixed(2) + ");}",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      var p = new THREE.Points(geo, mat); p.frustumCulled = false;
      starMats.push(mat); return p;
    }
    var starMats = [];
    var k = small || lite ? 0.5 : 1;
    var farL = layer(0.12, -130, 0.1); farL.g.add(stars(Math.round(3200 * k), [340, 170], [1.0, 2.0], 0.9, 0.9));
    var midL = layer(0.35, -70, 0.3); midL.g.add(stars(Math.round(1300 * k), [210, 120], [1.6, 3.0], 1.4, 1));
    var nearL = layer(0.8, -36, 0.6); nearL.g.add(stars(Math.round(260 * k), [120, 80], [2.4, 4.2], 1.9, 1));
    var NEB = [[[.05,.12,.42],[.3,.1,.5],[0,.36,.46]], [[.38,.06,.3],[.08,.1,.45],[.52,.2,.1]], [[0,.26,.32],[.05,.14,.42],[.36,.16,.46]], [[.42,.13,.05],[.26,.05,.32],[.05,.2,.42]]];
    var nebU = { uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() } };
    var nebMat = new THREE.ShaderMaterial({ uniforms: nebU, depthWrite: false,
      vertexShader: "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform float uT;uniform vec3 uA,uB,uC;varying vec2 vU;\n" + NOISE + "\n" +
        "void main(){vec2 q=vU*vec2(3.4,1.9);float t=uT*.003;float w=fbm(vec3(q*.8+t,1.),4);float n=fbm(vec3(q*1.7+w*2.2,3.+t),5);" +
        "float d=smoothstep(.5,.78,fbm(vec3(q*3.1-w,9.),4));float b=exp(-pow((vU.y-.5-.32*(vU.x-.5))*3.4,2.));" +
        "vec3 c=(mix(uA,uB,n)*n*n*2.2+uC*w*w*w*.9)*(.28+1.1*b);c*=1.-.65*d*b;c+=vec3(.9,.85,1.)*pow(fbm(vec3(q*40.,5.),2),6.)*b*.5;" +
        "gl_FragColor=vec4(c*.62,1.);}" });
    var nebRT = null, nebScene = null, nebCam = null, nebN = 0, neb;
    try {
      nebRT = new THREE.WebGLRenderTarget(640, 360, { depthBuffer: false, stencilBuffer: false });
      nebCam = new THREE.OrthographicCamera(-.5, .5, .5, -.5, -1, 1);
      nebScene = new THREE.Scene();
      nebScene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), nebMat));
      neb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { map: { value: nebRT.texture } }, depthWrite: false,
        vertexShader: "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform sampler2D map;varying vec2 vU;void main(){gl_FragColor=texture2D(map,vU);}" }));
    } catch (e) {
      nebRT = null;
      neb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), nebMat);
    }
    neb.scale.set(430, 240, 1); neb.position.z = -180; neb.renderOrder = -10; scene.add(neb);
    function nebTick(t) {
      var x = t / 40, i = Math.floor(x) % NEB.length, f = sm(clamp01((x % 1 - .8) / .2)), a = NEB[i], b = NEB[(i + 1) % NEB.length];
      ["uA", "uB", "uC"].forEach(function (n, j) { nebU[n].value.setRGB(lerp(a[j][0], b[j][0], f), lerp(a[j][1], b[j][1], f), lerp(a[j][2], b[j][2], f)); });
      nebU.uT.value = t; neb.position.x = -mx * 4; neb.position.y = my * 2.5;
    }
    nebTick(0);
    var sunL = layer(0.25, -30, 0.9);
    var sun = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), shade(SUN, true));
    sun.scale.setScalar(5);
    var sunGlowA = glow([[0, "rgba(255,238,195,.98)"], [.22, "rgba(255,165,60,.6)"], [.55, "rgba(255,110,30,.16)"], [1, "rgba(255,90,20,0)"]], 24, -6);
    var sunGlowB = glow([[0, "rgba(255,150,70,.22)"], [.5, "rgba(255,120,60,.07)"], [1, "rgba(255,100,40,0)"]], 62, -8);
    sunL.g.add(sunGlowB, sunGlowA, sun);
    var satL = layer(0.5, -10, 1.4);
    var sat = new THREE.Group(); satL.g.add(sat);
    var tilt = new THREE.Group(); tilt.rotation.set(0.42, 0, -0.32); sat.add(tilt);
    var satMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), shade(SATURN));
    tilt.add(satMesh); tilt.add(atmosphere(0xe8cf9a, 0.9, 1.1));
    var rg = new THREE.RingGeometry(1.28, 2.3, 128, 1), rp = rg.attributes.position, ruv = rg.attributes.uv, rv = new THREE.Vector3();
    for (var i = 0; i < rp.count; i++) { rv.fromBufferAttribute(rp, i); ruv.setXY(i, (rv.length() - 1.28) / (2.3 - 1.28), 0.5); }
    var ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = Math.PI / 2; tilt.add(ring);
    var jupL = layer(0.75, 0, 2.2);
    var jup = new THREE.Group(); jupL.g.add(jup); jup.rotation.z = 0.05;
    var jupMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 128), shade(JUPITER));
    jup.add(jupMesh); jup.add(atmosphere(0xe0b27a, 0.8, 1.12));
    var pivot = new THREE.Group(); pivot.rotation.set(1.3, 0, -0.1); jup.add(pivot);
    var moons = [[1.55, 0.07, 0xe8cf86, 0.9], [1.95, 0.06, 0xe6e2d8, 0.6], [2.45, 0.1, 0x9a8f84, 0.38], [3.0, 0.085, 0x7d746c, 0.22]].map(function (d) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(d[1], 24, 24), new THREE.MeshStandardMaterial({ color: d[2], roughness: 1 }));
      pivot.add(m); return { m: m, R: d[0], s: d[3], a: Math.random() * TAU };
    });
    [1.55, 1.95, 2.45, 3.0].forEach(function (R, i) { var o = orbit(R); pivot.add(o); moons[i].mat = o.material; });
    var marsL = layer(1.3, 4, 3.2);
    var mars = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), shade(MARS));
    mars.add(atmosphere(0xff9a60, 0.7, 1.1)); marsL.g.add(mars);
    var key = new THREE.DirectionalLight(0xffe6c2, 1.9); key.position.set(-6, 4, 8); scene.add(key);
    var rim = new THREE.DirectionalLight(0x7aa0ff, 0.28); rim.position.set(8, -2, -6); scene.add(rim);
    scene.add(new THREE.AmbientLight(0x1a2438, 0.6));
    var halfH = Math.tan(THREE.MathUtils.degToRad(20)) * CAM, halfW = halfH;
    function layout() {
      var w = innerWidth, h = innerHeight, asp = w / h;
      renderer.setSize(w, h, false);
      camera.aspect = asp; camera.updateProjectionMatrix();
      halfW = halfH * asp;
      var portrait = asp < 0.95;
      var set = function (L, fx, fy) { L.fx = fx; L.fy = fy; };
      if (portrait) {
        set(jupL, 0.42, 0.6); set(satL, -0.62, 0.88); set(sunL, -0.95, 0.92); set(marsL, 0.62, -0.7);
        jup.scale.setScalar(Math.min(halfH * 0.4, halfW * 0.5)); sat.scale.setScalar(0.6);
      } else {
        set(jupL, 0.5, -0.1); set(satL, 0.84, 0.7); set(sunL, -0.88, 0.82); set(marsL, -0.5, -0.62);
        jup.scale.setScalar(Math.min(halfH * 0.55, halfW * 0.6)); sat.scale.setScalar(0.75);
      }
      sun.scale.setScalar(5);
      mars.scale.setScalar(portrait ? 0.26 : 0.34);
      starMats.forEach(function (m) { m.uniforms.uPR.value = PR; });
    }
    var pending = false;
    addEventListener("resize", function () { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; layout(); }); });
    layout();
    var tx = 0, ty = 0, mx = 0, my = 0, spT = 0, sp = 0;
    addEventListener("pointermove", function (e) { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    document.documentElement.addEventListener("mouseleave", function () { tx = 0; ty = 0; });
    addEventListener("scroll", function () { spT = Math.min(scrollY / Math.max(1, innerHeight), 1.6); }, { passive: true });
    var tipEl = document.getElementById("tip"), tipT;
    function tip(h, txt) { if (!tipEl) return; tipEl.innerHTML = "<b>" + h + "</b> " + txt; tipEl.classList.add("on"); clearTimeout(tipT); tipT = setTimeout(function () { tipEl.classList.remove("on"); }, 3800); }
    var bodies = [{ o: sun, b: 5 }, { o: jupMesh, b: 1 }, { o: satMesh, b: 1 }, { o: mars, b: 0.34 }].map(function (d) { d.x = d.v = d.h = 0; return d; });
    var FACTS = [["Солнце", "Поверхность около 5 500 °C. Свет идёт до Земли 8 минут."], ["Юпитер", "Красному пятну больше 300 лет. Луны разгоняются."], ["Сатурн", "Плотность ниже воды — он бы плавал."], ["Марс", "Гора Олимп втрое выше Эвереста."]];
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sph = new THREE.Sphere(), v3 = new THREE.Vector3(), tp = new THREE.Vector3();
    var meshes = bodies.map(function (d) { return d.o; });
    var hov = -1, overBg = true, fc2 = 0, ev = -1, boost = 0, sq = 0, sqv = 0, psy = scrollY, lx = -1, ly = -1;
    function hit() {
      ndc.set(lx / innerWidth * 2 - 1, -(ly / innerHeight * 2 - 1)); ray.setFromCamera(ndc, camera);
      var best = -1, bd = 1e9;
      meshes.forEach(function (m, i) {
        sph.center.setFromMatrixPosition(m.matrixWorld); sph.radius = v3.setFromMatrixScale(m.matrixWorld).x * (i === 2 ? 1.8 : 1.04);
        if (ray.ray.intersectSphere(sph, tp)) { var d = tp.distanceTo(camera.position); if (d < bd) { bd = d; best = i; } }
      });
      return best;
    }
    var UI = "a,button,input,select,textarea,.row,.panel,.device,.reco,.tabs,.top,.foot,.copy,#earth";
    var free = function (el) { return !(el && el.closest && el.closest(UI)) && !document.body.classList.contains("e1"); };
    addEventListener("pointermove", function (e) { lx = e.clientX; ly = e.clientY; overBg = free(e.target); }, { passive: true });
    addEventListener("click", function (e) {
      if (!free(e.target)) return;
      lx = e.clientX; ly = e.clientY; var i = hit(); if (i < 0) return;
      bodies[i].v += i ? 2.6 : 1.5; tip(FACTS[i][0], FACTS[i][1]);
      if (i === 1) boost = 1;
    });
    var lastAct = performance.now(), idleFlip = 0;
    ["pointermove", "scroll", "touchstart", "keydown"].forEach(function (n) {
      addEventListener(n, function () { lastAct = performance.now(); }, { passive: true });
    });
    var fc = 0, ticks = 0, budget = small ? 0.045 : 0.022, ema = budget / 2, clock = new THREE.Clock(), first = true, spin = reduce ? 0.15 : 1;
    function frame() {
      requestAnimationFrame(frame);
      if (document.documentElement.dataset.full || document.documentElement.dataset.theme === "light") return;
      if (small && (fc++ & 1)) return;
      if (!small && performance.now() - lastAct > 4000 && (idleFlip ^= 1)) return;
      var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
      ema += (dt - ema) * 0.05;
      if (++ticks % 45 === 0 && PR > 0.6 && ema > budget) { PR = Math.max(0.6, PR - 0.2); renderer.setPixelRatio(PR); layout(); }
      var dx = reduce ? 0 : Math.sin(t * 0.12) * 0.12, dy = reduce ? 0 : Math.cos(t * 0.09) * 0.08;
      mx += (tx + dx - mx) * Math.min(1, dt * 3); my += (ty + dy - my) * Math.min(1, dt * 3);
      sp += (spT - sp) * Math.min(1, dt * 4);
      for (var i = 0; i < layers.length; i++) {
        var L = layers[i], kk = L.D / CAM;
        L.g.position.set(
          L.fx * halfW * kk - mx * L.app * kk,
          L.fy * halfH * kk + my * L.app * 0.6 * kk + sp * L.sc * halfH * 0.5 * kk,
          L.z);
      }
      camera.position.z = CAM - Math.min(sp, 1) * 1.2;
      var sy = scrollY, tg = reduce ? 0 : Math.min(Math.abs(sy - psy) / Math.max(dt, .001) / 2600, 1); psy = sy;
      sqv += ((tg - sq) * 70 - sqv * 8) * dt; sq += sqv * dt; sq = Math.max(-.6, Math.min(1.2, sq));
      var gx = 1 - sq * .05, gy = 1 + sq * .09;
      [sunL, satL, jupL, marsL].forEach(function (L) { L.g.scale.set(gx, gy, gx); });
      boost *= Math.max(0, 1 - dt * .5);
      if ((fc2++ & 3) === 0) { hov = overBg && lx >= 0 && !document.body.classList.contains("e1") ? hit() : -1; document.body.style.cursor = hov >= 0 ? "pointer" : ""; }
      bodies.forEach(function (B, i) { B.h = hov === i ? .05 : 0; B.v += ((B.h - B.x) * 90 - B.v * 7) * dt; B.x += B.v * dt; B.o.scale.set(B.b * (1 + B.x), B.b * (1 - B.x * .7), B.b * (1 + B.x)); });
      sunGlowA.scale.setScalar(24 * (1 + .04 * Math.sin(t * 1.3)));
      jupMesh.rotation.y += dt * 0.05 * spin;
      satMesh.rotation.y += dt * 0.035 * spin;
      mars.rotation.y += dt * 0.06 * spin;
      sun.rotation.y += dt * 0.015 * spin;
      for (var j = 0; j < moons.length; j++) {
        var mo = moons[j]; mo.a += dt * mo.s * 0.5 * spin * (1 + boost * 8);
        mo.m.position.set(Math.cos(mo.a) * mo.R, Math.sin(mo.a) * mo.R, 0);
        mo.mat.uniforms.uA.value = mo.a;
      }
      nebTick(reduce ? 0 : t);
      starMats.forEach(function (m) { m.uniforms.uT.value = t; });
      shaded.forEach(function (m) { m.uniforms.uT.value = reduce ? 0 : t; });
      if (nebRT && (nebN++ & 3) === 0) {
        renderer.setRenderTarget(nebRT);
        renderer.render(nebScene, nebCam);
        renderer.setRenderTarget(null);
      }
      renderer.render(scene, camera);
      if (first) { first = false; canvas.classList.add("on"); }
    }
    frame();
  }
})();
