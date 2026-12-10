/*
  진행 축(spine)과 장마다의 시대 색(era tint). classic script, 의존성 없음, ES2018.

  왜 있나
  - 쪽번호 HUD 는 선형 번호뿐이다. 발표가 시간이나 규모를 따라가면(45억 년, 10의 거듭제곱) 지금 어디쯤인지가 번호로는 안 보인다.
    덱 맨 아래에 얇은 축 하나를 깔고, 장마다 그 장의 값 자리에 눈금을 찍고, 지금 위치 표시가 새 장의 값으로 미끄러져 간다.
    축이 곧 목차라 눈금을 누르면 그 장으로 간다.
  - 레퍼런스("The Long Light" 의 전 시간 로그 시계)에서 의미와 잰 값만 옮겼다. 코드는 옮기지 않았다.
    잰 값: 마커는 목표로 지수 접근(속도 2.5/초, 시정수 0.4초, 95% 에 1.2초, 끝나지 않는다). 우리는 끝이 있어야 시험과 내보내기가
    맞으므로, 같은 출발 속도(2.5/초)를 가진 out-거듭제곱 곡선 1-(1-u)^n (n = 길이 x 2.5) 으로 길이 1.1초 안에 정확히 내려앉힌다.
  - 시대 색: 레퍼런스는 장에 들어갈 때 --era 한 변수로 강조색을 한 번에 바꾼다(보간 없음). 우리도 기본은 즉시 바꿈(snap)이고,
    data-era-glide 를 단 장만 0.6초에 걸쳐 OKLab 에서 섞으며 바꾼다.

  덱 계약
  - <main class="deck" data-spine="log|linear|index">. 없으면 축을 만들지 않는다(시대 색은 축 없이도 돈다).
    data-spine-min, data-spine-max: 축의 양 끝 값(로그는 양수 원값. min 이 max 보다 커도 된다, 예: "몇 년 전" 축 4.5e9 → 10).
      없으면 장 값과 표식 값의 범위로 정한다. index 는 장 번호(0부터)가 값이고 기본 범위가 0 ~ 장 수-1 이다(장의 data-spine-at 이 있으면 번호 단위로 그 자리를 덮어쓴다).
    data-spine-label="1e-35:빅뱅; 3.8e5:첫 빛" 축 위 표식(값:글). data-spine-caption="축 이름" 축 왼쪽 이름.
    data-spine-grid="1" 바탕 눈금 간격(로그는 10의 거듭제곱 단위, 1 이면 10배마다). data-spine-dur="1.1" 마커 이동 길이(초). data-spine-print 이면 내보내기(mode-export)와 인쇄에서도 보인다.
    data-era-bed="drone" 이면 data-bed 가 없는 장에 drone 바탕음을 깔아 시대 색이 그 음을 옮긴다(engine/sfx.js 가 있을 때).
  - 장(.slide): data-spine-at="값"(없으면 눈금이 없고 마커는 앞 장 값에 머문다), data-spine-label="글"(그 장 눈금의 이름),
    data-spine-hide(그 장에서는 축을 감춘다).
  - 시대 색: 장 data-era="#hex" 또는 토큰("--c-teal" 이나 "c-teal", 그 장에서 읽은 값). 그 장 안에서만 --era 를 그 색으로 두고
    --accent 를 var(--era) 로 바꾼다. 테마나 덱이 --sel-color, --hud-color 를 정하지 않았으면 그 둘도 그 색이 된다.
    data-era-glide(초, 값이 없으면 0.6) 이면 직전 장의 강조색에서 그 색으로 미끄러진다. data-era-drone="9/8 900" 은 소리 목표(비, 밝기 Hz).
  - 줄인 움직임, 내보내기(html.mode-export, ?still=1), 발표자 창에서는 움직이지 않고 끝 자리·끝 색을 바로 그린다.
  - 소리(선택): engine/sfx.js 가 있으면 장이 바뀔 때 DeckSfx.bedGoal({ratio, cutoff, tc:2.5}) 로 drone 목표를 민다.
    시정수 2.5초는 레퍼런스의 오디오 목표 접근 값이다. 소리가 꺼져 있으면 sfx.js 가 목표만 기억한다.

  공개: window.DeckSpine = { version, refresh, state, frac, xOf, eraOf }
*/
(function () {
  "use strict";

  if (window.DeckSpine) return;

  var W = 1920;
  var RATE = 2.5;        // 레퍼런스 마커의 지수 접근 속도(1/초)
  var DUR = 1.1;         // 기본 이동 길이(초). 같은 출발 속도로 1.1초에 내려앉는다
  var GLIDE = 0.6;       // data-era-glide 기본 길이(초)
  var DRONE_TC = 2.5;    // 레퍼런스 오디오 목표 시정수(초)
  var AXIS_PAD = 8;      // 축 양 끝 안쪽 여백(px, 레퍼런스 6px 를 마커 반지름에 맞춰 늘림)
  var CAPTION_GAP = 32;  // 축 이름과 축 사이
  var LABEL_GAP = 24;    // 표식 글끼리 최소 간격
  var LADDER = [1, 9 / 8, 5 / 4, 3 / 2, 27 / 16]; // sfx.js 와 같은 순정률 오음 사다리

  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  var stage = null;
  var main = null;
  var slides = [];
  var scale = null;      // 읽은 눈금(readScale)
  var geo = null;        // 축의 자리(px, 축 상자 기준)
  var root = null;       // 무대 위 .spine
  var els = {};          // 그 안의 부품
  var ticks = [];        // { i, el, f }
  var marks = [];        // { el, f, text }
  var curIndex = -1;
  var curX = 0;
  var targetX = 0;
  var tween = null;      // { from, to, t0, dur, n }
  var glide = null;      // { slide, from, to, t0, dur, lit }
  var raf = 0;
  var eraInfo = [];      // 장마다 { lit, own:{sel,hud} } 또는 null
  var warned = {};

  // ── 작은 도구 ────────────────────────────────────────────────────────

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function isStill() {
    return MODE === "export" || MODE === "presenter" || params.get("still") === "1" || document.documentElement.classList.contains("mode-export");
  }

  function isReduced() {
    return !!(mqReduce && mqReduce.matches);
  }

  function warnOnce(key, msg) {
    if (warned[key]) return;
    warned[key] = true;
    console.warn("[spine] " + msg);
  }

  function outPow(u, n) { return 1 - Math.pow(1 - u, n); }
  function io3(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

  function slideList() {
    if (stage && stage.slides) return stage.slides;
    return Array.prototype.slice.call(document.querySelectorAll("main.deck > .slide, main > section.slide"));
  }

  function mainEl() {
    return (stage && stage.main) || document.querySelector("main.deck") || document.querySelector("main");
  }

  // ── 색 도구 ──────────────────────────────────────────────────────────
  // 캔버스의 fillStyle 이 색 문자열을 #rrggbb 나 rgba() 로 고쳐 준다. 못 읽으면 null(그때는 섞지 않고 바로 바꾼다)

  var cctx = null;
  function rgbOf(str) {
    str = String(str || "").trim();
    if (!str) return null;
    if (!cctx) {
      try { cctx = document.createElement("canvas").getContext("2d"); } catch (err) { cctx = null; }
      if (!cctx) return null;
    }
    cctx.fillStyle = "#010203";
    cctx.fillStyle = str;
    var v = String(cctx.fillStyle);
    if (v === "#010203" && str.toLowerCase() !== "#010203") return null;
    var m = v.match(/^#([0-9a-f]{6})$/i);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1];
    m = v.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
    if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
    return pixelRGBA(v);
  }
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

  function toLin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function toSrgb(c) { var v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255); }

  function oklab(rgb) {
    var r = toLin(rgb[0]), g = toLin(rgb[1]), b = toLin(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
      rgb[3]
    ];
  }

  function fromOklab(o) {
    var l = Math.pow(o[0] + 0.3963377774 * o[1] + 0.2158037573 * o[2], 3);
    var m = Math.pow(o[0] - 0.1055613458 * o[1] - 0.0638541728 * o[2], 3);
    var s = Math.pow(o[0] - 0.0894841775 * o[1] - 1.2914855480 * o[2], 3);
    var r = toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    var g = toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    var b = toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
    var a = o[3] == null ? 1 : o[3];
    return a >= 1 ? "rgb(" + r + ", " + g + ", " + b + ")" : "rgba(" + r + ", " + g + ", " + b + ", " + a.toFixed(3) + ")";
  }

  function mixLab(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  }

  function luminance(rgb) {
    return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
  }

  function contrast(a, b) {
    var la = luminance(a), lb = luminance(b);
    if (la < lb) { var t = la; la = lb; lb = t; }
    return (la + 0.05) / (lb + 0.05);
  }

  function hueOf(rgb) {
    var r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 1e-6) return 0;
    var h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    return h < 0 ? h + 360 : h;
  }

  // ── 시대 색 ──────────────────────────────────────────────────────────

  // data-era 값을 그 장에서 쓰는 색 글자로. "#hex"·rgb() 같은 색은 그대로, "--이름"·"이름" 은 그 장에서 읽은 토큰 값
  function resolveEra(slide, raw) {
    raw = String(raw || "").trim();
    if (!raw) return null;
    var cs = getComputedStyle(slide);
    var name = raw.indexOf("--") === 0 ? raw : /^[a-z][\w-]*$/i.test(raw) ? "--" + raw : null;
    if (name) {
      var tok = cs.getPropertyValue(name).trim();
      if (tok) return tok;
      if (raw.indexOf("--") === 0) return null;
    }
    // 토큰이 없으면 CSS 색 이름(gold 등)일 수 있다
    if (window.CSS && CSS.supports && CSS.supports("color", raw)) return raw;
    return null;
  }

  // 모든 장에 시대 색을 단다. 장 안에만 걸어 두므로 이웃 장과 덮개 층의 복제본도 제 색을 지닌다. 두 번 불러도 같다
  function applyEras() {
    var list = slideList();
    list.forEach(function (s, i) {
      var raw = s.getAttribute("data-era");
      var prev = eraInfo[i];
      if (!raw) {
        if (prev) clearEra(s, prev);
        eraInfo[i] = null;
        return;
      }
      if (prev && prev.raw === raw) return;
      if (prev) clearEra(s, prev);
      var lit = resolveEra(s, raw);
      if (!lit || !rgbOf(lit) && !(window.CSS && CSS.supports && CSS.supports("color", lit))) {
        warnOnce("era" + i, "장 " + (i + 1) + " 의 data-era=\"" + raw + "\" 를 색으로 읽지 못했다. 테마 색을 그대로 둔다");
        eraInfo[i] = null;
        return;
      }
      // 덱·테마가 이미 정한 --sel-color, --hud-color 는 건드리지 않는다(시대 색을 달기 전에 읽는다)
      var cs = getComputedStyle(s);
      var own = { sel: !cs.getPropertyValue("--sel-color").trim(), hud: !cs.getPropertyValue("--hud-color").trim() };
      s.style.setProperty("--era", lit);
      s.style.setProperty("--accent", "var(--era)");
      if (own.sel) s.style.setProperty("--sel-color", lit);
      if (own.hud) s.style.setProperty("--hud-color", lit);
      s.setAttribute("data-era-on", "");
      eraInfo[i] = { raw: raw, lit: lit, own: own };
      checkContrast(s, i, lit);
    });
  }

  function clearEra(s, info) {
    s.style.removeProperty("--era");
    s.style.removeProperty("--accent");
    if (info.own.sel) s.style.removeProperty("--sel-color");
    if (info.own.hud) s.style.removeProperty("--hud-color");
    s.removeAttribute("data-era-on");
  }

  // 강조색은 글자에도 쓰인다. 그 장 바탕과 4.5:1 이 안 되면 알린다(색은 덱의 결정이라 바꾸지는 않는다)
  function checkContrast(s, i, lit) {
    var fg = rgbOf(lit);
    var bg = rgbOf(getComputedStyle(s).getPropertyValue("--bg").trim());
    if (!fg || !bg || bg[3] < 1) return;
    var cr = contrast(fg, bg);
    if (cr < 4.5) warnOnce("cr" + i, "장 " + (i + 1) + " 의 시대 색 " + lit + " 은 바탕과 대비 " + cr.toFixed(2) + ":1 이다(글자는 4.5:1 이상)");
  }

  // 그 장에서 지금 쓰이는 강조색(시대 색이 없으면 테마 값)
  function accentOf(s) {
    if (!s) return "";
    return getComputedStyle(s).getPropertyValue("--accent").trim();
  }

  function glideDur(s) {
    if (!s || !s.hasAttribute("data-era-glide")) return 0;
    var v = num(s.getAttribute("data-era-glide"), GLIDE);
    return v > 0 ? v : GLIDE;
  }

  // ── 소리 목표 ────────────────────────────────────────────────────────
  // data-era-drone="9/8 900" 이 있으면 그 값, 없으면 색에서 고른다: 색상(hue) 다섯 칸이 순정률 다섯 음, 밝을수록 밝은 음색

  function droneGoal(i) {
    var s = slideList()[i];
    var info = eraInfo[i];
    if (!s) return null;
    var spec = (s.getAttribute("data-era-drone") || "").trim();
    if (spec === "off") return null;
    if (spec) {
      var parts = spec.split(/\s+/);
      var r = parts[0].indexOf("/") > 0 ? num(parts[0].split("/")[0], 1) / num(parts[0].split("/")[1], 1) : num(parts[0], 1);
      return { ratio: r, cutoff: num(parts[1], 1200), tc: DRONE_TC };
    }
    if (!info) return { ratio: 1, cutoff: 2400, tc: DRONE_TC }; // 시대 색이 없는 장은 기본음, 필터 열림
    var rgb = rgbOf(info.lit);
    if (!rgb) return { ratio: 1, cutoff: 2400, tc: DRONE_TC };
    var step = Math.round(hueOf(rgb) / 72) % LADDER.length;
    var L = oklab(rgb)[0];
    return { ratio: LADDER[step], cutoff: Math.round(380 + 1600 * L * L), tc: DRONE_TC };
  }

  function pushSound(i) {
    var sfx = window.DeckSfx;
    if (!sfx || typeof sfx.bedGoal !== "function" || isStill()) return;
    var g = droneGoal(i);
    if (g) {
      try { sfx.bedGoal(g); } catch (err) { console.error("[spine] bedGoal", err); }
    }
  }

  // drone 바탕음을 덱 전체에 깐다(data-bed 를 직접 단 장은 그대로)
  function applyBeds() {
    var m = mainEl();
    var want = m && m.getAttribute("data-era-bed");
    if (!want) return;
    slideList().forEach(function (s) {
      if (!s.hasAttribute("data-bed")) { s.setAttribute("data-bed", want); s.setAttribute("data-bed-by", "spine"); }
    });
  }

  // ── 눈금 ─────────────────────────────────────────────────────────────

  function parseMarks(spec) {
    var out = [];
    String(spec || "").split(";").forEach(function (part) {
      var k = part.indexOf(":");
      if (k <= 0) return;
      var v = parseFloat(part.slice(0, k));
      var text = part.slice(k + 1).trim();
      if (isFinite(v) && text) out.push({ v: v, text: text });
    });
    return out;
  }

  function readScale() {
    var m = mainEl();
    var kind = String(m.getAttribute("data-spine") || "index").trim().toLowerCase();
    if (kind !== "log" && kind !== "linear") kind = "index";
    var list = slideList();
    var own = list.map(function (s, i) {
      var a = s.getAttribute("data-spine-at");
      if (a == null || !String(a).trim()) return kind === "index" ? i : NaN;
      var v = parseFloat(a);
      if (!isFinite(v)) warnOnce("at" + i, "장 " + (i + 1) + " 의 data-spine-at=\"" + a + "\" 는 수가 아니다");
      return v;
    });
    var mk = parseMarks(m.getAttribute("data-spine-label"));
    var lo = num(m.getAttribute("data-spine-min"), NaN);
    var hi = num(m.getAttribute("data-spine-max"), NaN);
    var pool = own.concat(mk.map(function (x) { return x.v; })).filter(function (v) { return isFinite(v) && (kind !== "log" || v > 0); });
    if (kind === "index") {
      if (!isFinite(lo)) lo = 0;
      if (!isFinite(hi)) hi = Math.max(1, list.length - 1);
    }
    if (kind === "log") {
      if (isFinite(lo) && lo <= 0) { warnOnce("lo", "로그 축의 data-spine-min 은 양수여야 한다"); lo = NaN; }
      if (isFinite(hi) && hi <= 0) { warnOnce("hi", "로그 축의 data-spine-max 는 양수여야 한다"); hi = NaN; }
    }
    if (!isFinite(lo)) lo = pool.length ? Math.min.apply(null, pool) : (kind === "log" ? 1 : 0);
    if (!isFinite(hi)) hi = pool.length ? Math.max.apply(null, pool) : (kind === "log" ? 10 : 1);
    if (lo === hi) hi = kind === "log" ? lo * 10 : lo + 1;
    var a = kind === "log" ? Math.log10(lo) : lo;
    var b = kind === "log" ? Math.log10(hi) : hi;
    // 로그에서 0 이하는 -무한대라 작은 쪽 끝에 붙는다(min>max 인 축이면 오른쪽 끝)
    function frac(v) {
      if (typeof v !== "number" || isNaN(v)) return NaN;
      var x = kind === "log" ? (v > 0 ? Math.log10(v) : -Infinity) : v;
      return clamp01((x - a) / (b - a));
    }
    // 마커가 설 값: 제 값이 없으면 앞 장 값, 그것도 없으면 뒤 장 값
    var at = own.map(function (v, i) {
      if (isFinite(v)) return v;
      for (var j = i - 1; j >= 0; j--) if (isFinite(own[j])) return own[j];
      for (var k = i + 1; k < own.length; k++) if (isFinite(own[k])) return own[k];
      return lo;
    });
    return { kind: kind, lo: lo, hi: hi, own: own, at: at, marks: mk, frac: frac };
  }

  function xOfFrac(f) {
    if (!geo) return 0;
    return geo.x0 + AXIS_PAD + f * (geo.x1 - geo.x0 - 2 * AXIS_PAD);
  }

  // ── 축 만들기 ────────────────────────────────────────────────────────

  function make(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  function cssPx(el, name, d) {
    var v = parseFloat(getComputedStyle(el).getPropertyValue(name));
    return isFinite(v) ? v : d;
  }

  function build() {
    main = mainEl();
    slides = slideList();
    if (!main || !main.hasAttribute("data-spine")) {
      if (root) { root.parentNode && root.parentNode.removeChild(root); root = null; }
      removePrintCopies();
      return false;
    }
    scale = readScale();
    if (!root) {
      root = make("div", "spine");
      root.setAttribute("aria-hidden", "true"); // 장 목록은 엔진의 목록 창(Esc)이 읽어 준다. 축은 눈으로 보는 길잡이다
      ((stage && stage.stageEl) || document.body).appendChild(root);
      root.addEventListener("click", onClick);
    }
    root.classList.toggle("is-printable", main.hasAttribute("data-spine-print"));
    root.classList.toggle("is-readonly", MODE === "audience" || MODE === "presenter" || isStill());
    root.setAttribute("data-scale", scale.kind);
    while (root.firstChild) root.removeChild(root.firstChild);
    var inner = make("div", "spine-in", root);
    var caption = (main.getAttribute("data-spine-caption") || "").trim();
    inner.classList.toggle("has-labels", scale.marks.length > 0 || slides.some(function (s) { return s.hasAttribute("data-spine-label"); }));
    els = {
      inner: inner,
      labels: make("div", "spine-labels", inner),
      row: make("div", "spine-row", inner)
    };
    if (caption) {
      els.caption = make("div", "spine-caption", els.row);
      els.caption.textContent = caption;
    }
    els.axis = make("div", "spine-axis", els.row);
    els.trail = make("div", "spine-trail", els.row);
    els.ticks = make("div", "spine-ticks", els.row);
    els.marker = make("div", "spine-marker", els.row);
    layout();
    return true;
  }

  // 글자 폭을 잰 뒤 자리를 정한다. 글꼴이 늦게 오면 다시 부른다
  function layout() {
    if (!root || !scale) return;
    var trackW = els.inner.offsetWidth || (W - cssPx(root, "--spine-left", 120) - cssPx(root, "--spine-right", 120));
    var capW = els.caption ? els.caption.offsetWidth : 0;
    var x0 = capW ? capW + CAPTION_GAP : 0;
    geo = { x0: x0, x1: trackW, w: trackW };
    els.axis.style.left = x0 + "px";
    els.axis.style.width = (trackW - x0) + "px";
    els.trail.style.left = (x0 + AXIS_PAD) + "px";

    while (els.ticks.firstChild) els.ticks.removeChild(els.ticks.firstChild);
    while (els.labels.firstChild) els.labels.removeChild(els.labels.firstChild);
    ticks = [];
    marks = [];
    scale.own.forEach(function (v, i) {
      if (!isFinite(v)) return;
      var f = scale.frac(v);
      var t = make("i", "spine-tick", els.ticks);
      t.setAttribute("data-i", String(i));
      var s = slides[i];
      t.title = (i + 1) + ". " + ((s && (s.dataset.title || s.dataset.id)) || "");
      t.style.left = xOfFrac(f).toFixed(2) + "px";
      ticks.push({ i: i, el: t, f: f });
      var lab = s && s.getAttribute("data-spine-label");
      if (lab) marks.push({ f: f, text: lab, slide: i });
    });
    // 바탕 눈금(data-spine-grid): 로그는 10의 몇 제곱마다, 선형·번호는 그 값마다 옅은 짧은 줄
    var grid = num(main.getAttribute("data-spine-grid"), 0);
    if (grid > 0) {
      var a0 = scale.kind === "log" ? Math.log10(Math.min(scale.lo, scale.hi)) : Math.min(scale.lo, scale.hi);
      var a1 = scale.kind === "log" ? Math.log10(Math.max(scale.lo, scale.hi)) : Math.max(scale.lo, scale.hi);
      var n0 = Math.ceil(a0 / grid - 1e-9), n1 = Math.floor(a1 / grid + 1e-9);
      for (var g = n0; g <= n1 && g - n0 < 400; g++) {
        var gv = scale.kind === "log" ? Math.pow(10, g * grid) : g * grid;
        var ge = make("i", "spine-grid", els.ticks);
        ge.style.left = xOfFrac(scale.frac(gv)).toFixed(2) + "px";
      }
    }
    scale.marks.forEach(function (m) { marks.push({ f: scale.frac(m.v), text: m.text, v: m.v }); });
    marks.sort(function (a, b) { return a.f - b.f; });
    marks.forEach(function (m) {
      var x = xOfFrac(m.f);
      var e = make("span", "spine-mark", els.labels);
      e.textContent = m.text;
      e.style.left = x.toFixed(2) + "px";
      var g = make("i", "spine-major", els.ticks);
      g.style.left = x.toFixed(2) + "px";
      m.el = e;
      m.major = g;
      m.x = x;
    });
    placeLabels();
    // 마커는 지금 장 값에 바로 둔다(움직임은 장이 바뀔 때만)
    if (curIndex >= 0) {
      curX = targetX = xOfFrac(scale.frac(scale.at[curIndex]));
      tween = null;
      drawMarker();
      markTicks();
    }
    buildPrintCopies();
  }

  // 표식 글이 겹치면 뒤의 것을 감춘다. 양 끝 글은 축 안쪽으로 붙인다
  function placeLabels() {
    var lastRight = -Infinity;
    marks.forEach(function (m) {
      var e = m.el;
      var w = e.offsetWidth;
      var left = m.x - w / 2;
      e.classList.remove("at-start", "at-end", "is-crowded");
      if (left < geo.x0) { e.classList.add("at-start"); left = m.x; }
      if (left + w > geo.w) { e.classList.add("at-end"); left = m.x - w; }
      if (left < lastRight + LABEL_GAP) {
        e.classList.add("is-crowded"); // 눈금 줄은 남긴다(값의 자리는 보이고 글만 비킨다)
        return;
      }
      lastRight = left + w;
    });
  }

  function drawMarker() {
    if (!els.marker) return;
    els.marker.style.transform = "translate3d(" + curX.toFixed(2) + "px, 0, 0)";
    var len = Math.max(0, curX - (geo.x0 + AXIS_PAD));
    els.trail.style.transform = "scaleX(" + len.toFixed(2) + ")";
  }

  function markTicks() {
    ticks.forEach(function (t) {
      t.el.classList.toggle("is-past", t.i < curIndex);
      t.el.classList.toggle("is-current", t.i === curIndex);
    });
  }

  // ── 인쇄 사본 ────────────────────────────────────────────────────────
  // 인쇄는 장을 쪽마다 펼친다. 무대 위 축 하나로는 쪽마다 못 찍으니, data-spine-print 이면 장마다 멈춘 사본을 장 안에 둔다(화면에서는 숨김)

  function removePrintCopies() {
    var old = document.querySelectorAll(".spine-print");
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
  }

  function buildPrintCopies() {
    removePrintCopies();
    if (!root || !main || !main.hasAttribute("data-spine-print")) return;
    slides.forEach(function (s, i) {
      var wrap = make("div", "spine-print");
      wrap.setAttribute("aria-hidden", "true");
      wrap.setAttribute("data-i", String(i));
      var copy = els.inner.cloneNode(true);
      var x = xOfFrac(scale.frac(scale.at[i]));
      var mk = copy.querySelector(".spine-marker");
      if (mk) mk.style.transform = "translate3d(" + x.toFixed(2) + "px, 0, 0)";
      var tr = copy.querySelector(".spine-trail");
      if (tr) tr.style.transform = "scaleX(" + Math.max(0, x - (geo.x0 + AXIS_PAD)).toFixed(2) + ")";
      var tk = copy.querySelectorAll(".spine-tick");
      for (var k = 0; k < tk.length; k++) {
        var ti = parseInt(tk[k].getAttribute("data-i"), 10);
        tk[k].classList.toggle("is-past", ti < i);
        tk[k].classList.toggle("is-current", ti === i);
        tk[k].removeAttribute("title");
      }
      wrap.appendChild(copy);
      if (s.hasAttribute("data-spine-hide")) wrap.classList.add("is-off");
      s.appendChild(wrap);
    });
  }

  // ── 움직임 ───────────────────────────────────────────────────────────

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    var busy = false;
    if (tween) {
      var u = (now - tween.t0) / (tween.dur * 1000);
      if (u >= 1) { curX = tween.to; tween = null; }
      else { curX = tween.from + (tween.to - tween.from) * outPow(Math.max(0, u), tween.n); busy = true; }
      drawMarker();
    }
    if (glide) {
      var g = glide;
      var v = (now - g.t0) / (g.dur * 1000);
      if (v >= 1) endGlide();
      else {
        var css = fromOklab(mixLab(g.from, g.to, io3(Math.max(0, v))));
        if (g.slide) g.slide.style.setProperty("--era", css);
        if (root) root.style.setProperty("--spine-color", css);
        busy = true;
      }
    }
    if (busy) kick();
  }

  function endGlide() {
    var g = glide;
    glide = null;
    if (!g) return;
    if (g.slide && g.lit) g.slide.style.setProperty("--era", g.lit);
    if (root) root.style.setProperty("--spine-color", g.endColor);
  }

  function moveTo(i, animate) {
    if (!scale || !geo) return;
    var to = xOfFrac(scale.frac(scale.at[i]));
    targetX = to;
    if (!animate || Math.abs(to - curX) < 0.01) {
      tween = null;
      curX = to;
      drawMarker();
      return;
    }
    var dur = Math.max(0.05, num(main.getAttribute("data-spine-dur"), DUR));
    tween = { from: curX, to: to, t0: performance.now(), dur: dur, n: Math.max(1.5, dur * RATE) };
    kick();
  }

  // 새 장의 강조색으로. 이전 장에서 미끄러지는 중이었으면 그 장은 제 색으로 마저 돌려 둔다
  function colorTo(i, prevIndex, animate) {
    if (glide) endGlide();
    var s = slides[i];
    var info = eraInfo[i];
    var end = accentOf(s);
    var dur = glideDur(s);
    var prev = slides[prevIndex];
    var from = prev && prevIndex !== i ? rgbOf(accentOf(prev)) : null;
    var to = rgbOf(end);
    if (root) root.style.setProperty("--spine-color", end);
    if (!animate || !dur || !from || !to) return;
    var a = oklab(from), b = oklab(to);
    glide = { slide: info ? s : null, lit: info ? info.lit : null, endColor: end, from: a, to: b, t0: performance.now(), dur: dur };
    var css = fromOklab(a);
    if (glide.slide) glide.slide.style.setProperty("--era", css);
    if (root) root.style.setProperty("--spine-color", css);
    kick();
  }

  // ── 입력 ─────────────────────────────────────────────────────────────

  function onSlideChange(d) {
    if (!d || typeof d.index !== "number") return;
    var i = d.index;
    var prevIndex = curIndex;
    if (i === prevIndex) return; // 축은 장 단위라 단계 이동에는 가만히 있다
    curIndex = i;
    var animate = prevIndex >= 0 && !isStill() && !isReduced() && !document.hidden;
    colorTo(i, prevIndex, animate);
    if (root) {
      var s = slides[i];
      root.classList.toggle("is-off", !!(s && s.hasAttribute("data-spine-hide")));
      moveTo(i, animate);
      markTicks();
    }
    pushSound(i);
  }

  // 축을 누르면 그 자리에서 가장 가까운 눈금의 장으로 간다(레퍼런스처럼 임의 값이 아니라 장에 붙는다)
  function onClick(e) {
    if (!stage || !root || root.classList.contains("is-readonly") || !ticks.length) return;
    var rect = els.inner.getBoundingClientRect();
    var k = els.inner.offsetWidth ? rect.width / els.inner.offsetWidth : 1;
    var x = (e.clientX - rect.left) / (k || 1);
    var best = null;
    ticks.forEach(function (t) {
      var d = Math.abs(xOfFrac(t.f) - x);
      if (!best || d < best.d || (d === best.d && Math.abs(t.i - curIndex) < Math.abs(best.i - curIndex))) best = { i: t.i, d: d };
    });
    if (!best) return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof stage._userNav === "function") stage._userNav();
    stage.goTo(best.i, 0, { source: "local" });
  }

  // ── 붙이기 ───────────────────────────────────────────────────────────

  var attached = false;
  function attach() {
    if (attached) return true;
    if (!window.stage || !window.stage.slides) return false;
    attached = true;
    stage = window.stage;
    applyEras();
    applyBeds();
    build();
    document.addEventListener("slidechange", function (e) { onSlideChange(e.detail); });
    if (mqReduce && mqReduce.addEventListener) {
      mqReduce.addEventListener("change", function () {
        if (!isReduced()) return;
        if (tween) { curX = tween.to; tween = null; drawMarker(); }
        if (glide) endGlide();
      });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (root) layout(); });
    // 붙기 전에 나간 처음 알림을 다시 읽는다(움직이지 않고 그 자리에)
    var st = stage.state();
    curIndex = -1;
    onSlideChange({ index: st.index });
    return true;
  }

  function tryAttach(tries) {
    if (attach()) return;
    if (tries > 600) return;
    setTimeout(function () { tryAttach(tries + 1); }, tries < 20 ? 0 : 16);
  }

  // 시대 색은 무대가 서기 전에도 단다(HUD 가 첫 장 색을 처음부터 읽게)
  function early() {
    if (document.querySelector("main")) applyEras();
  }

  // ── 공개 ─────────────────────────────────────────────────────────────

  window.DeckSpine = {
    version: "1.0.0",
    // 덱 속성을 고친 뒤 다시 읽는다(마커는 지금 장 자리에 바로 선다)
    refresh: function () {
      applyEras();
      build();
      if (curIndex >= 0 && slides[curIndex] && root) root.style.setProperty("--spine-color", accentOf(slides[curIndex]));
      return this.state();
    },
    frac: function (v) { return scale ? scale.frac(v) : NaN; },
    xOf: function (v) { return scale ? xOfFrac(scale.frac(v)) : NaN; },
    eraOf: function (i) { var e = eraInfo[i]; return e ? e.lit : null; },
    // 시험·디버그용 읽기 전용 사본
    state: function () {
      return {
        on: !!root,
        kind: scale ? scale.kind : null,
        lo: scale ? scale.lo : null,
        hi: scale ? scale.hi : null,
        index: curIndex,
        x: curX,
        target: targetX,
        moving: !!tween,
        gliding: !!glide,
        dur: main ? Math.max(0.05, num(main.getAttribute("data-spine-dur"), DUR)) : DUR,
        exponent: main ? Math.max(1.5, Math.max(0.05, num(main.getAttribute("data-spine-dur"), DUR)) * RATE) : DUR * RATE,
        axis: geo ? { x0: geo.x0, x1: geo.x1, pad: AXIS_PAD } : null,
        ticks: ticks.map(function (t) { return { i: t.i, f: t.f, x: xOfFrac(t.f) }; }),
        marks: marks.map(function (m) { return { text: m.text, f: m.f, x: m.x, crowded: m.el.classList.contains("is-crowded") }; }),
        color: root ? root.style.getPropertyValue("--spine-color") : null,
        drone: curIndex >= 0 ? droneGoal(curIndex) : null
      };
    }
  };

  early();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { early(); tryAttach(0); });
  } else {
    tryAttach(0);
  }
})();
