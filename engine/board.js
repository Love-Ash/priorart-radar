/*
  지표판과 글줄 스파크라인 (board v1, 2026-11-30 PK2-BOARD). classic script, 의존성 없음, ES2018. board.css 와 짝이다.

  왜 있나
  - IR·사내 보고에서 지표 여럿을 같은 무게로 한 판에 놓는 장(kpi-board 레시피)과, 문장 안에서 추세를 낱말 크기로 보이는 자리가
    덱마다 손으로 만들어졌다. 크기가 칸마다 달라 무게가 갈렸고, 자동 배율 스파크라인은 작은 변화를 절벽처럼 보였다(결정 A6).
    그래서 칸 크기·글자 크기·변화 표기·스파크 배율을 엔진이 정한다.

  덱 계약 1: 지표판(vis.js 원형 "kpis", DeckVis.define 으로 더한다)
  - <figure class="vis" data-vis="kpis" data-w="1680" data-h="420" [data-step="1"] [data-focus="3:d1"] [data-b="0"]>
      <script type="application/json">{"cols": 3, "tiles": [
        {"id": "d1", "label": "D1 리텐션", "v": 48, "unit": "%", "period": "2026년 9월 테스트",
         "delta": {"v": 6, "unit": "%p", "vs": "1차 테스트"}, "claim": "estimate", "spark": [40, 42, 48], "sparkKind": "rate"}]}</script>
    </figure>
    cols: 2|3|4(기본 칸 수, 넷까지). tiles 는 넷 이하(다섯 이상이면 console.warn, 장을 둘로 나눈다).
    tile: id(필수, 고르기 이름), label(이름), v(수), unit(값 뒤 단위, 값 글자의 반 크기), period(기간, 없으면 console.warn),
      delta?: {v(수, 부호로 ▲▼), unit?(기본 tile.unit), vs?(무엇 대비, 없으면 console.warn)},
      claim?: fact|estimate|assume|unknown(칸 오른쪽 위에 상태 글 span[data-claim] 을 둔다. certainty.js 가 있으면 모양을 붙인다),
      spark?: [수...] 또는 {"values": [수...], "kind": "count|rate"}, sparkKind?: count|rate(기본 rate. count 면 바닥이 0).
    data-step="1": 칸이 비트마다 하나씩(data-b 부터). "2" 면 비트마다 둘. 없으면 모든 칸이 data-b 비트에 0.12초 간격으로.
    data-focus="4:d1": 그 비트부터 고른 칸만 남기고 나머지 칸의 글을 var(--vis-dim-text), 선을 var(--vis-dim-line) 로 낮춘다.
  - 모든 칸은 같은 폭·높이다. 값 글자 크기도 모든 칸이 같다: 120px 로 모든 값이 칸에 들면 120, 아니면 96, 96 에서도
    넘는 값이 있으면 console.error(그래도 96 으로 그린다). 넘침은 칸 폭과 값 글자의 어림 폭으로 판정한다(글꼴이 오기 전이라
    getBBox 를 쓰지 않는다, A5e). 어림은 NanumSquare Neo 800 과 Malgun Gothic 800 실측 글자 폭 중 큰 값이다(GLYPH).
  - 값은 0 에서 끝 값까지 0.9초 outExpo 로 센다(data-fx count, 끝 값을 넘지 않는 이징). 내보내기·정지·움직임 줄이기·인쇄는
    scene.js 가 끝 값을 그린다. 변화는 "▲ 6%p" / "▼ 2%p" / "변화 없음(0%p)" 글과 "1차 테스트 대비"(28px, --fg-2).
    '대비' 글이 변화 글과 한 줄에 안 드는 칸이 하나라도 있으면 모든 칸에서 '대비' 를 다음 줄로 내린다(칸마다 줄 높이가 같다).
    색은 쓰지 않는다(오름이 늘 좋은 것은 아니다). 칸 안 스파크도 최소·최대 값 글을 단다(최소는 선 왼쪽 아래, 최대는 오른쪽 위).
  - 칸은 SVG 안 글이라 scene_check S4 글 덩어리로 세지 않는다. 칸 위에 상자·색 면을 깔지 않고 위쪽 괘선 하나로 칸을 가른다.
  - 닻: 칸마다 "값@칸id"(값 글 왼쪽 아래). DeckVis.anchor 로 주석이 가리킬 수 있다.

  덱 계약 2: 글줄 스파크라인
  - <span class="vis-spark" data-values="3,5,4,8" data-unit="명" data-kind="count|rate" data-mark="min max|last|...">글 대체</span>
    값은 쉼표나 빈칸으로 가른다(천 단위 쉼표를 쓰지 않는다). 높이 1em, 폭 5em(5:1). 최소 값 글을 선 왼쪽, 최대 값 글을 오른쪽에
    단다(자동 배율이 작은 변화를 절벽처럼 보이지 않게, A6). data-kind=count 면 세로 바닥이 0 이고 바닥선을 긋는다(기본 rate).
    data-mark 는 점을 찍을 자리(min, max, last, first 를 빈칸·쉼표로, 기본 "min max"). 값이 둘보다 적으면 그리지 않고
    console.warn(안의 대체 글은 그대로 둔다). 움직임은 따로 없고 감싼 글의 효과를 따른다.

  불러오기
  - vis.js 뒤(같은 body 끝 묶음)가 기본이다. vis.js 보다 먼저 불러도 문서를 읽는 중이면 DOMContentLoaded(window 캡처)까지
    기다렸다가 원형을 더한다(vis.js 의 보류 마감보다 먼저). 그때도 DeckVis.kit 이 없으면 vis.js 의 순서 검사 문구로 오류 한 줄.
    스파크라인은 vis.js 없이도 그린다.
  - 공개 API: window.DeckBoard = { version, sparks(root), estimate(text, size), fitSize(values, width), SIZES }
*/
(function () {
  "use strict";

  var NAME = "kpis";
  var NS = "http://www.w3.org/2000/svg";

  // ── 설계 값(1920x1080 내보내기로 확인, _pk2_20261130/PK2-BOARD/built.json defaults_verified) ──
  var SIZES = [120, 96];      // 값 글자 크기 사다리. 모든 칸이 같은 크기를 쓴다
  var UNIT_RATIO = 0.5;       // 단위 글자 = 값 글자 x 0.5 (96px 이면 48px, 28px 하한 위)
  var UNIT_GAP = 0.06;        // 값과 단위 사이(값 글자 em)
  var MAX_TILES = 4;          // 칸 수 상한(넘으면 경고)
  var GAP_X = 40;             // 칸 사이 가로 틈
  var GAP_Y = 48;             // 줄 사이 세로 틈(칸이 두 줄일 때)
  var PAD_R = 16;             // 칸 오른쪽 숨 공간(값 글이 다음 칸 괘선에 붙지 않게)
  var LABEL = 30;             // 이름 글
  var SMALL = 28;             // 기간·변화 대비 글·스파크 값 글(28px 하한)
  var DELTA = 30;             // 변화 글
  var SPARK_H = 64;           // 칸 안 스파크 높이
  var COUNT_LEN = 0.9;        // 값 세기 길이(초), outExpo
  var REVEAL = 0.6;           // 한 칸 부분이 들어오는 길이(vis.js REVEAL 과 같다)
  var STAGGER = 0.12;         // data-step 이 없을 때 칸 사이 늦춤
  var VS_GAP = 10;            // 변화 글과 '무엇 대비' 사이

  // 글자 폭(em). NanumSquare Neo 800 과 Malgun Gothic 800 을 getComputedTextLength 로 잰 값 중 큰 쪽(calib/calib.py, 11/30)
  var GLYPH = { digit: 0.74, sep: 0.28, pct: 0.96, sign: 0.72, space: 0.3, upper: 0.8, lower: 0.67, wide: 1.0, other: 0.75 };

  function estimate(s, size) {
    var w = 0;
    String(s).split("").forEach(function (ch) {
      var code = ch.charCodeAt(0);
      if (code >= 0x1100) w += GLYPH.wide;
      else if (/[0-9]/.test(ch)) w += GLYPH.digit;
      else if (ch === "," || ch === ".") w += GLYPH.sep;
      else if (ch === "%") w += GLYPH.pct;
      else if (ch === "+" || ch === "-" || ch === "~") w += GLYPH.sign;
      else if (ch === " ") w += GLYPH.space;
      else if (/[A-Z]/.test(ch)) w += GLYPH.upper;
      else if (/[a-z]/.test(ch)) w += GLYPH.lower;
      else w += GLYPH.other;
    });
    return w * size;
  }

  function num(v, d) {
    if (typeof v === "string" && !/^\s*[-+]?(\d+\.?\d*|\.\d+)\s*$/.test(v)) return d;
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }

  function decOf(list) {
    var d = 0;
    list.forEach(function (v) { var s = String(v).split(".")[1]; if (s) d = Math.max(d, s.length); });
    return Math.min(d, 2);
  }

  function fmt(v, dec) {
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }

  function r1(x) { return Math.round(x * 10) / 10; }

  // 변화 글: 부호를 ▲▼ 로, 값은 절댓값. 0 이면 낱말로
  function deltaLabel(dv, dec, unit) {
    return dv > 0 ? "▲ " + fmt(dv, dec) + unit : dv < 0 ? "▼ " + fmt(-dv, dec) + unit : "변화 없음(0" + unit + ")";
  }

  // 값 하나가 크기 size 에서 차지하는 어림 폭(단위 포함)
  function valueW(numText, unit, size) {
    var w = estimate(numText, size);
    if (unit) w += UNIT_GAP * size + estimate(unit, size * UNIT_RATIO);
    return w;
  }

  // 모든 값이 width 안에 드는 가장 큰 크기. 없으면 {size: 마지막, over: [넘는 값]}
  function fitSize(values, width) {
    for (var i = 0; i < SIZES.length; i++) {
      var s = SIZES[i];
      if (values.every(function (v) { return valueW(v.text, v.unit, s) <= width; })) return { size: s, over: [] };
    }
    var last = SIZES[SIZES.length - 1];
    return { size: last, over: values.filter(function (v) { return valueW(v.text, v.unit, last) > width; }) };
  }

  // ── 스파크라인 모형(글줄과 칸이 같이 쓴다) ─────────────────────────────

  function sparkModel(values, kind) {
    var vals = (values || []).map(function (v) { return num(v, NaN); }).filter(function (v) { return isFinite(v); });
    if (vals.length < 2) return null;
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var count = kind === "count";
    var lo = count ? Math.min(0, min) : min;
    var hi = max;
    var flat = !(hi > lo);
    return {
      vals: vals, min: min, max: max, lo: lo, hi: flat ? lo + 1 : hi, flat: flat, count: count,
      iMin: vals.indexOf(min), iMax: vals.indexOf(max), dec: decOf(vals)
    };
  }

  // (x0,y0)~(x0+w, y0+h) 안의 점. 바닥 y0+h 가 lo, 위 y0 가 hi. 평평하면 가운데
  function sparkPts(m, x0, y0, w, h) {
    return m.vals.map(function (v, i) {
      var x = x0 + (m.vals.length === 1 ? 0 : i / (m.vals.length - 1) * w);
      var y = m.flat ? y0 + h / 2 : y0 + h - (v - m.lo) / (m.hi - m.lo) * h;
      return [x, y];
    });
  }

  function marksOf(spec) {
    var want = String(spec || "min max").toLowerCase().split(/[\s,|]+/).filter(Boolean);
    var ok = { min: 1, max: 1, last: 1, first: 1 };
    var bad = want.filter(function (k) { return !ok[k]; });
    return { list: want.filter(function (k) { return ok[k]; }), bad: bad };
  }

  function markIdx(m, list) {
    var out = [];
    list.forEach(function (k) {
      var i = k === "min" ? m.iMin : k === "max" ? m.iMax : k === "last" ? m.vals.length - 1 : 0;
      if (out.indexOf(i) < 0) out.push(i);
    });
    return out;
  }

  function svgEl(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, String(attrs[k]));
    if (text !== undefined && text !== null) n.textContent = String(text);
    if (parent) parent.appendChild(n);
    return n;
  }

  function pathOf(pts) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + r1(p[0]) + "," + r1(p[1]); }).join("");
  }

  // ── 글줄 스파크라인 ──────────────────────────────────────────────────

  var SV_W = 100, SV_H = 20, SV_PAD = 3; // viewBox 100x20 = 5:1. 선과 점이 잘리지 않게 안쪽 3

  function buildSpark(el) {
    if (el.hasAttribute("data-spark-built")) return;
    el.setAttribute("data-spark-built", "");
    var raw = el.getAttribute("data-values") || "";
    var kind = (el.getAttribute("data-kind") || "rate").trim().toLowerCase();
    if (kind !== "count" && kind !== "rate") {
      console.warn("[board] 스파크 data-kind 는 count 나 rate 다(" + kind + "). rate 로 본다", el);
      kind = "rate";
    }
    var m = sparkModel(raw.split(/[\s,;]+/).filter(Boolean), kind);
    if (!m) {
      el.setAttribute("data-spark-empty", "");
      console.warn("[board] 스파크라인에 값이 둘 이상 있어야 한다(data-values=\"" + raw + "\"). 그리지 않는다", el);
      return;
    }
    var mk = marksOf(el.getAttribute("data-mark"));
    if (mk.bad.length) console.warn("[board] 스파크 data-mark 는 min, max, last, first 다(" + mk.bad.join(", ") + " 는 뺀다)", el);
    var unit = el.getAttribute("data-unit") || "";
    var loT = fmt(m.min, m.dec) + unit, hiT = fmt(m.max, m.dec) + unit;
    var fallback = (el.textContent || "").trim();
    while (el.firstChild) el.removeChild(el.firstChild);
    var lo = document.createElement("span");
    lo.className = "vis-spark-lo";
    lo.textContent = loT;
    var svg = svgEl("svg", { "class": "vis-spark-svg", viewBox: "0 0 " + SV_W + " " + SV_H, "aria-hidden": "true", focusable: "false",
      "data-lo": m.lo, "data-hi": m.flat ? m.lo : m.hi });
    var pts = sparkPts(m, SV_PAD, SV_PAD, SV_W - SV_PAD * 2, SV_H - SV_PAD * 2);
    if (m.count) svgEl("path", { "class": "vis-spark-base", d: "M" + SV_PAD + "," + (SV_H - SV_PAD) + "H" + (SV_W - SV_PAD) }, svg);
    svgEl("path", { "class": "vis-spark-line", d: pathOf(pts) }, svg);
    markIdx(m, mk.list).forEach(function (i) {
      svgEl("circle", { "class": "vis-spark-dot", cx: r1(pts[i][0]), cy: r1(pts[i][1]), r: 2.6, "data-i": i }, svg);
    });
    var hi = document.createElement("span");
    hi.className = "vis-spark-hi";
    hi.textContent = hiT;
    el.appendChild(lo);
    el.appendChild(svg);
    el.appendChild(hi);
    el.setAttribute("data-min", String(m.min));
    el.setAttribute("data-max", String(m.max));
    if (!el.hasAttribute("aria-label")) {
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", "추세 " + m.vals.map(function (v) { return fmt(v, m.dec); }).join(", ") + unit +
        " (최소 " + loT + ", 최대 " + hiT + (m.count ? ", 바닥 0" : "") + ")" + (fallback ? ". " + fallback : ""));
    }
  }

  function sparks(root) {
    var list = (root || document).querySelectorAll ? (root || document).querySelectorAll(".vis-spark") : [];
    for (var i = 0; i < list.length; i++) {
      try { buildSpark(list[i]); } catch (err) { console.error("[board] 스파크를 못 그렸다", err, list[i]); }
    }
    return list.length;
  }

  // ── 지표판 원형 ─────────────────────────────────────────────────────

  var CLAIM_ALIAS = {
    fact: "fact", known: "fact", measured: "fact", "사실": "fact",
    estimate: "estimate", est: "estimate", "추정": "estimate",
    assume: "assume", assumption: "assume", "가정": "assume",
    unknown: "unknown", "모름": "unknown"
  };
  var CLAIM_LABEL = { fact: "확인된 사실", estimate: "추정", assume: "가정", unknown: "모름" };

  function claimLabel(state) {
    var deck = document.querySelector("main.deck") || document.documentElement;
    return (deck && deck.getAttribute("data-label-" + state)) || CLAIM_LABEL[state];
  }

  // 고른 무리 밖인 비트 구간(vis.js dimRuns 와 같은 규칙). HTML 겹(상태 글)에 쓴다
  function dimRunsOf(keys, id) {
    var runs = [], cur = null;
    keys.forEach(function (k) {
      var dim = !!(k.ids && k.ids.indexOf(String(id)) < 0);
      if (dim && !cur) { cur = { from: k.b, to: -1 }; runs.push(cur); }
      if (!dim && cur) { cur.to = k.b; cur = null; }
    });
    return runs;
  }

  function kpis(c, svg) {
    var K = window.DeckVis.kit;
    var d = c.data;
    var fig = c.fig;
    var tiles = Array.isArray(d.tiles) ? d.tiles : [];
    var n = tiles.length;
    if (!n) { console.error("[board] 지표판에 tiles 가 없다", fig); return; }
    if (n > MAX_TILES) console.warn("[board] 지표판 칸이 " + n + "개다. 넷 이하로 둔다(지표가 넷을 넘으면 장을 둘로 나눈다)", fig);
    var cols = parseInt(d.cols, 10);
    var dflt = Math.min(n, MAX_TILES);
    if (d.cols !== undefined && !(cols >= 2 && cols <= 4)) {
      console.warn("[board] cols 는 2, 3, 4 다(" + d.cols + "). " + dflt + " 으로 둔다", fig);
      cols = dflt;
    }
    if (!(cols >= 1)) cols = dflt;
    if (n === 1) console.warn("[board] 지표가 하나면 지표판 대신 큰 숫자 한 장(big-number)이 맞다", fig);
    var rows = Math.ceil(n / cols);
    var tileW = (c.W - (cols - 1) * GAP_X) / cols;
    var inner = tileW - PAD_R;

    // 칸마다 값 글
    var seen = {};
    var vals = tiles.map(function (t, i) {
      var id = t.id !== undefined && t.id !== null && String(t.id) !== "" ? String(t.id) : "t" + (i + 1);
      if (t.id === undefined || t.id === null || String(t.id) === "") console.warn("[board] " + (i + 1) + "번째 칸에 id 가 없다(" + id + " 로 둔다). data-focus 가 이 이름을 쓴다", fig);
      if (seen[id]) console.warn("[board] 칸 id 가 겹친다: " + id, fig);
      seen[id] = true;
      var v = num(t.v, NaN);
      var isNum = isFinite(v);
      if (!isNum) console.warn("[board] " + id + " 의 v 가 수가 아니다(" + t.v + "). 세지 않고 글 그대로 쓴다", fig);
      if (!t.period) console.warn("[board] " + id + " 에 period(기간)가 없다. 어느 기간의 값인지 칸에 적는다", fig);
      var dec = isNum ? decOf([t.v]) : 0;
      return { id: id, t: t, v: v, isNum: isNum, dec: dec, text: isNum ? fmt(v, dec) : String(t.v === undefined ? "" : t.v), unit: t.unit ? String(t.unit) : "" };
    });
    var fit = fitSize(vals, inner);
    var S = fit.size;
    if (fit.over.length) {
      console.error("[board] 값 " + fit.over.map(function (v) { return "'" + v.text + v.unit + "'"; }).join(", ") + " 이 " + S +
        "px 에서도 칸 폭(" + Math.round(inner) + "px)을 넘는다. 칸 수를 줄이거나 단위를 바꾼다(예: 1,200억 → 0.12조)", fig);
    }
    fig.setAttribute("data-value-size", String(S));

    // 칸 안 세로 자리. 모든 칸이 같은 줄을 갖는다(어느 칸에든 변화·스파크가 있으면 그 줄을 모든 칸에 둔다)
    var anyDelta = tiles.some(function (t) { return t.delta; });
    var anySpark = tiles.some(function (t) { return t.spark; });
    // 변화 글과 '무엇 대비' 가 한 줄에 안 드는 칸이 하나라도 있으면 모든 칸에서 '대비' 를 다음 줄로 내린다(줄 높이를 맞춘다)
    var vsWrap = tiles.some(function (t) {
      if (!t.delta || !t.delta.vs) return false;
      var dv = num(t.delta.v, 0);
      var du = t.delta.unit !== undefined && t.delta.unit !== null ? String(t.delta.unit) : (t.unit || "");
      return estimate(deltaLabel(dv, decOf([t.delta.v]), du), DELTA) + VS_GAP + estimate(t.delta.vs + " 대비", SMALL) > inner;
    });
    var yLabel = 20 + LABEL * 0.86;
    var yValue = yLabel + 22 + S * 0.8;
    var yPeriod = yValue + S * 0.2 + 18 + SMALL * 0.86; // 값 글의 쉼표 꼬리(0.2em) 아래로
    var yDelta = yPeriod + 16 + DELTA * 0.86;
    var yVs = yDelta + 10 + SMALL * 0.86;
    var lastText = anyDelta ? (vsWrap ? yVs : yDelta) : yPeriod;
    var sparkTop = lastText + 26;
    var tileH = (anySpark ? sparkTop + SPARK_H : lastText) + 14;
    var needH = rows * tileH + (rows - 1) * GAP_Y;
    if (needH > c.H + 0.5) console.warn("[board] 지표판 높이가 모자란다: data-h " + c.H + ", 필요 " + Math.ceil(needH) + "(칸 " + rows + "줄)", fig);
    fig.setAttribute("data-tile-w", String(r1(tileW)));
    fig.setAttribute("data-tile-h", String(r1(tileH)));

    var stepAttr = fig.getAttribute("data-step");
    var step = stepAttr === null ? 0 : parseInt(stepAttr, 10);
    if (stepAttr !== null && !(step >= 1)) { console.warn("[board] data-step 은 1 이상의 정수다(" + stepAttr + "). 1 로 본다", fig); step = 1; }

    // 고르기 이름 검사
    var known = {};
    vals.forEach(function (v) { known[v.id] = true; });
    var unknown = [];
    c.focus.forEach(function (k) {
      if (!k.ids) return;
      var keep = k.ids.filter(function (id) { if (known[id]) return true; unknown.push(id); return false; });
      k.ids = keep.length ? keep : null;
    });
    if (unknown.length) console.warn("[board] data-focus 의 칸 id 를 못 찾았다: " + unknown.join(", ") + " (칸: " + Object.keys(known).join(", ") + ")", fig);

    vals.forEach(function (V, i) {
      var t = V.t;
      var col = i % cols, row = Math.floor(i / cols);
      var tx = col * (tileW + GAP_X), ty = row * (tileH + GAP_Y);
      var b = step ? c.beat(c.b0 + Math.floor(i / step), "칸 " + V.id) : c.b0;
      var a = step ? 0 : i * STAGGER;
      var g = K.mk("g", { "class": "b-tile", "data-tile": V.id }, svg);
      K.mk("rect", { "class": "b-tile-area", x: r1(tx), y: r1(ty), width: r1(tileW), height: r1(tileH) }, g);
      var marks = K.wrapDim(c, g, V.id, "line");
      var texts = K.wrapDim(c, g, V.id, "text");

      var rule = K.mk("path", { "class": "b-rule", d: "M" + r1(tx) + "," + r1(ty + 1) + "H" + r1(tx + tileW) }, marks);
      K.fx(rule, "fade", b, a, a + REVEAL);

      var lab = K.label(texts, tx, ty + yLabel, t.label || V.id, "b-label", "start");
      K.fx(lab, "fade", b, a, a + REVEAL);
      if (estimate(t.label || V.id, LABEL) > inner) console.warn("[board] " + V.id + " 의 이름이 칸 폭을 넘는다: " + t.label, fig);

      var vt = K.label(texts, tx, ty + yValue, V.text, "b-val", "start");
      vt.style.fontSize = S + "px";
      if (V.unit) {
        var ut = K.mk("tspan", { "class": "b-unit", dx: r1(UNIT_GAP * S) }, vt, V.unit);
        ut.style.fontSize = r1(S * UNIT_RATIO) + "px";
      }
      if (V.isNum) {
        K.fx(vt, "fade count", b, a + 0.1, a + 0.1 + COUNT_LEN, { ease: "outExpo" });
        vt.setAttribute("data-dec", String(V.dec));
      } else {
        K.fx(vt, "fade", b, a + 0.1, a + 0.1 + REVEAL);
      }
      vt.setAttribute("data-v", V.isNum ? String(V.v) : V.text);
      K.anchorRef(c, "값@" + V.id, tx, ty + yValue);

      if (t.period) {
        var pt = K.label(texts, tx, ty + yPeriod, t.period, "b-period", "start");
        K.fx(pt, "fade", b, a + 0.2, a + 0.2 + REVEAL);
        if (estimate(t.period, SMALL) > inner) console.warn("[board] " + V.id + " 의 기간 글이 칸 폭을 넘는다: " + t.period, fig);
      }

      var deltaText = "";
      if (t.delta) {
        var dv = num(t.delta.v, NaN);
        var du = t.delta.unit !== undefined && t.delta.unit !== null ? String(t.delta.unit) : V.unit;
        if (!isFinite(dv)) {
          console.warn("[board] " + V.id + " 의 delta.v 가 수가 아니다(" + t.delta.v + "). 변화를 그리지 않는다", fig);
        } else {
          deltaText = deltaLabel(dv, decOf([t.delta.v]), du);
          var dt = K.label(texts, tx, ty + yDelta, deltaText, "b-delta", "start");
          dt.setAttribute("data-delta", String(dv));
          if (t.delta.vs) {
            if (vsWrap) {
              var vl = K.label(texts, tx, ty + yVs, t.delta.vs + " 대비", "b-vs", "start");
              K.fx(vl, "fade", b, a + 0.35, a + 0.35 + REVEAL);
              if (estimate(t.delta.vs + " 대비", SMALL) > inner) console.warn("[board] " + V.id + " 의 '대비' 글이 칸 폭을 넘는다: " + t.delta.vs, fig);
            } else {
              K.mk("tspan", { "class": "b-vs", dx: VS_GAP }, dt, t.delta.vs + " 대비");
            }
          } else {
            console.warn("[board] " + V.id + " 의 delta 에 vs(무엇 대비)가 없다", fig);
          }
          K.fx(dt, "fade", b, a + 0.35, a + 0.35 + REVEAL);
          if (estimate(deltaText, DELTA) > inner) console.warn("[board] " + V.id + " 의 변화 글이 칸 폭을 넘는다", fig);
        }
      }

      if (t.spark) {
        var sv = Array.isArray(t.spark) ? t.spark : (t.spark.values || t.spark.v || []);
        var sk = String((!Array.isArray(t.spark) && t.spark.kind) || t.sparkKind || "rate").toLowerCase();
        if (sk !== "count" && sk !== "rate") { console.warn("[board] " + V.id + " 의 스파크 kind 는 count 나 rate 다(" + sk + ")", fig); sk = "rate"; }
        var m = sparkModel(sv, sk);
        if (!m) {
          console.warn("[board] " + V.id + " 의 스파크에 값이 둘 이상 있어야 한다. 그리지 않는다", fig);
        } else {
          var su = V.unit;
          var loT = fmt(m.min, m.dec) + su, hiT = fmt(m.max, m.dec) + su;
          var wLo = estimate(loT, SMALL), wHi = estimate(hiT, SMALL);
          var x0 = tx + wLo + 14, x1 = tx + inner - wHi - 14;
          var y0 = ty + sparkTop + 6, h = SPARK_H - 12;
          var sg = K.mk("g", { "class": "b-spark", "data-lo": m.lo, "data-hi": m.flat ? m.lo : m.hi }, marks);
          if (m.count) K.mk("path", { "class": "b-spark-base", d: "M" + r1(x0) + "," + r1(y0 + h) + "H" + r1(x1) }, sg);
          var pts = sparkPts(m, x0, y0, Math.max(10, x1 - x0), h);
          K.mk("path", { "class": "b-spark-line", d: pathOf(pts) }, sg);
          markIdx(m, ["min", "max"]).forEach(function (k) {
            K.mk("circle", { "class": "b-spark-dot", cx: r1(pts[k][0]), cy: r1(pts[k][1]), r: 6, "data-i": k }, sg);
          });
          K.fx(sg, "fade", b, a + 0.35, a + 0.35 + REVEAL);
          // 최소는 선 왼쪽 아래, 최대는 선 오른쪽 위(글 자리도 높낮이를 말한다)
          var lt = K.label(texts, tx, y0 + h, loT, "b-spark-text b-spark-lo", "start");
          var ht = K.label(texts, tx + inner, y0 + SMALL * 0.72, hiT, "b-spark-text b-spark-hi", "end");
          K.fx(lt, "fade", b, a + 0.35, a + 0.35 + REVEAL);
          K.fx(ht, "fade", b, a + 0.35, a + 0.35 + REVEAL);
          if (x1 - x0 < 40) console.warn("[board] " + V.id + " 의 스파크 자리가 좁다(" + Math.round(x1 - x0) + "px)", fig);
        }
      }

      // 확실성: 칸 오른쪽 위에 상태 글(HTML span[data-claim]). certainty.js 가 모양과 화면 읽기 낱말을 붙인다
      var claimTxt = "";
      if (t.claim) {
        var st = CLAIM_ALIAS[String(t.claim).trim().toLowerCase()];
        if (!st) {
          console.warn("[board] " + V.id + " 의 claim 은 fact, estimate, assume, unknown 이다(" + t.claim + ")", fig);
        } else {
          claimTxt = claimLabel(st);
          var host = fig;
          dimRunsOf(c.focus, V.id).forEach(function (run) {
            var w = document.createElement("span");
            w.className = "vis-dim d-text b-claim-dim";
            K.fx(w, "vis-dim", run.from, 0, REVEAL, { ease: "io3", out: run.to, outLen: REVEAL });
            host.appendChild(w);
            host = w;
          });
          var cs = document.createElement("span");
          cs.className = "b-claim";
          cs.setAttribute("data-claim", st);
          cs.setAttribute("data-tile", V.id);
          cs.textContent = claimTxt;
          cs.style.right = r1(c.W - (tx + tileW)) + "px";
          cs.style.top = r1(ty + yLabel - SMALL * 0.8) + "px";
          host.appendChild(cs);
          K.fx(cs, "fade", b, a + 0.2, a + 0.2 + REVEAL);
          if (estimate(t.label || V.id, LABEL) + estimate(claimTxt, SMALL) + 60 > tileW) console.warn("[board] " + V.id + " 의 이름과 상태 글이 칸 폭에서 겹칠 수 있다", fig);
        }
      }

      c.desc.push((t.label || V.id) + " " + V.text + V.unit + (t.period ? ", " + t.period : "") +
        (deltaText ? ", " + (t.delta.vs ? t.delta.vs + " 대비 " : "") + deltaText : "") + (claimTxt ? ", " + claimTxt : ""));
    });
    K.note(c);
  }

  // ── 불러오기 ────────────────────────────────────────────────────────

  var defined = false;
  function defineKpis() {
    if (defined) return true;
    if (!window.DeckVis || !window.DeckVis.kit || typeof window.DeckVis.define !== "function") return false;
    defined = true;
    window.DeckVis.define(NAME, kpis);
    return true;
  }

  function misordered() {
    (window.DeckVisMisordered = window.DeckVisMisordered || []).push(NAME);
    console.error("[vis] 원형 " + NAME + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
  }

  window.DeckBoard = {
    version: "1.0.0",
    sparks: sparks,
    estimate: estimate,
    fitSize: function (values, width) { return fitSize(values.map(function (v) { return typeof v === "string" ? { text: v, unit: "" } : v; }), width); },
    SIZES: SIZES.slice()
  };

  sparks(document);
  if (!defineKpis()) {
    if (document.readyState === "loading") {
      // vis.js 가 뒤에 온다. window 캡처 단계의 DOMContentLoaded 는 등록 순서대로 돌므로 vis.js 의 보류 마감보다 먼저다
      window.addEventListener("DOMContentLoaded", function () { if (!defineKpis()) misordered(); }, true);
    } else {
      misordered();
    }
  }
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", function () { sparks(document); }, true);
})();
