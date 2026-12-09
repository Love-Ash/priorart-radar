/*
  자리 원형 (vis-map v1, 2026-11-30 PK2-MAP). classic script, 의존성 없음. vis.js 뒤에 부르고 vis-map.css 와 짝이다.
  vis.js 의 DeckVis.define 과 얼린 도구 묶음 DeckVis.kit 만 쓴다(vis.js 안을 고치지 않는다).

  quadrant: 두 기준 위의 점(2x2 포지셔닝 맵, 3x3 위험 칸)
  - <figure class="vis" data-vis="quadrant" data-w="1100" data-h="720"><script type="application/json">{
        "x": {"label": "세션 길이", "low": "짧다", "high": "길다", "mid"?: "중간", "min"?: 0, "max"?: 1},
        "y": {"label": "과금 깊이", "low": "얕다", "high": "깊다"},
        "quads"?: ["왼쪽 위", "오른쪽 위", "왼쪽 아래", "오른쪽 아래"],   (grid 2 만. 읽는 순서)
        "grid"?: 2 | 3,                                              (기본 2)
        "points": [{"id", "label", "x", "y", "us"?: true, "to"?: {"x", "y"}}],
        "basis": "점 위치의 근거 한 줄(기준일, 점수 출처)", "note"?: "덧붙일 말"}</script></figure>
  - grid 2: x, y 는 0~1(축에 min·max 를 주면 그 범위의 값). 범위 밖이면 console.warn 하고 끝에 붙인다.
    두 축(왼쪽·아래, 높은 쪽 끝에 화살촉), 가운데 가름선 둘, 사분면 이름(점과 겹치지 않는 그 사분면 모서리).
  - grid 3: x, y 는 정수 1~3(1 = low, 3 = high). 칸 3x3, 축 낱말 low·mid·high 를 칸 가운데에. 정수가 아니거나 밖이면 경고 후 반올림·끝.
    같은 칸에 든 점(옮기기 전·뒤 자리 모두)은 칸 안에 세로로 줄을 선다.
  - 비트: 축(+칸) → 사분면 이름(quads 가 있을 때) → 경쟁 점이 하나씩 → 우리 점과 고리(us 가 있을 때) → 옮김(to 가 있을 때).
    없는 단계는 건너뛰고 그림의 첫 비트(data-b, 기본 0)부터 차례로 센다. 장의 비트 수를 넘는 단계는 마지막 비트로 모인다.
  - 경쟁 점은 --muted, 우리 점(us)은 --accent 와 고리. 이름은 점 옆에, 글 폭 어림(kit.textW)으로 다른 이름·점·사분면 이름과 겹치지 않는 자리를 고른다.
  - to: 옮김 비트에 점이 to 자리로 간다. 원래 자리에는 옅은 점선 고리가 남고 화살표가 잇는다.
    자리 이동은 바깥 g 의 transform 속성(원래 자리, kit.placed)과 안쪽 효과 g(data-fx="vis-move", CSS translate × --k)로 나눈다.
    scene.css 의 .is-full 규칙과 인쇄 규칙(transform: none)이 자리를 0,0 이나 원래 자리로 되돌리지 않게, 인쇄는 vis-map.css 가 끝 자리로 둔다.
  - basis 가 비면 console.warn 하고 그림 아래 줄에 '점 위치 근거 없음'. 있으면 그 글을 그림 아래 한 줄(figcaption.vis-note.vmap-basis)에.
  - 점이 여덟을 넘으면 console.warn(그림은 그린다).
  - 닻: 점마다 '점@id'(끝 자리, svg 좌표. DeckVis.anchor 로 읽는다).

  dots: 윤곽 위 장소별 원(점 지도)
  - <figure class="vis" data-vis="dots" data-w="1100" data-h="760" data-disclose="개략 위치"><script type="application/json">{
        "outline"?: "SVG path d(그림 좌표 px)", "unit": "명/일",
        "places": [{"id", "label", "x", "y", "v"}], "labels"?: "top5" | "all", "total"?: true, "geo"?: "exact",
        "rmax"?: 48, "key"?: {"x", "y"}, "note"?: "…"}</script></figure>
  - 좌표는 작가가 준 그림 좌표(디자인 px) 그대로다. 투영 계산은 하지 않는다.
  - 원 면적 = 값(반지름은 제곱근, kit.radius), 가장 큰 값의 반지름이 rmax(기본 48px).
  - 이름: 'top5'(기본)면 값 큰 다섯만 원 옆에, 나머지는 범례 칸의 '그 밖' 목록에. 'all' 이면 모두 원 옆에.
  - 범례 칸(크기 범례 원 둘과 단위, total 이면 엔진이 센 '5곳, 합계 2,100명/일', 그 밖 목록)은 원과 겹치지 않고
    윤곽선을 가로지르지 않는 자리(모서리에 가까울수록 낫다)에 먼저 놓고, 이름은 그 뒤에 원·범례와 겹치지 않는 자리를 고른다.
    칸 모양은 stack(크기 원 아래 글)과 row(크기 원 오른쪽 글) 중 자리가 나은 쪽. key:{x, y, shape?:'stack'|'row'} 를 주면 그 자리(칸의 왼쪽 위).
  - 그림에 data-baseline="free" 를 단다(작가가 적었으면 그대로). 지도 안 글의 자리는 좌표가 정하므로 왼쪽 기준선 검사(runtime R5) 대상이 아니다.
  - 고지: geo 가 'exact' 가 아니고 그림에 data-disclose 가 없으면 그림에 data-disclose="개략 위치"(data-disclose-by="vis-map")를 단다.
    certainty.js 가 실렸으면 그것이 그린다(DOMContentLoaded). 안 실렸으면 이 파일이 같은 자리에 span.vmap-disclose 를 넣는다.
    자리(data-disclose-pos)는 원·이름·범례와 겹치지 않는 모서리를 엔진이 고른다(작가가 적은 자리는 그대로).
  - 장소가 서른을 넘으면(31곳부터) console.warn(묶어서 보이라는 뜻, 그림은 그린다). 값이 음수·수가 아니면 경고 후 0.
  - 비트: 윤곽·고지 → 원이 값 큰 순서로(크기 범례 함께) → 이름, 합계, 그 밖 목록.
  - 그림에 data-count(곳 수), data-total(값 합)을 단다(엔진이 센 값. scene_check 의 주장 숫자 대조가 읽는다).
  - 닻: 장소마다 '장소@id'(원 가운데).

  공통
  - data-focus="2:id1,id2" 를 읽는다(vis.js 와 같은 문법. id 는 점·장소 id). 낮춘 겹은 kit.wrapDim(면 .22, 글 .8 토큰).
  - 내보내기·정지·움직임 줄이기는 scene.js 가 끝 상태를 그리고, 인쇄(청중 PDF)는 축, 사분면 이름, 모든 점 이름(끝 자리), 근거 줄,
    윤곽선, 모든 원, 이름과 목록, 합계, 고지가 보인다.
  - 공개: window.DeckVisMap = { version, layout(fig) → 마지막으로 그린 자리 기록(시험·검수용) }
*/
(function () {
  "use strict";
  var NAMES = ["quadrant", "dots"];
  if (!window.DeckVis || !window.DeckVis.kit) {
    NAMES.forEach(function (n) { (window.DeckVisMisordered = window.DeckVisMisordered || []).push(n); });
    console.error("[vis] 원형 " + NAMES.join(", ") + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
    return;
  }
  var K = window.DeckVis.kit;
  var R = K.REVEAL;

  // ── 값(1920x1080 내보내기로 확인, built.json defaults_verified) ──
  var Q_MAX_POINTS = 8;      // quadrant 점 수 경고 문턱(아홉부터)
  var Q_DOT = 14;            // 경쟁 점 반지름
  var Q_DOT_US = 16;         // 우리 점 반지름
  var Q_RING = 30;           // 우리 점 고리 반지름
  var Q_INSET = 28;          // grid 2 에서 0·1 점이 축 선에 붙지 않게 안쪽으로 둔 거리
  var LABEL = 30;            // 점·장소 이름 글 크기
  var WORD = 28;             // 축 낱말·보조 글 크기
  var D_RMAX = 48;           // dots 최대 반지름
  var D_LABEL_MAX = 5;       // top5 이름 수
  var D_MAX_PLACES = 30;     // 이보다 많으면 경고(31곳부터)

  var layouts = typeof WeakMap === "function" ? new WeakMap() : null;

  function warn(fig, msg) { console.warn("[vis-map] " + msg, fig); }

  // ── 글 자리: 어림 사각형이 겹치지 않는 첫 후보 ──

  function boxOf(anchor, x, y, w, size) {
    var x0 = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
    return [x0, y - size * 0.8, x0 + w, y + size * 0.24];
  }
  function hit(a, b, pad) {
    pad = pad || 0;
    return a[0] < b[2] + pad && a[2] + pad > b[0] && a[1] < b[3] + pad && a[3] + pad > b[1];
  }
  function inside(b, W, H) { return b[0] >= -2 && b[1] >= -2 && b[2] <= W + 2 && b[3] <= H + 2; }
  function circleBox(cx, cy, r) { return [cx - r, cy - r, cx + r, cy + r]; }

  // ── 옮김 화살표 길 ──
  // 처음 자리 A 에서 끝 자리 Bc 로. 곧은 선부터 보고, 막히면 줄(chord)의 양옆으로 점점 더 휜 2차 곡선을 본다.
  // hard: 다른 점(처음·끝 자리)과 사분면 이름. 지나가면 안 된다. soft: 이름이 설 기본 자리와 먼저 그은 화살표. 되도록 피한다.
  // 이름은 화살표를 정한 뒤 화살표를 장애물로 보고 자리를 고르므로, soft 를 지나가도 이름이 비킨다.
  var ARROW_BENDS = [0, 0.18, -0.18, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6];
  var ARROW_STEP = 6;   // 곡선 표본 간격(px)
  var ARROW_PAD = 4;    // 표본 점과 장애물 사이 여유

  function quadPt(p0, c, p1, t) {
    var u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
  }
  function arrowSamples(p0, c, p1) {
    var L = Math.hypot(c[0] - p0[0], c[1] - p0[1]) + Math.hypot(p1[0] - c[0], p1[1] - c[1]);
    var n = Math.max(4, Math.ceil(L / ARROW_STEP));
    var out = [];
    for (var i = 0; i <= n; i++) out.push(quadPt(p0, c, p1, i / n));
    return out;
  }
  // 표본이 지나간 장애물 수(같은 장애물은 한 번)
  function arrowHits(samples, boxes) {
    var n = 0;
    boxes.forEach(function (b) {
      for (var i = 0; i < samples.length; i++) {
        var s = samples[i];
        if (s[0] > b[0] - ARROW_PAD && s[0] < b[2] + ARROW_PAD && s[1] > b[1] - ARROW_PAD && s[1] < b[3] + ARROW_PAD) { n++; return; }
      }
    });
    return n;
  }
  function routeArrow(A, Bc, off0, off1, hard, soft, plot) {
    var dx = Bc[0] - A[0], dy = Bc[1] - A[1], L = Math.hypot(dx, dy) || 1;
    var nx = -dy / L, ny = dx / L;
    var best = null;
    ARROW_BENDS.forEach(function (k, idx) {
      var c = [(A[0] + Bc[0]) / 2 + nx * k * L, (A[1] + Bc[1]) / 2 + ny * k * L];
      var a0 = Math.hypot(c[0] - A[0], c[1] - A[1]) || 1, a1 = Math.hypot(c[0] - Bc[0], c[1] - Bc[1]) || 1;
      var p0 = [A[0] + (c[0] - A[0]) / a0 * off0, A[1] + (c[1] - A[1]) / a0 * off0];
      var p1 = [Bc[0] + (c[0] - Bc[0]) / a1 * off1, Bc[1] + (c[1] - Bc[1]) / a1 * off1];
      var smp = arrowSamples(p0, c, p1);
      var outside = smp.filter(function (s) { return s[0] < plot[0] + 2 || s[0] > plot[2] - 2 || s[1] < plot[1] + 2 || s[1] > plot[3] - 2; }).length ? 1 : 0;
      var h = arrowHits(smp, hard) + outside, sf = arrowHits(smp, soft);
      var score = h * 1000 + sf * 10 + idx;
      if (!best || score < best.score) {
        best = { score: score, bend: k, p0: p0, c: c, p1: p1, samples: smp, hard: h, soft: sf,
          d: "M" + K.r1(p0[0]) + "," + K.r1(p0[1]) + (k === 0 ? "L" : "Q" + K.r1(c[0]) + "," + K.r1(c[1]) + " ") + K.r1(p1[0]) + "," + K.r1(p1[1]) };
      }
    });
    return best;
  }

  // centers: 같은 이름이 서야 하는 자리 목록(옮기는 점은 처음·끝 자리 둘). 오프셋은 모든 자리에서 비어 있어야 한다.
  // fromSkipsArrows: 옮기는 점의 처음 자리(centers[0])에서는 옮김 화살표(.arrow 가 붙은 장애물)를 보지 않는다.
  // 화살표는 옮김 비트에 나오고 그때 이름은 이미 끝 자리로 가 있다
  function placeLabel(text, size, centers, r, obstacles, W, H, prefer, fromSkipsArrows) {
    var w = K.textW(text, size);
    var g = 10;
    var base = [
      { a: "start", dx: r + g, dy: size * 0.32 },
      { a: "end", dx: -(r + g), dy: size * 0.32 },
      { a: "middle", dx: 0, dy: -(r + g) },
      { a: "middle", dx: 0, dy: r + g + size * 0.78 }
    ];
    if (prefer === "below") base = [base[3], base[0], base[1], base[2]];
    var cands = base.slice();
    for (var k = 1; k <= 6; k++) {
      [1, -1].forEach(function (s) {
        cands.push({ a: "start", dx: r + g, dy: size * 0.32 + s * k * (size * 0.55) });
        cands.push({ a: "end", dx: -(r + g), dy: size * 0.32 + s * k * (size * 0.55) });
      });
    }
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      var ok = true;
      var boxes = [];
      for (var j = 0; j < centers.length && ok; j++) {
        var b = boxOf(c.a, centers[j][0] + c.dx, centers[j][1] + c.dy, w, size);
        if (!inside(b, W, H)) ok = false;
        for (var o = 0; o < obstacles.length && ok; o++) {
          if (j === 0 && fromSkipsArrows && obstacles[o].arrow) continue;
          if (hit(b, obstacles[o], 6)) ok = false;
        }
        boxes.push(b);
      }
      if (ok) return { anchor: c.a, dx: c.dx, dy: c.dy, w: w, boxes: boxes, clash: false };
    }
    var f = cands[0];
    return { anchor: f.a, dx: f.dx, dy: f.dy, w: w, clash: true,
      boxes: centers.map(function (p) { return boxOf(f.a, p[0] + f.dx, p[1] + f.dy, w, size); }) };
  }

  function stageBeats(c, names) {
    var out = {};
    var b = c.b0;
    names.forEach(function (nm) { out[nm] = Math.min(b, c.n - 1); b += 1; });
    return out;
  }

  function stagger(c, b, count) {
    if (count <= 1) return 0;
    return Math.max(0.04, Math.min(0.3, (c.dur(b) - R) / (count - 1)));
  }

  // 그림 아래 한 줄(근거·덧말). vis.css 의 .vis-note 자리를 쓴다
  function caption(c, text, cls) {
    var cap = document.createElement("figcaption");
    cap.className = "vis-note " + cls;
    cap.textContent = text;
    c.fig.appendChild(cap);
    K.fx(cap, "fade", c.b0, 0, R);
    return cap;
  }

  // ── quadrant ─────────────────────────────────────────────────────────

  function axisSpec(a, fig, name) {
    a = a || {};
    if (!a.label) warn(fig, "quadrant: " + name + ".label 이 없다(축 제목 없이 그린다)");
    return { label: a.label || "", low: a.low || "낮음", high: a.high || "높음", mid: a.mid || "중간",
      min: K.num(a.min, 0), max: K.num(a.max, 1) };
  }

  // grid 2 값을 0~1 로. 범위 밖이면 경고하고 끝에 붙인다
  function norm2(v, ax, fig, pid, key) {
    var n = K.num(v, NaN);
    if (!isFinite(n)) { warn(fig, "quadrant: 점 " + pid + " 의 " + key + " 가 수가 아니다(" + v + "). 가운데에 둔다"); return 0.5; }
    var lo = ax.min, hi = ax.max;
    if (!(hi > lo)) { lo = 0; hi = 1; }
    if (n < lo || n > hi) {
      warn(fig, "quadrant: 점 " + pid + " 의 " + key + " " + n + " 가 범위(" + lo + "~" + hi + ") 밖이라 끝에 붙인다");
      n = Math.max(lo, Math.min(hi, n));
    }
    return (n - lo) / (hi - lo);
  }

  // grid 3 값을 1~3 정수로
  function cell3(v, fig, pid, key) {
    var n = K.num(v, NaN);
    if (!isFinite(n)) { warn(fig, "quadrant: 점 " + pid + " 의 " + key + " 가 수가 아니다(" + v + "). 2 로 둔다"); return 2; }
    var m = Math.round(n);
    if (m !== n) warn(fig, "quadrant: grid 3 의 " + key + " 는 정수 1~3 이다(점 " + pid + ": " + n + "). " + m + " 로 반올림한다");
    if (m < 1 || m > 3) {
      warn(fig, "quadrant: 점 " + pid + " 의 " + key + " " + m + " 가 칸(1~3) 밖이라 끝 칸에 붙인다");
      m = Math.max(1, Math.min(3, m));
    }
    return m;
  }

  window.DeckVis.define("quadrant", function (c, svg) {
    var d = c.data, fig = c.fig, W = c.W, H = c.H;
    var grid = d.grid === 3 || d.grid === "3" ? 3 : 2;
    if (d.grid !== undefined && grid === 2 && String(d.grid) !== "2") warn(fig, "quadrant: grid 는 2 나 3 이다(" + d.grid + "). 2 로 그린다");
    var X = axisSpec(d.x, fig, "x"), Y = axisSpec(d.y, fig, "y");
    var pts = (d.points || []).map(function (p, i) { return Object.assign({ id: p.id || "p" + (i + 1) }, p); });
    if (pts.length > Q_MAX_POINTS) warn(fig, "quadrant: 점이 " + pts.length + "개다. " + Q_MAX_POINTS + "개를 넘으면 이름이 겹치고 자리가 안 읽힌다(나누거나 묶는다)");
    var quads = grid === 2 && Array.isArray(d.quads) ? d.quads.slice(0, 4) : null;
    if (grid === 3 && d.quads) warn(fig, "quadrant: grid 3 은 quads 를 쓰지 않는다(칸 낱말이 축에 있다)");
    if (quads && quads.length !== 4) { warn(fig, "quadrant: quads 는 이름 넷이다(왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래)"); }
    var us = pts.filter(function (p) { return p.us; });
    var moves = pts.filter(function (p) { return p.to; });
    var st = ["axes"];
    if (quads) st.push("quads");
    st.push("points");
    if (us.length && us.length < pts.length) st.push("us");
    if (moves.length) st.push("move");
    var B = stageBeats(c, st);
    if (!B.us) B.us = B.points;

    // 판: 왼쪽 축 낱말 열, 위 y 제목 줄, 아래 x 낱말·제목 두 줄
    var yWords = grid === 3 ? [Y.low, Y.mid, Y.high] : [Y.low, Y.high];
    var yw = Math.max.apply(null, yWords.map(function (t) { return K.textW(t, WORD); }));
    var px0 = Math.ceil(yw + 22), px1 = W - 16, py0 = 64, py1 = H - 104; // 가장 긴 y 낱말이 그림 왼쪽 끝(기준선)에서 시작한다
    var pw = px1 - px0, ph = py1 - py0;
    var obstacles = [];
    var info = { grid: grid, plot: [px0, py0, px1, py1], beats: B, points: {}, quads: [], words: [] };

    var gAx = K.mk("g", { "class": "vmap-frame" }, svg);
    K.fx(gAx, "fade", B.axes, 0, R);
    var words = K.mk("g", { "class": "vmap-words" }, gAx);
    if (grid === 2) {
      K.mk("path", { "class": "vmap-divider", d: "M" + K.r1(px0 + pw / 2) + "," + py0 + "V" + py1 + "M" + px0 + "," + K.r1(py0 + ph / 2) + "H" + px1 }, gAx);
      K.mk("path", { "class": "vmap-axis", d: "M" + px0 + "," + py0 + "V" + py1 + "H" + px1 }, gAx);
      K.arrowHead(gAx, [px0, py0], [px0, py0 + 20], 16).setAttribute("class", "v-head vmap-head");
      K.arrowHead(gAx, [px1, py1], [px1 - 20, py1], 16).setAttribute("class", "v-head vmap-head");
      var wl = [
        [px0 - 22, py0 + 10, Y.high, "end"], [px0 - 22, py1, Y.low, "end"],
        [px0, py1 + 40, X.low, "start"], [px1, py1 + 40, X.high, "end"]
      ];
      wl.forEach(function (w) { K.label(words, w[0], w[1], w[2], "vmap-word", w[3]); obstacles.push(boxOf(w[3], w[0], w[1], K.textW(w[2], WORD), WORD)); });
    } else {
      var cw = pw / 3, ch = ph / 3, dd = "";
      for (var i = 0; i <= 3; i++) {
        dd += "M" + K.r1(px0 + i * cw) + "," + py0 + "V" + py1;
        dd += "M" + px0 + "," + K.r1(py0 + i * ch) + "H" + px1;
      }
      K.mk("path", { "class": "vmap-cell", d: dd }, gAx);
      [X.low, X.mid, X.high].forEach(function (t, k) { K.label(words, px0 + cw * (k + 0.5), py1 + 40, t, "vmap-word", "middle"); });
      [Y.low, Y.mid, Y.high].forEach(function (t, k) { K.label(words, px0 - 16, py1 - ch * (k + 0.5) + 10, t, "vmap-word", "end"); });
    }
    K.label(gAx, px0, py0 - 26, Y.label, "vmap-title", "start");
    K.label(gAx, px0 + pw / 2, py1 + 86, X.label, "vmap-title", "middle");
    info.words = words.textContent;

    // 점 자리
    function pos2(p, src) {
      var nx = norm2(src.x, X, fig, p.id, "x"), ny = norm2(src.y, Y, fig, p.id, "y");
      return [px0 + Q_INSET + nx * (pw - 2 * Q_INSET), py1 - Q_INSET - ny * (ph - 2 * Q_INSET)];
    }
    var spots = {}; // id → {from:[x,y], to:[x,y]|null}
    if (grid === 2) {
      pts.forEach(function (p) { spots[p.id] = { from: pos2(p, p), to: p.to ? pos2(p, p.to) : null }; });
    } else {
      var cw3 = pw / 3, ch3 = ph / 3;
      var cells = {}; // "cx,cy" → [{id, which}]
      var cellOf = {};
      pts.forEach(function (p) {
        var f = [cell3(p.x, fig, p.id, "x"), cell3(p.y, fig, p.id, "y")];
        var t = p.to ? [cell3(p.to.x, fig, p.id, "to.x"), cell3(p.to.y, fig, p.id, "to.y")] : null;
        cellOf[p.id] = { from: f, to: t };
        [["from", f], ["to", t]].forEach(function (e) {
          if (!e[1]) return;
          var key = e[1].join(",");
          (cells[key] = cells[key] || []).push({ id: p.id, which: e[0], i: Object.keys(cellOf).length });
        });
      });
      // 같은 칸의 줄 순서: 옮기는 점은 가는 쪽 끝에 선다. 아래로 가면 처음 칸의 맨 아래와 끝 칸의 맨 위,
      // 위로 가면 그 반대, 같은 줄(옆)로 가면 두 칸 모두 맨 위. 그래야 화살표가 같은 칸의 다른 점 줄을 가로지르지 않는다.
      // 안 옮기는 점은 가운데에 적힌 차례대로
      var pull = function (e) {
        var co = cellOf[e.id];
        if (!co.to) return 0;
        var dy = co.to[1] - co.from[1];
        if (e.which === "from") return dy < 0 ? 1 : -1;
        return dy > 0 ? 1 : -1;
      };
      Object.keys(cells).forEach(function (key) {
        cells[key].sort(function (a, b) { return pull(a) - pull(b) || a.i - b.i; });
      });
      var slot = function (cxy, id, which) {
        var list = cells[cxy.join(",")];
        var j = 0;
        for (var q = 0; q < list.length; q++) if (list[q].id === id && list[q].which === which) j = q;
        var m = list.length;
        var left = px0 + (cxy[0] - 1) * cw3, top = py1 - cxy[1] * ch3;
        var gap = Math.min(58, (ch3 - 24) / Math.max(1, m));
        return [left + 22 + Q_DOT_US, top + ch3 / 2 + (j - (m - 1) / 2) * gap];
      };
      pts.forEach(function (p) {
        var co = cellOf[p.id];
        spots[p.id] = { from: slot(co.from, p.id, "from"), to: co.to ? slot(co.to, p.id, "to") : null, cell: co };
      });
    }

    // 점 자체는 모든 이름의 장애물이다(처음·끝 자리 모두)
    var dotBoxes = []; // [{id, b}] 화살표 길 찾기의 굳은 장애물
    pts.forEach(function (p) {
      var s = spots[p.id], r = p.us ? Q_RING : Q_DOT;
      var b0 = circleBox(s.from[0], s.from[1], r + 2);
      obstacles.push(b0);
      dotBoxes.push({ id: p.id, b: b0 });
      if (s.to) {
        var b1 = circleBox(s.to[0], s.to[1], r + 2);
        obstacles.push(b1);
        dotBoxes.push({ id: p.id, b: b1 });
      }
    });

    // 사분면 이름: 그 사분면의 바깥 모서리부터, 점과 겹치지 않는 모서리
    if (quads) {
      var gq = K.mk("g", { "class": "vmap-quads" }, svg);
      K.fx(gq, "fade", B.quads, 0, R);
      var pad = 18;
      var qx = [px0, px0 + pw / 2, px0 + pw / 2, px1], qy = [py0, py0 + ph / 2, py0 + ph / 2, py1];
      quads.forEach(function (name, qi) {
        if (!name) return;
        var col = qi % 2, row = qi < 2 ? 0 : 1;
        var L = qx[col * 2], Rr = qx[col * 2 + 1], T = qy[row * 2], Bt = qy[row * 2 + 1];
        var w = K.textW(name, LABEL);
        var outerX = col === 0 ? "l" : "r", outerY = row === 0 ? "t" : "b";
        var order = [[outerX, outerY], [outerX === "l" ? "r" : "l", outerY], [outerX, outerY === "t" ? "b" : "t"], [outerX === "l" ? "r" : "l", outerY === "t" ? "b" : "t"]];
        var pick = null;
        for (var k = 0; k < order.length; k++) {
          var ax = order[k][0] === "l" ? "start" : "end";
          var x = order[k][0] === "l" ? L + pad + (col === 0 ? 0 : 6) : Rr - pad;
          var y = order[k][1] === "t" ? T + pad + LABEL * 0.8 : Bt - pad;
          var b = boxOf(ax, x, y, w, LABEL);
          var clash = obstacles.some(function (o) { return hit(b, o, 6); });
          if (!clash) { pick = { x: x, y: y, a: ax, b: b }; break; }
          if (!pick) pick = { x: x, y: y, a: ax, b: b, clash: true };
        }
        K.label(gq, pick.x, pick.y, name, "vmap-quad", pick.a);
        obstacles.push(pick.b);
        info.quads.push({ name: name, box: pick.b, clash: !!pick.clash });
      });
    }

    // 옮김 화살표 길: 이름보다 먼저 정한다. 다른 점은 지나가지 않고, 이름이 설 기본 자리(점 오른쪽)는 되도록 비킨다
    var lblR = function (p) { return p.us ? Q_RING + 2 : Q_DOT; };
    var lblText = function (p) { return String(p.label || p.id); };
    var defaultLabel = function (p, ctr) { return boxOf("start", ctr[0] + lblR(p) + 10, ctr[1] + LABEL * 0.32, K.textW(lblText(p), LABEL), LABEL); };
    var routes = {};
    var arrowSoft = []; // 먼저 그은 화살표 표본(뒤 화살표가 겹쳐 지나가지 않게)
    pts.forEach(function (p) {
      var s = spots[p.id];
      if (!s.to) return;
      var isUs = !!p.us;
      var dl = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);
      var off0 = (isUs ? Q_DOT_US : Q_DOT) + 8, off1 = (isUs ? Q_RING : Q_DOT) + 10;
      if (!(dl > off0 + off1 + 12)) return;
      var hard = dotBoxes.filter(function (o) { return o.id !== p.id; }).map(function (o) { return o.b; })
        .concat(info.quads.map(function (q) { return q.box; }));
      var soft = pts.map(function (q) {
        if (q.id === p.id) return defaultLabel(q, s.to);         // 자기 이름은 끝 자리에서만 화살표 곁에 선다
        var sq = spots[q.id];
        return defaultLabel(q, sq.to || sq.from);                 // 다른 점 이름은 끝 상태 자리
      }).concat(arrowSoft);
      var rt = routeArrow(s.from, s.to, off0, off1, hard, soft, [px0, py0, px1, py1]);
      routes[p.id] = rt;
      rt.samples.forEach(function (sp) {
        var bx = [sp[0] - 2, sp[1] - 2, sp[0] + 2, sp[1] + 2];
        arrowSoft.push(bx);
        bx.arrow = p.id;
        obstacles.push(bx);
      });
    });

    // 점: 원래 자리 흔적·화살표(옮김 비트) → 점(바깥 g 자리 + 옮김 g + 나타남)
    var gGhost = K.mk("g", { "class": "vmap-ghosts" }, svg);
    var gPts = K.mk("g", { "class": "vmap-points" }, svg);
    var others = pts.filter(function (p) { return !(p.us && B.us !== B.points) ; });
    var a2 = stagger(c, B.points, others.length);
    var clashes = [];
    // 우리 점은 이름 자리를 먼저 잡는다(주장의 주인공이 밀려나지 않게)
    var order2 = pts.slice().sort(function (p, q) { return (q.us ? 1 : 0) - (p.us ? 1 : 0); });
    var labelAt = {};
    order2.forEach(function (p) {
      var s = spots[p.id];
      var centers = s.to ? [s.from, s.to] : [s.from];
      var lp = placeLabel(lblText(p), LABEL, centers, lblR(p), obstacles, W, H, undefined, !!s.to);
      lp.boxes.forEach(function (b) { obstacles.push(b); });
      if (lp.clash) clashes.push(p.id);
      labelAt[p.id] = lp;
    });
    if (clashes.length) warn(fig, "quadrant: 이름 자리를 못 찾아 겹칠 수 있다: " + clashes.join(", "));

    // 끝 화면 검사: 화살표가 다른 점(처음·끝 자리)이나 끝 상태 이름 글(자기 이름 포함)을 지나가면 겹침으로 알린다
    var arrowClash = [];
    info.arrows = {};
    Object.keys(routes).forEach(function (id) {
      var rt = routes[id];
      var boxes = dotBoxes.filter(function (o) { return o.id !== id; }).map(function (o) { return o.b; })
        .concat(info.quads.map(function (q) { return q.box; }));
      pts.forEach(function (q) {
        var lb = labelAt[q.id].boxes;
        boxes.push(lb[lb.length - 1]);                           // 끝 상태 이름 자리(옮긴 점은 끝 자리 쪽)
      });
      var n = arrowHits(rt.samples, boxes);
      info.arrows[id] = { d: rt.d, bend: rt.bend, hits: n };
      if (n) arrowClash.push(id);
    });
    if (arrowClash.length) {
      warn(fig, "quadrant: 옮김 화살표가 다른 점이나 이름을 지나간다(비킬 길을 못 찾음): " + arrowClash.join(", ") + ". 같은 칸의 점을 줄이거나 장을 나눈다");
      arrowClash.forEach(function (id) { clashes.push("arrow:" + id); });
    }

    pts.forEach(function (p) {
      var s = spots[p.id];
      var isUs = !!p.us;
      var b = isUs ? B.us : B.points;
      var a = isUs && B.us !== B.points ? 0 : others.indexOf(p) * a2;
      if (s.to) {
        var gh = K.mk("g", { "class": "vmap-ghost", "data-vis-id": p.id }, gGhost);
        K.fx(gh, "fade", B.move, 0, R);
        K.mk("circle", { cx: K.r1(s.from[0]), cy: K.r1(s.from[1]), r: isUs ? Q_DOT_US : Q_DOT }, gh);
        var rt = routes[p.id];
        if (rt) {
          var ar = K.mk("path", { "class": "vmap-arrow", d: rt.d, "data-vis-id": p.id }, gGhost);
          K.fx(ar, "draw", B.move, 0.1, 0.1 + R);
          var hd = K.arrowHead(gGhost, rt.p1, rt.c, 16);
          hd.setAttribute("class", "v-head vmap-head");
          K.fx(hd, "fade", B.move, 0.1 + R - 0.08, 0.1 + R + 0.1);
        }
      }
      var inner = K.placed(gPts, s.from[0], s.from[1]);
      inner.setAttribute("class", "vmap-pt" + (isUs ? " is-us" : ""));
      inner.setAttribute("data-vis-id", p.id);
      var host = inner;
      if (s.to) {
        host = K.mk("g", { "class": "vmap-move", style: "--dx:" + K.r1(s.to[0] - s.from[0]) + "px;--dy:" + K.r1(s.to[1] - s.from[1]) + "px" }, inner);
        K.fx(host, "vis-move", B.move, 0.1, 0.1 + R + 0.2, { ease: "io3" });
      }
      var gm = K.wrapDim(c, host, p.id, "mark");
      if (isUs) {
        var ring = K.mk("circle", { "class": "vmap-ring vis-pop", cx: 0, cy: 0, r: Q_RING }, gm);
        K.fx(ring, "vis-pop", b, a + 0.15, a + 0.15 + R, { ease: "outBack(1.4)" });
      }
      var dot = K.mk("circle", { "class": "vmap-dot vis-pop" + (isUs ? " is-us" : ""), cx: 0, cy: 0, r: isUs ? Q_DOT_US : Q_DOT, "data-vis-id": p.id }, gm);
      K.fx(dot, "vis-pop", b, a, a + R, { ease: "outBack(1.4)" });
      var gt = K.wrapDim(c, host, p.id, "text");
      var lp = labelAt[p.id];
      var t = K.label(gt, lp.dx, lp.dy, String(p.label || p.id), "vmap-label" + (isUs ? " is-us" : ""), lp.anchor);
      K.fx(t, "fade", b, a + 0.1, a + 0.1 + R);
      var end = s.to || s.from;
      K.anchorRef(c, "점@" + p.id, end[0], end[1]);
      info.points[p.id] = { from: s.from, to: s.to, end: end, label: lp, us: isUs, beat: b, cell: s.cell || null };
      var where = grid === 3 ? "칸 " + (s.cell.from.join(",")) + (s.cell.to ? " → " + s.cell.to.join(",") : "") : "x " + p.x + " y " + p.y + (p.to ? " → x " + p.to.x + " y " + p.to.y : "");
      c.desc.push((p.label || p.id) + (isUs ? "(우리)" : "") + " " + where);
    });
    c.desc.unshift("가로 " + X.label + "(" + X.low + "~" + X.high + "), 세로 " + Y.label + "(" + Y.low + "~" + Y.high + ")" + (quads ? ", 사분면 " + quads.join("·") : ""));

    var basis = d.basis === undefined || d.basis === null ? "" : String(d.basis).trim();
    if (!basis) warn(fig, "quadrant: basis(점 위치의 근거: 기준일, 점수 출처)가 없다. '점 위치 근거 없음' 을 단다");
    caption(c, (basis || "점 위치 근거 없음") + (d.note ? " · " + d.note : ""), "vmap-basis" + (basis ? "" : " is-missing"));
    fig.setAttribute("data-vmap-basis", basis ? "given" : "missing");
    info.clashes = clashes;
    info.obstacles = obstacles.length;
    if (layouts) layouts.set(fig, info);
  });

  // ── dots ─────────────────────────────────────────────────────────────

  var DISCLOSE_POS = ["tr", "tl", "br", "bl"];

  function cornerBox(pos, w, h, W, H, inset) {
    var x0 = pos[1] === "l" ? inset : W - inset - w;
    var y0 = pos[0] === "t" ? inset : H - inset - h;
    return [x0, y0, x0 + w, y0 + h];
  }

  function overlapArea(b, list) {
    var s = 0;
    list.forEach(function (o) {
      var w = Math.min(b[2], o[2]) - Math.max(b[0], o[0]), h = Math.min(b[3], o[3]) - Math.max(b[1], o[1]);
      if (w > 0 && h > 0) s += w * h;
    });
    return s;
  }

  // 윤곽선 위 표본 점(범례·고지가 윤곽선을 가로지르지 않게 센다). 길이를 못 재면 빈 목록
  function outlineSamples(path) {
    var out = [];
    if (!path || typeof path.getTotalLength !== "function") return out;
    var L = 0;
    try { L = path.getTotalLength(); } catch (err) { return out; }
    if (!(L > 0)) return out;
    var n = Math.min(400, Math.max(40, Math.round(L / 12)));
    for (var i = 0; i < n; i++) {
      var p = path.getPointAtLength(L * i / n);
      out.push([p.x, p.y]);
    }
    return out;
  }

  // 글을 폭에 맞춰 줄로 나눈다(" · " 로 이은 목록)
  function wrapList(items, size, maxW) {
    var lines = [], cur = "";
    items.forEach(function (it) {
      var next = cur ? cur + " · " + it : it;
      if (cur && K.textW(next, size) > maxW) { lines.push(cur); cur = it; } else cur = next;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  window.DeckVis.define("dots", function (c, svg) {
    var d = c.data, fig = c.fig, W = c.W, H = c.H;
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    if (!unit) warn(fig, "dots: unit 이 없다(크기 범례와 합계에 단위 없이 쓴다)");
    var places = (d.places || []).map(function (p, i) {
      var v = K.num(p.v, NaN);
      if (!isFinite(v) || v < 0) { warn(fig, "dots: 장소 " + (p.id || p.label || i) + " 의 값 " + p.v + " 는 0 이상의 수가 아니다. 0 으로 둔다"); v = 0; }
      return { id: String(p.id || "s" + (i + 1)), label: String(p.label || p.id || ""), x: K.num(p.x, 0), y: K.num(p.y, 0), v: v, i: i };
    });
    if (places.length > D_MAX_PLACES) warn(fig, "dots: 장소가 " + places.length + "곳이다. " + D_MAX_PLACES + "곳을 넘으면 원이 겹쳐 안 읽힌다(구역으로 묶는다)");
    var labelsMode = d.labels === "all" ? "all" : "top5";
    if (d.labels !== undefined && d.labels !== "all" && d.labels !== "top5") warn(fig, "dots: labels 는 'top5' 나 'all' 이다(" + d.labels + "). top5 로 그린다");
    var rmax = K.num(d.rmax, D_RMAX);
    var vals = places.map(function (p) { return p.v; });
    var vmax = K.maxOf(vals.concat([0])) || 1;
    var dec = K.decOf(places.map(function (p) { return (d.places[p.i] || {}).v; }));
    var sum = vals.reduce(function (s, v) { return s + v; }, 0);
    fig.setAttribute("data-count", String(places.length));
    fig.setAttribute("data-total", String(Math.round(sum * 1e6) / 1e6));
    var B = stageBeats(c, ["outline", "places", "labels"]);
    // 지도 안 글의 자리는 작가가 준 좌표(지리)가 정한다. 그림 상자는 기준선에 서지만 안의 글은 기준선을 따르지 않는다(runtime R5)
    if (!fig.hasAttribute("data-baseline")) fig.setAttribute("data-baseline", "free");
    var byV = places.slice().sort(function (p, q) { return q.v - p.v || p.i - q.i; });
    var named = labelsMode === "all" ? byV : byV.slice(0, D_LABEL_MAX);
    var rest = labelsMode === "all" ? [] : byV.slice(D_LABEL_MAX);
    var info = { beats: B, places: {}, legend: null, disclose: null, rmax: rmax, vmax: vmax, sum: sum, named: named.map(function (p) { return p.id; }) };

    if (d.outline) {
      var ol = K.mk("path", { "class": "vmap-outline", d: String(d.outline) }, svg);
      K.fx(ol, "fade", B.outline, 0, R);
    }
    var obstacles = [];
    var gP = K.mk("g", { "class": "vmap-places" }, svg);
    var gT = K.mk("g", { "class": "vmap-texts" }, svg);
    var a3 = stagger(c, B.places, byV.length);
    byV.forEach(function (p, k) {
      var r = Math.max(4, K.radius(p.v, vmax, rmax));
      p.r = r;
      obstacles.push(circleBox(p.x, p.y, r));
      var g = K.wrapDim(c, gP, p.id, "mark");
      var cg = K.mk("circle", { "class": "vmap-place vis-pop", cx: K.r1(p.x), cy: K.r1(p.y), r: K.r2(r), "data-vis-id": p.id, "data-v": p.v }, g);
      K.fx(cg, "vis-pop", B.places, k * a3, k * a3 + R, { ease: "outBack(1.4)" });
      K.anchorRef(c, "장소@" + p.id, p.x, p.y);
      info.places[p.id] = { x: p.x, y: p.y, r: r, v: p.v, label: null };
      c.desc.push(p.label + " " + K.fmt(p.v, dec) + unit);
    });

    // 범례 칸: 크기 원 둘 + 단위, 합계, 그 밖 목록. 원만 피해서 먼저 놓는다
    var k1 = K.niceBelow(vmax), k2 = K.niceBelow(vmax / 4);
    if (k2 >= k1) k2 = K.niceBelow(k1 / 2);
    var r1 = K.radius(k1, vmax, rmax), r2 = K.radius(k2, vmax, rmax);
    // 칸 모양(위에서 아래로): 크기 원 둘(바닥 맞춤)과 값, '원 면적 = 단위', 합계, 그 밖 목록. 폭은 실제 줄 폭의 최댓값
    var unitText = "원 면적 = " + (unit || "값");
    var keyRowW = 2 * r1 + 24 + 2 * r2;
    var lines = [{ t: unitText, cls: "vmap-small" }];
    if (d.total) lines.push({ t: places.length + "곳, 합계 " + K.fmt(sum, dec) + unit, cls: "vmap-total" });
    var wrapW = Math.max(300, keyRowW);
    lines.forEach(function (ln) { wrapW = Math.max(wrapW, K.textW(ln.t, ln.cls === "vmap-total" ? LABEL : WORD)); });
    wrapW = Math.min(wrapW, Math.max(300, W * 0.4));
    if (rest.length) {
      // 머리말 '그 밖 N곳:' 을 첫 항목으로 넣어 같이 나눈 뒤, 머리말 뒤의 가운뎃점만 뺀다
      var head = "그 밖 " + rest.length + "곳:";
      wrapList([head].concat(rest.map(function (p) { return p.label + " " + K.fmt(p.v, dec); })), WORD, wrapW).forEach(function (t) {
        lines.push({ t: t.indexOf(head + " · ") === 0 ? head + " " + t.slice(head.length + 3) : t, cls: "vmap-rest" });
      });
    }
    var lineH = function (l) { return l.cls === "vmap-total" ? 46 : 38; };
    var textW0 = 0;
    lines.forEach(function (ln) { textW0 = Math.max(textW0, K.textW(ln.t, ln.cls === "vmap-total" ? LABEL : WORD)); });
    var linesH = lines.reduce(function (s, l) { return s + lineH(l); }, 0);
    var keyH = 2 * r1 + 44;
    // 칸 모양 둘: stack(크기 원 아래 글 줄) | row(크기 원 오른쪽에 글 줄). 둘 다 자리를 재 보고 나은 쪽
    var shapes = [
      { mode: "stack", BW: Math.ceil(Math.max(keyRowW, textW0) + 4), BH: Math.ceil(keyH + linesH + 6) },
      { mode: "row", BW: Math.ceil(keyRowW + 28 + textW0 + 4), BH: Math.ceil(Math.max(keyH, linesH) + 6) }
    ];
    var bx, by, BW, BH, mode, inset = 16, pickPos = null;
    var edgePts = outlineSamples(svg.querySelector(".vmap-outline"));
    if (d.key && isFinite(K.num(d.key.x, NaN)) && isFinite(K.num(d.key.y, NaN))) {
      bx = K.num(d.key.x, 0); by = K.num(d.key.y, 0); pickPos = "key";
      mode = d.key.shape === "row" ? "row" : "stack";
      BW = shapes[mode === "row" ? 1 : 0].BW; BH = shapes[mode === "row" ? 1 : 0].BH;
    } else {
      // 원·이름과 겹치지 않고(면적), 윤곽선을 가로지르지 않는(표본 점 수) 자리. 같으면 모서리에 가까운 자리
      var best = null;
      shapes.forEach(function (sh) {
        var xs = [], ys = [];
        for (var gx = inset; gx <= W - inset - sh.BW + 0.5; gx += 20) xs.push(gx);
        xs.push(Math.max(inset, W - inset - sh.BW));
        for (var gy = inset; gy <= H - inset - sh.BH + 0.5; gy += 20) ys.push(gy);
        ys.push(Math.max(inset, H - inset - sh.BH));
        xs.forEach(function (x) {
          ys.forEach(function (y) {
            var cb = [x, y, x + sh.BW, y + sh.BH];
            var ov = overlapArea(cb, obstacles.map(function (o) { return [o[0] - 8, o[1] - 8, o[2] + 8, o[3] + 8]; }));
            var edges = edgePts.filter(function (pt) { return pt[0] > cb[0] - 10 && pt[0] < cb[2] + 10 && pt[1] > cb[1] - 10 && pt[1] < cb[3] + 10; }).length;
            var cd = Math.min(x - inset, W - inset - sh.BW - x) + Math.min(y - inset, H - inset - sh.BH - y);
            var score = ov * 10 + edges * 500 + Math.max(0, cd) * 0.05;
            if (!best || score < best.score) best = { box: cb, ov: ov, edges: edges, score: score, sh: sh };
          });
        });
      });
      if (!best) best = { box: cornerBox(["b", "l"], shapes[0].BW, shapes[0].BH, W, H, inset), ov: 0, edges: 0, sh: shapes[0] };
      bx = best.box[0]; by = best.box[1]; BW = best.sh.BW; BH = best.sh.BH; mode = best.sh.mode;
      pickPos = (by + BH / 2 < H / 2 ? "t" : "b") + (bx + BW / 2 < W / 2 ? "l" : "r");
      if (best.ov > 0) warn(fig, "dots: 범례 칸을 원·이름과 겹치지 않는 자리에 못 놓았다. key:{x, y} 로 자리를 준다");
      info.legendEdges = best.edges;
    }
    var legendBox = [bx, by, bx + BW, by + BH];
    obstacles.push(legendBox);
    info.legend = { box: legendBox, corner: pickPos, mode: mode, k: [k1, k2], r: [r1, r2], lines: lines.map(function (l) { return l.t; }) };
    var gK = K.mk("g", { "class": "vmap-key" }, svg);
    K.fx(gK, "fade", B.places, 0, R);
    var cy0 = by + 2 * r1;
    K.mk("circle", { cx: K.r1(bx + r1), cy: K.r1(cy0 - r1), r: K.r2(r1) }, gK);
    K.mk("circle", { cx: K.r1(bx + 2 * r1 + 24 + r2), cy: K.r1(cy0 - r2), r: K.r2(r2) }, gK);
    K.label(gK, bx + r1, cy0 + 34, K.fmt(k1, K.decOf([k1])), "vmap-small v-halo", "middle");
    K.label(gK, bx + 2 * r1 + 24 + r2, cy0 + 34, K.fmt(k2, K.decOf([k2])), "vmap-small v-halo", "middle");
    var tx = mode === "row" ? bx + keyRowW + 28 : bx;
    var yy = mode === "row" ? by : by + keyH;
    // 단위 줄은 크기 범례와 같이 나온다. 합계·목록은 이름 비트에
    var unitLine = lines.shift();
    yy += lineH(unitLine);
    K.label(gK, tx, yy - 8, unitLine.t, "vmap-small v-halo", "start");
    if (lines.length) {
      var gL = K.mk("g", { "class": "vmap-lines" }, svg);
      K.fx(gL, "fade", B.labels, 0.2, 0.2 + R);
      lines.forEach(function (ln) {
        yy += lineH(ln);
        K.label(gL, tx, yy - 8, ln.t, ln.cls + " v-halo", "start");
      });
    }
    // 이름은 범례 칸을 놓은 뒤에 고른다(이름은 네 방향과 위아래 비킴이 있어 범례보다 갈 곳이 많다)
    var clashes = [];
    named.forEach(function (p, k) {
      var text = p.label + " " + K.fmt(p.v, dec);
      var lp = placeLabel(text, LABEL, [[p.x, p.y]], p.r, obstacles, W, H);
      lp.boxes.forEach(function (b) { obstacles.push(b); });
      if (lp.clash) clashes.push(p.id);
      var g = K.wrapDim(c, gT, p.id, "text");
      var t = K.label(g, p.x + lp.dx, p.y + lp.dy, "", "vmap-plabel v-halo", lp.anchor);
      K.mk("tspan", { "class": "vmap-pname" }, t, p.label + " ");
      K.mk("tspan", { "class": "vmap-pval" }, t, K.fmt(p.v, dec));
      K.fx(t, "fade", B.labels, k * 0.08, k * 0.08 + R);
      info.places[p.id].label = lp.boxes[0];
    });
    if (clashes.length) warn(fig, "dots: 이름 자리를 못 찾아 겹칠 수 있다: " + clashes.join(", "));
    if (d.total) c.desc.push(places.length + "곳 합계 " + K.fmt(sum, dec) + unit);

    // 고지: 정확한 좌표가 아니고 작가 고지가 없으면 '개략 위치'
    if (d.geo !== "exact" && !fig.hasAttribute("data-disclose")) {
      fig.setAttribute("data-disclose", "개략 위치");
      fig.setAttribute("data-disclose-by", "vis-map");
    }
    if (fig.hasAttribute("data-disclose")) {
      var pos = (fig.getAttribute("data-disclose-pos") || "").toLowerCase();
      if (!pos) {
        var dtext = fig.getAttribute("data-disclose") || "";
        var dw = K.textW(dtext, WORD) + 8, dh = WORD * 1.3;
        var bestD = null;
        DISCLOSE_POS.forEach(function (pp) {
          var cb = cornerBox([pp[0], pp[1]], dw, dh, W, H, 20);
          var ov = overlapArea(cb, obstacles);
          var ed = edgePts.filter(function (pt) { return pt[0] > cb[0] - 6 && pt[0] < cb[2] + 6 && pt[1] > cb[1] - 6 && pt[1] < cb[3] + 6; }).length;
          var sc = ov * 10 + ed * 500;
          if (!bestD || sc < bestD.sc) bestD = { pos: pp, ov: ov, box: cb, sc: sc, edges: ed };
        });
        pos = bestD.pos;
        fig.setAttribute("data-disclose-pos", pos);
        info.disclose = { pos: pos, box: bestD.box, ov: bestD.ov };
      } else info.disclose = { pos: pos, box: null, ov: null };
    }
    if (d.note) caption(c, String(d.note), "vmap-note");
    info.clashes = clashes;
    if (layouts) layouts.set(fig, info);
  });

  // certainty.js 가 없으면 고지를 이 파일이 넣는다(모든 스크립트가 실행된 뒤에 판단한다)
  function fallbackDisclose() {
    if (window.DeckCertainty) return;
    var list = document.querySelectorAll('.vis[data-vis="dots"][data-disclose]');
    for (var i = 0; i < list.length; i++) {
      var fig = list[i];
      if (fig.querySelector(":scope > .vmap-disclose, :scope > .disclose")) continue;
      var sp = document.createElement("span");
      sp.className = "vmap-disclose";
      sp.setAttribute("role", "note");
      sp.setAttribute("data-pos", (fig.getAttribute("data-disclose-pos") || "tr").toLowerCase());
      sp.textContent = String(fig.getAttribute("data-disclose")).split("|").map(function (t) { return t.trim(); }).filter(Boolean).join(" · ");
      fig.appendChild(sp);
    }
  }
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", fallbackDisclose, true);
  else setTimeout(fallbackDisclose, 0);

  window.DeckVisMap = {
    version: "1.0.0",
    layout: function (target) {
      var fig = typeof target === "string" ? document.querySelector(target) : target;
      return fig && layouts ? layouts.get(fig) || null : null;
    }
  };
})();
