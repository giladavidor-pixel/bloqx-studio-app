// Bloq.X Shop AR v0. WebXR on Android Chrome, 3D preview everywhere else.
// Shelf = Shop module M600-1800 (0.6 x 0.356 x 1.8 m, 6 levels, 5 dividers). See docs/TECH.md.
// Parcels, 80% fill and the header sign are illustrations, not product facts.
(function () {
  "use strict";
  var T = THREE, $ = function (id) { return document.getElementById(id); };
  var MOD = { w: 0.6, d: 0.356, h: 1.8, cols: 6 };
  var BOARD_Y = [0.065, 0.335, 0.605, 0.875, 1.235, 1.505, 1.775]; // configurator shelf heights, m
  var LEVELS = BOARD_Y.length - 1, T_BOARD = 0.018, MAX_N = 6, FILL = 0.8; // FILL: demo value
  var BRAND = 0xef4a23; // DS-022 Bloq Orange
  var S = { n: 1, step: 0, mode: "start", xr: false, anim: null, hasHit: false };

  // ---------- renderer, scene ----------
  var canvas = $("c");
  var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
  renderer.xr.enabled = true;
  var scene = new T.Scene(), BG = new T.Color(0xe8e9ec);
  var camera = new T.PerspectiveCamera(50, 1, 0.05, 50);
  try { var pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; } catch (e) { scene.add(new T.HemisphereLight(0xffffff, 0x888888, 1)); }
  var grid = new T.GridHelper(8, 32, 0xb9bbc0, 0xd6d7da); scene.add(grid);

  var root = new T.Group(); scene.add(root);          // follows the floor hit / anchor (position only)
  var yawG = new T.Group(); root.add(yawG);           // user rotation
  var shelfG = new T.Group(); yawG.add(shelfG);       // rebuilt when modules change
  var sun = new T.DirectionalLight(0xffffff, 1.2); sun.position.set(1.5, 3.5, 2); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = sc.bottom = -3; sc.right = sc.top = 3; sc.near = 0.5; sc.far = 10; sun.shadow.bias = -0.0004;
  root.add(sun); root.add(sun.target);
  var shadowPlane = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: 0.28 })); shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.receiveShadow = true; root.add(shadowPlane);

  var reticle = new T.Group(); reticle.visible = false; scene.add(reticle);
  var ring = new T.Mesh(new T.RingGeometry(0.1, 0.125, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: BRAND, transparent: true, opacity: 0.95 }));
  var dot = new T.Mesh(new T.CircleGeometry(0.014, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: BRAND }));
  reticle.add(ring, dot);
  var pulse = new T.Mesh(new T.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x19ff8c, transparent: true, opacity: 0 })); pulse.visible = false; root.add(pulse);

  // ---------- materials, shared geometry ----------
  var UNIT = new T.BoxGeometry(1, 1, 1);
  var M = {
    board: new T.MeshStandardMaterial({ color: 0xe1e3e6, roughness: 0.45, metalness: 0.25 }),
    side: new T.MeshStandardMaterial({ color: 0xd6d7da, roughness: 0.4, metalness: 0.35 }),
    back: new T.MeshStandardMaterial({ color: 0x2d2e30, roughness: 0.6, metalness: 0.1 }),
    head: new T.MeshStandardMaterial({ color: 0x16171a, roughness: 0.35, metalness: 0.4 }),
    strip: new T.MeshBasicMaterial({ color: BRAND }),
    div: new T.MeshStandardMaterial({ color: 0x9d9ea1, roughness: 0.3, metalness: 0.6 }),
    led: new T.MeshBasicMaterial({ color: 0xffffff }),
    card: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, envMapIntensity: 0.5 })
  };
  M.back.envMapIntensity = 0.3; M.head.envMapIntensity = 0.6; M.board.envMapIntensity = 0.7; M.side.envMapIntensity = 0.7;
  var logoTex = new T.TextureLoader().load("../icons/icon-512.png", function () { logoTex.encoding = T.sRGBEncoding; logoTex.anisotropy = 8; logoTex.needsUpdate = true; });
  logoTex.encoding = T.sRGBEncoding;
  function box(w, h, d, mat, x, y, z, cast) { var m = new T.Mesh(UNIT, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = cast !== false; m.receiveShadow = true; shelfG.add(m); return m; }
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- shelf ----------
  var dividers, parcels, plist = [], orb = { th: 0.45, ph: 1.2, r: 4 };
  function build() {
    while (shelfG.children.length) { var c = shelfG.children.pop(); if (c.isInstancedMesh) c.dispose(); }
    var n = S.n, W = n * MOD.w, cw = (MOD.w - 0.036) / MOD.cols, m, l, c2;
    for (m = 0; m < n; m++) {
      var x0 = -W / 2 + m * MOD.w, xc = x0 + MOD.w / 2;
      box(MOD.w, MOD.h, 0.012, M.back, xc, MOD.h / 2, -MOD.d / 2 + 0.006, false);
      box(0.018, MOD.h, MOD.d, M.side, x0 + 0.009, MOD.h / 2, 0);
      if (m === n - 1) box(0.018, MOD.h, MOD.d, M.side, x0 + MOD.w - 0.009, MOD.h / 2, 0);
      for (l = 0; l <= LEVELS; l++) box(MOD.w - 0.036, T_BOARD, MOD.d - 0.012, M.board, xc, BOARD_Y[l], 0.006);
    }
    // electronic dividers (instanced) with a status LED each
    var nd = n * LEVELS * (MOD.cols - 1);
    dividers = new T.InstancedMesh(UNIT, M.div, nd); var leds = new T.InstancedMesh(UNIT, M.led, nd), mx = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), sv = new T.Vector3(), i = 0;
    dividers.userData.leds = leds; dividers.userData.x = [];
    for (m = 0; m < n; m++) for (l = 0; l < LEVELS; l++) for (c2 = 1; c2 < MOD.cols; c2++) {
      var clear = BOARD_Y[l + 1] - BOARD_Y[l] - T_BOARD, y = BOARD_Y[l] + T_BOARD / 2 + clear / 2, x = -W / 2 + m * MOD.w + 0.018 + cw * c2;
      mx.compose(p.set(x, y, 0), q, sv.set(0.004, clear - 0.02, MOD.d - 0.06)); dividers.setMatrixAt(i, mx);
      mx.compose(p.set(x, BOARD_Y[l] + T_BOARD / 2 + 0.012, MOD.d / 2 - 0.022), q, sv.set(0.014, 0.006, 0.008)); leds.setMatrixAt(i, mx);
      leds.setColorAt(i, new T.Color(0x0e3b25)); dividers.userData.x.push(x); i++;
    }
    dividers.castShadow = true; leds.frustumCulled = dividers.frustumCulled = false; shelfG.add(dividers, leds);
    // header sign with the Bloq.X icon (illustrative; real logo comes from the design system once approved)
    box(W, 0.16, 0.06, M.head, 0, MOD.h + 0.09, 0.0);
    box(W - 0.08, 0.008, 0.062, M.strip, 0, MOD.h + 0.03, 0.0, false);
    var lg = new T.Mesh(new T.PlaneGeometry(0.115, 0.115), new T.MeshBasicMaterial({ map: logoTex, transparent: true })); lg.position.set(-W / 2 + 0.1, MOD.h + 0.095, 0.031); shelfG.add(lg);
    buildParcels(); setParcels(0); orb.r = 3.3 + n * 0.75;
  }
  function buildParcels() {
    var n = S.n, W = n * MOD.w, cw = (MOD.w - 0.036) / MOD.cols, r = rng(7 + n), m, l, c, k;
    plist = [];
    for (l = 0; l < LEVELS; l++) for (m = 0; m < n; m++) for (c = 0; c < MOD.cols; c++) {
      if (r() > FILL) continue;
      var clear = BOARD_Y[l + 1] - BOARD_Y[l] - T_BOARD, w = cw * 0.88, h = clear * (0.34 + r() * 0.3), d = 0.2 + r() * 0.1;
      plist.push({ tx: -W / 2 + m * MOD.w + 0.018 + cw * (c + 0.5), ty: BOARD_Y[l] + T_BOARD / 2 + h / 2, tz: -MOD.d / 2 + 0.012 + d / 2 + 0.01, w: w, h: h, d: d, yaw0: (r() - 0.5) * 2.4, col: 0.78 + r() * 0.22, tint: r() });
    }
    // floor piles in front of the shelf: 12 parcels a pile, 4 piles a row
    for (k = 0; k < plist.length; k++) {
      var pile = Math.floor(k / 12), idx = k % 12, layer = Math.floor(idx / 4), j = idx % 4, row = Math.floor(pile / 4), col = pile % 4, pcols = Math.min(4, Math.ceil(plist.length / 12));
      var P = plist[k]; P.fx = (col - (pcols - 1) / 2) * 0.5 + (j % 2 - 0.5) * 0.14 + (r() - 0.5) * 0.03; P.fz = 0.85 + row * 0.5 + (Math.floor(j / 2) - 0.5) * 0.26; P.fy = layer * 0.16 + P.h / 2; P.fyaw = (r() - 0.5) * 1.2;
    }
    if (parcels) { shelfG.remove(parcels); parcels.dispose(); }
    parcels = new T.InstancedMesh(UNIT, M.card, plist.length); parcels.castShadow = true; parcels.receiveShadow = true; parcels.frustumCulled = false;
    var tones = [0xb7864f, 0xc19260, 0xa67a47, 0xcaa673, 0xb08a58, 0xe9e9ea];
    plist.forEach(function (P, i2) { var cc = new T.Color(tones[Math.floor(P.tint * tones.length)]).multiplyScalar(P.col); parcels.setColorAt(i2, cc); });
    shelfG.add(parcels);
  }
  var _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _y = new T.Vector3(0, 1, 0);
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function setParcels(t) { // t = seconds into the move, 0 = all on the floor
    var N = plist.length, spread = Math.min(4.5, N * 0.04), dur = 0.95, done = true;
    for (var i = 0; i < N; i++) {
      var P = plist[i], p = Math.min(1, Math.max(0, (t - (i / Math.max(1, N - 1)) * spread) / dur)), e = ease(p);
      if (p < 1) done = false;
      var mid = Math.max(P.fy, P.ty) + 0.9 + 0.25 * (i % 3) * 0.3;
      var x = (1 - e) * (1 - e) * P.fx + 2 * (1 - e) * e * ((P.fx + P.tx) / 2) + e * e * P.tx,
        y = (1 - e) * (1 - e) * P.fy + 2 * (1 - e) * e * mid + e * e * P.ty,
        z = (1 - e) * (1 - e) * P.fz + 2 * (1 - e) * e * ((P.fz + P.tz) / 2 + 0.3) + e * e * P.tz,
        k = 1 + 0.18 * Math.sin(Math.PI * p);
      _q.setFromAxisAngle(_y, P.fyaw * (1 - e) + (e * 0)); _p.set(x, y, z); _s.set(P.w * k, P.h * k, P.d * k);
      parcels.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    parcels.instanceMatrix.needsUpdate = true; return done;
  }
  function setLeds(t) { // green wave along the shelf. t < 0 = off
    var leds = dividers.userData.leds, xs = dividers.userData.x, W = S.n * MOD.w, c = new T.Color(), off = new T.Color(0x0e3b25), on = new T.Color(0x19ff8c);
    for (var i = 0; i < xs.length; i++) { var f = t < 0 ? 0 : Math.min(1, Math.max(0, (t * (W + 0.8) - (xs[i] + W / 2)) / 0.4)); c.copy(off).lerp(on, f * f * (3 - 2 * f)); leds.setColorAt(i, c); }
    leds.instanceColor.needsUpdate = true;
  }

  // ---------- UI state ----------
  var STEPS = ["s0", "s1", "s2", "s3"];
  function ui() {
    var inXR = S.mode !== "start", placed = S.mode === "placed", aim = S.mode === "aim";
    $("top").classList.toggle("hide", !inXR); $("bar").classList.toggle("hide", !inXR); $("mid").classList.toggle("hide", !inXR);
    $("adj").classList.toggle("hide", !(placed || (aim && S.placedOnce)));
    STEPS.forEach(function (id, i) { $(id).className = i === S.step ? "on" : i < S.step ? "done" : ""; });
    var main = $("main"), hint = "";
    if (aim) { main.textContent = "Here"; main.disabled = !S.hasHit; hint = S.hasHit ? (S.placedOnce ? "Pick the new spot, then tap Here" : "Tap Here to put the shelf in this spot") : (S.xr ? "Move your phone slowly over the floor" : "Tap Here"); }
    else if (S.mode === "placed") { main.textContent = "Move the parcels"; main.disabled = false; hint = "Turn it, add modules, or move it. Then fill it."; }
    else if (S.mode === "moving") { main.textContent = "Moving…"; main.disabled = true; hint = "Your parcels are going to the shelf"; }
    else if (S.mode === "filled") { main.textContent = "Bloq.X it"; main.disabled = false; hint = "Parcels are on the shelf. Walk around it."; }
    else if (S.mode === "lit") { main.textContent = "Get quote"; main.disabled = false; hint = "Every slot is tracked. Real parcels on your floor stay visible for now."; }
    $("mid").textContent = hint;
    ["rotL", "rotR", "less", "more", "move"].forEach(function (id) { $(id).disabled = S.mode === "moving"; });
    $("less").disabled = S.n <= 1 || S.mode === "moving"; $("more").disabled = S.n >= MAX_N || S.mode === "moving";
  }
  function mode(m, step) { S.mode = m; if (step != null) S.step = step; ui(); }

  // ---------- actions ----------
  function placeHere() {
    if (!S.hasHit) return;
    S.placedOnce = true; root.position.copy(reticle.position);
    if (S.xr) { // face the user once, then stay put
      if (!S.faced) { var c = renderer.xr.getCamera(camera); _p.setFromMatrixPosition(c.matrixWorld); yawG.rotation.y = Math.atan2(_p.x - root.position.x, _p.z - root.position.z); S.faced = true; }
      if (S.lastHit && S.lastHit.createAnchor) S.lastHit.createAnchor().then(function (a) { S.anchor = a; }).catch(function () { });
    }
    mode("placed", 2 - 1 + 0); S.step = 1; ui();
  }
  function moveShelf() { if (S.anchor) { try { S.anchor.delete(); } catch (e) { } S.anchor = null; } S.hasHit = S.xr ? false : true; mode("aim", 1); }
  function fill() { setParcels(0); S.anim = { t: 0, kind: "fill" }; mode("moving", 2); }
  function bloqIt() { S.anim = { t: 0, kind: "lit" }; pulse.visible = true; mode("lit", 3); $("main").disabled = true; }
  function quote() {
    var slots = S.n * LEVELS * MOD.cols, bundles = Math.ceil(S.n / 10);
    $("qv").innerHTML = "<dt>Shelf modules</dt><dd>" + S.n + " × 600 × 1800 mm</dd><dt>Slots</dt><dd>" + slots + "</dd><dt>Price</dt><dd>Bloq.it will confirm</dd>";
    $("quote").classList.remove("hide");
  }
  function summary() { var slots = S.n * LEVELS * MOD.cols; return "Bloq.X Shop: " + S.n + " module(s) 600 x 1800 mm, " + slots + " slots. Price: Bloq.it will confirm."; }
  $("main").onclick = function () { ({ aim: placeHere, placed: fill, filled: bloqIt, lit: quote })[S.mode](); };
  $("rotL").onclick = function () { yawG.rotation.y += Math.PI / 12; }; $("rotR").onclick = function () { yawG.rotation.y -= Math.PI / 12; };
  $("more").onclick = function () { if (S.n < MAX_N) { S.n++; build(); S.mode = S.mode === "aim" ? "aim" : "placed"; if (S.mode === "placed") S.step = 1; ui(); } };
  $("less").onclick = function () { if (S.n > 1) { S.n--; build(); S.mode = S.mode === "aim" ? "aim" : "placed"; if (S.mode === "placed") S.step = 1; ui(); } };
  $("move").onclick = moveShelf;
  $("qBack").onclick = function () { $("quote").classList.add("hide"); };
  $("qCopy").onclick = function () { var t = summary(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { $("qCopy").textContent = "Copied"; }, function () { $("qCopy").textContent = "Copy not allowed"; }); };

  // ---------- preview (no WebXR): orbit camera ----------
  var drag = null;
  function orbitCam() { var tx = 0, ty = 0.75, tz = 0.5; camera.position.set(tx + orb.r * Math.sin(orb.ph) * Math.sin(orb.th), ty + orb.r * Math.cos(orb.ph), tz + orb.r * Math.sin(orb.ph) * Math.cos(orb.th)); camera.lookAt(tx, ty, tz); }
  canvas.addEventListener("pointerdown", function (e) { if (!S.xr) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener("pointermove", function (e) { if (!drag) return; orb.th -= (e.clientX - drag.x) * 0.008; orb.ph = Math.min(1.5, Math.max(0.35, orb.ph - (e.clientY - drag.y) * 0.006)); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", function () { drag = null; });
  canvas.addEventListener("wheel", function (e) { orb.r = Math.min(7, Math.max(1.6, orb.r + e.deltaY * 0.003)); e.preventDefault(); }, { passive: false });
  var pinch = null; canvas.addEventListener("touchmove", function (e) { if (S.xr || e.touches.length !== 2) return; var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) orb.r = Math.min(7, Math.max(1.6, orb.r * pinch / d)); pinch = d; }, { passive: true });
  canvas.addEventListener("touchend", function () { pinch = null; });

  // ---------- WebXR ----------
  var hts = null, xrs = null;
  function startXR() {
    navigator.xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test"], optionalFeatures: ["dom-overlay", "anchors", "local-floor"], domOverlay: { root: $("ui") } }).then(function (s) {
      xrs = s; S.xr = true; scene.background = null; grid.visible = false; renderer.xr.setReferenceSpaceType("local-floor");
      s.addEventListener("end", function () { S.xr = false; hts = null; xrs = null; S.anchor = null; scene.background = BG; grid.visible = true; S.mode = "start"; $("start").classList.remove("hide"); ui(); });
      return renderer.xr.setSession(s).then(function () {
        $("start").classList.add("hide"); S.hasHit = false; S.faced = false; S.placedOnce = false; reticle.visible = false; mode("aim", 0);
        return s.requestReferenceSpace("viewer").then(function (vs) { return s.requestHitTestSource({ space: vs }); }).then(function (src) { hts = src; });
      });
    }).catch(function (e) { $("arNote").textContent = "Could not start AR: " + (e && e.message || e) + ". Try the 3D preview."; });
  }
  function startPreview() { S.xr = false; scene.background = BG; grid.visible = true; $("start").classList.add("hide"); S.hasHit = true; S.placedOnce = false; reticle.position.set(0, 0, 0); reticle.visible = true; root.position.set(0, 0, 0); mode("aim", 0); }
  $("goAR").onclick = startXR; $("goPrev").onclick = startPreview;
  $("close").onclick = function () { if (xrs) xrs.end(); else { S.mode = "start"; $("start").classList.remove("hide"); reticle.visible = false; ui(); } };

  // ---------- loop ----------
  var clock = new T.Clock(), tmp = new T.Matrix4();
  renderer.setAnimationLoop(function (time, frame) {
    var raw = clock.getDelta(), dt = Math.min(0.5, raw); // real time, so slow devices do not play the animation in slow motion
    if (S.xr && frame) {
      var ref = renderer.xr.getReferenceSpace();
      if (S.mode === "aim" && hts) {
        var res = frame.getHitTestResults(hts);
        if (res.length) { var pose = res[0].getPose(ref); if (pose) { tmp.fromArray(pose.transform.matrix); reticle.position.setFromMatrixPosition(tmp); reticle.visible = true; S.lastHit = res[0]; if (!S.hasHit) { S.hasHit = true; ui(); } } }
        else { reticle.visible = false; if (S.hasHit) { S.hasHit = false; ui(); } }
      } else if (S.anchor && frame.trackedAnchors && frame.trackedAnchors.has(S.anchor)) {
        var ap = frame.getPose(S.anchor.anchorSpace, ref); if (ap) root.position.set(ap.transform.position.x, ap.transform.position.y, ap.transform.position.z);
      }
    }
    if (S.mode === "aim") { if (!S.xr) { reticle.position.set(0, 0, 0); } if (S.placedOnce || !S.xr) root.position.copy(reticle.position); else if (S.hasHit) root.position.copy(reticle.position); reticle.visible = S.hasHit && !(S.placedOnce && false); }
    else reticle.visible = false;
    root.visible = S.mode !== "start" && (S.mode !== "aim" || S.hasHit || S.placedOnce);
    ring.rotation.y += Math.min(0.05, dt) * 0.8;
    if (S.anim) {
      S.anim.t += dt;
      if (S.anim.kind === "fill") { if (setParcels(S.anim.t)) { S.anim = null; mode("filled", 2); } }
      else { var f = S.anim.t / 2.4; setLeds(f); pulse.scale.setScalar(0.3 + f * 1.6); pulse.material.opacity = Math.max(0, 0.7 * (1 - f)); if (f >= 1) { S.anim = null; pulse.visible = false; setLeds(1); $("main").disabled = false; } }
    }
    if (!S.xr) { orbitCam(); }
    renderer.render(scene, camera);
  });
  function resize() { if (S.xr) return; renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();

  // ---------- iPhone: Apple Quick Look with a USDZ file of the shelf ----------
  function usdz() {
    shelfG.updateMatrixWorld(true);
    var out = new T.Group(), conv = {}, im = new T.Matrix4(), inv = new T.Matrix4().copy(shelfG.matrixWorld).invert();
    function mat(m) { if (m.isMeshStandardMaterial) return m; if (conv[m.uuid]) return conv[m.uuid]; var c = new T.MeshStandardMaterial({ color: m.color ? m.color.clone() : new T.Color(0xffffff), roughness: 0.5, transparent: !!m.transparent, opacity: m.opacity }); if (m.color && m.color.g > 0.8 && m.color.r < 0.3) c.emissive = m.color.clone(); conv[m.uuid] = c; return c; }
    shelfG.traverse(function (o) {
      if (!o.isMesh || !o.material || o.material.visible === false || o.material.colorWrite === false) return;
      var m = mat(o.material), base = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      function add(w) { var n = new T.Mesh(o.geometry, m); w.decompose(n.position, n.quaternion, n.scale); out.add(n); }
      if (o.isInstancedMesh) { for (var i = 0; i < o.count; i++) { o.getMatrixAt(i, im); add(new T.Matrix4().multiplyMatrices(base, im)); } } else add(base);
    });
    return new T.USDZExporter().parse(out).then(function (u8) { return new Blob([u8], { type: "model/vnd.usdz+zip" }); });
  }
  var qa = document.createElement("a"), canQL = !!(qa.relList && qa.relList.supports && qa.relList.supports("ar")) && !!T.USDZExporter && !!window.fflate;
  $("goQL").onclick = function () {
    $("arNote").textContent = "Building the 3D file…";
    usdz().then(function (blob) {
      var a = document.createElement("a"); a.rel = "ar"; a.href = URL.createObjectURL(blob) + "#allowsContentScaling=0"; a.appendChild(document.createElement("img")); document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 3000);
      $("arNote").textContent = "Opening AR. Point the camera at the floor.";
    }, function (e) { $("arNote").textContent = "Could not build the 3D file: " + (e && e.message || e); });
  };

  // ---------- boot ----------
  scene.background = BG; build(); ui();
  $("goPrev").classList.remove("hide");
  var note = $("arNote");
  if (navigator.xr && navigator.xr.isSessionSupported) {
    navigator.xr.isSessionSupported("immersive-ar").then(function (ok) {
      if (ok) { $("goAR").classList.remove("hide"); $("goPrev").classList.remove("main"); note.textContent = ""; }
      else note.textContent = "AR needs Chrome on an Android phone with Google AR services. Here you can open the 3D preview.";
    }).catch(function () { note.textContent = "AR is not available in this browser. Here you can open the 3D preview."; });
  } else note.textContent = canQL ? "On iPhone, tap View in your room. The shelf opens in Apple AR on your floor." : "AR needs Chrome on an Android phone, on a secure (https) page. Open the 3D preview, or use the photo planner.";
  if (canQL) { $("goQL").classList.remove("hide"); $("goPrev").classList.remove("main"); }
  window.__ar = { usdz: usdz, S: S, plist: function () { return plist.length; } };
})();
