/*
  3D 시점과 분해도 (view3d.js, 2026-12-11 L5). classic script, 의존성 없음. scene.js 뒤에 싣는다. 모양은 engine/view3d.css.

  왜 있나
  - 장부 practical-model-viewer-camera(model-viewer Camera Views): 같은 모델을 두고 카메라의 궤도 각, 거리, 시야를 장 단계마다 옮겨
    전체에서 세부로 갔다가 돌아온다. 주석은 화면 고정 자리가 아니라 대상 좌표에 붙어 따라간다.
  - 장부 practical-llm-viz-3d(LLM Visualization): 3D 구조를 단계마다 뜯어 보인다. 층이 z 축으로 벌어지고 이름표가 층을 따라간다.
  - 두 기법 모두 값은 비트 진행도의 순수 함수다(DeckScene 의 s.k). 그래서 되감기, 건너뛰기, 내보내기(끝 상태)가 같은 그림이고
    비트가 다 끝나 머무는 동안에는 아무것도 움직이지 않는다. WebGL 없이 CSS 3D(perspective, transform-style: preserve-3d)로 그린다.

  쓰는 법(장에 data-scene="view3d")
    <section class="slide" data-scene="view3d" data-beats="1.4/3, 1.6/3, 1.6/4">
      <div class="v3d" data-view3d data-cam="0: 0deg 90deg 1500px 40deg; 1: -28deg 72deg 900px 32deg @ 240px -60px 0px">
        <div class="v3d-world">
          <figure class="v3d-plane" style="--x:-420px;--z:-200px;--ry:18deg"><img src="img/a.jpg" alt="…"></figure>
          <div class="v3d-stack" data-explode="0:0; 2:150">
            <div class="v3d-layer" data-layer>…</div> …
          </div>
        </div>
      </div>
      <p class="v3d-tag" data-v3d-for="#a-anchor" data-fx="fade" data-b="2">이름표</p>
    </section>

  카메라(data-view3d 를 단 요소, 값은 비워도 된다)
  - data-cam="비트: θ φ 거리 [시야] [@ x y z]; …". model-viewer 의 camera-orbit("θ φ 거리"), field-of-view, camera-target 과 같은 순서다.
      θ 는 수평 궤도 각(오른쪽으로 돌면 +), φ 는 위에서 잰 각(90deg 가 정면, 작을수록 위에서 내려다본다), 각 단위 deg(기본)·rad.
      거리는 CSS 장면이면 px(시야로 정한 원근 거리와 같으면 1배), model-viewer 면 m·cm·mm·%. 시야 기본 40deg. @ 뒤는 바라볼 점(카메라 목표).
      열쇠가 없는 비트는 앞 값을 지킨다. 비트 b 의 열쇠는 그 비트 안 구간(data-cam-at="0-1.2" 초, 기본 비트 처음부터 dur 끝까지) 동안
      data-cam-ease(DeckScene.ease 이름이나 cubic-bezier(…), 기본 io3)로 앞 값에서 옮겨 간다. 첫 열쇠 앞 비트는 첫 열쇠 값이다.
  - 대상이 <model-viewer> 요소면 camera-orbit, field-of-view, (@ 를 적었으면) camera-target 속성을 매 프레임 갱신하고
    jumpCameraToGoal() 을 불러 model-viewer 자체 보간(interpolation-decay)을 건너뛴다. 시간은 이 엔진의 비트가 정한다.
    라이브러리는 키트의 engine/vendor/model-viewer-4.4.0.min.js(three.js 를 품은 UMD 판, 일반 script 태그)다. 쓰는 덱만 싣는다.
    압축하지 않은 .glb 는 네트워크를 안 쓴다. Draco·KTX2 압축 모델은 디코더를 gstatic 에서 받으므로 키트에서는 쓰지 않는다.
  - 준비 신호: 문서 안 <model-viewer src> 가 모두 load 이벤트를 낼 때까지 기다리는 약속을 DeckView3D.ready 로 내고
    window.flowReady 에 잇는다(continuous-flow 관례. tools/export.py 가 stage.ready 뒤 이것을 기다린다). 못 실은 모델,
    라이브러리 빠짐, 20초 초과는 console.error 와 window.flowErrors 에 남겨 내보내기가 빈 그림을 찍지 않고 멈추게 한다.
    loading 속성이 없는 model-viewer 에는 loading="eager" 를 단다(숨은 장의 모델도 처음에 싣는다).
  - model-viewer 의 기본 한계(시야 25deg~auto, φ 22.5~157.5deg, 거리 auto)는 열쇠를 소리 없이 자른다. 그래서 저자가
    min/max-field-of-view, min/max-camera-orbit 를 적지 않았으면 열쇠 범위로 넓혀 단다. 저자가 적은 한계가 열쇠를 자르면
    모델이 실린 뒤 console.warn 을 한 번 낸다.
  - 아니면 CSS 장면이다. 요소에 perspective = (높이/2)/tan(시야/2) 를 주고, 자식 .v3d-world 에
    translateZ(원근 - 거리) rotateX(90deg - φ) rotateY(-θ) translate3d(-목표) 를 준다. 평면은 .v3d-plane(--x --y --z --rx --ry).

  분해도(data-explode 를 단 요소, 보통 .v3d-world 안 .v3d-stack)
  - data-explode="비트:간격px; …". 자식 [data-layer] 들이 z 축으로 간격만큼 벌어진다(가운데 층 기준 대칭, 첫 층이 가장 뒤).
      data-explode-at, data-explode-ease 는 카메라와 같다. 간격 0 이면 한 장으로 겹친다. 첫 열쇠 앞 비트는 0(겹침)이다.
  - 층 하나에 data-layer-lift="비트:px; …" 를 달면 그 층만 더 앞으로 나온다(설명하는 층 짚기). 첫 열쇠 앞 비트는 0 이다.
  - 묶음에 --v3d-open(0~1, 지금 간격 / 열쇠 가운데 가장 큰 간격)을 쓴다. view3d.css 의 유리 층 바탕이 이 값으로 켜진다.

  이름표(data-v3d-for="#id" 를 단 요소, 장 안 아무 데나)
  - 그 id 요소(평면, 층, 층 안 i.v3d-anchor)가 화면에 투영된 사각형의 오른쪽 가운데(data-v3d-side="left|top|bottom" 로 바꾼다)를
    따라간다. 이름표는 3D 로 돌지 않고 바로 선 채 --tx --ty(디자인 px)만 바뀐다. 보이고 숨는 것은 data-fx 와 data-b 로 scene.js 가 한다.

  알리는 것: console.error 못 읽은 열쇠가 전부라 열쇠가 0개, 이름표 대상이 없다, 모델을 못 실었다, model-viewer 라이브러리 빠짐.
             console.warn model-viewer 가 열쇠를 저자 한계로 잘랐다(한 번), 못 읽은 열쇠 조각, 비트 수 밖 열쇠, 거리 단위가 열쇠마다 다르다, data-scene="view3d" 장 밖의 data-view3d·data-explode
             (그 경우 마지막 열쇠의 끝 상태로 한 번 그린다).
  DOM 에 남기는 것: 카메라 요소 .v3d-on, data-v3d-beat(지금 그린 비트). 정지 모드면 .v3d-still.
  공개 API: DeckView3D.version, ready(모델 준비 약속), parseCam(값), parseGap(값), camAt(키 목록, s 흉내), mount(장 요소) → { update(s) }, last(요소) → 마지막에 쓴 값.
*/
(function () {
  "use strict";

  if (window.DeckView3D) return;

  var TAG = "[view3d]";
  var DEF_FOV = 40;
  var lastOf = typeof WeakMap === "function" ? new WeakMap() : null;

  function beatsOf(slide) {
    var spec = slide ? (slide.getAttribute("data-beats") || "").trim() : "";
    if (!spec) return 1;
    if (/^\d+$/.test(spec)) return Math.max(1, parseInt(spec, 10));
    var n = spec.split(",").filter(function (p) { return p.trim(); }).length;
    return n || 1;
  }

  // "12deg" "0.3rad" "-8" → 도
  function angle(tok) {
    var m = String(tok).match(/^(-?[\d.]+)(deg|rad)?$/i);
    if (!m || !isFinite(+m[1])) return null;
    return m[2] && m[2].toLowerCase() === "rad" ? +m[1] * 180 / Math.PI : +m[1];
  }

  // "1500px" "1.5m" "105%" → { v, u }
  function length(tok) {
    var m = String(tok).match(/^(-?[\d.]+)(px|m|cm|mm|%)?$/i);
    if (!m || !isFinite(+m[1])) return null;
    return { v: +m[1], u: (m[2] || "px").toLowerCase() };
  }

  // "0: 0deg 90deg 1500px 40deg; 1: -28deg 72deg 900px @ 240px -60px 0px" → [{ b, th, ph, r, u, fov, tgt:[x,y,z]|null, tu }]
  function parseCam(spec, warn) {
    var keys = {};
    String(spec || "").split(";").forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*:\s*([^@]+?)\s*(?:@\s*(.+))?$/);
      var bad = function () { if (warn) warn("카메라 열쇠를 못 읽었다(비트: θ φ 거리 [시야] [@ x y z]): \"" + part + "\""); };
      if (!m) { bad(); return; }
      var t = m[2].trim().split(/\s+/);
      if (t.length < 3 || t.length > 4) { bad(); return; }
      var th = angle(t[0]), ph = angle(t[1]), r = length(t[2]), fov = t.length > 3 ? angle(t[3]) : DEF_FOV;
      if (th === null || ph === null || !r || fov === null) { bad(); return; }
      var key = { b: parseInt(m[1], 10), th: th, ph: ph, r: r.v, u: r.u, fov: fov, tgt: null, tu: "px", raw: part };
      if (m[3]) {
        var g = m[3].trim().split(/\s+/).map(length);
        if (g.length !== 3 || g.some(function (x) { return !x; })) { bad(); return; }
        key.tgt = g.map(function (x) { return x.v; });
        key.tu = g[0].u;
      }
      keys[key.b] = key;
    });
    return Object.keys(keys).map(function (k) { return keys[k]; }).sort(function (a, b) { return a.b - b.b; });
  }

  // "0:0; 2:150" → [{ b, v }]
  function parseGap(spec, warn) {
    var keys = {};
    String(spec || "").split(";").forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*:\s*(-?[\d.]+)(?:px)?$/i);
      if (!m || !isFinite(+m[2])) { if (warn) warn("간격 열쇠를 못 읽었다(비트:px): \"" + part + "\""); return; }
      keys[+m[1]] = { b: +m[1], v: +m[2], raw: part };
    });
    var list = Object.keys(keys).map(function (k) { return keys[k]; }).sort(function (a, b) { return a.b - b.b; });
    // 간격과 들어올림은 첫 열쇠 앞 비트에서 0 이다(카메라와 달리 '아무 일도 없는' 값이 있다)
    if (list.length && list[0].b > 0) list.unshift({ b: 0, v: 0, raw: "(비트 0 기본 0)" });
    return list;
  }

  function win(el, name) {
    var at = (el.getAttribute("data-" + name + "-at") || "").match(/^\s*([\d.]+)\s*-\s*([\d.]+)\s*$/);
    return {
      a: at ? +at[1] : undefined,
      z: at ? +at[2] : undefined,
      e: el.getAttribute("data-" + name + "-ease") || "io3"
    };
  }

  function lerp(a, b, k) { return a + (b - a) * k; }

  // 열쇠들을 s.k 로 접는다. mix(앞 값, 뒤 열쇠, k) → 새 값. s 가 없으면(정지 폴백) 마지막 열쇠
  function fold(keys, w, s, mix, first) {
    var v = first(keys[0]);
    for (var i = 1; i < keys.length; i++) {
      var k = s ? s.k(keys[i].b, w.a, w.z, w.e) : 1;
      if (k > 0) v = mix(v, keys[i], k);
    }
    return v;
  }

  function camAt(keys, w, s) {
    return fold(keys, w, s, function (v, key, k) {
      var t = key.tgt || [0, 0, 0];
      var vt = v.tgt || [0, 0, 0];
      return {
        th: lerp(v.th, key.th, k), ph: lerp(v.ph, key.ph, k), r: lerp(v.r, key.r, k), u: key.u, fov: lerp(v.fov, key.fov, k),
        tgt: (v.tgt || key.tgt) ? [lerp(vt[0], t[0], k), lerp(vt[1], t[1], k), lerp(vt[2], t[2], k)] : null, tu: key.tgt ? key.tu : v.tu
      };
    }, function (key) { return { th: key.th, ph: key.ph, r: key.r, u: key.u, fov: key.fov, tgt: key.tgt ? key.tgt.slice() : null, tu: key.tu }; });
  }

  function gapAt(keys, w, s) {
    return fold(keys, w, s, function (v, key, k) { return lerp(v, key.v, k); }, function (key) { return key.v; });
  }

  function f(x, d) { var r = x.toFixed(d === undefined ? 3 : d); return r === "-0.000" || r === "-0.00" || r === "-0.0" ? r.slice(1) : r; }

  // ── 카메라 ──────────────────────────────────────────────────────────

  function makeCam(el, n, warn) {
    var keys = parseCam(el.getAttribute("data-cam"), warn);
    if (!keys.length) {
      if (el.hasAttribute("data-cam")) console.error(TAG, "data-cam 열쇠를 하나도 못 읽었다. 카메라를 옮기지 않는다", el);
      return null;
    }
    keys.forEach(function (k) { if (k.b >= n) warn("비트 " + k.b + " 열쇠가 이 장의 비트 수(" + n + ") 밖이다: \"" + k.raw + "\""); });
    var units = keys.map(function (k) { return k.u; }).filter(function (u, i, a) { return a.indexOf(u) === i; });
    if (units.length > 1) warn("거리 단위가 열쇠마다 다르다(" + units.join(", ") + "). 뒤 열쇠의 단위로 쓴다");
    var mv = el.tagName.toLowerCase() === "model-viewer";
    if (mv) widenLimits(el, keys);
    var world = mv ? null : el.querySelector(".v3d-world");
    if (!mv && !world) warn("CSS 장면인데 .v3d-world 자식이 없다. 원근만 바뀐다");
    el.classList.add("v3d-on");
    return { el: el, keys: keys, w: win(el, "cam"), mv: mv, world: world, out: {} };
  }

  // model-viewer 는 기본 한계(시야 최소 25deg·최대 auto, φ 22.5~157.5deg, 거리 auto) 밖의 값을 소리 없이 자른다.
  // data-cam 이 적은 값이 저자의 뜻이므로, 저자가 한계 속성을 직접 적지 않았으면 열쇠 범위로 넓힌다
  function widenLimits(el, keys) {
    var pick = function (name) { return keys.map(function (k) { return k[name]; }); };
    var lo = function (a) { return Math.min.apply(null, a); }, hi = function (a) { return Math.max.apply(null, a); };
    var fovs = pick("fov"), phs = pick("ph"), rs = pick("r"), u = keys[keys.length - 1].u;
    var rad = function (x) { return u === "%" ? "auto" : f(x, 4) + u; };
    if (!el.hasAttribute("min-field-of-view")) el.setAttribute("min-field-of-view", f(lo(fovs), 3) + "deg");
    if (!el.hasAttribute("max-field-of-view")) el.setAttribute("max-field-of-view", f(hi(fovs), 3) + "deg");
    if (!el.hasAttribute("min-camera-orbit")) el.setAttribute("min-camera-orbit", "-Infinity " + f(lo(phs), 3) + "deg " + rad(lo(rs)));
    if (!el.hasAttribute("max-camera-orbit")) el.setAttribute("max-camera-orbit", "Infinity " + f(hi(phs), 3) + "deg " + rad(hi(rs)));
  }

  // 저자가 적은 한계가 열쇠를 자르면 한 번 알린다(jumpCameraToGoal 은 다음 갱신 주기에 적용되므로 updateComplete 뒤에 잰다)
  function clampCheck(c, v) {
    var el = c.el;
    if (c.warned || !el.loaded || typeof el.getCameraOrbit !== "function" || typeof el.getFieldOfView !== "function") return;
    var o = el.getCameraOrbit(), fov = el.getFieldOfView();
    var scale = { m: 1, cm: 0.01, mm: 0.001 }[v.u];
    var deg = 180 / Math.PI;
    var off = Math.abs(o.theta * deg - v.th) > 0.05 || Math.abs(o.phi * deg - v.ph) > 0.05 || Math.abs(fov - v.fov) > 0.05 ||
      (scale && Math.abs(o.radius - v.r * scale) > 1e-3 * Math.max(1, v.r * scale));
    if (!off) return;
    c.warned = true;
    console.warn(TAG, "model-viewer 가 카메라 값을 잘랐다(min/max-camera-orbit, min/max-field-of-view 를 본다). 원함 " +
      f(v.th, 2) + "deg " + f(v.ph, 2) + "deg " + f(v.r, 4) + v.u + " 시야 " + f(v.fov, 2) + "deg, 받음 " +
      f(o.theta * deg, 2) + "deg " + f(o.phi * deg, 2) + "deg " + f(o.radius, 4) + "m 시야 " + f(fov, 2) + "deg", el);
  }

  function drawCam(c, s) {
    var v = camAt(c.keys, c.w, s);
    var o = c.out;
    if (c.mv) {
      var orbit = f(v.th, 3) + "deg " + f(v.ph, 3) + "deg " + f(v.r, 4) + v.u;
      var fov = f(v.fov, 3) + "deg";
      var changed = false;
      if (o.orbit !== orbit) { c.el.setAttribute("camera-orbit", orbit); o.orbit = orbit; changed = true; }
      if (o.fov !== fov) { c.el.setAttribute("field-of-view", fov); o.fov = fov; changed = true; }
      if (v.tgt) {
        var tgt = f(v.tgt[0], 4) + v.tu + " " + f(v.tgt[1], 4) + v.tu + " " + f(v.tgt[2], 4) + v.tu;
        if (o.target !== tgt) { c.el.setAttribute("camera-target", tgt); o.target = tgt; changed = true; }
      }
      if (changed && typeof c.el.jumpCameraToGoal === "function") {
        try { c.el.jumpCameraToGoal(); } catch (err) { console.error(TAG, "jumpCameraToGoal", err); }
        if (!c.warned && c.el.loaded && c.el.updateComplete && typeof c.el.updateComplete.then === "function") {
          c.el.updateComplete.then(function () { clampCheck(c, v); });
        }
      }
    } else {
      var h = c.el.offsetHeight || 1080;
      var P = (h / 2) / Math.tan(Math.max(1, Math.min(170, v.fov)) * Math.PI / 360);
      var r = Math.max(1, v.r);
      var persp = f(P, 1) + "px";
      if (o.persp !== persp) { c.el.style.perspective = persp; o.persp = persp; }
      if (c.world) {
        var t = v.tgt || [0, 0, 0];
        var tf = "translateZ(" + f(P - r, 1) + "px) rotateX(" + f(90 - v.ph, 3) + "deg) rotateY(" + f(-v.th, 3) + "deg) translate3d(" +
          f(-t[0], 1) + "px, " + f(-t[1], 1) + "px, " + f(-t[2], 1) + "px)";
        if (o.tf !== tf) { c.world.style.transform = tf; o.tf = tf; }
      }
    }
    if (lastOf) lastOf.set(c.el, v);
    return v;
  }

  // ── 분해도 ──────────────────────────────────────────────────────────

  function makeStack(el, n, warn) {
    var keys = parseGap(el.getAttribute("data-explode"), warn);
    if (!keys.length) { console.error(TAG, "data-explode 열쇠를 하나도 못 읽었다. 층을 벌리지 않는다", el); return null; }
    keys.forEach(function (k) { if (k.b >= n) warn("비트 " + k.b + " 간격 열쇠가 이 장의 비트 수(" + n + ") 밖이다: \"" + k.raw + "\""); });
    var layers = [].filter.call(el.querySelectorAll("[data-layer]"), function (x) { return x.closest("[data-explode]") === el; });
    if (layers.length < 2) warn("data-explode 안 [data-layer] 가 " + layers.length + "개다. 둘 이상이어야 벌어진다");
    var lifts = layers.map(function (ly) {
      return ly.hasAttribute("data-layer-lift") ? { keys: parseGap(ly.getAttribute("data-layer-lift"), warn), w: win(ly, "layer-lift") } : null;
    });
    var most = Math.max.apply(null, keys.map(function (k) { return Math.abs(k.v); }));
    return { el: el, keys: keys, w: win(el, "explode"), layers: layers, lifts: lifts, out: [], most: most, open: "" };
  }

  function drawStack(st, s) {
    var gap = gapAt(st.keys, st.w, s);
    var n = st.layers.length;
    for (var i = 0; i < n; i++) {
      var z = (i - (n - 1) / 2) * gap;
      var L = st.lifts[i];
      if (L && L.keys.length) z += gapAt(L.keys, L.w, s);
      var val = f(z, 2) + "px";
      if (st.out[i] !== val) { st.layers[i].style.setProperty("--lz", val); st.out[i] = val; }
    }
    // 벌어진 정도(0~1). 유리 층의 옅은 바탕이 이 값을 따라 켜진다(겹친 채로는 원래 장처럼 보이게)
    var open = f(st.most > 0 ? Math.max(0, Math.min(1, Math.abs(gap) / st.most)) : 0, 3);
    if (st.open !== open) { st.el.style.setProperty("--v3d-open", open); st.open = open; }
    if (lastOf) lastOf.set(st.el, gap);
    return gap;
  }

  // ── 이름표 ──────────────────────────────────────────────────────────

  function makeTags(slide) {
    return [].map.call(slide.querySelectorAll("[data-v3d-for]"), function (tag) {
      var sel = tag.getAttribute("data-v3d-for");
      var target = null;
      try { target = slide.querySelector(sel); } catch (err) { target = null; }
      if (!target) { console.error(TAG, "이름표 대상 \"" + sel + "\" 이 이 장에 없다", tag); return null; }
      tag.classList.add("v3d-tag-on");
      return { tag: tag, target: target, side: (tag.getAttribute("data-v3d-side") || "right").toLowerCase(), out: "" };
    }).filter(Boolean);
  }

  function drawTags(slide, tags) {
    if (!tags.length) return;
    var sr = slide.getBoundingClientRect();
    if (!sr.width) return;
    var k = (slide.offsetWidth || 1920) / sr.width;
    for (var i = 0; i < tags.length; i++) {
      var t = tags[i], r = t.target.getBoundingClientRect();
      var x, y;
      if (t.side === "left") { x = r.left; y = (r.top + r.bottom) / 2; }
      else if (t.side === "top") { x = (r.left + r.right) / 2; y = r.top; }
      else if (t.side === "bottom") { x = (r.left + r.right) / 2; y = r.bottom; }
      else { x = r.right; y = (r.top + r.bottom) / 2; }
      var tx = f((x - sr.left) * k, 1) + "px", ty = f((y - sr.top) * k, 1) + "px";
      var v = tx + " " + ty;
      if (t.out !== v) {
        t.tag.style.setProperty("--tx", tx);
        t.tag.style.setProperty("--ty", ty);
        t.tag.setAttribute("data-v3d-side", t.side);
        t.out = v;
      }
    }
  }

  // ── 장 하나 ─────────────────────────────────────────────────────────

  function mount(slide) {
    var n = beatsOf(slide);
    var warn = function (msg) { console.warn(TAG, msg, slide); };
    var cams = [].map.call(slide.querySelectorAll("[data-view3d]"), function (el) { return makeCam(el, n, warn); }).filter(Boolean);
    var stacks = [].map.call(slide.querySelectorAll("[data-explode]"), function (el) { return makeStack(el, n, warn); }).filter(Boolean);
    var tags = makeTags(slide);
    return {
      cams: cams, stacks: stacks, tags: tags,
      update: function (s) {
        for (var a = 0; a < stacks.length; a++) drawStack(stacks[a], s);
        for (var b = 0; b < cams.length; b++) {
          drawCam(cams[b], s);
          cams[b].el.setAttribute("data-v3d-beat", s ? String(s.beat) : "end");
          cams[b].el.classList.toggle("v3d-still", !s || !!s.still || !!s.reduced);
        }
        drawTags(slide, tags);
      }
    };
  }

  if (window.DeckScene && window.DeckScene.define) {
    window.DeckScene.define("view3d", {
      setup: function (ctx) {
        var m = mount(ctx.el);
        return { update: function (s) { m.update(s); } };
      }
    });
  }

  // data-scene="view3d" 장 밖의 카메라·분해도는 실행기가 부르지 않는다. 알리고 끝 상태로 한 번 그린다
  function orphans() {
    var seen = [];
    [].forEach.call(document.querySelectorAll("[data-view3d], [data-explode]"), function (el) {
      var slide = el.closest(".slide");
      if (!slide || slide.getAttribute("data-scene") === "view3d" || seen.indexOf(slide) >= 0) return;
      seen.push(slide);
      console.warn(TAG, "data-view3d·data-explode 가 data-scene=\"view3d\" 장 밖에 있다(" + (window.DeckScene ? "다른 장면 이름" : "scene.js 없음") +
        "). 마지막 열쇠의 끝 상태로 한 번 그린다", slide);
      var m = mount(slide);
      m.update(null);
      window.addEventListener("resize", function () { m.update(null); });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", orphans);
  else orphans();

  // ── model-viewer 준비 신호 ──────────────────────────────────────────
  // 내보내기는 goTo 뒤 정해진 시간만 기다린다. 모델이 그보다 늦게 실리면 빈 상자가 찍히므로, 모델이 다 실린 뒤에야 풀리는 약속을
  // window.flowReady 에 잇는다. 실패는 window.flowErrors 에 남겨 내보내기가 멈추게 한다(빈 그림을 통과시키지 않는다).
  var MV_WAIT_MS = 20000;

  function mvFail(el, msg) {
    console.error(TAG, msg, el || "");
    if (!Array.isArray(window.flowErrors)) window.flowErrors = [];
    window.flowErrors.push({ id: "view3d", message: msg });
  }

  function afterWindowLoad(fn) {
    if (document.readyState === "complete") setTimeout(fn, 0);
    else window.addEventListener("load", function () { setTimeout(fn, 0); });
  }

  function modelsReady(els) {
    return new Promise(function (resolve) {
      var left = els.length, done = false, timer = null;
      function finish() { if (done) return; done = true; if (timer) clearTimeout(timer); resolve(); }
      function one() { if (--left <= 0) finish(); }
      timer = setTimeout(function () {
        els.forEach(function (el) {
          if (!el.loaded) mvFail(el, "model-viewer 가 " + (MV_WAIT_MS / 1000) + "초 안에 모델을 못 실었다: " + el.getAttribute("src"));
        });
        finish();
      }, MV_WAIT_MS);
      els.forEach(function (el) {
        if (el.loaded === true) { one(); return; }
        var settled = false;
        function settle(ev) {
          if (settled) return;
          settled = true;
          el.removeEventListener("load", settle);
          el.removeEventListener("error", settle);
          if (ev.type === "error") {
            var why = ev.detail && ev.detail.type ? ev.detail.type : "error";
            mvFail(el, "model-viewer 가 모델을 못 실었다(" + why + "): " + el.getAttribute("src"));
          }
          one();
        }
        el.addEventListener("load", settle);
        el.addEventListener("error", settle);
      });
      // 클래식 스크립트가 다 돈 뒤에도 요소가 정의되지 않았으면 load 는 영영 오지 않는다
      afterWindowLoad(function () {
        if (!window.customElements || !window.customElements.get("model-viewer")) {
          mvFail(null, "model-viewer 라이브러리가 실리지 않았다. 덱에 engine/vendor/model-viewer-4.4.0.min.js 를 싣는다");
          finish();
        }
      });
    });
  }

  var models = [].filter.call(document.querySelectorAll("model-viewer"), function (el) { return !!el.getAttribute("src"); });
  models.forEach(function (el) { if (!el.hasAttribute("loading")) el.setAttribute("loading", "eager"); });
  var ready = models.length ? modelsReady(models) : Promise.resolve();
  if (models.length) {
    var prevReady = window.flowReady;
    window.flowReady = prevReady && typeof prevReady.then === "function"
      ? Promise.all([prevReady, ready]).then(function () {})
      : ready;
  }

  window.DeckView3D = {
    version: "1.1.0",
    ready: ready,
    parseCam: parseCam,
    parseGap: parseGap,
    camAt: function (keys, s, w) { return camAt(keys, w || { e: "io3" }, s || null); },
    mount: mount,
    last: function (el) { return lastOf ? lastOf.get(el) : undefined; }
  };
})();
