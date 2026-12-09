/*
  흐름 장면 어댑터 (2026-11-29). classic script, 의존성 없음. scene.js 와 continuous-flow.js 뒤에 부른다(순서가 바뀌어도 기다렸다 붙는다).

  왜 있나
  - 11/11 의 항로·곡면 렌더러(engine/continuous-flow.js)는 new_deck.py --flow 로 마지막 장 한 장에만 들어갔고 색과 지구 위치가 고정이었다.
    11/29 감사에서 최근 덱 6개 중 0개가 썼다. 이 파일은 같은 렌더러를 장면 층(DeckScene)의 장면으로 등록해 아무 장에나 붙게 한다.
  - 시계·되감기·숨은 탭 정지·내보내기 끝 상태는 scene.js 가 맡는다. 여기서는 rAF 를 따로 돌리지 않는다.

  쓰는 법 (자세한 속성 표는 README 붙일 블록과 같다)
    <section class="slide" data-scene="flow-network" data-beats="1.2/3, 1.2/3, 1.4/3"
             data-flow-cx="1270" data-flow-cy="575" data-flow-r="390"
             data-flow-show="0|0,1|all" data-flow-focus="none|1|0" data-flow-lon="65|65|90">
    <section class="slide" data-scene="flow-field" data-beats="3"
             data-flow-x="980" data-flow-y="650" data-flow-scale="1" data-flow-amp="0.4|1|1.5" data-flow-focus="3|3|-1">
  - 비트마다 값을 바꾸는 속성은 "값0|값1|값2" 로 적는다(빈 칸이나 부족한 뒤쪽은 앞 값을 잇는다). 비트 b 의 변화는 s.k(b)(io3, 그 비트 dur 동안)로 섞이니
    앞으로 가면 넘어가고 뒤로 가면 되감긴다.
  - 색은 그 장의 테마 토큰에서 읽는다: --flow-primary(없으면 --accent), --flow-secondary(없으면 --fg-2), --flow-ink(없으면 --bg 와 --fg 중 어두운 쪽),
    --flow-light(없으면 밝은 쪽), --font-sans,
    --flow-label-size(지점 이름, 기본 28px), --flow-code-size(영문 코드, 기본 22px). 토큰이 바뀌면(테마 교체, 인라인 style, data-tone) 다음 그리기부터 따라간다.
  - 움직임 줄이기·내보내기·정지 화면에서는 시계 8초 시점의 끝 상태를 한 번 그린다(11/11 DeckFlow 의 정지 화면과 같은 시점).

  시험용: window.DeckFlowScenes.read(slideEl 또는 id) → { frames, time, palette, state, still, mode }
*/
(function () {
  "use strict";

  var W = 1920;
  var H = 1080;
  var STATIC_T = 8;
  var instances = [];

  // ── 비트별 값 ─────────────────────────────────────────────────────────

  function parseSteps(spec, parse, fallback) {
    var out = [];
    var parts = (spec === null || spec === undefined || spec === "") ? [] : String(spec).split("|");
    var last = fallback;
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].trim();
      if (raw !== "") last = parse(raw);
      out.push(last);
    }
    if (!out.length) out.push(fallback);
    return out;
  }

  function numOr(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }

  // 비트 0 은 그대로(level) 또는 들어오며 0 에서 자란다(grow). 비트 b>=1 의 차이는 s.k(b) 로 더한다
  function blend(vals, s, grow) {
    var v = vals[0] * (grow ? s.k(0) : 1);
    for (var b = 1; b < vals.length; b++) v += (vals[b] - vals[b - 1]) * s.k(b);
    return v;
  }

  // "all", "none", "0,2" → 경로마다 0/1
  function memberList(raw, n) {
    raw = String(raw).trim().toLowerCase();
    var out = [];
    for (var i = 0; i < n; i++) out.push(raw === "all" ? 1 : 0);
    if (raw === "all" || raw === "none" || raw === "") return out;
    raw.split(/[,\s]+/).forEach(function (t) {
      var j = parseInt(t, 10);
      if (j >= 0 && j < n) out[j] = 1;
    });
    return out;
  }

  // ── 색 ──────────────────────────────────────────────────────────────

  var probe = null;
  function rgbaOf(css) {
    if (!css) return null;
    if (!probe) {
      var c = document.createElement("canvas");
      c.width = c.height = 1;
      probe = c.getContext("2d", { willReadFrequently: true });
    }
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "#000";
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    var d = probe.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  }

  function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function mixc(a, b, p) { return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]; }
  function rgba(c, a) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (+a.toFixed(3)) + ")"; }
  function hex(c) { return rgba(c, 1); }
  function unit(c) { return [c[0] / 255, c[1] / 255, c[2] / 255]; }
  function scale3(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  function token(cs, name) { return (cs.getPropertyValue(name) || "").trim(); }

  // 그 장의 계산된 토큰을 읽는다. 원문 문자열을 같이 돌려 바뀌었는지만 싸게 비교한다
  function readTokens(el) {
    var cs = getComputedStyle(el);
    var t = {
      primary: token(cs, "--flow-primary") || token(cs, "--accent") || "#e8c17c",
      secondary: token(cs, "--flow-secondary") || token(cs, "--fg-2") || token(cs, "--fg") || "#79d9d0",
      bg: token(cs, "--bg") || "#0f1626",
      fg: token(cs, "--fg") || "#e9edf3",
      muted: token(cs, "--muted") || "#93a0b4",
      ink: token(cs, "--flow-ink"),
      light: token(cs, "--flow-light"),
      font: token(cs, "--font-sans") || "sans-serif",
      mono: token(cs, "--font-mono") || "monospace",
      // 지점 이름과 영문 코드의 글자 크기(디자인 px). 발표 화면 하한이 이름 28, 보조 코드 22 다
      labelSize: token(cs, "--flow-label-size") || "28px",
      codeSize: token(cs, "--flow-code-size") || "22px"
    };
    t.key = [t.primary, t.secondary, t.bg, t.fg, t.muted, t.ink, t.light, t.font, t.mono, t.labelSize, t.codeSize].join("§");
    return t;
  }

  function colorsOf(t) {
    var bg = rgbaOf(t.bg), fg = rgbaOf(t.fg);
    var darkTok = lum(bg) <= lum(fg) ? bg : fg;
    var lightTok = lum(bg) <= lum(fg) ? fg : bg;
    return {
      primary: rgbaOf(t.primary),
      secondary: rgbaOf(t.secondary),
      muted: rgbaOf(t.muted),
      ink: t.ink ? rgbaOf(t.ink) : darkTok,
      light: t.light ? rgbaOf(t.light) : lightTok,
      bg: bg
    };
  }

  // 지구는 어느 테마에서나 어두운 물체다(바탕이 밝은 장에서도). 대기 띠는 지구 가장자리 바깥 얇은 고리 하나만 둔다(배경 빛 덩어리를 만들지 않는다)
  function networkPalette(t) {
    var c = colorsOf(t);
    var ink = c.ink, sec = c.secondary, light = c.light;
    var deep = mixc(ink, [0, 0, 0], 0.35);
    return {
      primary: hex(c.primary),
      secondary: hex(sec),
      head: hex(mixc(light, sec, 0.15)),
      // 그라디언트 반경 280~515(390 기준)에서 지구 가장자리는 0.468 이다. 가장자리 바로 바깥 14px 안에서만 옅어진다
      halo: [[0, rgba(sec, 0)], [0.462, rgba(sec, 0)], [0.47, rgba(sec, 0.14)], [0.53, rgba(sec, 0)], [1, rgba(sec, 0)]],
      ocean: [[0, hex(mixc(ink, sec, 0.22))], [0.65, hex(mixc(ink, sec, 0.10))], [1, hex(deep)]],
      shade: [[0, rgba(deep, 0)], [0.72, rgba(deep, 0.16)], [1, rgba(deep, 0.8)]],
      sweep: rgba(sec, 0.018),
      sweepClear: rgba(sec, 0),
      grid: rgba(mixc(sec, light, 0.3), 0.17),
      rim: rgba(sec, 0.34),
      pulse: Math.round(c.primary[0]) + "," + Math.round(c.primary[1]) + "," + Math.round(c.primary[2]),
      portRing: hex(mixc(ink, [0, 0, 0], 0.2)),
      leader: rgba(light, 0.46),
      outline: rgba(deep, 0.92),
      label: hex(light),
      code: hex(mixc(c.muted, light, lum(c.bg) > 0.5 ? 0.55 : 0)),
      font: t.font,
      mono: t.mono,
      labelSize: numOr(t.labelSize, 28),
      codeSize: numOr(t.codeSize, 22)
    };
  }

  function fieldPalette(t) {
    var c = colorsOf(t);
    var sec = c.secondary, pri = c.primary, ink = c.ink, light = c.light;
    var keyC = unit(mixc(light, sec, 0.2));
    return {
      lane: hex(mixc(sec, light, 0.35)),
      laneHi: hex(mixc(pri, light, 0.25)),
      guide: rgba(mixc(sec, light, 0.4), 0.13),
      guideHi: rgba(pri, 0.32),
      head: hex(mixc(light, sec, 0.12)),
      headHi: hex(mixc(pri, light, 0.45)),
      floor: [[0, rgba(ink, lum(c.bg) > 0.5 ? 0.08 : 0.22)], [1, rgba(ink, 0)]],
      base: scale3(unit(mixc(ink, sec, 0.08)), 0.35),
      key: scale3(keyC, 0.92),
      strip: scale3(keyC, 0.62),
      fill: scale3(unit(sec), 0.55),
      fres: scale3(unit(sec), 0.45),
      tint: unit(mixc(sec, light, 0.5)).map(function (x) { return 0.55 + x * 0.5; })
    };
  }

  // ── 기본 자료(11/11 예시 항로, 합성 개념도) ─────────────────────────

  var DEFAULT_NETWORK = {
    ports: [
      { name: "서유럽", code: "EUROPE", coordinate: [4, 52], label: [-50, -34] },
      { name: "수에즈", code: "SUEZ", coordinate: [32.5, 30], label: [-88, 36] },
      { name: "싱가포르", code: "SINGAPORE", coordinate: [103, 1.2], label: [35, 45] },
      { name: "부산", code: "BUSAN", coordinate: [129, 35], label: [25, -34] }
    ],
    routes: [
      { from: 0, to: 3, height: 0.29, period: 12, count: 7, primary: true },
      { from: 0, to: 1, height: 0.10, period: 8, count: 4 },
      { from: 1, to: 2, height: 0.18, period: 12, count: 6 },
      { from: 2, to: 3, height: 0.14, period: 8, count: 4 }
    ]
  };

  function readData(el) {
    var ref = el.getAttribute("data-flow-data");
    if (!ref) return DEFAULT_NETWORK;
    var node = null;
    try { node = el.querySelector(ref) || document.querySelector(ref); } catch (err) { node = null; }
    if (!node) { console.warn("[flow-scenes] data-flow-data 를 찾지 못했다:", ref); return DEFAULT_NETWORK; }
    try {
      var d = JSON.parse(node.textContent);
      if (d && d.ports && d.routes) return d;
    } catch (err) { console.warn("[flow-scenes] data-flow-data JSON 오류:", err.message); }
    return DEFAULT_NETWORK;
  }

  // ── 장면 공통 ───────────────────────────────────────────────────────

  // 토큰이 바뀌는 길: 테마 파일 교체(head), html·body·main·slide 의 class·style·data-*. 바뀌면 다음 그리기에서 다시 읽고,
  // 정지 화면이면 바로 다시 그린다. 살아 있는 장은 30프레임마다 원문 문자열만 한 번 더 비교한다(시트 안 값만 바꾼 경우)
  function watchTokens(el, onChange) {
    if (!window.MutationObserver) return function () {};
    var mo = new MutationObserver(onChange);
    var opts = { attributes: true, attributeFilter: ["class", "style", "data-tone", "data-theme"] };
    [document.documentElement, document.body, el.closest("main"), el].forEach(function (n) { if (n) mo.observe(n, opts); });
    if (document.head) mo.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "media", "disabled"] });
    return function () { mo.disconnect(); };
  }

  function makeScene(kind) {
    return {
      setup: function (ctx) {
        var el = ctx.el;
        var g = ctx.canvas();
        var speed = numOr(el.getAttribute("data-flow-speed"), 1);
        var density = numOr(el.getAttribute("data-flow-density"), 1);
        var tokens = readTokens(el);
        var state = {};
        var geo, view, renderer, cfg;
        var palOf = kind === "network" ? networkPalette : fieldPalette;
        var palette = palOf(tokens);
        var opts = { palette: palette, state: state };
        if (kind === "network") {
          var data = readData(el);
          geo = { cx: numOr(el.getAttribute("data-flow-cx"), 1270), cy: numOr(el.getAttribute("data-flow-cy"), 575), r: numOr(el.getAttribute("data-flow-r"), 390) };
          view = { lon: 65, tilt: 18 };
          var n = data.routes.length;
          cfg = {
            lon: parseSteps(el.getAttribute("data-flow-lon"), parseFloat, 65),
            tilt: parseSteps(el.getAttribute("data-flow-tilt"), parseFloat, 18),
            show: parseSteps(el.getAttribute("data-flow-show"), function (r) { return memberList(r, n); }, memberList("all", n)),
            focus: parseSteps(el.getAttribute("data-flow-focus"), function (r) { return memberList(r, n); }, memberList("none", n)),
            lit: parseSteps(el.getAttribute("data-flow-intensity"), parseFloat, 1),
            n: n
          };
          state.density = density;
          state.intensity = [];
          state.reveal = [];
          state.focus = [];
          opts.ports = data.ports;
          opts.routes = data.routes;
          opts.geo = geo;
          opts.view = view;
          // 지도 그림은 globe-land.svg 처럼 경도 65·기울기 18 로 구운 것만 맞는다. 시점을 돌리는 장(data-flow-lon 이 여러 값)은 격자로 그린다
          opts.land = el.getAttribute("data-flow-land") || null;
          opts.texture = el.getAttribute("data-flow-texture") || null;
          // 지점 이름은 노선과 다른 이름을 피하는 자리에 둔다(옛 create 는 지정 위치 그대로)
          opts.labels = "auto";
          renderer = DeckFlow.renderers.network(g, opts);
        } else {
          geo = { x: numOr(el.getAttribute("data-flow-x"), 980), y: numOr(el.getAttribute("data-flow-y"), 650), scale: numOr(el.getAttribute("data-flow-scale"), 1) };
          cfg = {
            amp: parseSteps(el.getAttribute("data-flow-amp"), parseFloat, 1),
            focus: parseSteps(el.getAttribute("data-flow-focus"), function (r) { return parseInt(r, 10); }, 3),
            reveal: parseSteps(el.getAttribute("data-flow-show"), parseFloat, 1)
          };
          state.density = density;
          state.lanes = numOr(el.getAttribute("data-flow-lanes"), 7);
          opts.geo = geo;
          renderer = DeckFlow.renderers.field(g, opts);
        }
        var inst = {
          el: el, kind: kind, frames: 0, time: 0, still: false, ready: false, mode: "",
          tokens: tokens, palette: renderer.palette, state: state, view: view, last: null, dirty: false, tick: 0
        };
        // 렌더러의 색 객체를 그 자리에서 고친다(렌더러가 같은 객체를 매 프레임 읽는다)
        function refreshPalette(force) {
          var t = readTokens(el);
          if (!force && t.key === inst.tokens.key) return false;
          inst.tokens = t;
          var p = palOf(t);
          Object.keys(p).forEach(function (k) { renderer.palette[k] = p[k]; });
          return true;
        }
        function applyBeats(s) {
          if (kind === "network") {
            view.lon = blend(cfg.lon, s, false);
            view.tilt = blend(cfg.tilt, s, false);
            var lit = blend(cfg.lit, s, false);
            for (var r = 0; r < cfg.n; r++) {
              var sv = [], fv = [];
              for (var b = 0; b < cfg.show.length; b++) sv.push(cfg.show[b][r]);
              for (var c = 0; c < cfg.focus.length; c++) fv.push(cfg.focus[c][r]);
              state.reveal[r] = Math.max(0, Math.min(1, blend(sv, s, true)));
              state.focus[r] = Math.max(0, Math.min(1, blend(fv, s, false)));
              state.intensity[r] = lit;
            }
          } else {
            state.amp = blend(cfg.amp, s, false);
            state.reveal = Math.max(0, Math.min(1, blend(cfg.reveal, s, true)));
            // 강조 갈래는 그 비트가 반을 넘으면 바뀐다(갈래 번호는 섞을 수 없다)
            var f = cfg.focus[0];
            for (var q = 1; q < cfg.focus.length; q++) if (s.k(q) >= 0.5) f = cfg.focus[q];
            state.focus = f;
          }
        }
        function draw(s) {
          inst.last = s;
          if (!inst.ready) return;
          var fixed = s.still || s.reduced;
          if (inst.dirty || (!fixed && ++inst.tick % 30 === 0)) { refreshPalette(inst.dirty); inst.dirty = false; }
          applyBeats(s);
          inst.still = fixed;
          inst.time = fixed ? STATIC_T : STATIC_T + s.t * speed;
          g.clearRect(0, 0, W, H);
          var out = renderer.render(inst.time) || {};
          inst.mode = out.materialMode || out.imagery || "";
          inst.labels = out.labels || null;
          inst.frames++;
        }
        var unwatch = watchTokens(el, function () {
          inst.dirty = true;
          // 정지 화면·움직임 줄이기는 시계가 안 도니 여기서 다시 그린다
          if (inst.last && (inst.last.still || inst.last.reduced)) draw(inst.last);
        });
        renderer.ready.then(function () {
          inst.ready = true;
          if (inst.last) draw(inst.last);
        }, function (err) { console.warn("[flow-scenes] 그림을 준비하지 못했다:", err && err.message); });
        instances.push(inst);
        return {
          update: draw,
          dispose: function () {
            unwatch();
            if (renderer.dispose) renderer.dispose();
            var i = instances.indexOf(inst);
            if (i >= 0) instances.splice(i, 1);
          }
        };
      }
    };
  }

  function read(target) {
    var el = typeof target === "string" ? document.querySelector('.slide[data-id="' + target + '"]') : target;
    for (var i = 0; i < instances.length; i++) {
      var it = instances[i];
      if (it.el === el) {
        return {
          kind: it.kind, frames: it.frames, time: it.time, still: it.still, ready: it.ready, mode: it.mode,
          palette: JSON.parse(JSON.stringify(it.palette)), state: JSON.parse(JSON.stringify(it.state)),
          view: it.view ? { lon: it.view.lon, tilt: it.view.tilt } : null,
          labels: it.labels ? JSON.parse(JSON.stringify(it.labels)) : null
        };
      }
    }
    return null;
  }

  var done = false;
  function register() {
    if (done) return true;
    if (!window.DeckScene || !window.DeckFlow || !window.DeckFlow.renderers) return false;
    done = true;
    window.DeckScene.define("flow-network", makeScene("network"));
    window.DeckScene.define("flow-field", makeScene("field"));
    return true;
  }

  window.DeckFlowScenes = { version: "1.0.0", read: read, count: function () { return instances.length; } };

  if (!register()) {
    var tries = 0;
    var retry = function () { if (!register() && ++tries < 600) setTimeout(retry, tries < 20 ? 0 : 16); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", retry);
    else retry();
  }
})();
