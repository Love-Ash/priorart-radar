/*
  알갱이 층 (grains.js, 2026-12-04). classic script. cine.js 앞에 싣는다. cine 장면이 장 안의 canvas[data-grains] 를 같은 시간표로 그린다.

  왜 있나
  - 설탕 덱 연출판 반려(2026-12-04 사용자 "설탕이니 가루처럼 내려오거나 가루에서 연상되는 연출이 있을 줄 알았다"). 사진을 밀고 당기는 것만으로는
    소재가 화면의 재료가 되지 않는다. 수천 개의 알갱이가 쏟아지고, 쌓이고, 쓸려 나가며 내용을 보여 주게 한다.
  - 알갱이 위치는 비트 시간(s.at)의 순수 함수다. 되감기, 건너뛰기, 내보내기, 게이트가 모두 같은 그림을 본다. 난수는 씨앗 해시라 매번 같다.

  쓰는 법
    <canvas class="grains" data-grains='{"n":6000,"seed":3,"origin":{"type":"above"},"keys":[ … ]}'></canvas>
    canvas 는 장 왼쪽 위에 1920x1080 으로 깔린다(덱 CSS 불필요). 사진 층 뒤, 글 앞에 두려면 DOM 순서로 정한다.
    keys: 시간 순서의 구간. 구간 = {"b":비트, "t":[시작초, 끝초], "path":"fall|arc|drift|ease", "spread":0~0.9, "order":"x|-x|y|-y|rand|i|r",
          "parts":[ 부분, … ]}
      부분 = {"n":비율(≤1) 또는 개수, "form":{…}, "c":"fg|fg2|muted|hot|#rrggbb", "a":불투명, "sz":크기 배율, "path":…, "skip":true}
      부분은 알갱이 번호를 앞에서부터 차례로 나눠 갖는다. 같은 번호의 알갱이가 구간마다 다른 형태로 옮겨 가므로 더미에서 더미로 흐름이 생긴다.
      skip 은 그 번호들을 이번 구간에서 건드리지 않는다. 부분 합이 1 보다 작으면 나머지도 건드리지 않는다.
    form:
      text  {"el":"#id"} 그 글 요소의 글자 모양(글꼴이 다 실린 뒤 화면 배치 그대로 표본). 진짜 글은 cine data-c 로 알갱이가 앉은 뒤 켠다.
      heap  {"x":가운데,"y":바닥,"w":폭,"h":높이,"cap":전체 수,"fill":[a,b],"minus":{heap}} 더미. 아래부터 채운다.
            minus 는 그 더미 안쪽을 뺀 껍질(작은 더미는 남고 껍질만 떠나거나, 원래 더미는 그대로 두고 바깥에 쌓일 때). cap·fill 로 큰 더미의 일부 층만 가진다
            (같은 x,y,w,h,cap 이면 같은 더미라 부분 둘이 한 더미의 아래층과 위층을 나눠 가질 수 있다).
      rect  {"x","y","w","h","cap","fill"} 직사각형(기둥, 띠). 아래부터 채운다.
      scatter {"x","y","w","h"} 고르게 흩는다. point {"x","y","r"} 원 안.
      stay  앞 구간 자리 그대로(불투명·색만 바꿀 때). above / below {"range"} 각자 지금 자리의 위·아래 화면 밖.
    origin: 첫 구간 전 자리. above(첫 목표 바로 위, 기본), stream {"x","w"}(한 줄기에서 쏟아짐), point {"x","y","r"}, self(첫 목표에서 투명).
    path: fall(아래로 갈 때 중력 가속, 위로 가면 ease), pour(줄기에서 곧게 떨어져 비탈에 닿고 미끄러짐, origin stream 과 함께),
          arc(포물선으로 넘어감), drift(바람에 날림), ease.
    order: 알갱이가 출발하는 순서(spread 만큼 시차). x 왼쪽부터, y 아래 목표부터, r 가운데부터, rand, i 번호순, -i 번호 역순,
           sx·-sx·sy·-sy 는 목표가 아니라 떠나는 자리 기준(더미 오른쪽부터 쓸려 나가게).
    부분의 "origin" 은 그 부분에서 처음 나타나는 알갱이의 출발 자리(더미 둘에 줄기 둘). heap·rect 의 "rev":true 는 층 순서를 뒤집는다
    (위층에서 떠난 알갱이가 받는 더미의 아래층부터 앉게).
*/
(function () {
  "use strict";
  if (window.DeckGrains) return;
  var W = 1920, H = 1080;

  function hash(a, b) {
    var h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(((b | 0) + 0x632be5ab) | 0, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function io2(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p); }
  function io3(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function out3(p) { return 1 - Math.pow(1 - p, 3); }
  function strKey(o) { return JSON.stringify(o); }

  function readColor(slide, name) {
    if (!name) name = "fg";
    if (name.charAt(0) === "#") return hexRgb(name);
    var map = { fg: "--fg", fg2: "--fg-2", muted: "--muted", hot: "--accent" };
    var v = getComputedStyle(slide).getPropertyValue(map[name] || ("--" + name)).trim();
    if (v.charAt(0) === "#") return hexRgb(v);
    // # 이 아닌 토큰 값(rgb(), color-mix(), oklch() 등)은 1px 캔버스에 칠해 sRGB 픽셀로 읽는다(12/11). 예전엔 # 이 아니면 모두 크림색으로 읽었다
    return pixelRgb(v) || [243, 241, 236];
  }
  var colorProbe = null;
  function pixelRgb(v) {
    if (!v) return null;
    try {
      if (!colorProbe) {
        var cv = document.createElement("canvas");
        cv.width = cv.height = 1;
        colorProbe = cv.getContext("2d", { willReadFrequently: true });
      }
      var x = colorProbe;
      x.fillStyle = "#000"; x.fillStyle = v; var f1 = x.fillStyle;
      x.fillStyle = "#fff"; x.fillStyle = v;
      if (f1 !== x.fillStyle) return null; // 캔버스가 못 읽는 값은 앞 값이 남아 두 번이 갈린다
      x.clearRect(0, 0, 1, 1); x.fillRect(0, 0, 1, 1);
      var d = x.getImageData(0, 0, 1, 1).data;
      return d[3] ? [d[0], d[1], d[2]] : null;
    } catch (e) { return null; }
  }
  function hexRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // ── 형태: n 개의 자리 {x, y, sh(밝기 0~1)} ─────────────────────────────

  function heapTop(f, x) {
    var u = (x - f.x) / (f.w / 2);
    if (Math.abs(u) >= 1) return f.y;
    return f.y - f.h * Math.pow(1 - Math.pow(Math.abs(u), f.pa || 1.5), f.pb || 1.25);
  }
  function shapeHeap(f, cap, R) {
    var pts = [], a = f.pa || 1.5, b = f.pb || 1.25, tries = 0, mi = f.minus;
    while (pts.length < cap && tries < cap * 80) {
      tries++;
      var u = R() * 2 - 1, v = R();
      var top = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), a)), b);
      if (v > top) continue;
      if (mi && f.y - v * f.h > heapTop(mi, f.x + u * f.w / 2) - 3) continue;
      var depth = top > 0 ? v / top : 1;
      pts.push({ x: f.x + u * f.w / 2, y: f.y - v * f.h, sh: 0.46 + 0.54 * Math.pow(depth, 0.9), k: v + R() * 0.035 });
    }
    pts.sort(function (p, q) { return p.k - q.k; });
    return pts;
  }
  function shapeRect(f, cap, R, sorted) {
    var pts = [];
    for (var i = 0; i < cap; i++) {
      var v = R();
      pts.push({ x: f.x + R() * f.w, y: f.y + f.h - v * f.h, sh: 0.55 + 0.45 * R(), k: v + R() * 0.01 });
    }
    if (sorted) pts.sort(function (p, q) { return p.k - q.k; });
    return pts;
  }
  function shapePoint(f, cap, R) {
    var pts = [];
    for (var i = 0; i < cap; i++) {
      var r = Math.sqrt(R()) * (f.r || 40), t = R() * Math.PI * 2;
      pts.push({ x: f.x + Math.cos(t) * r, y: f.y + Math.sin(t) * r, sh: 0.6 + 0.4 * R() });
    }
    return pts;
  }

  // 글 요소의 글자를 화면 배치 그대로 그려 잉크 화소를 모은다(디자인 좌표)
  function sampleText(slide, el) {
    var sr = slide.getBoundingClientRect(), k = sr.width / W || 1;
    var cs = getComputedStyle(el), dx = 0, dy = 0;
    if (cs.transform && cs.transform !== "none") {
      try { var m = new DOMMatrixReadOnly(cs.transform); dx = m.e; dy = m.f; } catch (e) { /* 그대로 */ }
    }
    var cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    var g = cv.getContext("2d");
    g.fillStyle = "#fff";
    var x0 = W, y0 = H, x1 = 0, y1 = 0;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var node, range = document.createRange();
    while ((node = walker.nextNode())) {
      if (node.parentNode.closest && node.parentNode.closest(".mh-defs, .mh-clip, .rl-defs")) continue;   // lift.js 가 만든 글자는 세지 않는다
      var pcs = getComputedStyle(node.parentNode);
      var font = pcs.fontStyle + " " + pcs.fontWeight + " " + pcs.fontSize + " " + pcs.fontFamily;
      g.font = font;
      var met = g.measureText("Hg");
      var fa = met.fontBoundingBoxAscent || parseFloat(pcs.fontSize) * 0.88;
      var fd = met.fontBoundingBoxDescent || parseFloat(pcs.fontSize) * 0.24;
      var txt = node.nodeValue;
      for (var i = 0; i < txt.length; i++) {
        var ch = txt.charAt(i);
        if (/\s/.test(ch)) continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        var r = range.getClientRects()[0];
        if (!r || !r.width) continue;
        var cx = (r.left - sr.left) / k - dx, cy = (r.top - sr.top) / k - dy, ch_h = r.height / k;
        var base = cy + (ch_h - (fa + fd)) / 2 + fa;
        g.fillText(ch, cx, base);
        x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx + r.width / k); y1 = Math.max(y1, cy + ch_h);
      }
    }
    if (x1 <= x0) return [];
    x0 = Math.max(0, Math.floor(x0) - 4); y0 = Math.max(0, Math.floor(y0) - 4);
    x1 = Math.min(W, Math.ceil(x1) + 4); y1 = Math.min(H, Math.ceil(y1) + 4);
    var img = g.getImageData(x0, y0, x1 - x0, y1 - y0).data, w = x1 - x0, out = [];
    for (var yy = 0; yy < y1 - y0; yy++) {
      for (var xx = 0; xx < w; xx++) {
        if (img[(yy * w + xx) * 4 + 3] > 110) out.push({ x: x0 + xx + 0.5, y: y0 + yy + 0.5, sh: 1 });
      }
    }
    return out;
  }

  // 표본에서 n 개를 고른다(모자라면 같은 자리 근처를 다시 쓴다)
  function pick(pool, n, R) {
    var out = [], m = pool.length;
    if (!m) { for (var z = 0; z < n; z++) out.push({ x: -50, y: -50, sh: 0 }); return out; }
    var idx = [];
    for (var i = 0; i < m; i++) idx.push(i);
    for (var j = m - 1; j > 0; j--) { var q = Math.floor(R() * (j + 1)), t = idx[j]; idx[j] = idx[q]; idx[q] = t; }
    for (var a = 0; a < n; a++) {
      var p = pool[idx[a % m]];
      var jit = a < m ? 0 : 1.2;
      out.push({ x: p.x + (R() - 0.5) * jit, y: p.y + (R() - 0.5) * jit, sh: p.sh });
    }
    return out;
  }

  // 큰 형태의 [a, b] 층을 n 개로(같은 형태면 같은 자리를 나눠 갖는다)
  function sliceOf(pts, fill, n, R) {
    var a = Math.floor((fill ? fill[0] : 0) * pts.length), b = Math.ceil((fill ? fill[1] : 1) * pts.length);
    var sl = pts.slice(a, Math.max(a + 1, b)), out = [];
    for (var i = 0; i < n; i++) {
      var p = sl[Math.min(sl.length - 1, Math.floor(i * sl.length / n))];
      var jit = n > sl.length ? 1 : 0;
      out.push({ x: p.x + (R() - 0.5) * jit, y: p.y + (R() - 0.5) * jit, sh: p.sh });
    }
    return out;
  }

  // ── 경로: 앞 자리에서 목표까지, p 는 그 알갱이의 진행 0~1 ────────────────

  function pathAt(kind, x0, y0, x1, y1, p, h1, h2, out) {
    var e;
    if (kind === "pour" && y1 >= y0) {
      // 줄기에서 곧게 떨어져 비탈(안식각 약 20도)에 닿은 뒤 옆으로 미끄러진다
      var yk = Math.max(y0, y1 - Math.abs(x1 - x0) * 0.36), sp = 0.74;
      if (p < sp) { var q = p / sp; out.x = x0 + (h2 - 0.5) * 3 * q; out.y = y0 + (yk - y0) * q * q; }
      else { var w2 = (p - sp) / (1 - sp), e2 = 1 - (1 - w2) * (1 - w2); out.x = x0 + (x1 - x0) * e2; out.y = yk + (y1 - yk) * e2; }
    } else if (kind === "fall" && y1 >= y0) {
      out.x = x0 + (x1 - x0) * out3(p);
      out.y = y0 + (y1 - y0) * p * p;
    } else if (kind === "arc") {
      e = io2(p);
      var dist = Math.abs(x1 - x0) + Math.abs(y1 - y0);
      var lift = Math.min(460, (0.22 + 0.3 * h1) * dist);
      var mx = (x0 + x1) / 2 + (h2 - 0.5) * 60, my = Math.min(y0, y1) - lift;
      var u = 1 - e;
      out.x = u * u * x0 + 2 * u * e * mx + e * e * x1;
      out.y = u * u * y0 + 2 * u * e * my + e * e * y1;
    } else if (kind === "drift") {
      e = Math.pow(p, 1.6);
      out.x = x0 + (x1 - x0) * e;
      out.y = y0 + (y1 - y0) * io2(p) + Math.sin(p * Math.PI * (1 + 2 * h1) + h2 * 6.28) * 34 * h2 * (1 - p) * p * 4;
    } else {
      e = io3(p);
      out.x = x0 + (x1 - x0) * e;
      out.y = y0 + (y1 - y0) * e;
    }
    return out;
  }

  function mount(slide) {
    var list = slide.querySelectorAll("canvas[data-grains]");
    if (!list.length) return null;
    var layers = [].map.call(list, function (cv) { return layer(slide, cv); }).filter(Boolean);
    return {
      update: function (s) { for (var i = 0; i < layers.length; i++) layers[i].update(s); }
    };
  }

  function layer(slide, cv) {
    var spec;
    try { spec = JSON.parse(cv.getAttribute("data-grains")); } catch (e) { console.warn("[grains] data-grains JSON 을 못 읽었다", cv); return null; }
    var N = spec.n || 3000, seed = spec.seed || 1, keys = spec.keys || [];
    var sz0 = spec.size || [1.3, 2.6];
    var st = cv.style;
    st.position = "absolute"; st.left = "0"; st.top = "0"; st.width = W + "px"; st.height = H + "px"; st.pointerEvents = "none";
    cv.setAttribute("aria-hidden", "true");
    var g = null, kpx = 0, ready = false, lastS = null, dirty = true;
    var K = keys.length;
    // 알갱이마다 고정 성질
    var base = new Float32Array(N), alp = new Float32Array(N), h1 = new Float32Array(N), h2 = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      base[i] = sz0[0] + (sz0[1] - sz0[0]) * Math.pow(hash(seed, i * 4 + 1), 1.6);
      alp[i] = 0.62 + 0.38 * hash(seed, i * 4 + 2);
      h1[i] = hash(seed, i * 4 + 3); h2[i] = hash(seed, i * 4 + 4);
    }
    // 구간마다 알갱이의 목표
    var KT = []; // {b, t0, t1, spread, part: Int16Array, tx, ty, sh, r, gg, bb, a, sz, ord, path: []}
    var ox = new Float32Array(N), oy = new Float32Array(N), oa = new Float32Array(N), first = new Int16Array(N), orgOf = [];

    function build() {
      var cache = {};
      var cx = new Float32Array(N), cy = new Float32Array(N), csh = new Float32Array(N), cr = new Uint8Array(N), cg = new Uint8Array(N), cb = new Uint8Array(N);
      var ca = new Float32Array(N), csz = new Float32Array(N), has = new Uint8Array(N);
      for (var j = 0; j < N; j++) { ca[j] = 1; csz[j] = 1; first[j] = -1; }
      var fg = readColor(slide, "fg");
      for (j = 0; j < N; j++) { cr[j] = fg[0]; cg[j] = fg[1]; cb[j] = fg[2]; }
      keys.forEach(function (key, ki) {
        var t = key.t || [0, 1];
        var o = {
          b: key.b || 0, t0: t[0], t1: Math.max(t[0] + 0.01, t[1]), spread: key.spread === undefined ? 0.5 : key.spread,
          part: new Int16Array(N), tx: new Float32Array(N), ty: new Float32Array(N), sh: new Float32Array(N),
          r: new Uint8Array(N), gg: new Uint8Array(N), bb: new Uint8Array(N), a: new Float32Array(N), sz: new Float32Array(N),
          ord: new Float32Array(N), sx: new Float32Array(N), sy: new Float32Array(N), paths: []
        };
        o.part.fill(-1);
        var at = 0, R = rng(seed * 131 + ki * 7919 + 17);
        (key.parts || []).forEach(function (pt, pi) {
          var cnt = pt.n <= 1 ? Math.round(pt.n * N) : Math.round(pt.n);
          cnt = Math.max(0, Math.min(N - at, cnt));
          o.paths[pi] = pt.path || key.path || "ease";
          if (pt.skip || !cnt) { at += cnt; return; }
          var f = pt.form || { type: "stay" }, ty = f.type, pts = null;
          if (ty === "text") {
            var el = slide.querySelector(f.el);
            var ck = "text" + f.el;
            if (!cache[ck]) cache[ck] = el ? sampleText(slide, el) : [];
            pts = pick(cache[ck], cnt, R);
          } else if (ty === "heap" || ty === "rect") {
            var cap = f.cap || cnt, hk = strKey([ty, f.x, f.y, f.w, f.h, cap, f.pa, f.pb, f.seed || 0, f.minus || 0]);
            if (!cache[hk]) cache[hk] = ty === "heap" ? shapeHeap(f, cap, rng(seed * 977 + (f.seed || 0) + Math.round(f.x * 3 + f.y))) : shapeRect(f, cap, rng(seed * 577 + (f.seed || 0) + Math.round(f.x + f.y * 3)), true);
            pts = sliceOf(cache[hk], f.fill || [0, cap === cnt ? 1 : cnt / cap], cnt, R);
            if (f.rev) pts.reverse();
          } else if (ty === "scatter") {
            pts = shapeRect(f, cnt, R, false);
          } else if (ty === "point") {
            pts = shapePoint(f, cnt, R);
          }
          var col = pt.c ? readColor(slide, pt.c) : null;
          for (var q = 0; q < cnt; q++) {
            var id = at + q, x, y, sh;
            if (pts) { x = pts[q].x; y = pts[q].y; sh = pts[q].sh; }
            else if (ty === "above") { x = has[id] ? cx[id] : W / 2; y = -30 - hash(seed + ki, id) * (f.range || 500); sh = csh[id]; }
            else if (ty === "below") { x = has[id] ? cx[id] : W / 2; y = H + 30 + hash(seed + ki, id) * (f.range || 500); sh = csh[id]; }
            else { x = cx[id]; y = cy[id]; sh = csh[id]; }   // stay
            o.sx[id] = has[id] ? cx[id] : x; o.sy[id] = has[id] ? cy[id] : y;
            o.part[id] = pi; o.tx[id] = x; o.ty[id] = y; o.sh[id] = sh;
            if (col) { cr[id] = col[0]; cg[id] = col[1]; cb[id] = col[2]; }
            if (pt.a !== undefined) ca[id] = pt.a;
            if (pt.sz !== undefined) csz[id] = pt.sz;
            o.r[id] = cr[id]; o.gg[id] = cg[id]; o.bb[id] = cb[id]; o.a[id] = ca[id]; o.sz[id] = csz[id];
            if (first[id] < 0) { first[id] = ki; if (pt.origin) orgOf[id] = pt.origin; }
            cx[id] = x; cy[id] = y; csh[id] = sh; has[id] = 1;
          }
          at += cnt;
        });
        // 출발 순서
        var mode = key.order || "rand", lo = Infinity, hi = -Infinity, v = new Float32Array(N);
        for (var z = 0; z < N; z++) {
          if (o.part[z] < 0) continue;
          var val = mode === "x" ? o.tx[z] : mode === "-x" ? -o.tx[z] : mode === "y" ? -o.ty[z] : mode === "-y" ? o.ty[z]
            : mode === "sx" ? o.sx[z] : mode === "-sx" ? -o.sx[z] : mode === "sy" ? -o.sy[z] : mode === "-sy" ? o.sy[z]
            : mode === "i" ? z : mode === "-i" ? -z : mode === "r" ? Math.hypot(o.tx[z] - (key.cx || W / 2), o.ty[z] - (key.cy || H / 2)) : hash(seed + 991 + ki, z);
          v[z] = val; if (val < lo) lo = val; if (val > hi) hi = val;
        }
        var span = hi > lo ? hi - lo : 1, jitter = mode === "rand" ? 0 : (key.jitter === undefined ? 0.12 : key.jitter);
        for (z = 0; z < N; z++) if (o.part[z] >= 0) o.ord[z] = clamp01(((v[z] - lo) / span) * (1 - jitter) + hash(seed + 313 + ki, z) * jitter);
        KT.push(o);
      });
      // 첫 구간 전 자리
      var org0 = spec.origin || { type: "above" }, OR = rng(seed * 31 + 5);
      for (j = 0; j < N; j++) {
        var fk = first[j], org = orgOf[j] || org0;
        oa[j] = org.type === "self" ? 0 : 1;
        if (fk < 0) { ox[j] = -50; oy[j] = -50; oa[j] = 0; continue; }
        var X = KT[fk].tx[j], Y = KT[fk].ty[j], r1 = OR(), r2 = OR();
        if (org.type === "stream") { ox[j] = org.x + (r1 - 0.5) * (org.w || 30); oy[j] = -30 - r2 * (org.range || 700); }
        else if (org.type === "point") { var ang = r1 * 6.283, rr = Math.sqrt(r2) * (org.r || 30); ox[j] = org.x + Math.cos(ang) * rr; oy[j] = org.y + Math.sin(ang) * rr; }
        else if (org.type === "self") { ox[j] = X; oy[j] = Y; }
        else if (org.type === "below") { ox[j] = X + (r1 - 0.5) * 24; oy[j] = H + 30 + r2 * (org.range || 500); }
        else { ox[j] = X + (r1 - 0.5) * (org.jx || 24); oy[j] = -30 - r2 * (org.range || 520); }
      }
      ready = true;
    }

    function size() {
      var sr = slide.getBoundingClientRect();
      var k = Math.max(1, Math.min(2, (sr.width / W || 1) * (window.devicePixelRatio || 1)));
      if (Math.abs(k - kpx) > 0.01 || !g) {
        kpx = k;
        cv.width = Math.round(W * k); cv.height = Math.round(H * k);
        g = cv.getContext("2d");
      }
      g.setTransform(kpx, 0, 0, kpx, 0, 0);
    }

    var P = { x: 0, y: 0 }, Q = { x: 0, y: 0 };
    function draw(s) {
      size();
      g.clearRect(0, 0, W, H);
      if (!ready) return;
      var prog = new Float32Array(K), started = new Uint8Array(K);
      for (var k = 0; k < K; k++) {
        var o = KT[k], at = s.at(o.b);
        started[k] = at > o.t0 || s.beat > o.b ? 1 : 0;
        prog[k] = s.beat > o.b ? 1 : clamp01((at - o.t0) / (o.t1 - o.t0));
      }
      for (var i = 0; i < N; i++) {
        var x = ox[i], y = oy[i], a = oa[i], sh = first[i] >= 0 ? KT[first[i]].sh[i] : 1;
        var fk = first[i], r = fk >= 0 ? KT[fk].r[i] : 243, gg = fk >= 0 ? KT[fk].gg[i] : 241, bb = fk >= 0 ? KT[fk].bb[i] : 236;
        var szm = fk >= 0 ? KT[fk].sz[i] : 1, moving = 0, px = x, py = y;
        if (fk >= 0 && !started[fk]) {
          if (oa[i] <= 0) continue;
        }
        for (k = 0; k < K; k++) {
          o = KT[k];
          var pi = o.part[i];
          if (pi < 0) continue;
          if (!started[k]) break;
          var sp = o.spread, p = clamp01((prog[k] - sp * o.ord[i]) / Math.max(0.05, 1 - sp));
          if (p <= 0) break;
          var path = o.paths[pi];
          if (p < 1) {
            pathAt(path, x, y, o.tx[i], o.ty[i], p, h1[i], h2[i], P);
            pathAt(path, x, y, o.tx[i], o.ty[i], Math.max(0, p - 0.035), h1[i], h2[i], Q);
            var e = io2(p);
            a = a + (o.a[i] - a) * e; sh = sh + (o.sh[i] - sh) * e; szm = szm + (o.sz[i] - szm) * e;
            r = r + (o.r[i] - r) * e; gg = gg + (o.gg[i] - gg) * e; bb = bb + (o.bb[i] - bb) * e;
            x = P.x; y = P.y; px = Q.x; py = Q.y; moving = 1;
            break;
          }
          x = o.tx[i]; y = o.ty[i]; a = o.a[i]; sh = o.sh[i]; szm = o.sz[i]; r = o.r[i]; gg = o.gg[i]; bb = o.bb[i];
          px = x; py = y;
        }
        var al = a * alp[i] * sh;
        if (al < 0.01 || y < -10 || y > H + 10 || x < -10 || x > W + 10) continue;
        var w = base[i] * szm;
        g.fillStyle = "rgba(" + (r | 0) + "," + (gg | 0) + "," + (bb | 0) + "," + al.toFixed(3) + ")";
        g.fillRect(x - w / 2, y - w / 2, w, w);
        if (moving) {
          var dx = x - px, dy = y - py, d = Math.abs(dx) + Math.abs(dy);
          if (d > 3) {
            g.globalAlpha = 0.45;
            g.fillRect(x - dx * 0.5 - w / 2, y - dy * 0.5 - w / 2, w, w);
            g.globalAlpha = 0.22;
            g.fillRect(x - dx - w / 2, y - dy - w / 2, w, w);
            g.globalAlpha = 1;
          }
        } else if (h1[i] > 0.965 && al > 0.5) {
          // 결정 면이 빛을 받는 알갱이
          g.fillStyle = "rgba(255,252,244," + (al * 0.22).toFixed(3) + ")";
          g.fillRect(x - w * 1.5, y - w * 1.5, w * 3, w * 3);
        }
      }
    }

    function start() {
      try { build(); } catch (e) { console.error("[grains] build", e); }
      dirty = true;
      if (lastS) draw(lastS);
    }
    var fonts = document.fonts && document.fonts.ready;
    if (fonts) fonts.then(function () { requestAnimationFrame(start); }); else setTimeout(start, 0);
    window.addEventListener("resize", function () { kpx = 0; if (lastS && ready) draw(lastS); });

    return {
      update: function (s) {
        lastS = s;
        draw(s);
      }
    };
  }

  window.DeckGrains = { version: "1.0.0", mount: mount };
})();
