/*
  장면 전환 층 (scene layer B 모듈, classic script, 의존성 없음)

  덱 계약
  - 슬라이드에 data-enter="이름" 을 달면 그 장으로 들어올 때 그 전환을 돈다. 앞으로 갈 때는 들어오는 장의 값,
    뒤로 갈 때는 떠나는 장의 값을 0.55배 길이로 거꾸로 돈다. 값이 없으면 엔진 기본(옅어지며 오르기) 그대로다.
  - data-enter-dur="1.6"(초, "1600ms" 도 받는다) 으로 길이를 덮어쓴다. 청중 폰(mode-audience)은 0.6배로 줄인다.
  - portal-in 은 들어오는 장의 data-portal="#선택자", portal-out 은 떠나는 장의 data-portal-out="#선택자" 를 대상 물체로 쓴다.
    대상이 없으면 기울며 물러나는(또는 날아오는) 카드 궤적을 쓴다. 대상은 16:9 에 가까울수록 자르는 곳 없이 딱 맞는다.
  - Codrops SlideshowAnimations 에서 의미만 옮긴 넷(2026-11-29 r2): dive(작게 잘린 다음 장으로 들어가 함께 커지기),
    split(비스듬한 칼금으로 두 조각이 갈라져 밀려나기), columns(세로 띠가 가운데부터 차오르기), band(기운 띠가 펴지며 열리기).
    속성은 각 정의 위 주석(data-dive-small, data-dive-at, data-split-cut, data-columns, data-columns-order, data-band, data-lean).
  - data-enter="morph" 는 이 파일의 전환이 아니다. engine/morph.js 가 같은 요소를 이어 옮기고, 여기서는 덮개를 만들지 않는다
    (morph.js 가 없으면 한 번 알리고 엔진 기본 넘김).
  - 이웃한 장 사이(한 칸 넘김)에서만 돈다. 목록·번호·Home/End 로 건너뛰면 엔진 기본 전환이다(레퍼런스도 건너뛰기는 fade).
  - 내보내기(mode-export, ?still=1), 움직임 줄이기, 발표자 창 본문(mode-presenter)에서는 돌지 않는다.

  방식
  - slidechange 를 window 캡처 단계에서 받아 다른 모듈보다 먼저 떠나는 장을 cloneNode 로 복제한다(그 순간 화면에 있던 모습).
    복제본 안의 canvas 는 원본 비트맵을 drawImage 로 옮기고, iframe·video 는 다시 불러오지 않게 비운다.
  - 덮개 층은 진짜 main 옆에 둔 main.deck.tr-layer 두 겹이다. 뒤 겹(z -1)은 진짜 지금 장 아래, 앞 겹(z 4, --tr-z)은 위다.
    진짜 main 의 클래스, data-*, 인라인 스타일(--divider-col 등)을 옮겨 달아 덱 CSS 가 복제본에도 똑같이 걸린다.
    복제본은 겹 안의 .tr-box 아래에 둔다(main.deck > .slide 로 슬라이드를 세는 코드가 복제본을 집지 않게).
  - 전환은 A(앞으로 갈 때의 떠나는 장)와 B(들어오는 장)를 p(0~1, 앞 방향 기준)의 순수 함수로 그린다.
    앞으로 가면 A 가 복제본, B 가 진짜 장이고, 뒤로 가면 A 가 진짜 장, B 가 복제본이며 p 가 1→0 으로 간다.
    진짜 장에 건 인라인 스타일과 클래스는 적어 두었다가 끝나면 원래대로 돌린다.
  - 매 프레임 바꾸는 것은 transform·opacity·clip-path 뿐이다. 예외 둘: wipe-circle 은 녹는 가장자리를 내려고 mask-image 의
    반경을, tear 는 섬유가 찢김 끝을 따라 드러나게 SVG clipPath 사각형의 높이를 매 프레임 바꾼다. 다시 칠하는 것은 그 층뿐이다
    (tear 는 조각마다 섬유 층이 하나씩이라 둘). 12/2 test_transitions 네 번 실측 최대 프레임 wipe-circle 14~21ms, tear 90~118ms(첫 칠하기, _pk2_20261202/UPG/tt_adv*.txt).
    filter 는 매 프레임 바꾸면 합성면을 새로 만들어 무거워서
    (소프트웨어 합성 실측 33→50ms), 번짐은 반경을 고정한 복제본의 투명도로, 어두워짐은 투명도로 낸다. 빛·먼지·판 뒤집기는
    Canvas2D 한 장에 그린다. 2026-11-29 실측(RTX 4080 크로미움): 아홉 전환(시험 덱 열두 쌍) 모두 1920x1080·1280x720 에서
    프레임 중앙값 6.9ms, p95 7.1ms 안팎(144Hz). 첫 재생 때 복제본을 처음 그리는 한 프레임(40~150ms)은 움직임이 아직 1% 안쪽인
    앞머리(p .02~.06)에 오게 맞췄다.
  - 전환 중 넘김 키(→ ↓ PgDn Space Enter)가 오면 3.5배 빨리 끝내고 그 넘김은 끝난 뒤 한 번 실행한다.
    전환 중 다른 길로 장이 바뀌면(뒤로 가기, 원격, 클릭) 앞 전환을 바로 끝 상태로 정리하고 새 전환을 본다.
  - 전환이 실제로 시작된 뒤(setup 과 첫 프레임이 성공한 뒤) document 에 "deck:transition" {name, dur, dir}, 끝날 때
    "deck:transition-end" {name, dir, cut} 를 보낸다. 시작에 실패하면 둘 다 보내지 않으므로 두 이벤트는 늘 짝이 맞는다.
  - transitions.css 가 없으면(덮개 겹에 --tr-css 표식이 안 붙으면) 전환하지 않고 엔진 기본으로 넘기며 한 번 알린다.
  - 숨은 탭(document.hidden)에서는 전환하지 않는다. 전환 중 탭이 숨으면 그 전환을 바로 끝 상태로 정리한다.
*/
(function () {
  "use strict";

  if (window.DeckTransitions) return;

  var W = 1920;
  var H = 1080;
  var root = document.documentElement;
  var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var DEFS = {};
  var uid = 0;

  // ── 수 도구 ───────────────────────────────────────────────────────

  function c01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(p, a, b) { return c01((p - a) / (b - a)); }
  function num(n) { return String(+n.toPrecision(9)); }

  var E = {
    lin: function (x) { return x; },
    in2: function (x) { return x * x; },
    in3: function (x) { return x * x * x; },
    out2: function (x) { return 1 - (1 - x) * (1 - x); },
    out3: function (x) { return 1 - Math.pow(1 - x, 3); },
    out4: function (x) { return 1 - Math.pow(1 - x, 4); },
    io2: function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; },
    io3: function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    io4: function (x) { return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2; },
    io5: function (x) { return x < 0.5 ? 16 * Math.pow(x, 5) : 1 - Math.pow(-2 * x + 2, 5) / 2; },
    // 지수 가감속(양 끝이 거의 멈춘 채 가운데서 한 번에 간다)
    ioExpo: function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      return x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
    }
  };
  // Codrops 카드의 GSAP 이징 이름을 이 표로 옮긴다(GSAP powerN 은 N+1 제곱이다): power2.in=in3, power3.out=out4,
  // power3.inOut=io4, power4.inOut=io5, expo.inOut=ioExpo

  // 같은 씨앗이면 같은 수열(되감아도 같은 조각, 같은 타일 순서)
  function rng(seed) {
    var s = (seed >>> 0) || 0x9e3779b9;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  // ── 사영 변환: 원본 사각형 S 를 화면 위 네 꼭짓점 Q(왼위, 오위, 오아래, 왼아래)에 정확히 얹는 matrix3d ──

  // 단위 정사각형 (0,0)(1,0)(1,1)(0,1) → Q. x' = (a u + b v + c) / (g u + h v + 1)
  function squareToQuad(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1];
    var x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    var g = 0, h = 0;
    if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) {
      var dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
      var den = dx1 * dy2 - dx2 * dy1;
      if (Math.abs(den) < 1e-12) den = den < 0 ? -1e-12 : 1e-12;
      g = (sx * dy2 - dx2 * sy) / den;
      h = (dx1 * sy - sx * dy1) / den;
    }
    return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
  }

  // 요소의 국소 좌표(transform-origin 0 0)에서 사각형 s=[x,y,w,h] 가 화면 사각형 q 에 오는 CSS matrix3d
  function homography(s, q) {
    var m = squareToQuad(q);
    var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7];
    var sx = s[0], sy = s[1], sw = s[2], sh = s[3];
    var A = a / sw, B = b / sh, C = c - a * sx / sw - b * sy / sh;
    var D = d / sw, Ee = e / sh, F = f - d * sx / sw - e * sy / sh;
    var G = g / sw, Hh = h / sh, I = 1 - g * sx / sw - h * sy / sh;
    return "matrix3d(" + [A, D, 0, G, B, Ee, 0, Hh, 0, 0, 1, 0, C, F, 0, I].map(num).join(",") + ")";
  }

  function fullQuad() { return [[0, 0], [W, 0], [W, H], [0, H]]; }
  function lerpQuad(a, b, t) {
    return a.map(function (pt, i) { return [lerp(pt[0], b[i][0], t), lerp(pt[1], b[i][1], t)]; });
  }
  function lerpRect(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; }
  function bbox(q) {
    var x0 = Math.min(q[0][0], q[1][0], q[2][0], q[3][0]), x1 = Math.max(q[0][0], q[1][0], q[2][0], q[3][0]);
    var y0 = Math.min(q[0][1], q[1][1], q[2][1], q[3][1]), y1 = Math.max(q[0][1], q[1][1], q[2][1], q[3][1]);
    return [x0, y0, x1 - x0, y1 - y0];
  }
  // 16:9 장에서 비율 r 인 가운데 자르기(대상 물체 비율이 다를 때 찌그러뜨리지 않고 덮어 자른다)
  function cropRect(r) {
    if (!(r > 0)) return [0, 0, W, H];
    var R = W / H;
    if (Math.abs(r / R - 1) < 0.03) return [0, 0, W, H];
    if (r > R) { var h = W / r; return [0, (H - h) / 2, W, h]; }
    var w = H * r;
    return [(W - w) / 2, 0, w, H];
  }
  function insetOf(s) {
    if (s[0] < 0.5 && s[1] < 0.5 && s[2] > W - 1 && s[3] > H - 1) return "none";
    return "inset(" + num(s[1]) + "px " + num(W - s[0] - s[2]) + "px " + num(H - s[1] - s[3]) + "px " + num(s[0]) + "px)";
  }

  // 기울어 물러나는 카드의 네 꼭짓점. 카드 반폭 1, 반높이 .5625, z=0 이면 화면을 꼭 채운다(1 단위 = 960px)
  function cardQuad(yaw, pitch, tx, ty, tz, dist) {
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return [[-1, 0.5625], [1, 0.5625], [1, -0.5625], [-1, -0.5625]].map(function (v) {
      var x1 = v[0] * cyw, z1 = -v[0] * syw;
      var y2 = v[1] * cp - z1 * sp, z2 = v[1] * sp + z1 * cp;
      var X = x1 + tx, Y = y2 + ty, Z = z2 + tz;
      var k = dist / Math.max(0.05, dist - Z);
      return [960 + 960 * X * k, 540 - 960 * Y * k];
    });
  }

  // ── 덱 쪽 사실 ────────────────────────────────────────────────────

  function stageEl() { return document.querySelector(".stage"); }
  function deckMain() { return document.querySelector("main.deck") || document.querySelector("main"); }
  function slideList() {
    if (window.stage && window.stage.slides) return window.stage.slides;
    return Array.prototype.slice.call(document.querySelectorAll("main.deck > .slide, main > section.slide"));
  }
  function stageScale() {
    var st = stageEl();
    if (!st) return 1;
    var r = st.getBoundingClientRect();
    return r.width > 0 ? r.width / W : 1;
  }
  function enabled() {
    if (root.classList.contains("mode-export") || root.classList.contains("mode-presenter")) return false;
    if (reduceMQ && reduceMQ.matches) return false;
    // 숨은 탭은 rAF 가 돌지 않아, 돌아왔을 때 지난 전환을 처음부터 보게 된다
    if (document.hidden) return false;
    return true;
  }
  // transitions.css 가 붙었는지: 그 파일만 거는 --tr-css 표식을 잠깐 넣은 표본 요소에서 읽는다.
  // 붙은 것을 한 번 보면 기억하고, 없으면 넘김마다 다시 본다(늦게 붙는 스타일시트도 받는다)
  var cssSeen = false;
  function cssLoaded() {
    if (cssSeen) return true;
    var host = document.body || root;
    if (!host) return false;
    var pr = document.createElement("div");
    pr.className = "tr-layer tr-css-probe";
    pr.setAttribute("aria-hidden", "true");
    pr.style.display = "none";
    host.appendChild(pr);
    var v = "";
    try { v = getComputedStyle(pr).getPropertyValue("--tr-css").trim(); } catch (err) {}
    host.removeChild(pr);
    cssSeen = v === "1";
    return cssSeen;
  }
  function cssVar(el, name, fallback) {
    var v = el ? getComputedStyle(el).getPropertyValue(name).trim() : "";
    return v || fallback;
  }

  // ── 테마에서 끌어오는 전환 색(2026-12-01 F1) ──
  // 덮개(.tr-cover)와 어두워지는 덮개(.tr-dim)가 #04060a·#000 으로 박혀 있어 흰 바탕 덱이 line 중간에 거의 검게 꺼졌다
  // (blind-t1-k2 +0.4초 프레임 평균 밝기 9, 장 바탕 255). 이제 장의 토큰에서 끌어온다.
  //   --tr-cover  덮개 색. 적지 않으면 밝은 장은 그 장의 바탕(배경색, 없으면 --bg), 어두운 장은 예전 그대로 #04060a(CSS 기본).
  //   --tr-dim    어두워지는 덮개 색. 적지 않으면 밝은 장은 그 장의 잉크(--fg)로 섞고, 어두운 장은 예전 그대로.
  // 어두운 장에는 인라인 색을 달지 않는다(지금 모습 그대로). 실 빛은 --accent, 밝은 덮개 위에서는 흰 심 대신 강조색으로 그린다
  // 캔버스가 rgb() 로 고쳐 주지 않는 색(color-mix() 계산값 color(srgb …), oklab() 등)은 1px 에 칠해 sRGB 픽셀로 읽는다(12/10)
  function pixelRGBA(col) {
    try {
      var cv = document.createElement("canvas"); cv.width = cv.height = 1;
      var x = cv.getContext("2d");
      x.clearRect(0, 0, 1, 1); x.fillStyle = col; x.fillRect(0, 0, 1, 1);
      var d = x.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    } catch (err) { return null; }
  }
  var rgbaCache = {};
  function rgbaOf(col) {
    if (!col) return null;
    if (rgbaCache.hasOwnProperty(col)) return rgbaCache[col];
    var c = document.createElement("canvas").getContext("2d"), out = null;
    c.fillStyle = "#000";
    c.fillStyle = col;
    var v1 = c.fillStyle;
    c.fillStyle = "#fff";
    c.fillStyle = col;
    if (v1 === c.fillStyle) { // 못 읽는 값(그러데이션 등)은 두 바탕에서 결과가 갈린다
      if (v1.charAt(0) === "#") out = [parseInt(v1.slice(1, 3), 16), parseInt(v1.slice(3, 5), 16), parseInt(v1.slice(5, 7), 16), 1];
      else if (/^rgba?\(/i.test(v1)) {
        var m = v1.match(/[\d.]+/g);
        if (m && m.length >= 3) out = [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1];
      } else out = pixelRGBA(v1); // 예전엔 숫자만 뽑아 color(srgb 1 0.5 0.5) 를 거의 검정으로 읽었다
    }
    rgbaCache[col] = out;
    return out;
  }
  function isLight(col) {
    var c = rgbaOf(col);
    return !!c && c[3] > 0.5 && (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.5;
  }
  function slideBg(el) {
    if (!el) return "";
    var bc = getComputedStyle(el).backgroundColor, c = rgbaOf(bc);
    if (c && c[3] > 0.5) return bc;
    return cssVar(el, "--bg", "");
  }
  // 덮개 색: 적은 값, 밝은 장의 바탕, 아니면 ""(CSS 기본 #04060a 를 그대로 둔다)
  function coverColor(el) {
    var own = cssVar(el, "--tr-cover", "");
    if (own) return own;
    var bg = slideBg(el);
    return isLight(bg) ? bg : "";
  }
  // 어두워지는 덮개 색: 적은 값, 밝은 장의 잉크, 아니면 ""(부르는 쪽의 예전 색)
  function dimColor(el) {
    var own = cssVar(el, "--tr-dim", "");
    if (own) return own;
    return isLight(slideBg(el)) ? cssVar(el, "--fg", cssVar(el, "--ink", "")) : "";
  }
  function tintDim(d, el) {
    var c = dimColor(el);
    if (c) d.style.background = c;
    return d;
  }
  function parseDur(v, dflt) {
    if (!v) return dflt;
    var m = String(v).trim().match(/^([0-9]*\.?[0-9]+)\s*(ms|s)?$/i);
    if (!m) return dflt;
    var n = parseFloat(m[1]);
    if (m[2] && m[2].toLowerCase() === "ms") n /= 1000;
    return n > 0.05 && n < 20 ? n : dflt;
  }
  function toast(msg) {
    if (window.DeckScene && typeof window.DeckScene.toast === "function") {
      try { window.DeckScene.toast(msg); } catch (err) {}
    }
  }
  var warned = {};
  function warnOnce(key, msg) {
    if (warned[key]) return;
    warned[key] = true;
    console.warn("[transitions] " + msg);
    toast(msg);
  }

  // stage.js _indexSteps 와 같은 규칙으로 조각마다 몇째 단계에 열리는지
  function fragmentRanks(slide) {
    var frags = Array.prototype.slice.call(slide.querySelectorAll(".fragment"));
    var max = 0;
    frags.forEach(function (f) { if (f.dataset.step !== undefined) max = Math.max(max, parseInt(f.dataset.step, 10) || 0); });
    var auto = max;
    var keys = frags.map(function (f) { return f.dataset.step !== undefined ? parseInt(f.dataset.step, 10) || 0 : ++auto; });
    var uniq = keys.slice().sort(function (a, b) { return a - b; }).filter(function (k, i, arr) { return i === 0 || arr[i - 1] !== k; });
    return keys.map(function (k) { return uniq.indexOf(k); });
  }

  // 화면에 보이던 그대로의 복제본. step 을 주면 조각 상태를 그 단계로 맞춘다(stage 는 이미 다음 장 기준으로 바꿔 놓았다)
  // 띠 복제본 덜어내기(line). 무거운 요소 가운데 띠 기둥 밖에 있는 것은 그 띠의 복제본에서 그리지 않는다.
  // 흐름 밖(absolute·fixed)이면 display:none(다른 요소 배치가 그대로다), 흐름 안이면 visibility:hidden(배치는 두고 칠하기만 거른다).
  // 원본에서 한 번 재어 두고 띠마다 같은 순서(querySelectorAll)로 복제본 요소에 짝지운다
  var HEAVY_SEL = "img, svg, canvas, video, picture, table";
  var CULL_MARGIN = 48;
  function heavyBoxes(src) {
    var st = stageEl();
    if (!st || !src) return null;
    var sr = st.getBoundingClientRect(), k = sr.width / W || 1;
    var els = src.querySelectorAll(HEAVY_SEL);
    var out = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var r = el.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) { out.push(null); continue; }
      var cs = getComputedStyle(el);
      // 넘치는 내용을 그리는 SVG 는 상자 밖까지 보일 수 있어 건드리지 않는다
      if (el.tagName.toLowerCase() === "svg" && cs.overflowX === "visible") { out.push(null); continue; }
      // 그림자·필터는 상자 밖으로 번져 그린다. 걸러 내면 띠 경계에서 빛이 잘리니 그대로 둔다
      if (cs.boxShadow !== "none" || cs.filter !== "none") { out.push(null); continue; }
      out.push({ x0: (r.left - sr.left) / k, x1: (r.right - sr.left) / k, oof: cs.position === "absolute" || cs.position === "fixed" });
    }
    return out;
  }
  function cullClone(cl, cull) {
    var hv = cl.querySelectorAll(HEAVY_SEL), bx = cull.boxes;
    var x0 = cull.x0 - CULL_MARGIN, x1 = cull.x1 + CULL_MARGIN;
    for (var h = 0; h < hv.length && h < bx.length; h++) {
      var b = bx[h];
      if (!b || (b.x1 > x0 && b.x0 < x1)) continue;
      hv[h].setAttribute("data-tr-cull", "");
      if (b.oof) hv[h].style.setProperty("display", "none", "important");
      else hv[h].style.setProperty("visibility", "hidden", "important");
    }
  }

  function cloneSlide(src, step, opts) {
    opts = opts || {};
    var cl = src.cloneNode(true);
    // 원본과 순서가 같을 때(그림을 더 넣기 전에) 짝지운다
    if (opts.cull && opts.cull.boxes) cullClone(cl, opts.cull);
    cl.classList.remove("is-past", "tr-instant", "tr-card", "tr-raise");
    cl.classList.add("is-current", "visible", "tr-clone");
    cl.setAttribute("aria-hidden", "true");
    cl.setAttribute("data-tr-clone", "");
    cl.setAttribute("data-near", "");
    cl.inert = true;
    if (typeof step === "number") {
      var ranks = fragmentRanks(src);
      var cf = cl.querySelectorAll(".fragment");
      for (var i = 0; i < cf.length; i++) {
        cf[i].classList.toggle("show", ranks[i] < step);
        cf[i].classList.toggle("now", ranks[i] === step - 1);
      }
    }
    var sc = src.querySelectorAll("canvas"), cc = cl.querySelectorAll("canvas");
    for (var j = 0; j < sc.length && j < cc.length; j++) {
      try {
        var w = sc[j].width, h = sc[j].height;
        if (!w || !h || cc[j].hasAttribute("data-tr-cull")) continue;
        if (opts.maxCanvas && w > opts.maxCanvas) {
          // 띠 복제본은 여러 장이라 캔버스를 줄여 담는다(빠르게 접히는 동안이라 흐림은 안 보인다)
          cc[j].style.width = sc[j].offsetWidth + "px";
          cc[j].style.height = sc[j].offsetHeight + "px";
          cc[j].width = opts.maxCanvas;
          cc[j].height = Math.max(1, Math.round(h * opts.maxCanvas / w));
          cc[j].getContext("2d").drawImage(sc[j], 0, 0, cc[j].width, cc[j].height);
        } else {
          cc[j].width = w;
          cc[j].height = h;
          cc[j].getContext("2d").drawImage(sc[j], 0, 0);
        }
      } catch (err) {}
    }
    Array.prototype.forEach.call(cl.querySelectorAll("iframe"), function (fr) {
      var box = document.createElement("div");
      box.className = fr.className;
      box.setAttribute("style", fr.getAttribute("style") || "");
      var embed = fr.closest(".embed");
      if (embed && embed.dataset.poster) {
        var img = document.createElement("img");
        img.src = embed.dataset.poster;
        img.alt = "";
        box.appendChild(img);
      }
      fr.parentNode.replaceChild(box, fr);
    });
    Array.prototype.forEach.call(cl.querySelectorAll("video, audio"), function (v) {
      v.removeAttribute("autoplay");
      v.removeAttribute("src");
      v.preload = "none";
      Array.prototype.forEach.call(v.querySelectorAll("source"), function (s) { s.parentNode.removeChild(s); });
    });
    // 지연 디코딩·지연 로딩 그림은 넣은 첫 프레임에 비어 보인다(복제본이 원본과 다르게 깜박인다)
    Array.prototype.forEach.call(cl.querySelectorAll("img"), function (im) {
      im.loading = "eager";
      im.decoding = "sync";
    });
    return cl;
  }

  // ── 덮개 층 ───────────────────────────────────────────────────────

  function syncLayer(layer, main) {
    var keep = layer.className.split(/\s+/).filter(function (c) { return /^tr-/.test(c); });
    layer.className = (main.className + " " + keep.join(" ")).trim();
    if (!layer.classList.contains("deck")) layer.classList.add("deck");
    Array.prototype.forEach.call(main.attributes, function (a) {
      if (/^data-/.test(a.name)) layer.setAttribute(a.name, a.value);
    });
    // 인라인 스타일은 사용자 정의 속성(--divider-col 등)만 옮긴다. 배경·테두리가 옮겨 붙으면 덮개가 장을 가린다
    for (var i = layer.style.length - 1; i >= 0; i--) {
      var n = layer.style[i];
      if (n.indexOf("--") === 0) layer.style.removeProperty(n);
    }
    for (var j = 0; j < main.style.length; j++) {
      var m = main.style[j];
      if (m.indexOf("--") === 0) layer.style.setProperty(m, main.style.getPropertyValue(m));
    }
  }

  function getLayers() {
    var st = stageEl(), main = deckMain();
    if (!st || !main) return null;
    var out = {};
    ["back", "front"].forEach(function (k) {
      var el = st.querySelector(":scope > .tr-layer.tr-" + k);
      if (!el) {
        el = document.createElement("main");
        el.className = "tr-layer tr-" + k;
        el.setAttribute("aria-hidden", "true");
        el.inert = true;
        var box = document.createElement("div");
        box.className = "tr-box";
        el.appendChild(box);
        if (main.parentNode === st) st.insertBefore(el, main.nextSibling);
        else st.appendChild(el);
      }
      syncLayer(el, main);
      el.classList.remove("tr-idle");
      out[k] = el.querySelector(".tr-box");
      out[k + "Layer"] = el;
    });
    return out;
  }

  // ── 대상 물체의 화면 위 사각형 ─────────────────────────────────────

  var REPLACED = /^(img|video|canvas|iframe|input|textarea|select|object|embed|picture|br|hr)$/i;

  function transformedChain(el, stopAt) {
    for (var n = el; n && n !== stopAt; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (cs.transform !== "none" || (cs.rotate && cs.rotate !== "none") || (cs.scale && cs.scale !== "none") ||
          (cs.translate && cs.translate !== "none") || cs.perspective !== "none") return true;
    }
    return false;
  }

  // 돌려 놓은 대상(회전, 3D)은 대상 안 네 모서리에 0 크기 표식을 넣어 표식의 화면 위치를 읽는다(꼭짓점 그대로).
  // 회전이 없으면 getBoundingClientRect 로 충분하다. 반환 함수는 부를 때마다 지금 화면 좌표(디자인 px)를 준다
  function measurer(run, el, slide) {
    var svg = el instanceof SVGGraphicsElement && !(el instanceof SVGSVGElement);
    var probes = null;
    var size;
    if (svg) {
      var bb = el.getBBox();
      size = [bb.width, bb.height];
    } else {
      size = [el.offsetWidth || el.getBoundingClientRect().width, el.offsetHeight || el.getBoundingClientRect().height];
      if (!REPLACED.test(el.tagName) && transformedChain(el, slide)) {
        var cs = getComputedStyle(el);
        if (cs.position === "static") run.style(el, "position", "relative");
        var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
        var br = parseFloat(cs.borderRightWidth) || 0, bbm = parseFloat(cs.borderBottomWidth) || 0;
        var spots = [[-bl, -bt, 0, 0], [br, -bt, 1, 0], [br, bbm, 1, 1], [-bl, bbm, 0, 1]];
        probes = spots.map(function (s) {
          var p = document.createElement("span");
          p.setAttribute("data-tr-probe", "");
          p.setAttribute("aria-hidden", "true");
          p.style.cssText = "position:absolute;width:0;height:0;padding:0;margin:0;border:0;pointer-events:none;" +
            "left:calc(" + (s[2] * 100) + "% + " + s[0] + "px);top:calc(" + (s[3] * 100) + "% + " + s[1] + "px)";
          el.appendChild(p);
          run.nodes.push(p);
          return p;
        });
      }
    }
    return function () {
      var st = stageEl().getBoundingClientRect();
      var k = st.width / W || 1;
      function d(x, y) { return [(x - st.left) / k, (y - st.top) / k]; }
      var q;
      if (svg) {
        var b = el.getBBox(), m = el.getScreenCTM();
        q = [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]].map(function (v) {
          return d(m.a * v[0] + m.c * v[1] + m.e, m.b * v[0] + m.d * v[1] + m.f);
        });
      } else if (probes) {
        q = probes.map(function (p) { var r = p.getBoundingClientRect(); return d(r.left, r.top); });
      } else {
        var r = el.getBoundingClientRect();
        q = [d(r.left, r.top), d(r.right, r.top), d(r.right, r.bottom), d(r.left, r.bottom)];
      }
      return { quad: q, w: size[0], h: size[1] };
    };
  }

  function findTarget(slide, attr) {
    var sel = slide && slide.getAttribute(attr);
    if (!sel) return null;
    try { return slide.querySelector(sel); } catch (err) {
      warnOnce("sel:" + sel, attr + " 선택자를 읽지 못했다: " + sel);
      return null;
    }
  }

  // ── 배율 아래에서 배치된 svg 글 되돌리기 ──────────────────────────
  // 크로미움은 svg 글을 배치할 때 조상 변형(HTML 조상의 transform 까지)을 곱한 화면 배율로 글꼴 크기를 골라 글자 폭·높이를 정한다.
  // 그런데 HTML 조상의 transform 이 바뀌면 그리기만 바꾸고 글은 다시 배치하지 않는다. 그래서 전환이 진짜 장에 배율을 건 동안
  // 그 장의 글이 다시 배치되면(넘김 때 글을 고치거나 처음 그리는 모듈), 배율을 되돌린 뒤에도 그 배율의 글자 폭이 남았다.
  // 2026-11-30 잼: band 를 뒤로 돌 때 앞 장(scale(1.15)) 도해 이름표 '도 지원(추정)' 이 즉시 그림 178x36 → 176x35,
  // band 로 들어온 장(matrix(1.4, ...)) 흐름도 글 위 끝이 0.14px 위로(1/4 실행은 허용 안, full-res 에서 R1 13칸).
  // 그래서 끝에 transform 을 되돌린 진짜 요소 안의 svg 글을 지금 배율로 한 번 다시 배치시킨다. 글꼴에 걸리는 값(text-rendering)을
  // 바꿨다 되돌리며 그 사이 배치를 한 번 부른다. 같은 작업 안이라 그리기 사이에 끼지 않아 화면에는 보이지 않는다.
  // text-rendering 은 이산값이라 CSS 전환이 걸리지 않고, 애니메이션도 다시 시작하지 않는다(display 를 끄면 둘 다 건드린다).
  var TF_PROPS = ["transform", "scale", "rotate", "translate", "zoom"];
  function relayoutSvgText(els) {
    var texts = [];
    els.forEach(function (el) {
      if (!el || !el.isConnected || !el.querySelectorAll) return;
      var list = el.querySelectorAll("text");
      for (var i = 0; i < list.length; i++) if (list[i] instanceof SVGTextElement) texts.push(list[i]);
    });
    if (!texts.length) return 0;
    var cur = texts.map(function (t) { return String(getComputedStyle(t).textRendering || "").toLowerCase(); });
    var saved = texts.map(function (t, i) {
      var rec = [t.style.getPropertyValue("text-rendering"), t.style.getPropertyPriority("text-rendering"), t.getAttribute("style")];
      t.style.setProperty("text-rendering", cur[i] === "optimizespeed" ? "optimizelegibility" : "optimizespeed", "important");
      return rec;
    });
    function lay() { for (var j = 0; j < texts.length; j++) { try { texts[j].getBBox(); } catch (err) {} } }
    lay();
    texts.forEach(function (t, i) {
      var s = saved[i];
      if (s[0]) t.style.setProperty("text-rendering", s[0], s[1]);
      else t.style.removeProperty("text-rendering");
      if (s[2] === null) t.removeAttribute("style");
    });
    lay();
    return texts.length;
  }

  // ── 한 번의 전환 ──────────────────────────────────────────────────

  function Run(name, def, dir, dur, aSlide, bSlide, leavingStep) {
    this.name = name;
    this.def = def;
    this.dir = dir;
    this.dur = dur;
    this.e = 0;
    this.speed = 1;
    this.frozen = null;
    this.logs = [];
    this.logged = [];
    this.classes = [];
    this.nodes = [];
    this.L = getLayers();
    var leavingIsA = dir > 0;
    var self = this;
    function role(src, isLeaving, isA) {
      var r = { src: src, real: !isLeaving, el: null };
      if (!isLeaving) { r.el = src; return r; }
      if (isA && def.noA) return r;
      if (!isA && def.noB) return r;
      // 복제본이 진짜 장보다 위에 와야 하면 앞 겹, 아래면 뒤 겹
      var onTop = (def.order || "A") === (isA ? "A" : "B");
      r.el = cloneSlide(src, leavingStep);
      r.layer = onTop ? "front" : "back";
      return r;
    }
    this.A = role(aSlide, leavingIsA, true);
    this.B = role(bSlide, !leavingIsA, false);
    this.leavingStep = leavingStep;
    this.addClass(aSlide, "tr-instant");
    this.addClass(bSlide, "tr-instant");
    [this.A, this.B].forEach(function (r) {
      if (r.el && !r.real) self.add(self.L[r.layer], r.el);
    });
  }

  // 진짜 요소에 건 인라인 스타일은 처음 값을 적어 두었다가 끝에 되돌린다
  Run.prototype.style = function (el, prop, value) {
    if (!el) return;
    var idx = this.logged.indexOf(el);
    var rec;
    if (idx < 0) { this.logged.push(el); rec = {}; this.logs.push(rec); } else rec = this.logs[idx];
    if (!(prop in rec)) rec[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
    if (value === null || value === "") el.style.removeProperty(prop);
    else el.style.setProperty(prop, String(value));
  };
  Run.prototype.addClass = function (el, cls) {
    if (!el || el.classList.contains(cls)) return;
    el.classList.add(cls);
    this.classes.push([el, cls]);
  };
  Run.prototype.add = function (parent, node, before) {
    if (before) parent.insertBefore(node, before); else parent.appendChild(node);
    this.nodes.push(node);
    return node;
  };
  Run.prototype.div = function (cls, parent, before) {
    var d = document.createElement("div");
    d.className = cls;
    return this.add(parent || this.L.front, d, before);
  };
  Run.prototype.clone = function (src, opts) {
    var leaving = this.dir > 0 ? src === this.A.src : src === this.B.src;
    var cl = cloneSlide(src, leaving ? this.leavingStep : undefined, opts);
    // 이 전환이 진짜 장에 먼저 건 인라인 스타일(hide 의 opacity 0 등)은 복제본에 옮겨 붙지 않게 처음 값으로 되돌린다.
    // (2026-11-29 r2: 숨긴 진짜 장을 복제한 columns 띠가 통째로 투명했다. line·split 의 뒤로 가기도 같은 길이었다)
    var idx = this.logged.indexOf(src);
    if (idx >= 0) {
      var rec = this.logs[idx];
      for (var prop in rec) {
        if (!rec.hasOwnProperty(prop)) continue;
        if (rec[prop][0]) cl.style.setProperty(prop, rec[prop][0], rec[prop][1]);
        else cl.style.removeProperty(prop);
      }
      if (!cl.getAttribute("style")) cl.removeAttribute("style");
    }
    return cl;
  };
  Run.prototype.hide = function (r) {
    if (r && r.el) this.style(r.el, "opacity", "0");
  };
  // 디자인 좌표로 그리는 캔버스(무대 배율 x 화면 배율, 최대 2)
  Run.prototype.canvas = function (parent, before) {
    var k = Math.max(0.5, Math.min(2, stageScale() * (window.devicePixelRatio || 1)));
    var cv = document.createElement("canvas");
    cv.className = "tr-fx";
    cv.width = Math.round(W * k);
    cv.height = Math.round(H * k);
    this.add(parent || this.L.front, cv, before);
    var g = cv.getContext("2d");
    g.setTransform(k, 0, 0, k, 0, 0);
    return { g: g, k: k, el: cv, clear: function () { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0); } };
  };

  Run.prototype.p = function () {
    var q = this.frozen !== null ? this.frozen : Math.min(1, this.e / this.dur);
    return this.dir > 0 ? q : 1 - q;
  };

  Run.prototype.start = function () {
    var self = this;
    try {
      this.impl = this.def.setup(this) || {};
      this.render();
    } catch (err) {
      console.error("[transitions] " + this.name, err);
      this.cleanup();
      return false;
    }
    this.last = performance.now();
    this.tickBound = function (now) { self.tick(now); };
    this.raf = requestAnimationFrame(this.tickBound);
    return true;
  };

  Run.prototype.render = function () {
    if (this.impl && this.impl.frame) this.impl.frame(this.p(), this);
  };

  Run.prototype.tick = function (now) {
    this.raf = 0;
    var dt = Math.min(0.15, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.frozen === null) this.e += dt * this.speed;
    try {
      this.render();
    } catch (err) {
      console.error("[transitions] " + this.name, err);
      this.finish(true);
      return;
    }
    if (this.frozen === null && this.e >= this.dur) this.finish(false);
    else this.raf = requestAnimationFrame(this.tickBound);
  };

  // ended: 전환이 끝까지 돌았다(finish(false)). 잘렸거나(새 넘김, 숨은 탭, 그리기 오류) 시작이 실패했으면 거짓이다
  Run.prototype.cleanup = function (ended) {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.impl && this.impl.end) { try { this.impl.end(this); } catch (err) { console.error(err); } }
    for (var i = this.nodes.length - 1; i >= 0; i--) {
      var n = this.nodes[i];
      if (n.parentNode) n.parentNode.removeChild(n);
    }
    this.nodes = [];
    var moved = []; // transform 류를 걸었다 되돌린 진짜 요소(그 안 svg 글을 끝에 다시 배치한다)
    for (var j = 0; j < this.logged.length; j++) {
      var el = this.logged[j], rec = this.logs[j];
      for (var t = 0; t < TF_PROPS.length; t++) {
        if (rec.hasOwnProperty(TF_PROPS[t])) { moved.push(el); break; }
      }
      for (var prop in rec) {
        if (!rec.hasOwnProperty(prop)) continue;
        if (rec[prop][0]) el.style.setProperty(prop, rec[prop][0], rec[prop][1]);
        else el.style.removeProperty(prop);
      }
      if (!el.getAttribute("style")) el.removeAttribute("style");
    }
    this.logged = [];
    this.logs = [];
    // 되돌린 값을 tr-instant(transition: none)가 붙은 채로 한 번 계산시킨 뒤 떼어 낸다. 같은 작업 안에서 둘을 함께 바꾸면
    // 브라우저는 마지막으로 계산한 프레임 값(끝 프레임 직전, 예: band 앞으로 matrix(1.00023, ...))에서 되돌린 값으로 가는
    // 장의 기본 CSS 전환(0.6초)을 새로 건다. 전환이 끝난 뒤에도 장이 0.6초 더 움직였고, 그 동안 배치된 svg 글은 그 배율의 폭으로
    // 남았다(2026-11-30 잼, 들어온 장 글 폭 0.02% 좁음).
    // 끝까지 돈 경우에만 한다. 잘린 끝에서는 그 CSS 전환이 바로 원하는 모습이다. 새 넘김으로 떠나는 장이 잘린 프레임에서 다음 장과
    // 겹쳐 옅어진다. 여기서 계산시키면 떠나는 장이 같은 작업 안에서 끝 상태(숨김)로 꺼지고 다음 장은 0 에서 올라와 약 0.1초 빈 바탕이
    // 보였다(2026-11-30 검증 v_cut.py). 잘린 장의 svg 글은 아래 다시 배치로 맞춘다(잘린 뒤 돌아온 장 글 폭 = 바로 연 장, 시험으로 확인)
    if (ended) this.classes.forEach(function (c) { if (c[0].isConnected) getComputedStyle(c[0]).getPropertyValue("transform"); });
    this.classes.forEach(function (c) { c[0].classList.remove(c[1]); });
    this.classes = [];
    // 끝까지 돈 전환이 들어온 진짜 장(또는 그 안 요소)에 transform·will-change 를 걸었으면 그 장의 그리기 층을 새로 만든다(display 를
    // 한 번 none 으로 계산시켰다 되돌린다). 움직이는 동안 만들어진 합성 층이 남으면 작은 글이 바로 연 장과 다른 배율·위치로 칠해져
    // (가늘고 거칠게) scene_runtime_check R1 이 실행마다 다른 장에서 FAIL 했다(2026-12-04 newyork-1204 chrysler 캡션·night 제목,
    // 겹만 치운 판도 다섯 번 중 네 번 FAIL). 덱이 deck:transition-end 에서 하던 땜질을 엔진으로 옮겼다.
    // 이 장 안의 CSS @keyframes 는 처음부터 다시 돈다(scene.js 비트는 WAAPI 라 그대로, 카메라 전환은 비트를 이 시각까지 미룬다)
    var entering = this.A && this.A.real ? this.A.src : this.B && this.B.real ? this.B.src : null;
    if (ended && entering && entering.isConnected && moved.some(function (el) { return el === entering || entering.contains(el); })) {
      var disp = entering.style.getPropertyValue("display"), prio = entering.style.getPropertyPriority("display");
      entering.style.setProperty("display", "none", "important");
      void entering.offsetHeight;
      if (disp) entering.style.setProperty("display", disp, prio); else entering.style.removeProperty("display");
      if (!entering.getAttribute("style")) entering.removeAttribute("style");
    }
    if (moved.length) {
      try { relayoutSvgText(moved); } catch (err) { console.error("[transitions] svg 글 다시 배치", err); }
    }
    // 겹은 비운 채 남겨 두되 그리지 않는다(tr-idle = display: none, transitions.css). 전환이 끝난 뒤에도 빈 main 두 겹(z -1, z 4)이
    // 무대에 서 있었다(2026-12-04 newyork-1204 는 덱 CSS 로 숨겼다). 다음 전환의 getLayers 가 tr-idle 을 뗀다
    if (this.L) {
      ["front", "back"].forEach(function (k) {
        var box = this.L[k];
        while (box && box.firstChild) box.removeChild(box.firstChild);
        var layer = this.L[k + "Layer"];
        if (layer) layer.classList.add("tr-idle");
      }, this);
    }
  };

  Run.prototype.finish = function (cut) {
    if (this.done) return;
    this.done = true;
    this.cleanup(!cut);
    if (state.run === this) state.run = null;
    document.dispatchEvent(new CustomEvent("deck:transition-end", { detail: { name: this.name, dir: this.dir, cut: !!cut } }));
    if (!cut && state.queued > 0) {
      state.queued = 0;
      var st = window.stage;
      if (st && typeof st.next === "function") {
        if (st.onUserNav) { try { st.onUserNav(); } catch (err) {} }
        st.next();
      }
    } else if (cut) {
      state.queued = 0;
    }
  };

  // ── 전환 정의 ─────────────────────────────────────────────────────

  function define(name, def) {
    DEFS[name] = def;
  }

  // portal-in: 떠나는 장이 들어오는 장 안의 대상 물체 사각형으로 줄어들어 그 물체가 된다.
  // 들어오는 장은 처음에 대상이 화면을 채우도록 당겨져 있다가 카메라가 물러나듯 제자리로 간다(대상에 붙은 A 도 따라 작아진다)
  define("portal-in", {
    dur: 1.1,
    order: "A",
    setup: function (r) {
      var A = r.A, B = r.B;
      r.style(A.el, "transform-origin", "0 0");
      r.style(A.el, "will-change", "transform, opacity");
      r.style(B.el, "transform-origin", "0 0");
      r.style(B.el, "will-change", "transform");
      r.addClass(A.el, "tr-card");
      var target = findTarget(B.src, "data-portal");
      var meas = null, crop = null, tc = null, z0 = 1;
      if (target) {
        r.style(B.el, "transform", "none");
        // 복제본(뒤로 갈 때의 B)이면 같은 선택자로 복제본 안에서 찾는다
        if (!B.real) target = findTarget(B.el, "data-portal") || target;
        meas = measurer(r, target, B.el);
        var g0 = meas();
        var bb = bbox(g0.quad);
        if (bb[2] < 8 || bb[3] < 8) {
          meas = null;
        } else {
          tc = [bb[0] + bb[2] / 2, bb[1] + bb[3] / 2];
          z0 = Math.max(1, Math.min(2.4, Math.min(W / bb[2], H / bb[3]) * 0.92));
          crop = cropRect(g0.w / g0.h);
        }
      }
      return {
        frame: function (p) {
          var kc = E.io3(seg(p, 0, 0.35));
          if (meas) {
            var k = E.out3(seg(p, 0, 0.9));
            var z = lerp(z0, 1, k);
            var mx = lerp(960, tc[0], k), my = lerp(540, tc[1], k);
            r.style(B.el, "transform", "matrix(" + [z, 0, 0, z, mx - z * tc[0], my - z * tc[1]].map(num).join(",") + ")");
            var q = meas().quad;
            var S = lerpRect([0, 0, W, H], crop, kc);
            r.style(A.el, "transform", homography(S, lerpQuad(fullQuad(), q, kc)));
            r.style(A.el, "clip-path", insetOf(S));
          } else {
            var kz = E.out3(p);
            var zb = lerp(1.06, 1, kz);
            r.style(B.el, "transform", "matrix(" + [zb, 0, 0, zb, 960 - zb * 960, 540 - zb * 540].map(num).join(",") + ")");
            var kk = E.io3(seg(p, 0, 0.92));
            var deg = Math.PI / 180;
            r.style(A.el, "transform", homography([0, 0, W, H], cardQuad(35 * deg * kk, 9 * deg * kk, 0.9 * kk, 0.35 * kk, -9 * kk, 2.6)));
          }
          // 레퍼런스의 음영(1 → .94)은 filter 로 걸면 매 프레임 합성면을 새로 만든다. 그림자 카드로 대신한다
          r.style(A.el, "opacity", num(1 - E.io3(seg(p, 0.38, 0.66))));
        }
      };
    }
  });

  // portal-out: 거울상. 떠나는 장 안의 대상 물체가 창이 되어 그 안에 들어오는 장이 떠오르고, 창이 화면을 채운다.
  // 떠나는 장은 창 가장자리에 붙은 채 함께 커져 카메라가 창 안으로 들어가는 것처럼 보인다
  define("portal-out", {
    dur: 1.8,
    order: "B",
    setup: function (r) {
      var A = r.A, B = r.B;
      r.style(A.el, "transform-origin", "0 0");
      r.style(A.el, "will-change", "transform, opacity");
      r.style(B.el, "transform-origin", "0 0");
      r.style(B.el, "will-change", "transform, opacity");
      r.addClass(B.el, "tr-card");
      var target = findTarget(A.src, "data-portal-out");
      if (target && !A.real) target = findTarget(A.el, "data-portal-out") || target;
      var q0 = null, crop = null;
      if (target) {
        r.style(A.el, "transform", "none");
        var g0 = measurer(r, target, A.el)();
        var bb = bbox(g0.quad);
        if (bb[2] >= 8 && bb[3] >= 8) {
          q0 = g0.quad;
          crop = cropRect(g0.w / g0.h);
        }
      }
      var b0 = q0 ? bbox(q0) : null;
      return {
        frame: function (p) {
          if (q0) {
            var kq = E.io3(seg(p, 0.35, 1));
            var q = lerpQuad(q0, fullQuad(), kq);
            var S = lerpRect(crop, [0, 0, W, H], kq);
            r.style(B.el, "transform", homography(S, q));
            r.style(B.el, "clip-path", insetOf(S));
            var b = bbox(q);
            // 떠나는 장의 칸이 창 밖으로 삐져나오지 않게 두 방향 중 덜 커진 쪽 배율로 붙인다(창 비율이 16:9 로 바뀌는 동안)
            var s = Math.min(b[2] / b0[2], b[3] / b0[3]);
            var cx0 = b0[0] + b0[2] / 2, cy0 = b0[1] + b0[3] / 2, cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
            r.style(A.el, "transform", "matrix(" + [s, 0, 0, s, cx - s * cx0, cy - s * cy0].map(num).join(",") + ")");
            // 어두워지기는 투명도로: 아래는 무대 바탕(어두운 색)이라 filter 없이 비슷한 효과가 난다
            r.style(A.el, "opacity", num(lerp(1, 0.7, kq)));
          } else {
            var kk = E.io3(seg(p, 0.04, 1));
            var u = 1 - kk, deg = Math.PI / 180;
            r.style(B.el, "transform", homography([0, 0, W, H], cardQuad(-35 * deg * u, 9 * deg * u, -0.9 * u, 0.35 * u, -9 * u, 2.6)));
            var za = lerp(1, 1.08, E.io3(p));
            r.style(A.el, "transform", "matrix(" + [za, 0, 0, za, 960 - za * 960, 540 - za * 540].map(num).join(",") + ")");
            r.style(A.el, "opacity", num(lerp(1, 0.7, E.io3(p))));
          }
          r.style(B.el, "opacity", num(E.out2(seg(p, 0, 0.25))));
        }
      };
    }
  });

  // line: 떠나는 장이 가운데부터 세로로 접혀 빛나는 실 한 가닥이 되고, 실이 떨린 뒤 들어오는 장이 실에서 펼쳐진다.
  // 띠는 32개(요소가 LINE_DENSE 개 넘는 장은 24개), 띠마다 지연 0.13·|x-.5|·2(가운데가 먼저). 띠마다 제 폭 상자에 복제본을 하나씩 넣는다
  var LINE_DENSE = 120;
  define("line", {
    dur: 1.8,
    order: "A",
    noA: true,
    setup: function (r) {
      var A = r.A, B = r.B;
      if (A.real) r.hide(A);
      // 띠 복제본은 장 전체를 N 번 복제하므로 시작 비용(스타일·배치·칠하기)이 N 에 비례한다. 요소가 많은 장은
      // 띠를 계약 하한인 24개로 줄이고, 어느 장이든 띠 기둥 밖의 무거운 요소는 그 띠에서 덜어낸다
      // (2026-11-29 실측, 표 30x8·SVG 경로 500·큰 그림 4장인 장, GPU 크로미움:
      // 시작 동기 비용 260~310ms → 124~177ms. 요소 30~140개인 보통 장은 띠당 스타일·배치가 비용의 대부분이라 덜어내기 효과가 작다)
      var dense = A.src.getElementsByTagName("*").length > LINE_DENSE;
      var N = dense ? 24 : 32, w = W / N, half = N / 2;
      var boxes = heavyBoxes(A.src);
      var cover = r.div("tr-cover");
      // 덮개는 들어오는 장의 세계다. 밝은 장이면 그 바탕색, 어두운 장이면 예전 그대로(위 '테마에서 끌어오는 전환 색')
      var coverCol = coverColor(B.src);
      if (coverCol) cover.style.background = coverCol;
      var lightCover = !!coverCol && isLight(coverCol);
      // 띠마다 제 폭의 상자(overflow 로 자른다)에 복제본을 하나씩 넣는다. clip-path 로 자르면 띠마다 장 전체 크기의
      // 가림 면이 생겨 소프트웨어 합성에서 한 프레임 200ms 까지 늘었다. 사각형 자르기는 합성기가 그냥 오려 낸다
      var strips = [];
      for (var k = 0; k < N; k++) {
        var x0 = k * w, ov = 0.75;
        var box = r.div("tr-strip");
        box.style.left = num(x0 - ov) + "px";
        box.style.width = num(w + 2 * ov) + "px";
        var cl = r.clone(A.src, { maxCanvas: 480, cull: boxes ? { boxes: boxes, x0: x0 - ov, x1: x0 + w + ov } : null });
        cl.style.left = num(-(x0 - ov)) + "px";
        cl.style.right = "auto";
        cl.style.width = W + "px";
        box.appendChild(cl);
        var dist = Math.abs((k + 0.5) / N - 0.5) * 2;
        strips.push({ el: box, delay: 0, j: Math.min(half - 1, Math.floor(dist * half)) });
      }
      var fx = r.canvas();
      r.style(B.el, "transform-origin", "50% 540px");
      r.style(B.el, "will-change", "transform");
      var accent = cssVar(A.src, "--accent", "#ff5a36");
      // 실의 흰 심은 흰 바탕에서 안 보인다. 밝은 덮개면 심도 강조색이다
      var coreCol = lightCover ? accent : "#ffffff";
      // 2026-12-02 사용자 "가운데 금색 줄 나오는 게 싸게 만든 이펙트 같다, 없애지 말고 비싸게". 띠마다 시차를 두고 접히던 계단,
      // 떨리는 실, 눈 모양으로 열리던 딱딱한 구멍을 걷었다. 지금 모양: 장이 한 장으로 조금만 눌리며(0.65배까지) 위아래에서
      // 부드러운 가장자리(120px)의 어둠이 닫혀 들어오고, 닫힌 틈이 아나모픽 빛줄기(흰 심, 금빛 번짐, 끝이 차가운 긴 꼬리, 가운데 빛무리)가
      // 된다. 빛이 숨을 고른 뒤 같은 부드러운 틈이 열리며 들어오는 장이 1.06배에서 가라앉는다.
      var coverRGB = getComputedStyle(cover).backgroundColor || "rgb(4,6,10)";
      var cool = lightCover ? accent : "#9cc4ff";
      var FEATHER = 120;
      function aperture(p) { // 틈의 반높이(px). 앞에서 닫히고 뒤에서 열린다
        if (p < 0.5) return 540 * (1 - E.io4(seg(p, 0.02, 0.48)));
        return 540 * E.io4(seg(p, 0.54, 0.96));
      }
      function band(g, y0, y1, toward) { // 덮개색 띠. toward 쪽(틈 쪽) 끝 FEATHER 만큼 투명으로 녹는다
        if (y1 <= y0) return;
        var gr = toward > 0 ? g.createLinearGradient(0, y1 - FEATHER, 0, y1) : g.createLinearGradient(0, y0 + FEATHER, 0, y0);
        gr.addColorStop(0, colorAlpha(coverRGB, 1));
        gr.addColorStop(1, colorAlpha(coverRGB, 0));
        g.fillStyle = gr;
        g.fillRect(0, y0, W, y1 - y0);
      }
      return {
        frame: function (p) {
          // 1) 떠나는 장: 한 장으로 조금만 눌린다(띠는 그대로 있되 같은 박자로 움직여 이음매가 없다)
          var squash = 1 - 0.35 * E.in2(seg(p, 0, 0.48));
          var fade = 1 - seg(p, 0.42, 0.49);
          for (var i = 0; i < strips.length; i++) {
            var s = strips[i];
            s.el.style.transform = "scaleY(" + num(squash) + ")";
            s.el.style.opacity = num(fade);
          }
          // 2) 들어오는 장: 틈이 열리는 동안 1.06배에서 제자리로 가라앉는다
          var kb = E.out3(seg(p, 0.52, 1));
          var sb = lerp(1.06, 1, kb);
          r.style(B.el, "transform", p < 0.5 ? "scale(1.06)" : (sb <= 1 ? "none" : "scale(" + num(sb) + ")"));
          // 덮개는 떠나는 장이 사라지고 틈이 열리기 전까지 받쳐 준다. 그 밖은 캔버스의 부드러운 띠가 가린다
          cover.style.visibility = p > 0.44 && p < 0.6 ? "visible" : "hidden";
          cover.style.clipPath = "none";
          // 3) 틈의 부드러운 가장자리
          fx.clear();
          var g = fx.g;
          var h = aperture(p);
          if (h < 540) {
            band(g, -4, 540 - h + FEATHER * Math.min(1, (540 - h) / FEATHER), 1);
            band(g, 540 + h - FEATHER * Math.min(1, (540 - h) / FEATHER), H + 4, -1);
          }
          // 4) 빛줄기. 첫 프레임부터 거의 0 으로 그려 그러데이션 첫 비용을 움직임 없는 시작에 치른다
          var on = E.in3(seg(p, 0.18, 0.47)) * (1 - E.out2(seg(p, 0.6, 0.86)));
          var reach = E.out3(seg(p, 0.2, 0.5)); // 가운데에서 양 끝으로 뻗는 정도
          if (on > 0 || p < 0.06) {
            var breathe = 1 + 0.06 * Math.sin(Math.PI * 2 * seg(p, 0.46, 0.6));
            var a0 = on * breathe;
            g.save();
            g.globalCompositeOperation = lightCover ? "source-over" : "lighter";
            var half = W / 2 * Math.max(0.02, reach);
            function hgrad(col, alpha, spread) { // 가운데가 밝고 끝으로 사라지는 가로 그러데이션
              var gr = g.createLinearGradient(W / 2 - half * spread, 0, W / 2 + half * spread, 0);
              gr.addColorStop(0, colorAlpha(col, 0));
              gr.addColorStop(0.5, colorAlpha(col, alpha));
              gr.addColorStop(1, colorAlpha(col, 0));
              return gr;
            }
            // 빛무리: 세로로 납작한 타원(가운데 금빛)
            g.save();
            g.translate(W / 2, 540);
            g.scale(1, 0.16);
            var halo = g.createRadialGradient(0, 0, 0, 0, 0, 900 * Math.max(0.2, reach));
            halo.addColorStop(0, colorAlpha(accent, 0.32 * a0));
            halo.addColorStop(0.35, colorAlpha(accent, 0.12 * a0));
            halo.addColorStop(1, colorAlpha(accent, 0));
            g.fillStyle = halo;
            g.fillRect(-1000, -1000, 2000, 2000);
            g.restore();
            // 번짐: 두께가 줄어드는 옅은 띠를 쌓는다(가운데 금빛)
            for (var wv = 64; wv > 3; wv /= 1.5) {
              g.fillStyle = hgrad(accent, (0.04 + 0.1 * (1 - wv / 64)) * a0, 1);
              g.fillRect(0, 540 - wv / 2, W, wv);
            }
            // 아나모픽 꼬리: 화면 끝까지 가는 차가운 가는 선
            g.fillStyle = hgrad(cool, 0.35 * a0, 1.6);
            g.fillRect(0, 539, W, 2);
            // 흰 심
            g.fillStyle = hgrad(lightCover ? accent : "#ffffff", 0.95 * a0, 0.9);
            g.fillRect(0, 539.2, W, 1.6);
            g.restore();
          }
          // 5) 열리는 틈 가장자리에 남는 빛(부드럽게, 위아래 대칭)
          if (p > 0.54 && h > 2 && h < 540) {
            var glow = 0.5 * (1 - E.out2(seg(p, 0.56, 0.9)));
            g.save();
            g.globalCompositeOperation = lightCover ? "source-over" : "lighter";
            [540 - h, 540 + h].forEach(function (y) {
              var gr = g.createLinearGradient(0, y - 18, 0, y + 18);
              gr.addColorStop(0, colorAlpha(accent, 0));
              gr.addColorStop(0.5, colorAlpha(accent, 0.28 * glow));
              gr.addColorStop(1, colorAlpha(accent, 0));
              g.fillStyle = gr;
              g.fillRect(0, y - 18, W, 36);
            });
            g.restore();
          }
        }
      };
    }
  });

  // 캔버스에 넣을 색에 투명도를 얹는다(#rgb, #rrggbb, rgb(), 그 밖은 globalAlpha 로)
  var colorCache = {};
  function colorAlpha(col, a) {
    var key = col;
    var rgb = colorCache[key];
    if (!rgb) {
      var c = document.createElement("canvas").getContext("2d");
      c.fillStyle = "#000";
      c.fillStyle = col;
      var v = c.fillStyle; // #rrggbb 또는 rgba(...)
      if (v.charAt(0) === "#") rgb = [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
      else if (/^rgba?\(/i.test(v)) {
        var m = v.match(/[\d.]+/g) || [255, 255, 255];
        rgb = [+m[0], +m[1], +m[2]];
      } else {
        var px = pixelRGBA(v);
        rgb = px ? px.slice(0, 3) : [255, 255, 255];
      }
      colorCache[key] = rgb;
    }
    return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + num(c01(a)) + ")";
  }

  // slam: 떠나는 장이 커지며 번지다가(앞 28.5%) 맞닿는 순간 들어오는 장이 가운데서 번지는 잉크로 찍히고,
  // 물결 고리와 종이 먼지가 퍼지며 화면이 3.5% 진폭으로 흔들리다 잦아든다
  define("slam", {
    dur: 1.3,
    order: "A",
    setup: function (r) {
      var A = r.A, B = r.B;
      r.style(A.el, "transform-origin", "50% 50%");
      r.style(A.el, "will-change", "transform");
      // 번짐은 흐림 반경을 키우지 않고, 반경을 고정한 복제본 하나를 위에 겹쳐 투명도로 올린다.
      // 반경을 키우던 판은 첫 재생 앞 0.2초에 28~69ms 프레임이 일곱 번 났고, 고정 반경 판은 한두 번으로 줄었다(RTX 4080 실측)
      var blurred = r.clone(A.src);
      blurred.style.transformOrigin = "50% 50%";
      blurred.style.filter = "blur(7px) brightness(.62)";
      blurred.style.opacity = "0";
      blurred.style.willChange = "transform, opacity";
      if (A.real) r.add(r.L.front, blurred);
      else r.add(A.el.parentNode, blurred, A.el.nextSibling);
      r.style(B.el, "transform-origin", "50% 46%");
      r.style(B.el, "will-change", "transform");
      var fx = r.canvas();
      var ink = cssVar(B.src, "--letterbox", "#06070a");
      var paper = "#f4f1ea";
      var rand = rng(0x51a77);
      var lobes = [];
      for (var i = 0; i < 5; i++) lobes.push([2 + Math.floor(rand() * 7), rand() * 6.28, 0.02 + rand() * 0.035]);
      var dust = [];
      for (var j = 0; j < 72; j++) {
        dust.push({ a: rand() * 6.283, r0: 40 + rand() * 160, v: 500 + rand() * 1500, s: 1.2 + rand() * 3.2, fib: rand() < 0.35, spin: (rand() - 0.5) * 20, life: 0.35 + rand() * 0.5 });
      }
      var CX = 960, CY = 1080 * 0.46, RMAX = 1180, HIT = 0.285;
      function holeR(p, ang) {
        var tau = seg(p, HIT, 0.86);
        var base = RMAX * E.out3(tau);
        var wob = 0;
        for (var i = 0; i < lobes.length; i++) wob += lobes[i][2] * Math.sin(lobes[i][0] * ang + lobes[i][1] + tau * 2);
        return base * (1 + wob * (1 - tau));
      }
      return {
        frame: function (p) {
          var D = 1.3;
          var pre = seg(p, 0, HIT);
          var hit = p >= HIT;
          var t = Math.max(0, (p - HIT) * D);
          // 떠나는 장: 다가오며 번진다
          if (!hit) {
            var e = E.in3(pre);
            var tfA = "scale(" + num(1 + 0.18 * e) + ")";
            r.style(A.el, "opacity", "1");
            r.style(A.el, "transform", tfA);
            blurred.style.transform = tfA;
            blurred.style.opacity = num(E.in2(pre));
          } else {
            // visibility 토글은 합성 층을 다시 짠다. 투명도로 감춘다
            r.style(A.el, "opacity", "0");
            blurred.style.opacity = "0";
          }
          // 흔들림(맞닿은 뒤 줄어드는 확대 떨림)
          var shake = hit ? Math.exp(-6.5 * t) : 0;
          var zs = 1 + 0.035 * shake * Math.sin(26 * t);
          var tx = 7 * shake * Math.sin(34 * t), ty = 5 * shake * Math.sin(29 * t + 1);
          r.style(B.el, "transform", hit ? "translate(" + num(tx) + "px," + num(ty) + "px) scale(" + num(zs) + ")" : "none");
          fx.clear();
          var g = fx.g;
          if (!hit) {
            // 판이 닫히듯 가장자리부터 어두워진다
            var inner = lerp(1300, 40, E.in2(pre));
            var vg = g.createRadialGradient(CX, CY, inner * 0.55, CX, CY, inner + 260);
            vg.addColorStop(0, colorAlpha(ink, 0));
            vg.addColorStop(1, colorAlpha(ink, E.in2(pre)));
            g.fillStyle = vg;
            g.fillRect(0, 0, W, H);
            return;
          }
          g.save();
          g.translate(CX + tx, CY + ty);
          g.scale(zs, zs);
          g.translate(-CX, -CY);
          // 잉크가 번지는 구멍 밖은 어둠
          var tau = seg(p, HIT, 0.86);
          if (tau < 1) {
            g.beginPath();
            g.rect(-50, -50, W + 100, H + 100);
            var pts = 72;
            for (var i = pts; i >= 0; i--) {
              var ang = i / pts * 6.2832;
              var rr = holeR(p, ang);
              var x = CX + Math.cos(ang) * rr, y = CY + Math.sin(ang) * rr;
              if (i === pts) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.closePath();
            g.fillStyle = ink;
            g.fill("evenodd");
            // 젖은 가장자리: 구멍 안쪽으로 옅게 번지는 어두운 테(마르며 사라진다)
            var rim = holeR(p, 0);
            if (rim > 4) {
              var rg = g.createRadialGradient(CX, CY, Math.max(0, rim - 70), CX, CY, rim + 2);
              rg.addColorStop(0, colorAlpha(ink, 0));
              rg.addColorStop(1, colorAlpha(ink, 0.55 * (1 - tau)));
              g.fillStyle = rg;
              g.fillRect(0, 0, W, H);
            }
          }
          // 맞닿는 순간의 번쩍임
          var flash = 0.26 * Math.exp(-t * 14);
          if (flash > 0.004) {
            g.fillStyle = colorAlpha(paper, flash);
            g.fillRect(-50, -50, W + 100, H + 100);
          }
          // 물결 고리
          var ra = 0.55 * Math.exp(-2.6 * t);
          if (ra > 0.01) {
            var R = 0.06 * H + 1.75 * H * (1 - Math.exp(-2.3 * t));
            g.beginPath();
            g.arc(CX, CY, R, 0, 6.2832);
            g.strokeStyle = colorAlpha(paper, ra);
            g.lineWidth = 2 + 6 * Math.exp(-3 * t);
            g.stroke();
            g.beginPath();
            g.arc(CX, CY, R * 0.86, 0, 6.2832);
            g.strokeStyle = colorAlpha(paper, ra * 0.35);
            g.lineWidth = 1.5;
            g.stroke();
          }
          // 종이 먼지와 섬유
          g.fillStyle = paper;
          g.strokeStyle = paper;
          for (var j = 0; j < dust.length; j++) {
            var d = dust[j];
            if (t > d.life) continue;
            var a = 1 - t / d.life;
            var dist = d.r0 + d.v * (1 - Math.exp(-4 * t)) / 4;
            var dx = CX + Math.cos(d.a) * dist, dy = CY + Math.sin(d.a) * dist + 120 * t * t;
            g.globalAlpha = 0.85 * a;
            if (d.fib) {
              var an = d.a + d.spin * t;
              g.lineWidth = 1;
              g.beginPath();
              g.moveTo(dx - Math.cos(an) * d.s * 3, dy - Math.sin(an) * d.s * 3);
              g.lineTo(dx + Math.cos(an) * d.s * 3, dy + Math.sin(an) * d.s * 3);
              g.stroke();
            } else {
              g.fillRect(dx - d.s / 2, dy - d.s / 2, d.s, d.s);
            }
          }
          g.globalAlpha = 1;
          g.restore();
        }
      };
    }
  });

  // tear: 떠나는 장이 위에서 아래로 물결 선을 따라 찢어지고(56% 에 끝), 두 조각이 바깥으로 말리며 밀려난다.
  // 2026-12-02 재질 올림(사용자 "찢어지는 모습이 싸게 만든 이펙트 같다, 없애지 말고 비싸게"): 12px 마디의 매끈한 물결과 흰 띠,
  // 종이 부스러기 46개가 클립아트처럼 읽혔다. 지금은 5px 마디에 여러 주파수의 거친 결을 겹친 찢김 선, 난류로 가장자리를 헝클인
  // 얇고 반투명한 섬유(따뜻한 회색), 잉크 테 대신 안쪽으로 번지는 부드러운 그늘, 말리는 조각에 비치는 빛의 기울기, 1.05배에서
  // 가라앉는 아래 장. 부스러기는 뺐다
  define("tear", {
    dur: 2.0,
    order: "A",
    noA: true,
    setup: function (r) {
      var A = r.A, B = r.B;
      if (A.real) r.hide(A);
      var rand = rng(0x7ea4);
      var ph1 = rand() * 6.28, ph2 = rand() * 6.28;
      var pts = [];
      var ph3 = rand() * 6.28, ph4 = rand() * 6.28, jit = 0;
      for (var y = -12; y <= H + 12; y += 5) {
        jit = jit * 0.55 + (rand() - 0.5) * 5.5; // 앞 마디에 이어지는 잔떨림(종이 섬유가 끊기는 결)
        pts.push([960 + 46 * Math.sin(y * 0.0052 + ph1) + 18 * Math.sin(y * 0.0147 + ph2) + 7 * Math.sin(y * 0.041 + ph3) +
          3.2 * Math.sin(y * 0.093 + ph4) + jit, y]);
      }
      var last = pts[pts.length - 1];
      var pivot = [last[0], H];
      // 섬유·그림자 SVG 는 찢긴 선 둘레 띠만 덮게 잘라 둔다(장 전체 크기 층이 여럿이면 소프트웨어 합성이 느려진다)
      var bx0 = Math.floor(Math.min.apply(null, pts.map(function (q) { return q[0]; })) - 90);
      var bx1 = Math.ceil(Math.max.apply(null, pts.map(function (q) { return q[0]; })) + 90);
      var band = { viewBox: bx0 + " 0 " + (bx1 - bx0) + " 1080", width: String(bx1 - bx0), height: "1080",
        style: "left:" + bx0 + "px;width:" + (bx1 - bx0) + "px" };
      function bandAttrs(cls) {
        var o = { "class": cls };
        for (var k in band) if (band.hasOwnProperty(k)) o[k] = band[k];
        return o;
      }
      var dim = r.div("tr-dim");
      dim.style.background = dimColor(B.src) || "#000";
      var paper = "#ddd8ce"; // 순백이 아니라 따뜻한 회색. 어두운 장 위에서 흰 테두리로 튀지 않는다
      var NS = "http://www.w3.org/2000/svg";
      function svgEl(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
      }
      // 조각 그림자: 찢긴 가장자리 바깥(틈 쪽)으로 번지는 어둠. 정지한 SVG 라 한 번만 그리고 조각과 같은 변환으로 움직인다.
      // 두 조각보다 아래에 둔다(한쪽 그림자가 다른 조각 위에 얹히지 않게)
      function shadow(side) {
        var wrap = r.div("tr-piece tr-shadow");
        var sh = svgEl("svg", bandAttrs("tr-svg"), wrap);
        var fid = "trb" + (++uid);
        var flt = svgEl("filter", { id: fid, x: "-20%", y: "-20%", width: "140%", height: "140%" }, svgEl("defs", {}, sh));
        svgEl("feGaussianBlur", { stdDeviation: "14" }, flt);
        var sd = pts.map(function (pt, i) { return (i ? "L" : "M") + num(pt[0] - side * 18) + " " + pt[1]; }).join("");
        svgEl("path", { d: sd, fill: "none", stroke: "#000", "stroke-width": "36", opacity: "0.6", filter: "url(#" + fid + ")" }, sh);
        return wrap;
      }
      var shL = shadow(-1), shR = shadow(1);
      function piece(side) { // side -1 왼쪽, +1 오른쪽
        var ov = 1.5;
        var wrap = r.div("tr-piece");
        var cl = r.clone(A.src);
        var edge = pts.map(function (pt) { return num(pt[0] - side * ov) + " " + pt[1]; });
        var far = side < 0 ? -40 : W + 40;
        var poly = "M" + far + " -20L" + edge.join("L") + "L" + far + " " + (H + 20) + "Z";
        cl.style.clipPath = "path('" + poly + "')";
        wrap.appendChild(cl);
        // 돌아갈수록 어두워지는 음영. 복제본 안에 넣어 복제본의 찢김 선 자르기를 같이 받는다
        // (따로 clip-path 를 걸면 가림 면이 하나 더 생겨 소프트웨어 합성이 50→33ms 로 무거워졌다)
        var shade = document.createElement("div");
        shade.className = "tr-shade " + (side < 0 ? "tr-shade-l" : "tr-shade-r");
        cl.appendChild(shade);
        // 섬유 띠, 잉크 테, 잔털
        var fb = svgEl("svg", bandAttrs("tr-svg tr-fibre"), null);
        var cid = "trc" + (++uid);
        var cp = svgEl("clipPath", { id: cid }, svgEl("defs", {}, fb));
        var reveal = svgEl("rect", { x: "-40", y: "-40", width: "2000", height: "0" }, cp);
        var sid = "trs" + (++uid); // 난류 변위 필터는 첫 칠하기가 180ms 프레임을 내서 뺐다(12/2 실측, 없을 때 97ms)
        var defs2 = fb.querySelector("defs");
        var sf = svgEl("filter", { id: sid, x: "-30%", y: "-2%", width: "160%", height: "104%" }, defs2);
        svgEl("feGaussianBlur", { stdDeviation: "2.4" }, sf);
        var gg = svgEl("g", { "clip-path": "url(#" + cid + ")" }, fb);
        var outer = [], inner = [], lip = [], hairs = "";
        pts.forEach(function (pt, i) {
          // 섬유 폭은 마디마다 흔들리고, 군데군데(위아래 몇 곳) 넓게 일어난다. 고른 띠는 띠로, 고르게 가는 선은 금으로 읽혔다
          var swell = Math.pow(Math.max(0, Math.sin(pt[1] * 0.011 + ph3 * side)), 6);
          var o = rand() * 2.2, b = 1.6 + rand() * 4.2 + 9 * swell * (0.6 + 0.4 * rand());
          outer.push(num(pt[0] - side * (ov + o)) + " " + pt[1]);
          inner.push(num(pt[0] + side * b) + " " + pt[1]);
          lip.push((i ? "L" : "M") + num(pt[0] + side * (b + 1.6)) + " " + pt[1]);
          if (rand() < 0.35) {
            var hx = pt[0] - side * (ov + o), hy = pt[1] + (rand() - 0.5) * 4;
            hairs += "M" + num(hx) + " " + num(hy) + "l" + num(-side * (1.5 + rand() * 4.5)) + " " + num((rand() - 0.5) * 4);
          }
        });
        // 안쪽으로 번지는 그늘(찢긴 종이의 두께가 만든 그림자), 그 위에 헝클어진 반투명 섬유, 가는 잔털
        svgEl("path", { d: lip.join(""), fill: "none", stroke: "rgba(0,0,0,.5)", "stroke-width": "4", filter: "url(#" + sid + ")" }, gg);
        svgEl("path", { d: "M" + outer.join("L") + "L" + inner.reverse().join("L") + "Z", fill: paper, opacity: "0.86" }, gg);
        svgEl("path", { d: hairs, fill: "none", stroke: paper, "stroke-width": "0.7", "stroke-linecap": "round", opacity: "0.55" }, gg);
        wrap.appendChild(fb);
        return { wrap: wrap, shade: shade, reveal: reveal, side: side };
      }
      var L = piece(-1), R = piece(1);
      L.sh = shL;
      R.sh = shR;
      r.style(r.L.front, "perspective", "2600px");
      function tipQ(q) { return 1100 * E.io3(q); } // 찢김 끝의 높이(px)
      function place(pc, p) {
        var q = seg(p, 0.02, 0.56);
        var tip = tipQ(q);
        var rot = Math.min(0.012, 1.2 / (1100 - Math.min(tip, 1099) + 40)) * (q > 0 ? 1 : 0);
        var kb = E.io3(seg(p, 0.5, 1));
        var T = p * 2;
        var flutter = 4 * Math.sin(9 * T) * kb * (1 - kb) * 4;
        var ry = (48 * kb + flutter) * pc.side; // 찢긴 쪽 가장자리가 보는 사람 쪽으로 들리며 바깥으로 넘어간다
        var rz = (rot * 57.2958 + 5 * kb) * pc.side;
        var dx = 1320 * kb * pc.side, dy = 70 * kb * kb;
        var hx = pc.side < 0 ? 0 : W;
        var tf = "translate(" + hx + "px,540px) rotateY(" + num(ry) + "deg) translate(" + (-hx) + "px,-540px) " +
          "translate(" + num(pivot[0]) + "px," + pivot[1] + "px) rotate(" + num(rz) + "deg) translate(" + num(-pivot[0]) + "px," + (-pivot[1]) + "px)";
        pc.wrap.style.transform = "translate(" + num(dx) + "px," + num(dy) + "px) " + tf;
        // 그림자는 조각이 들릴수록 멀어지고 옅어진다
        pc.sh.style.transform = "translate(" + num(dx + pc.side * 26 * kb) + "px," + num(dy + 30 * kb) + "px) " + tf;
        // 막 갈라질 때 두 그림자가 틈에서 겹쳐 검은 띠로 읽혔다(12/2 검토). 절반 농도에서 시작해 줄어들기만 한다
        // (한 번 솟았다 내려가는 곡선은 되감기 0.55배에서 깜빡임이 될 수 있어 쓰지 않는다)
        pc.sh.style.opacity = num(Math.min(0.5, 1 - E.in2(kb)));
        pc.sh.style.visibility = kb >= 0.999 ? "hidden" : "visible";
        pc.shade.style.opacity = num(0.55 * kb);
        pc.reveal.setAttribute("height", num(tip + 40));
        pc.wrap.style.visibility = kb >= 0.999 ? "hidden" : "visible";
      }
      return {
        frame: function (p) {
          place(L, p);
          place(R, p);
          dim.style.opacity = num(0.6 * (1 - E.io3(seg(p, 0.45, 1))));
          var sbk = lerp(1.05, 1, E.out3(seg(p, 0.3, 1)));
          r.style(B.el, "transform", sbk <= 1 ? "none" : "scale(" + num(sbk) + ")");
        }
      };
    }
  });

  // flaps: 화면이 12행 타일 판(행선지 안내판)이 되어 왼쪽 위에서 오른쪽 아래로 뒤집힌다.
  // 타일마다 2~3번(62% 가 3번): 떠나는 장 조각 → 작은 회색 가짜 슬라이드 → (다른 가짜) → 들어오는 장 조각.
  // 마지막 뒤집힘은 바닥에 닿은 뒤 살짝 튀었다가 자리 잡는다. 시간표는 레퍼런스 2.6초 기준 값을 길이에 맞춰 줄인다
  define("flaps", {
    dur: 1.8,
    order: "A",
    setup: function (r) {
      var A = r.A;
      var R = 12, C = Math.max(4, Math.round(R * (W / H))); // 16:9 에서 21열
      var tw = W / C, th = H / R;
      var fx = r.canvas();
      var k = fx.k;
      r.style(A.el, "will-change", "clip-path");
      var accent = cssVar(A.src, "--accent", "#ff5a36");
      var faces = [0, 1, 2, 3].map(function (v) { return fakeFace(v, tw, th, k, accent); });
      var rand = rng(0xf1a95);
      var tiles = [];
      for (var rr = 0; rr < R; rr++) {
        for (var cc = 0; cc < C; cc++) {
          var diag = (cc / (C - 1) + rr / (R - 1)) / 2;
          var s0 = 0.17 + diag * 1.3 + rand() * 0.16;
          var three = rand() < 0.62;
          var f1 = Math.floor(rand() * 4), f2 = (f1 + 1 + Math.floor(rand() * 3)) % 4;
          var flips = three ?
            [[s0, 0.22, -1, f1], [s0 + 0.22, 0.19, f1, f2], [s0 + 0.41, 0.34, f2, -2]] :
            [[s0, 0.22, -1, f1], [s0 + 0.22, 0.34, f1, -2]];
          tiles.push({ x: cc * tw, y: rr * th, r: rr, c: cc, flips: flips, s0: s0, end1: s0 + 0.22, end: flips[flips.length - 1][0] + flips[flips.length - 1][1] });
        }
      }
      var GAP = "#0b0c0f";
      function half(face, top, x, y, w, hh, destH) { // 가짜 면 반쪽을 높이 destH 로 그린다
        if (face < 0 || destH <= 0.2) return;
        var g = fx.g;
        g.fillStyle = GAP;
        g.fillRect(x, y, w, destH);
        var img = faces[face];
        var ins = 1.3;
        var sy = top ? 0 : img.height / 2;
        var dy = top ? y + ins : y;
        var dh = Math.max(0.1, destH - ins);
        g.drawImage(img, ins * k, sy, img.width - 2 * ins * k, img.height / 2, x + ins, dy, w - 2 * ins, dh);
      }
      function shadeRect(x, y, w, h, col) {
        if (h <= 0.2) return;
        fx.g.fillStyle = col;
        fx.g.fillRect(x, y, w, h);
      }
      return {
        frame: function (p) {
          var t = p * 2.6;
          fx.clear();
          var g = fx.g;
          var clip = [];
          var anyOld = false, allOld = true;
          for (var i = 0; i < tiles.length; i++) {
            var tl = tiles[i];
            if (t < tl.end1) {
              anyOld = true;
              clip.push(tl);
            } else allOld = false;
            if (t < tl.s0 || t >= tl.end) continue;
            var fl = null;
            for (var j = 0; j < tl.flips.length; j++) {
              if (t >= tl.flips[j][0] && t < tl.flips[j][0] + tl.flips[j][1]) { fl = tl.flips[j]; break; }
            }
            if (!fl) continue;
            var tau = (t - fl[0]) / fl[1];
            var isLast = fl[3] === -2;
            var th0;
            if (isLast) {
              if (tau < 0.66) th0 = Math.PI * E.in2(tau / 0.66);
              else { var u = (tau - 0.66) / 0.34; th0 = Math.PI - 0.13 * Math.PI * Math.sin(Math.PI * u) * (1 - u); }
            } else th0 = Math.PI * E.in2(tau);
            var F = fl[2], G = fl[3];
            var x = tl.x, y = tl.y, w = tw, hh = th / 2, ym = y + hh;
            var cs = Math.cos(th0), sn = Math.sin(th0);
            // 윗반: 뒤에는 다음 면 윗반이 이미 있고, 넘어가는 판 앞면(지금 면 윗반)이 경첩 쪽으로 눕는다
            half(G, true, x, y, w, hh, hh);
            if (th0 < Math.PI / 2) {
              var fy = ym - hh * cs;
              shadeRect(x, y, w, fy - y, "rgba(0,0,0," + num(0.22 * cs) + ")");
              if (F >= 0) half(F, true, x, fy, w, hh, ym - fy);
              else g.clearRect(x, fy, w, ym - fy);
              shadeRect(x, fy, w, ym - fy, "rgba(255,255,255," + num(0.16 * sn) + ")");
            }
            // 아랫반: 판이 반을 넘기 전에는 지금 면 아랫반, 넘은 뒤에는 판 뒷면(다음 면 아랫반)이 아래로 내려온다
            half(F, false, x, ym, w, hh, hh);
            if (th0 >= Math.PI / 2) {
              var by = hh * Math.abs(cs);
              if (G >= 0) half(G, false, x, ym, w, hh, by);
              else g.clearRect(x, ym, w, by);
              shadeRect(x, ym, w, by, "rgba(0,0,0," + num(0.34 * sn) + ")");
            }
            g.fillStyle = "rgba(0,0,0,.45)";
            g.fillRect(x, ym - 0.6, w, 1.2);
          }
          // 떠나는 장은 첫 뒤집힘이 안 끝난 타일에만 남긴다(행마다 이어진 타일은 한 사각형으로 묶는다)
          if (allOld) {
            r.style(A.el, "clip-path", "none");
            r.style(A.el, "visibility", "visible");
          } else if (!anyOld) {
            r.style(A.el, "visibility", "hidden");
          } else {
            var d = "", run0 = null, prev = null;
            var flush = function () {
              if (!run0) return;
              d += "M" + num(run0.x - 0.5) + " " + num(run0.y - 0.5) + "H" + num(prev.x + tw + 0.5) + "V" + num(prev.y + th + 0.5) + "H" + num(run0.x - 0.5) + "Z";
              run0 = null;
            };
            for (var m = 0; m < clip.length; m++) {
              var c = clip[m];
              if (run0 && prev && prev.r === c.r && prev.c === c.c - 1) { prev = c; continue; }
              flush();
              run0 = c; prev = c;
            }
            flush();
            r.style(A.el, "visibility", "visible");
            r.style(A.el, "clip-path", "path('" + d + "')");
          }
        }
      };
    }
  });

  // 판 위의 작은 회색 가짜 슬라이드(제목 막대, 글머리, 상자). 테마와 무관한 무채색 종이에 강조색 점 하나
  function fakeFace(v, w, h, k, accent) {
    var cv = document.createElement("canvas");
    cv.width = Math.ceil(w * k);
    cv.height = Math.ceil(h * k);
    var g = cv.getContext("2d");
    g.scale(k, k);
    g.fillStyle = ["#e3e5e9", "#dcdfe4", "#e8e9ec", "#d6d9df"][v];
    g.fillRect(0, 0, w, h);
    var m = w * 0.14;
    g.fillStyle = "#6f7782";
    g.fillRect(m, h * 0.15, w * (v === 1 ? 0.44 : 0.62), h * 0.085);
    g.fillStyle = "#a9b0ba";
    if (v === 0) {
      for (var i = 0; i < 3; i++) {
        g.fillRect(m, h * (0.36 + i * 0.16), w * 0.06, h * 0.05);
        g.fillRect(m + w * 0.1, h * (0.36 + i * 0.16), w * (0.5 - i * 0.08), h * 0.05);
      }
    } else if (v === 1) {
      g.strokeStyle = "#9aa1ab";
      g.lineWidth = 1.2;
      g.strokeRect(m, h * 0.34, w * 0.72, h * 0.42);
      g.fillRect(m + w * 0.08, h * 0.44, w * 0.4, h * 0.05);
      g.fillRect(m + w * 0.08, h * 0.56, w * 0.28, h * 0.05);
    } else if (v === 2) {
      var hs = [0.22, 0.34, 0.46];
      for (var j = 0; j < 3; j++) {
        g.fillStyle = j === 2 ? accent : "#a9b0ba";
        g.fillRect(m + j * w * 0.22, h * (0.82 - hs[j]), w * 0.15, h * hs[j]);
      }
    } else {
      g.fillStyle = "#8d959f";
      g.fillRect(m, h * 0.36, w * 0.34, h * 0.3);
      g.fillStyle = "#a9b0ba";
      g.fillRect(m + w * 0.42, h * 0.38, w * 0.3, h * 0.05);
      g.fillRect(m + w * 0.42, h * 0.5, w * 0.22, h * 0.05);
      g.fillStyle = accent;
      g.beginPath();
      g.arc(m + w * 0.62, h * 0.78, w * 0.045, 0, 6.2832);
      g.fill();
    }
    return cv;
  }

  // 가벼운 마스크 전환 셋. 쓸고 지나가는 앞머리에 강조색 빛 한 줄을 남긴다
  define("wipe-diag", {
    dur: 0.8,
    order: "A",
    setup: function (r) {
      var A = r.A;
      var fx = r.canvas();
      var accent = cssVar(r.B.src, "--accent", "#ff5a36");
      var SL = 0.45 * H;
      return {
        frame: function (p) {
          var c = lerp(-20, W + SL + 20, E.io3(p));
          r.style(A.el, "clip-path", "polygon(" + num(c) + "px 0, " + (W + 40) + "px 0, " + (W + 40) + "px " + H + "px, " + num(c - SL) + "px " + H + "px)");
          fx.clear();
          var a = Math.sin(Math.PI * p);
          if (a > 0.01) {
            var g = fx.g;
            g.save();
            g.globalCompositeOperation = "lighter";
            [[36, 0.10], [12, 0.28], [3, 0.9]].forEach(function (L) {
              g.beginPath();
              g.moveTo(c, -10);
              g.lineTo(c - SL * (H + 20) / H, H + 10);
              g.strokeStyle = colorAlpha(L[1] > 0.5 ? "#ffffff" : accent, L[1] * a);
              g.lineWidth = L[0];
              g.stroke();
            });
            g.restore();
          }
        }
      };
    }
  });

  // wipe-circle: 들어오는 장이 둥근 조리개로 열린다. 2026-12-02 사용자 "14에서 15 넘어가는 연출이 싸게 만든 이펙트 같다, 없애지 말고
  // 비싸게". 예전 판은 가운데에서 딱딱한 원 가장자리와 금색·흰 선 세 줄이었다. 지금 판: 조리개 가장자리가 80px 녹고(마스크),
  // 가장자리에는 선 대신 번지는 빛의 고리가 지나가며, 들어오는 장은 1.08배에서 가라앉고 떠나는 장은 조금 물러나 어두워진다.
  // 조리개 중심은 data-circle-at="x,y"(px) 가 있으면 그 자리, 없으면 들어오는 장의 광원(.ph-bloom) 자리, 그것도 없으면 가운데다.
  define("wipe-circle", {
    dur: 1.3, // 0.9초는 녹는 가장자리와 빛 고리가 읽히기 전에 끝났다(12/2 검토)
    order: "B",
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var at = pairAttr(hold, "data-circle-at", -2000, 4000, null) || bloomPoint(B.src) || [W / 2, H / 2];
      var cx = at[0], cy = at[1];
      var fx = r.canvas();
      var accent = cssVar(B.src, "--accent", "#ff5a36");
      var FE = 80;
      // 가장 먼 모서리까지 + 녹는 폭
      var RM = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) + FE + 8;
      var origin = num(cx) + "px " + num(cy) + "px";
      r.style(B.el, "transform-origin", origin);
      r.style(B.el, "will-change", "transform");
      if (A.el) { r.style(A.el, "transform-origin", origin); r.style(A.el, "will-change", "transform, opacity"); }
      r.circleAt = at; // 시험이 읽는다
      return {
        frame: function (p) {
          var k = E.io3(p);
          var rr = RM * k;
          if (p >= 1) {
            r.style(B.el, "mask-image", "");
          } else {
            var m = "radial-gradient(circle at " + origin + ", #000 " + num(Math.max(0, rr - FE)) + "px, transparent " + num(rr + 1) + "px)";
            r.style(B.el, "mask-image", m);
          }
          var sb = lerp(1.08, 1, E.out3(p));
          r.style(B.el, "transform", sb <= 1 ? "none" : "scale(" + num(sb) + ")");
          if (A.el) {
            var ka = E.in2(p);
            r.style(A.el, "transform", ka <= 0 ? "none" : "scale(" + num(1 + 0.04 * ka) + ")");
            r.style(A.el, "opacity", num(1 - 0.45 * ka));
          }
          // 빛의 고리: 조리개 가장자리(녹는 띠 한가운데)를 따라 번지는 고리. 커질수록 옅어진다
          fx.clear();
          var a = Math.sin(Math.PI * p) * (1 - 0.5 * k);
          if (a > 0.01 && rr > 4) {
            var g = fx.g;
            var ring = Math.max(1, rr - FE / 2);
            var inner = Math.max(0, ring - 70), outer = ring + 70;
            var gr = g.createRadialGradient(cx, cy, inner, cx, cy, outer);
            gr.addColorStop(0, colorAlpha(accent, 0));
            gr.addColorStop(0.42, colorAlpha(accent, 0.16 * a));
            gr.addColorStop(0.5, colorAlpha("#ffffff", 0.34 * a));
            gr.addColorStop(0.58, colorAlpha(accent, 0.16 * a));
            gr.addColorStop(1, colorAlpha(accent, 0));
            g.save();
            g.globalCompositeOperation = "lighter";
            g.fillStyle = gr;
            g.beginPath();
            g.arc(cx, cy, outer, 0, 6.2832);
            g.arc(cx, cy, inner, 0, 6.2832, true);
            g.fill();
            g.restore();
          }
        }
      };
    }
  });

  define("wipe-check", {
    dur: 1.0,
    order: "B",
    setup: function (r) {
      var B = r.B;
      var S = 120, CW = W / S, CH = H / S;
      var rand = rng(0xc4ec);
      var cells = [];
      for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) cells.push([x, y, ((x + y) % 2) * 0.34 + rand() * 0.08]);
      return {
        frame: function (p) {
          if (p >= 1) { r.style(B.el, "clip-path", "none"); return; }
          var d = "";
          for (var i = 0; i < cells.length; i++) {
            var u = E.out3(seg(p, cells[i][2], cells[i][2] + 0.5));
            if (u <= 0) continue;
            var s = (S + 1.5) * u, cx = cells[i][0] * S + S / 2, cy = cells[i][1] * S + S / 2;
            d += "M" + num(cx - s / 2) + " " + num(cy - s / 2) + "h" + num(s) + "v" + num(s) + "h" + num(-s) + "z";
          }
          r.style(B.el, "clip-path", d ? "path('" + d + "')" : "inset(50%)");
        }
      };
    }
  });

  // ── Codrops SlideshowAnimations 에서 옮긴 넷(dive, split, columns, band) ───────────────
  // 원본(MIT, commit d05e459)의 코드는 옮기지 않았다. 카드(references/ref_hunt_20261129/oss_port_cards.json 의
  // codrops-slideshow)에 적힌 동작의 의미와 잰 값(길이, 이징, 비율)만 옮겨 이 파일의 p(0~1) 순수 함수로 다시 썼다.
  // 원본 길이(1.4~1.7초)가 이미 강의실 띠(1.3~2.2초) 안이라 배율은 1 이다. 구간은 원본 초를 전체 길이로 나눈 비율로 두어
  // data-enter-dur, 뒤로 0.55배, 청중 0.6배, 3.5배 가속이 모두 같은 모양을 줄여 돈다.
  // 원본의 brightness filter 는 매 프레임 바꾸면 무거워(위 머리말) 검은 덮개(.tr-dim)의 투명도로 낸다.

  // 슬라이드 속성 읽기: 숫자 하나(범위 밖·글자면 기본값)
  function numAttr(el, name, lo, hi, dflt) {
    var v = el ? parseFloat(el.getAttribute(name)) : NaN;
    return isFinite(v) && v >= lo && v <= hi ? v : dflt;
  }
  // "a,b" 두 수(쉼표나 빈칸), 범위 밖이면 기본값
  function pairAttr(el, name, lo, hi, dflt) {
    var v = el ? (el.getAttribute(name) || "").trim() : "";
    var m = v.match(/^(-?\d*\.?\d+)%?(?:\s*,\s*|\s+)(-?\d*\.?\d+)%?$/);
    if (!m) return dflt;
    var a = parseFloat(m[1]), b = parseFloat(m[2]);
    return a >= lo && a <= hi && b >= lo && b <= hi ? [a, b] : dflt;
  }
  // 어두워지는 덮개. 그 장(A 쪽)이 복제본이면 같은 겹의 복제본 바로 위, 진짜 장이면 앞 겹 맨 아래(그 위에 들어오는 쪽이 놓인다)
  function dimOver(r, side) {
    var d;
    if (side.el && !side.real) d = r.div("tr-dim", side.el.parentNode);
    else d = r.div("tr-dim", r.L.front, r.L.front.firstChild);
    d.style.opacity = "0";
    return tintDim(d, side.src);
  }
  function scaleAbout(s, ox, oy, ty) {
    return "matrix(" + [s, 0, 0, s, ox - s * ox, oy - s * oy + (ty || 0)].map(num).join(",") + ")";
  }

  // dive: 들어오는 장이 지금 장 한가운데(또는 data-dive-at 자리)에 작게 잘린 그림으로 열리고, 두 장이 같은 배율로 함께 커진다.
  // 작은 그림이 지금 장의 같은 자리에 붙은 채 화면을 채우고, 지금 장은 1/작은배율 로 커지며 화면 밖으로 날아간다.
  // 카드 값: 작은 배율 .2, 잘림 열기 0.6초 power3.out(0초에), 함께 커지기 1.3초 expo.inOut(0.4초에), 모두 1.7초.
  // 가운데가 아닌 자리(카드의 가설): 두 겹의 변환 원점을 p=(c-.5s)/(1-s) 에 두면 작은 그림 가운데가 c 에 오고,
  // 두 배율의 비가 늘 s 라 작은 그림과 지금 장의 그 자리가 끝까지 겹친다(시험이 매 프레임 1px 안을 잰다).
  //   data-dive-small=".2"  작은 그림 배율(.08~.6)
  //   data-dive-at="70% 40%" 화면 위 자리, 또는 "#선택자"(앞 장 안의 요소 가운데. 배율을 안 주면 그 요소 안에 들어가는 크기)
  define("dive", {
    dur: 1.7,
    order: "B",
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var s = numAttr(hold, "data-dive-small", 0.08, 0.6, 0.2);
      var c = [0.5, 0.5];
      var at = (hold.getAttribute("data-dive-at") || "").trim();
      var pc = pairAttr(hold, "data-dive-at", -1000, 1000, null);
      if (pc) {
        c = [pc[0] / 100, pc[1] / 100];
      } else if (at) {
        var el = null;
        try { el = (A.el || A.src).querySelector(at); } catch (err) { warnOnce("sel:" + at, "data-dive-at 선택자를 읽지 못했다: " + at); }
        if (el) {
          // 앞으로 갈 때 A 는 덮개 위 복제본(변환 없음), 뒤로 갈 때는 지금 장(변환 없음)이라 화면 위치를 그대로 잰다
          var st = stageEl().getBoundingClientRect(), k = st.width / W || 1;
          var rb = el.getBoundingClientRect();
          var w = rb.width / k, h = rb.height / k;
          if (w >= 8 && h >= 8) {
            c = [((rb.left - st.left) / k + w / 2) / W, ((rb.top - st.top) / k + h / 2) / H];
            if (!hold.hasAttribute("data-dive-small")) s = Math.max(0.08, Math.min(0.6, Math.min(w / W, h / H)));
          }
        } else if (!/^[#.\[a-z]/i.test(at)) {
          warnOnce("dive-at:" + at, "data-dive-at 은 \"x% y%\" 또는 선택자다: " + at);
        }
      }
      // 작은 그림이 화면 밖으로 나가지 않게
      c = [Math.max(s / 2, Math.min(1 - s / 2, c[0])), Math.max(s / 2, Math.min(1 - s / 2, c[1]))];
      var ox = num((c[0] - 0.5 * s) / (1 - s) * W) + "px", oy = num((c[1] - 0.5 * s) / (1 - s) * H) + "px";
      r.style(A.el, "transform-origin", ox + " " + oy);
      r.style(A.el, "will-change", "transform");
      r.style(B.el, "transform-origin", ox + " " + oy);
      var T = 1.7, fOpen = 0.6 / T, fGrow = 0.4 / T;
      r.diveSpot = { c: c, s: s }; // 시험이 읽는다
      return {
        frame: function (p) {
          var kc = E.out4(seg(p, 0, fOpen));
          var kg = E.ioExpo(seg(p, fGrow, 1));
          var sb = lerp(s, 1, kg);
          r.style(B.el, "transform", sb >= 1 ? "none" : "scale(" + num(sb) + ")");
          r.style(A.el, "transform", "scale(" + num(sb / s) + ")");
          var ins = num(50 * (1 - kc));
          r.style(B.el, "clip-path", kc >= 1 ? "none" : "inset(" + ins + "% " + ins + "% " + ins + "% " + ins + "%)");
        }
      };
    }
  });

  // split: 떠나는 장이 비스듬한 칼금(위 62%, 아래 38%)을 따라 두 조각으로 갈라지고, 두 조각이 칼금 방향으로 서로 반대로
  // 밀려 나간다(왼쪽은 위로, 오른쪽은 아래로, 가로로는 칼금 기울기만큼). 오른쪽 조각은 0.06초 늦게 출발해 틈이 고르지 않게 벌어진다.
  // 아래에서 들어오는 장이 1.25배에서 제자리로 가라앉으며 60% 밝기에서 밝아진다.
  // 카드 값: 조각 1.2초 power4.inOut, 가로 24%·세로 100%, 둘째 조각 +0.06초, 아래 장 1.4초 expo.inOut, 모두 1.4초.
  //   data-split-cut="62,38"  칼금의 위·아래 가로 위치(%, 5~95)
  define("split", {
    dur: 1.4,
    order: "A",
    noA: true,
    setup: function (r) {
      var A = r.A, B = r.B;
      if (A.real) r.hide(A);
      var cut = pairAttr(B.src, "data-split-cut", 5, 95, [62, 38]);
      var X0 = cut[0] / 100 * W, X1 = cut[1] / 100 * W, ov = 0.75;
      var dim = tintDim(r.div("tr-dim"), B.src);
      dim.style.opacity = "0";
      var boxes = heavyBoxes(A.src);
      function piece(side) {
        var wrap = r.div("tr-piece tr-split");
        var poly = side < 0 ?
          [[0, 0], [X0 + ov, 0], [X1 + ov, H], [0, H]] :
          [[X0 - ov, 0], [W, 0], [W, H], [X1 - ov, H]];
        wrap.style.clipPath = "polygon(" + poly.map(function (q) { return num(q[0]) + "px " + num(q[1]) + "px"; }).join(", ") + ")";
        var lo = side < 0 ? 0 : Math.min(X0, X1) - ov, hi = side < 0 ? Math.max(X0, X1) + ov : W;
        wrap.appendChild(r.clone(A.src, { cull: boxes ? { boxes: boxes, x0: lo, x1: hi } : null }));
        return wrap;
      }
      var left = piece(-1), right = piece(1);
      r.style(B.el, "transform-origin", "960px 540px");
      r.style(B.el, "will-change", "transform");
      var T = 1.4, fa = 1.2 / T, d2 = 0.06 / T, dx = X0 - X1;
      return {
        frame: function (p) {
          var kl = E.io5(seg(p, 0, fa)), kr = E.io5(seg(p, d2, d2 + fa));
          left.style.transform = "translate(" + num(dx * kl) + "px, " + num(-H * kl) + "px)";
          right.style.transform = "translate(" + num(-dx * kr) + "px, " + num(H * kr) + "px)";
          var ku = E.ioExpo(p);
          var z = lerp(1.25, 1, ku);
          r.style(B.el, "transform", z <= 1 ? "none" : "scale(" + num(z) + ")");
          dim.style.opacity = num(0.4 * (1 - ku));
        }
      };
    }
  });

  // columns: 들어오는 장이 세로 띠 다섯 개로 아래에서 올라온다. 가운데 띠가 먼저, 가장자리가 나중(가운데서 퍼지는 물결).
  // 지금 장은 1.1배로 밀려나며 40% 밝기로 어두워진다.
  // 카드 값: 띠 5개, 띠마다 1.1초 expo.inOut, 출발 = |i-가운데| x 0.09초, 지금 장 1.4초 power3.inOut, 모두 1.4초.
  // 띠는 들어오는 장의 복제본이라(그 장의 비트는 복제본에서 돌지 않는다) 비트 0 은 전환이 끝난 뒤 시작하도록 기다림을 알린다.
  //   data-columns="5"                  띠 수(2~7)
  //   data-columns-order="center-out"   center-out | left | right (left·right 는 그쪽 끝부터 차례로)
  define("columns", {
    dur: 1.4,
    order: "B",
    noB: true,
    holdsEntering: true,
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      if (B.real) r.hide(B);
      var N = Math.round(numAttr(hold, "data-columns", 2, 7, 5));
      var order = (hold.getAttribute("data-columns-order") || "center-out").trim();
      if (order !== "left" && order !== "right") order = "center-out";
      var mid = (N - 1) / 2;
      var rank = function (i) { return order === "left" ? i : order === "right" ? N - 1 - i : Math.abs(i - mid); };
      var maxRank = order === "center-out" ? mid : N - 1;
      var T = 1.4, fs = 1.1 / T;
      // 원본 간격 0.09초. 띠가 많아 늦은 띠가 전체 길이를 넘으면 간격을 줄여 1.4초 안에 맞춘다
      var step = Math.min(0.09, maxRank > 0 ? (T - 1.1) / maxRank : 0.09) / T;
      var dim = dimOver(r, A);
      r.style(A.el, "transform-origin", "960px 540px");
      r.style(A.el, "will-change", "transform");
      var boxes = heavyBoxes(B.src);
      var strips = [];
      var w = W / N;
      for (var i = 0; i < N; i++) {
        var x0 = i * w, ov = 0.75;
        var box = r.div("tr-strip tr-col");
        box.style.left = num(x0 - ov) + "px";
        box.style.width = num(w + 2 * ov) + "px";
        box.style.transformOrigin = "0 0";
        var cl = r.clone(B.src, { maxCanvas: 960, cull: boxes ? { boxes: boxes, x0: x0 - ov, x1: x0 + w + ov } : null });
        cl.style.left = num(-(x0 - ov)) + "px";
        cl.style.right = "auto";
        cl.style.width = W + "px";
        box.appendChild(cl);
        strips.push({ el: box, d: rank(i) * step });
      }
      r.colStrips = strips; // 시험이 읽는다
      return {
        frame: function (p) {
          for (var j = 0; j < strips.length; j++) {
            var k = E.ioExpo(seg(p, strips[j].d, strips[j].d + fs));
            strips[j].el.style.transform = k >= 1 ? "none" : "translateY(" + num(H * (1 - k)) + "px)";
          }
          var ka = E.io4(p);
          r.style(A.el, "transform", "scale(" + num(lerp(1, 1.1, ka)) + ")");
          dim.style.opacity = num(0.6 * ka);
        }
      };
    }
  });

  // band: 들어오는 장이 기운 실선(높이 0, 기울기 5%p)에서 열리기 시작해 기울기가 펴지며 39~61% 띠로 서고,
  // 그 띠가 다 서기 전에 위아래로 화면 끝까지 열린다. 안의 그림은 1.4배, 6% 아래에서 더 오래 걸려 제자리로 간다
  // (창이 다 열린 뒤에도 그림이 잠깐 움직인다). 지금 장은 1.15배로 밀려나며 35% 밝기로 어두워진다.
  // 카드 값: 1단계 0.8초 power3.out(0초에), 2단계 1초 power4.inOut(0.55초에, 1단계와 겹치며 이어받는다),
  // 안 그림 1.6초 expo.inOut, 지금 장 1.55초 power3.inOut, 모두 1.6초.
  // 잘림(clip-path)은 요소 국소 좌표라 안 그림 배율이 잘림까지 키운다. 화면 위 띠를 배율의 역변환으로 국소 좌표에 옮겨 단다.
  //   data-band="39,61"  1단계에서 서는 띠의 위·아래(%), data-lean="5" 처음 기울기(%p, 0~20)
  define("band", {
    dur: 1.6,
    order: "B",
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var bd = pairAttr(hold, "data-band", 0, 100, [39, 61]);
      if (bd[0] > bd[1]) bd = [bd[1], bd[0]];
      var lean = numAttr(hold, "data-lean", 0, 20, 5);
      var dim = dimOver(r, A);
      r.style(A.el, "transform-origin", "960px 540px");
      r.style(A.el, "will-change", "transform");
      r.style(B.el, "transform-origin", "0 0");
      var T = 1.6, f1 = 0.8 / T, s2 = 0.55 / T, f2 = 1.0 / T, fa = 1.55 / T;
      var b0 = [50, 50, lean], b1 = [bd[0], bd[1], 0], b2 = [0, 100, 0];
      function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
      var hand = mix(b0, b1, E.out4(seg(s2, 0, f1))); // 2단계가 이어받는 자리
      function bandAt(p) {
        if (p < s2) return mix(b0, b1, E.out4(seg(p, 0, f1)));
        return mix(hand, b2, E.io5(seg(p, s2, s2 + f2)));
      }
      r.bandAt = bandAt; // 시험이 읽는다
      return {
        frame: function (p) {
          var ki = E.ioExpo(p);
          var sc = lerp(1.4, 1, ki), ty = lerp(0.06 * H, 0, ki);
          var tx0 = 960 - sc * 960, ty0 = 540 - sc * 540 + ty;
          var b = bandAt(p);
          var open = b[0] <= 0.001 && b[1] >= 99.999 && Math.abs(b[2]) < 0.001;
          if (sc <= 1 && ty <= 0) r.style(B.el, "transform", "none");
          else r.style(B.el, "transform", "matrix(" + [sc, 0, 0, sc, tx0, ty0].map(num).join(",") + ")");
          if (open) {
            r.style(B.el, "clip-path", "none");
          } else {
            // 화면 위 띠의 네 꼭짓점(왼위, 오위, 오아래, 왼아래). 좌우는 화면 끝보다 조금 넓게
            var pts = [[-8, b[0] + b[2]], [W + 8, b[0] - b[2]], [W + 8, b[1] - b[2]], [-8, b[1] + b[2]]];
            r.style(B.el, "clip-path", "polygon(" + pts.map(function (q) {
              var y = q[1] / 100 * H;
              return num((q[0] - tx0) / sc) + "px " + num((y - ty0) / sc) + "px";
            }).join(", ") + ")");
          }
          var ka = E.io4(seg(p, 0, fa));
          r.style(A.el, "transform", "scale(" + num(lerp(1, 1.15, ka)) + ")");
          dim.style.opacity = num(0.65 * ka);
        }
      };
    }
  });

  // ── 카메라로 잇는 사진 전환(2026-12-02 사용자 "찢어지는 모습과 가운데 금색 줄을 더 세련되게", "7에서 6으로 돌아갈 때
  //    드론이나 헬기로 찍은 듯한 입체적 연출이 좋다"). 덮개나 칼금 없이 카메라가 움직여 두 장을 잇는다 ───────────────

  // 장 안 빛 번짐(.ph-bloom)의 자리(1920x1080 px). 없으면 null
  function bloomPoint(slide) {
    var b = slide ? slide.querySelector(".ph-bloom") : null;
    if (!b) return null;
    var cs = getComputedStyle(b);
    var x = parseFloat(cs.getPropertyValue("--bx")), y = parseFloat(cs.getPropertyValue("--by"));
    return isFinite(x) && isFinite(y) ? [x, y] : null;
  }
  function bloomColor(slide) {
    var b = slide ? slide.querySelector(".ph-bloom") : null;
    var c = b ? getComputedStyle(b).getPropertyValue("--bloom-c").trim() : "";
    return c || cssVar(slide, "--accent", "#f2c062");
  }
  // 장의 글과 도표(사진 층이 아닌 것). 카메라가 사진으로 파고들 때 글까지 따라 커지면 투박하다(12/2 첫 시연 프레임). 글은 먼저 물러난다
  var PHOTO_LAYER = /(^|\s)(ph|ph-scrim|ph-bloom|ph-beam|ph-fog|ph-grain|ph-atmo|notes)(\s|$)/;
  function contentKids(slide) {
    var out = [];
    if (!slide) return out;
    for (var i = 0; i < slide.children.length; i++) {
      var c = slide.children[i], tag = c.tagName.toLowerCase();
      if (tag === "script" || tag === "style" || tag === "template") continue;
      if (PHOTO_LAYER.test(c.getAttribute("class") || "")) continue;
      out.push(c);
    }
    return out;
  }
  function lightDisc(r, at, color) {
    var d = r.div("tr-light");
    d.style.left = num(at[0]) + "px";
    d.style.top = num(at[1]) + "px";
    d.style.background = "radial-gradient(circle, #fff 0%, " + color + " 12%, color-mix(in srgb, " + color + " 55%, transparent) 30%, color-mix(in srgb, " + color + " 16%, transparent) 52%, transparent 72%)";
    d.style.opacity = "0";
    return d;
  }

  // light-match: 떠나는 장의 빛 한 점으로 카메라가 밀고 들어가 빛이 화면을 채운 뒤, 들어오는 장의 빛 한 점에서 빠져나온다.
  // 칼금이나 덮개가 없고, 두 장이 같은 '빛'으로 이어진다(등불에서 달로, 등대에서 등대로).
  //   data-light-from="x,y" 떠나는 장의 빛 자리(px). 없으면 떠나는 장 .ph-bloom 의 --bx/--by, 그것도 없으면 가운데
  //   data-light-to="x,y"   들어오는 장의 빛 자리. 없으면 들어오는 장 .ph-bloom, 그것도 없으면 가운데
  //   data-light-color      빛 색. 없으면 들어오는 장 .ph-bloom 의 --bloom-c, 없으면 --accent
  // 앞 0.56 은 떠나는 장이 빛 쪽으로 1 에서 2.6배까지 가속하며 다가가고(in3), 빛이 퍼져 화면을 채운다.
  // 0.46~1 은 들어오는 장이 1.55배에서 제자리로 가라앉으며(out4) 빛이 그 장의 광원으로 오그라든다.
  define("light-match", {
    dur: 1.9,
    order: "A",
    holdsEntering: true,
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var from = pairAttr(hold, "data-light-from", -4000, 6000, null) || bloomPoint(A.src) || [W / 2, H / 2];
      var to = pairAttr(hold, "data-light-to", -4000, 6000, null) || bloomPoint(B.src) || [W / 2, H / 2];
      var color = (hold.getAttribute("data-light-color") || "").trim() || bloomColor(B.src);
      r.style(A.el, "transform-origin", num(from[0]) + "px " + num(from[1]) + "px");
      r.style(B.el, "transform-origin", num(to[0]) + "px " + num(to[1]) + "px");
      r.style(A.el, "will-change", "transform, opacity");
      r.style(B.el, "will-change", "transform, opacity");
      var la = lightDisc(r, from, color), lb = lightDisc(r, to, color);
      var ka = contentKids(A.el), kb = contentKids(B.el);
      r.lightPoints = { from: from, to: to }; // 시험이 읽는다
      return {
        frame: function (p) {
          // 글은 카메라가 움직이기 전에 물러나고(앞 0.18), 들어오는 장의 글은 내려앉은 뒤(0.82 부터)에 나온다
          var oa = num(1 - E.out2(seg(p, 0, 0.18))), ob = num(E.out2(seg(p, 0.82, 1)));
          for (var i = 0; i < ka.length; i++) r.style(ka[i], "opacity", oa);
          for (var j = 0; j < kb.length; j++) r.style(kb[j], "opacity", ob);
          var kIn = E.in3(seg(p, 0, 0.56));
          var sa = 1 + 1.6 * kIn;
          r.style(A.el, "transform", sa <= 1 ? "none" : "scale(" + num(sa) + ")");
          r.style(A.el, "opacity", num(1 - E.in2(seg(p, 0.34, 0.58))));
          la.style.transform = "scale(" + num(lerp(0.35, 4.6, E.in3(seg(p, 0.02, 0.56)))) + ")";
          la.style.opacity = num(0.92 * E.out2(seg(p, 0.04, 0.42)) * (1 - seg(p, 0.56, 0.62)));
          lb.style.transform = "scale(" + num(lerp(4.6, 0.4, E.out3(seg(p, 0.52, 1)))) + ")";
          lb.style.opacity = num(0.92 * seg(p, 0.5, 0.56) * (1 - E.out3(seg(p, 0.58, 0.98))));
          var sb = lerp(1.55, 1, E.out4(seg(p, 0.48, 1)));
          r.style(B.el, "transform", sb <= 1 ? "none" : "scale(" + num(sb) + ")");
          r.style(B.el, "opacity", num(E.out2(seg(p, 0.46, 0.7))));
        }
      };
    }
  });

  // flyover: 위에서 내려다보는 카메라가 들어오는 장 위로 내려앉는다. 들어오는 장(위에서 찍은 사진)이 앞으로 기운 채(rotateX)
  // 1.7배 가까이에서 시작해, 기울기가 풀리고 멀어지며 수평으로 자리 잡는다. 그 사이 얇은 안개가 화면을 아래에서 위로 지나가고,
  // 떠나는 장은 카메라가 지나쳐 가듯 조금 커지며 뒤로 사라진다. 들어오는 장의 글 비트는 내려앉은 뒤에 시작한다.
  //   data-fly-tilt="26" 시작 기울기(도, 0~60), data-fly-at="50,60" 내려앉는 자리(%, 사진 속 주인공 자리)
  define("flyover", {
    dur: 2.2,
    order: "B",
    holdsEntering: true,
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var tilt = numAttr(hold, "data-fly-tilt", 0, 60, 26);
      var at = pairAttr(hold, "data-fly-at", 0, 100, [50, 60]);
      var ox = num(at[0] / 100 * W) + "px", oy = num(at[1] / 100 * H) + "px";
      r.style(B.el, "transform-origin", ox + " " + oy);
      r.style(A.el, "transform-origin", "50% 50%");
      r.style(A.el, "will-change", "transform, opacity");
      r.style(B.el, "will-change", "transform, opacity");
      var mist = r.div("tr-mist");
      r.flyAt = at; // 시험이 읽는다
      return {
        frame: function (p) {
          // 기울기는 오래 남았다가 끝에서 펴진다. out3 하나로 묶었을 때는 앞 3분의 1 에 다 펴져 드론 느낌이 없었다(12/2 첫 시연)
          var kd = E.out2(seg(p, 0.06, 1));
          var rx = tilt * (1 - E.in2(seg(p, 0.1, 1))), sb = lerp(1.7, 1, kd), ty = lerp(-90, 0, kd);
          r.style(B.el, "transform", kd >= 1 ? "none" :
            "perspective(1800px) translateY(" + num(ty) + "px) rotateX(" + num(rx) + "deg) scale(" + num(sb) + ")");
          r.style(B.el, "opacity", num(E.out2(seg(p, 0.04, 0.42))));
          var ka = E.in2(seg(p, 0, 0.5));
          r.style(A.el, "transform", ka <= 0 ? "none" : "translateY(" + num(lerp(0, 40, ka)) + "px) scale(" + num(lerp(1, 1.18, ka)) + ")");
          r.style(A.el, "opacity", num(1 - seg(p, 0.25, 0.55)));
          var km = seg(p, 0.04, 0.72);
          mist.style.opacity = num(0.78 * Math.sin(Math.PI * km));
          mist.style.transform = "translateY(" + num(lerp(420, -560, E.io2(km))) + "px) scale(1.25)";
        }
      };
    }
  });

  // pan: 카메라가 한 방향으로 미끄러지며 두 장을 하나의 긴 장면처럼 잇는다. 글과 도표(앞)는 사진(뒤)보다 1.3배 빨리 지나가 깊이가 생기고,
  // 두 장이 맞닿는 곳은 바탕색 그늘 띠(높이 420px)가 덮어 이음매가 보이지 않는다. 칼금 대신 어둠을 지나간다.
  //   data-pan="down|up|left|right"(기본 down: 카메라가 아래로 내려가 다음 장이 아래에서 올라온다)
  define("pan", {
    dur: 1.6,
    order: "A",
    holdsEntering: true,
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var dirName = (hold.getAttribute("data-pan") || "down").trim();
      var vx = dirName === "right" ? -1 : dirName === "left" ? 1 : 0;
      var vy = dirName === "down" ? -1 : dirName === "up" ? 1 : 0;
      if (!vx && !vy) vy = -1;
      var ka = contentKids(A.el), kb = contentKids(B.el);
      r.style(A.el, "will-change", "transform");
      r.style(B.el, "will-change", "transform");
      var seam = r.div("tr-seam" + (vx ? " tr-seam-x" : ""));
      function tr(dx, dy) { return dx === 0 && dy === 0 ? "none" : "translate(" + num(dx) + "px, " + num(dy) + "px)"; }
      return {
        frame: function (p) {
          var k = E.io4(p);
          var ax = vx * W * k, ay = vy * H * k, bx = -vx * W * (1 - k), by = -vy * H * (1 - k);
          r.style(A.el, "transform", tr(ax, ay));
          r.style(B.el, "transform", tr(bx, by));
          // 앞 층(글)은 0.3 만큼 더 간다. 들어오는 장의 글은 그만큼 늦게 자리에 온다
          for (var i = 0; i < ka.length; i++) r.style(ka[i], "transform", tr(0.3 * ax, 0.3 * ay));
          for (var j = 0; j < kb.length; j++) r.style(kb[j], "transform", tr(0.3 * bx, 0.3 * by));
          // 그늘 띠(두께 420)는 두 장이 맞닿는 선을 따라간다. 아래로 갈 때 그 선은 들어오는 장의 윗변(by), 위로 갈 때는 아랫변(by + H)
          var edge = vx ? (vx < 0 ? bx : bx + W) : (vy < 0 ? by : by + H);
          seam.style.transform = vx ? "translateX(" + num(edge - 210) + "px)" : "translateY(" + num(edge - 210) + "px)";
          seam.style.opacity = num(Math.sin(Math.PI * c01(p)));
        }
      };
    }
  });

  // focus: 초점이 옮겨 간다(랙 포커스). 떠나는 장이 흐려지고, 흐린 채로 들어오는 장과 겹친 뒤, 들어오는 장이 선명해진다.
  // 흐림은 반경을 고정한 복제본 두 장(떠나는 장, 들어오는 장)의 투명도로 낸다(매 프레임 filter 를 바꾸지 않는다). 흐린 동안 렌즈 숨쉬기로 1.03배.
  //   data-focus-blur="22"(px, 6~60)
  define("focus", {
    dur: 1.5,
    order: "A",
    holdsEntering: true,
    setup: function (r) {
      var A = r.A, B = r.B, hold = B.src;
      var bl = numAttr(hold, "data-focus-blur", 6, 60, 22);
      function blurred(src) {
        var w = r.div("tr-focus");
        w.style.filter = "blur(" + num(bl) + "px)";
        w.style.opacity = "0";
        w.appendChild(r.clone(src));
        return w;
      }
      var fa = blurred(A.src), fb = blurred(B.src);
      return {
        frame: function (p) {
          var sa = 1 + 0.03 * E.io2(seg(p, 0, 0.5)), sb = 1 + 0.03 * (1 - E.io2(seg(p, 0.5, 1)));
          fa.style.opacity = num(E.io2(seg(p, 0, 0.42)) * (1 - seg(p, 0.5, 0.62)));
          fa.style.transform = "scale(" + num(sa) + ")";
          fb.style.opacity = num(seg(p, 0.38, 0.55) * (1 - E.io2(seg(p, 0.6, 1))));
          fb.style.transform = "scale(" + num(sb) + ")";
          r.style(A.el, "opacity", num(1 - seg(p, 0.4, 0.5)));
        }
      };
    }
  });

  // ── 넘김 연결 ─────────────────────────────────────────────────────

  var state = { prev: null, prevStep: 0, run: null, queued: 0 };

  function onSlideChange(e) {
    var d = e.detail || {};
    if (typeof d.index !== "number") return;
    var prev = state.prev, prevStep = state.prevStep;
    if (typeof d.prevIndex === "number") {
      prev = d.prevIndex;
      if (typeof d.prevStep === "number") prevStep = d.prevStep;
    }
    state.prev = d.index;
    state.prevStep = d.step || 0;
    if (prev === null || prev === undefined || prev === d.index) return;
    if (state.run) state.run.finish(true);
    if (!enabled()) return;
    if (Math.abs(d.index - prev) !== 1) return;
    var slides = slideList();
    var dir = typeof d.dir === "number" && d.dir !== 0 ? (d.dir > 0 ? 1 : -1) : (d.index > prev ? 1 : -1);
    var from = slides[prev], to = slides[d.index];
    if (!from || !to) return;
    var holder = dir > 0 ? to : from;
    var name = (holder.getAttribute("data-enter") || "").trim();
    if (!name) return;
    // pause 는 덮개 전환이 아니라 엔진 기본 넘김의 긴 판이다(stage.css, 12/3 M2 원리 T10). 알리지 않고 기본 넘김에 맡긴다
    if (name === "pause") return;
    // morph 는 공유 요소 모핑(engine/morph.js)의 몫이다. 덮개 전환을 겹쳐 돌지 않는다
    if (name === "morph") {
      if (!window.DeckMorph) warnOnce("morph", "morph.js 가 없어 morph 장은 기본 전환으로 넘긴다");
      return;
    }
    var def = DEFS[name];
    if (!def) {
      warnOnce("name:" + name, "모르는 전환 이름이라 기본 전환으로 넘긴다: " + name);
      return;
    }
    var dur = parseDur(holder.getAttribute("data-enter-dur"), def.dur);
    // 카메라 전환(글 비트를 내려앉은 뒤로 미루는 전환)은 들어오는 장의 사진 바탕이 처음부터 보여야 한다. 사진에 등장 효과를 달면
    // 비트를 기다리는 동안 사진이 안 보여 카메라가 빈 어둠에 내려앉는다(12/2 견본 11·15장)
    if (def.holdsEntering && dir > 0 && to.querySelector(":scope > .ph[data-fx]")) {
      warnOnce("ph-fx:" + name + ":" + (to.getAttribute("data-id") || d.index), name + " 로 들어오는 장의 사진 바탕(.ph)에 data-fx 가 있어 전환 동안 사진이 안 보인다. 사진 바탕의 data-fx 를 빼라");
    }
    if (dir < 0) dur *= 0.55;
    if (root.classList.contains("mode-audience")) dur *= 0.6;
    var a = dir > 0 ? from : to, b = dir > 0 ? to : from;
    // 스타일 없이 돌면 덮개 겹이 제자리에 서지 않아 2초 내내 뭉개진 화면이 된다. 엔진 기본으로 넘기고 한 번 알린다
    if (!cssLoaded()) {
      warnOnce("css", "transitions.css 가 없어 장면 전환 없이 기본 전환으로 넘긴다");
      return;
    }
    if (!getLayers()) return;
    var run = new Run(name, def, dir, dur, a, b, prevStep);
    state.run = run;
    if (!run.start()) {
      // setup 이 실패하면 시작도 끝도 보내지 않는다(소리 쪽이 시작만 받고 끝을 못 받는 일이 없게)
      if (state.run === run) state.run = null;
      run.done = true;
      return;
    }
    var detail = { name: name, dur: dur, dir: dir };
    // 들어오는 장을 복제본으로만 보여 주는 전환(columns)은 진짜 장이 끝에야 드러난다. 장면 실행기(scene.js)가
    // 비트 0 을 그때 시작하도록 기다림을 알린다(morph.js 와 같은 wait 키)
    if (def.holdsEntering && dir > 0) detail.wait = dur;
    document.dispatchEvent(new CustomEvent("deck:transition", { detail: detail }));
  }

  // 전환 중 탭이 숨으면 rAF 가 멈춰 돌아왔을 때 남은 전환을 보게 된다. 바로 끝 상태로 정리한다
  function onVisibility() {
    if (document.hidden && state.run) state.run.finish(true);
  }

  // 전환 중 넘김 키: 3.5배 빨리 끝내고, 그 넘김은 끝난 뒤 한 번 실행한다(stage.js 보다 먼저 받는다)
  var NEXT_KEYS = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, " ": 1, Enter: 1 };
  var typedDigit = false;
  function onKey(e) {
    var run = state.run;
    var k = e.key;
    if (/^[0-9]$/.test(k)) { typedDigit = true; return; }
    var wasDigit = typedDigit;
    typedDigit = false;
    if (!run || run.done) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    if (!NEXT_KEYS[k]) return;
    if (k === "Enter" && wasDigit) return; // 번호+Enter 이동은 stage.js 몫
    var t = e.target;
    var tag = (t && t.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
    if ((k === "Enter" || k === " ") && t && t.closest && t.closest("button, a[href], summary, [role=button], [role=dialog]")) return;
    if (document.querySelector(".stage-overview.open, .stage-keyask")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    run.speed = 3.5;
    state.queued = 1;
  }

  window.addEventListener("slidechange", onSlideChange, true);
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", onVisibility);
  // 덱이 바로 뜬 뒤에 이 파일이 늦게 붙어도 지금 자리부터 센다
  (function seed() {
    if (state.prev === null && window.stage && typeof window.stage.currentSlide === "number") {
      state.prev = window.stage.currentSlide;
      state.prevStep = window.stage.step || 0;
    }
  })();
  document.addEventListener("DOMContentLoaded", function () {
    if (state.prev === null && window.stage && typeof window.stage.currentSlide === "number") {
      state.prev = window.stage.currentSlide;
      state.prevStep = window.stage.step || 0;
    }
  });

  window.DeckTransitions = {
    version: "1.1.0",
    define: define,
    names: function () { return Object.keys(DEFS); },
    defaults: function () {
      var o = {};
      Object.keys(DEFS).forEach(function (n) { o[n] = DEFS[n].dur; });
      return o;
    },
    state: function () {
      var r = state.run;
      if (!r) return { running: false, queued: state.queued };
      return { running: true, name: r.name, dir: r.dir, dur: r.dur, elapsed: r.e, speed: r.speed, p: r.p(), queued: state.queued };
    },
    finish: function () { if (state.run) state.run.finish(true); },
    // 시험용: 지금 도는 전환 객체(dive 의 diveSpot, columns 의 colStrips, band 의 bandAt 을 읽는다)
    _run: function () { return state.run; },
    // 시험용: 진행도(0~1, 시간 비율)를 고정하고 그 프레임을 그린다. null 이면 다시 흐른다
    _seek: function (q) {
      var r = state.run;
      if (!r) return false;
      if (q === null || q === undefined) {
        if (r.frozen !== null) r.e = r.frozen * r.dur;
        r.frozen = null;
        r.last = performance.now();
      } else {
        r.frozen = c01(q);
        r.render();
      }
      return true;
    }
  };
})();
