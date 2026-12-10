/*
  데이터 시각 원형 (vis primitives v1, 2026-11-29). classic script, 의존성 없음, ES2018.

  왜 있나
  - 11/11 실험 폴더 둘(visual-motion-lab, visual-composition-lab)에서 배운 기법이 실제 덱에 한 번도 닿지 않았다(11/29 감사).
    덱에 닿은 길은 엔진 코드와 실패하는 시험뿐이었다. 그래서 그 기법을 선언형 원형으로 엔진에 넣는다.
  - 원형은 슬라이드 안 <figure class="vis" data-vis="이름"> 의 JSON 데이터를 읽어 SVG 를 만들고,
    움직일 부분에 장면 층의 data-fx/data-b/data-at 속성을 단다. 시계·되감기·내보내기·움직임 줄이기는 scene.js 가 그대로 맡는다.
    그래서 이 파일에는 프레임 루프가 없다(흐르는 점의 SMIL 반복만 예외, 정지 화면에서는 고정 점으로 바뀐다).

  덱 계약
  - <figure class="vis" data-vis="compare|diagram|route|timeline|bubbles|line|facet|key" data-w="1400" data-h="600" data-b="0">
      <script type="application/json">{ ... }</script>
    </figure>
    data-w/data-h 는 디자인 좌표(1920x1080 무대 px). 그림 안 좌표도 같은 px 다. data-b 는 원형이 처음 그려지는 비트(기본 0).
  - 공통 data-focus="2:id1,id2; 4:none": 그 비트부터 고른 항목만 남기고 나머지를 낮춘다. 낮춤 값은 vis.css 의 :root 토큰
    --vis-dim-mark .22(면), --vis-dim-line .55(선), --vis-dim-text .8(글)이다. 글은 .8 아래로 낮추지 않는다(일곱 방향 테마 모두
    바탕 대비 4.5:1 이상, 11/29 clar 실측). 낮춘 글도 바탕 대비 4.5:1 을 지킨다(test_vis.py 가 잰다).
    compare 는 data-focus-by="category" 를 달면 id 가 계열 이름이 아니라 범주 이름이다(계열이 하나인 막대에서 한 구간만 남긴다, v1.2).
  - 색은 테마 토큰(--accent, --fg, --fg-2, --muted, --line, --bg)만 쓴다. 계열 색은 tone 이름(accent, fg2, muted)으로 고른다.
  - 수량은 시각 속성(높이, 반지름, 선의 높이)에 묶고 숫자는 그 물체 옆에 붙인다. 격자는 그리지 않는다.
    값 축은 위치로 값을 읽는 그림에만 kit.axis 로 그린다(line 의 JSON "axis", 뒤에 정의되는 원형). 막대는 축 대신 0 기준선과 끝 숫자다.
  - 막대는 0 에서 시작한다. 막대형 원형은 kit.barScale 만 쓴다. min·base 를 0 아닌 값으로 적거나 data-base 를 달면 오류를 내고 0 에서 그린다.
  - 이 파일은 scene.js 가 그 슬라이드를 준비하기 전에 그림을 만들어야 한다. body 끝 스크립트 묶음 어디에 두어도 되고,
    head 에 두면 DOMContentLoaded 를 window 캡처 단계에서 받아 stage.js·scene.js 보다 먼저 만든다.
  - 공개 API: DeckVis.build(root), DeckVis.define(name, builder), DeckVis.radius(v, vmax, rmax), DeckVis.version,
    DeckVis.check(fig)(도해 연결선 자체 검사, 어긴 것 목록), DeckVis.geometry(fig), DeckVis.rowTops(n, H, h), DeckVis.treeLayout(nodes, W, H, opt),
    DeckVis.kit(얼린 도구 묶음, v1.2), DeckVis.anchor(그림 또는 '#id', '계열@항목') → {x, y} 슬라이드 좌표 또는 null, DeckVis.anchors(그림) → 닻 이름 목록.
  - 도해 연결선(v1.1, 11/29): 상자 변 가운데 점끼리 잇고 straight/hv/vh/elbow/loop/bus 로 길을 고른다. 규칙은 '연결선' 절에 있다.
  - 작은 도표 여러 개(v1.3, 12/11): data-vis="facet". 패싯이 같은 배율·같은 트랙 높이·줄마다 같은 바닥선을 쓰고 축은 가장자리에 한 번. 'facet' 절.
  - 배율 묶음(v1.3, 12/11): compare·막대 facet 에 data-scale-group="이름" 을 달면 같은 이름의 그림끼리(다른 장 포함) 최댓값과 트랙 높이를 나눈다. '배율 묶음' 절.

  뒤에 정의되는 원형(v1.2, 2026-11-30 PK2-VIS-KIT)
  - 새 원형은 따로 파일(예: engine/vis-part.js)에 짓고 덱은 그 파일을 vis.js 뒤, 같은 body 끝 묶음에 부른다.
    vis.js 는 아는 이름만 먼저 만들고 모르는 이름의 그림에 data-vis-pending 을 단다. DeckVis.define(name) 이 불리면 그 이름의
    보류 그림을 그 자리에서 만든다. DOMContentLoaded 캡처 단계(scene.js 가 붙기 전)에 아직 보류인 그림은 이름마다 console.error 한 번.
  - 원형 파일은 맨 앞에서 순서를 스스로 검사한다(아래 문구 그대로). vis.js 보다 먼저 불리면 오류 한 줄을 내고 이름을
    window.DeckVisMisordered 에 넣는다. vis.js 는 그 이름의 보류 그림에 같은 오류를 두 번 내지 않는다.
      if (!window.DeckVis || !window.DeckVis.kit) {
        (window.DeckVisMisordered = window.DeckVisMisordered || []).push(NAME);
        console.error("[vis] 원형 " + NAME + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
        return;
      }
  - 원형 함수는 DeckVis.define(name, function (c, svg) {...}) 이다. c 는 이 파일 원형과 같은 작업 맥락이다
    (c.fig, c.slide, c.data, c.W, c.H, c.id, c.durs, c.n, c.b0, c.focus, c.desc, c.anchors, c.beat(b, what), c.dur(b), c.attrB(name)).
*/
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var TONES = ["accent", "fg2", "muted"];
  var REVEAL = 0.6; // 항목 하나가 들어오는 길이. 관찰값 0.5~0.7초의 가운데
  // 12/3 M6(원리 E12·E10): 점·표식 등장(vis-pop)은 넘침 0(out5, cubic-bezier(.22,1,.36,1) 상당), 크기 0.5 에서 1 로 0.75초.
  // 예전 outBack(1.4~1.6)은 레퍼런스의 '오버슈트 0, 예외는 의미 있는 순간 한 번'에 어긋났다
  var POP_LEN = 0.75;
  var uid = 0;
  var builders = {};
  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();

  // ── 작은 도구 ────────────────────────────────────────────────────────

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }

  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }

  function mk(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, String(attrs[k]));
      }
    }
    if (text !== undefined && text !== null) n.textContent = String(text);
    if (parent) parent.appendChild(n);
    return n;
  }

  function fmt(v, dec) {
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }

  function decOf(list) {
    var d = 0;
    list.forEach(function (v) { var s = String(v).split(".")[1]; if (s) d = Math.max(d, s.length); });
    return Math.min(d, 2);
  }

  function maxOf(list) { return list.reduce(function (m, v) { return Math.max(m, v); }, -Infinity); }
  function minOf(list) { return list.reduce(function (m, v) { return Math.min(m, v); }, Infinity); }

  // 정지 화면(내보내기, 발표자 창 미리보기)과 움직임 줄이기. 흐르는 점만 이 값을 본다(나머지는 scene.js 가 끝 상태를 그린다)
  function isStill() {
    return MODE === "export" || MODE === "presenter" || params.get("still") === "1" ||
      document.documentElement.classList.contains("mode-export") ||
      !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // 원의 면적이 수량이다: 반지름은 제곱근에 비례한다
  function radius(v, vmax, rmax) {
    if (!(vmax > 0)) return 0;
    return rmax * Math.sqrt(Math.max(0, v) / vmax);
  }

  // 범례용 둥근 값: x 이하에서 가장 큰 1, 2, 2.5, 4, 5 x 10^n
  function niceBelow(x) {
    if (!(x > 0)) return 0;
    var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10));
    var steps = [10, 5, 4, 2.5, 2, 1];
    for (var i = 0; i < steps.length; i++) if (steps[i] * e <= x * 1.0000001) return steps[i] * e;
    return e;
  }

  // 슬라이드 비트 표(scene.js 와 같은 문법). 원형은 길이만 쓴다
  function beatDurs(slide) {
    var spec = ((slide && slide.getAttribute("data-beats")) || "").trim();
    if (!spec) return [0.8];
    if (/^\d+$/.test(spec)) {
      var out = [];
      for (var i = 0; i < Math.max(1, parseInt(spec, 10)); i++) out.push(0.8);
      return out;
    }
    var list = spec.split(",").filter(function (p) { return p.trim(); }).map(function (p) {
      return Math.max(0.01, num(p.trim().split("/")[0], 0.8));
    });
    return list.length ? list : [0.8];
  }

  // "2:a,b; 4:none" → [{b:2, ids:["a","b"]}, {b:4, ids:null}]
  function parseKeys(spec) {
    var out = [];
    String(spec || "").split(";").forEach(function (part) {
      var m = part.trim().match(/^(\d+)\s*:\s*(.+)$/);
      if (!m) return;
      var v = m[2].trim();
      var none = v === "none" || v === "all";
      out.push({ b: parseInt(m[1], 10), ids: none ? null : v.split(",").map(function (x) { return x.trim(); }).filter(Boolean) });
    });
    out.sort(function (a, b) { return a.b - b.b; });
    return out;
  }

  // 효과 속성을 단다. z 가 없으면 그 비트 끝까지
  function fx(node, name, b, a, z, opts) {
    node.setAttribute("data-fx", name);
    node.setAttribute("data-b", String(b));
    if (a !== undefined && a !== null) node.setAttribute("data-at", r2(a) + (z !== undefined && z !== null ? "-" + r2(Math.max(z, a + 0.01)) : ""));
    if (opts) {
      if (opts.ease) node.setAttribute("data-ease", opts.ease);
      if (opts.out !== undefined && opts.out !== null && opts.out >= 0) {
        node.setAttribute("data-out", String(opts.out));
        node.setAttribute("data-out-at", "0-" + r2(opts.outLen || 0.45));
      }
    }
    return node;
  }

  // 움직이지 않는 요소는 끝 값(--k 1)을 직접 둔다. 조상 효과의 --k 0 을 물려받지 않게 한다
  function still(node) {
    node.style.setProperty("--k", "1");
    node.style.setProperty("--kr", "1");
    // 12/3: scene.css 가 들어오기·퇴장을 --kt·--ki·--ko 로 나눠 읽는다. 조상 효과의 값을 물려받지 않게 함께 끝 값으로 둔다
    node.style.setProperty("--kt", "1");
    node.style.setProperty("--ki", "1");
    node.style.setProperty("--ko", "1");
    return node;
  }

  function toneOf(t, i) {
    t = String(t || TONES[i % TONES.length]);
    return TONES.indexOf(t) >= 0 ? t : TONES[i % TONES.length];
  }

  // 원형 하나의 작업 맥락
  function context(fig) {
    var slide = fig.closest(".slide");
    var durs = beatDurs(slide);
    var n = durs.length;
    var id = "vis" + (++uid);
    var raw = fig.querySelector(':scope > script[type="application/json"]');
    var data = {};
    var text = raw ? raw.textContent : fig.getAttribute("data-data");
    if (text && text.trim()) data = JSON.parse(text);
    var W = Math.max(40, num(fig.getAttribute("data-w"), data.w || 1400));
    var H = Math.max(40, num(fig.getAttribute("data-h"), data.h || 600));
    var c = {
      fig: fig,
      slide: slide,
      data: data,
      W: W,
      H: H,
      id: id,
      durs: durs,
      n: n,
      desc: [],
      // 닻: "계열@항목" → [x, y](svg 좌표). DOM 에는 쓰지 않는다(그림 직렬화가 바뀌지 않게). DeckVis.anchor 가 읽는다
      anchors: {},
      // 비트 번호를 그 장의 비트 수 안으로 넣는다. 넘치면 영영 안 보이니 알린다
      beat: function (b, what) {
        b = Math.max(0, parseInt(b, 10) || 0);
        if (b > n - 1) {
          console.warn("[vis] " + (what || "비트") + " " + b + " 가 이 장의 비트 수(" + n + ")를 넘어 마지막 비트로 당긴다", fig);
          b = n - 1;
        }
        return b;
      },
      dur: function (b) { return durs[Math.min(Math.max(0, b), n - 1)]; },
      attrB: function (name) {
        if (!fig.hasAttribute(name)) return -1;
        return c.beat(fig.getAttribute(name), name);
      }
    };
    c.b0 = c.beat(fig.getAttribute("data-b") || data.b || 0, "data-b");
    c.focus = parseKeys(fig.getAttribute("data-focus") || data.focus || "").map(function (k) { return { b: c.beat(k.b, "data-focus"), ids: k.ids }; });
    return c;
  }

  // 고르기(data-focus): id 가 고른 무리 밖인 비트 구간을 모아 겹 그룹으로 감싼다. 이어진 구간은 하나로 합쳐 깜박이지 않는다.
  // level: mark(면 0.22) | line(선 0.28) | text(글 0.74)
  function dimRuns(keys, id) {
    var runs = [];
    var cur = null;
    keys.forEach(function (k) {
      var dim = !!(k.ids && k.ids.indexOf(String(id)) < 0);
      if (dim && !cur) { cur = { from: k.b, to: -1 }; runs.push(cur); }
      if (!dim && cur) { cur.to = k.b; cur = null; }
    });
    return runs;
  }

  function wrapDim(c, parent, id, level) {
    var g = parent;
    dimRuns(c.focus, id).forEach(function (run) {
      var d = mk("g", { "class": "vis-dim d-" + level }, g);
      fx(d, "vis-dim", run.from, 0, REVEAL, { ease: "io3", out: run.to, outLen: REVEAL });
      // 끝 상태(마지막 비트)까지 낮춘 채 남는 겹. 인쇄가 이 겹만 낮춘 채 둔다. c.dimEnd 를 켠 원형만 단다(compare 범주 고르기)
      if (c.dimEnd && run.to < 0) d.setAttribute("data-dim-end", "");
      g = d;
    });
    return g;
  }

  // 고른 비트마다 켜지는 표시(겹선, 메모). 다음 열쇠에서 그 id 가 빠지면 꺼진다
  function focusSpans(c, id) {
    var out = [];
    var cur = null;
    c.focus.forEach(function (k) {
      var on = !!(k.ids && k.ids.indexOf(String(id)) >= 0);
      if (on && !cur) { cur = { from: k.b, to: -1 }; out.push(cur); }
      if (!on && cur) { cur.to = k.b; cur = null; }
    });
    return out;
  }

  // 자리(transform 속성)를 가진 g 안에 효과용 g 를 하나 더 둔다. scene.css 의 .is-full 규칙이 효과 요소의 CSS transform 을 none 으로 두어
  // 같은 요소의 transform 속성을 덮기 때문이다(겹치면 줄이 모두 0,0 으로 모인다)
  function placed(parent, x, y) {
    var outer = mk("g", { transform: "translate(" + r1(x) + "," + r1(y) + ")" }, parent);
    return mk("g", {}, outer);
  }

  function label(parent, x, y, text, cls, anchor) {
    return mk("text", { x: r1(x), y: r1(y), "class": cls || "", "text-anchor": anchor || "middle" }, parent, text);
  }

  // 점 목록을 선으로. curve 면 Catmull-Rom 을 3차 곡선으로 바꾼다(항로처럼 부드러운 길)
  function pathD(pts, curve) {
    if (!pts.length) return "";
    var d = "M" + r1(pts[0][0]) + "," + r1(pts[0][1]);
    if (!curve || pts.length < 3) {
      for (var i = 1; i < pts.length; i++) d += "L" + r1(pts[i][0]) + "," + r1(pts[i][1]);
      return d;
    }
    for (var j = 0; j < pts.length - 1; j++) {
      var p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(pts.length - 1, j + 2)];
      var c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      var c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += "C" + r1(c1[0]) + "," + r1(c1[1]) + " " + r1(c2[0]) + "," + r1(c2[1]) + " " + r1(p2[0]) + "," + r1(p2[1]);
    }
    return d;
  }

  // 선 끝 화살촉(마커 대신 따로 그려 선이 다 그려진 뒤에 켠다)
  function arrowHead(parent, tip, from, size) {
    var a = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
    var s = size || 14;
    var p1 = [tip[0] - s * Math.cos(a - 0.45), tip[1] - s * Math.sin(a - 0.45)];
    var p2 = [tip[0] - s * Math.cos(a + 0.45), tip[1] - s * Math.sin(a + 0.45)];
    return mk("path", { "class": "v-head", d: "M" + r1(p1[0]) + "," + r1(p1[1]) + "L" + r1(tip[0]) + "," + r1(tip[1]) + "L" + r1(p2[0]) + "," + r1(p2[1]) + "Z" }, parent);
  }

  // 출처·"예시" 표시는 그림 상자 바로 아래 한 줄(figcaption). 그림 안 좌표를 차지하지 않는다
  function note(c) {
    if (!c.data.note) return;
    var cap = document.createElement("figcaption");
    cap.className = "vis-note";
    cap.textContent = c.data.note;
    c.fig.appendChild(cap);
    fx(cap, "fade", c.b0, 0, REVEAL);
  }

  // ── 값 축·0 기준 막대·닻 (v1.2, 2026-11-30 PK2-VIS-KIT) ─────────────────

  var AXIS_TICKS_MIN = 3;   // 눈금 수 하한(1920x1080 내보내기로 확인, built.json defaults_verified)
  var AXIS_TICKS_MAX = 6;   // 눈금 수 상한
  var AXIS_TICK = 10;       // 눈금 표시 길이(축 선에서 바깥으로)
  var AXIS_LABEL_GAP = 8;   // 눈금 표시 끝과 눈금 글 사이

  // x 보다 큰 가장 작은 1, 2, 2.5, 4, 5 x 10^n (niceBelow 의 짝)
  function niceAbove(x) {
    if (!(x > 0)) return 1;
    var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10));
    var steps = [1, 2, 2.5, 4, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * e > x * 1.0000001) return steps[i] * e;
    return 10 * e;
  }

  // min~max 안의 눈금. step 을 주지 않으면 niceBelow((max-min)/4) 에서 시작해 눈금 수가 3~6 개가 될 때까지 키우거나 줄인다
  function axisTicks(min, max, step) {
    var given = step !== undefined && step !== null;
    var st = given ? num(step, 0) : niceBelow((max - min) / 4);
    var list = function (s) {
      var out = [];
      var eps = s * 1e-6;
      for (var v = Math.ceil((min - eps) / s) * s; v <= max + eps; v += s) out.push(Math.round(v / s) * s);
      return out.map(function (v) { return Math.round(v * 1e6) / 1e6 + 0; }); // + 0: -0 을 0 으로("-0" 글자가 나오지 않게)
    };
    var t = list(st);
    if (!given) {
      for (var k = 0; k < 8 && t.length > AXIS_TICKS_MAX; k++) { st = niceAbove(st); t = list(st); }
      for (var j = 0; j < 8 && t.length < AXIS_TICKS_MIN; j++) { st = niceBelow(st * 0.999); t = list(st); }
    }
    return { step: st, ticks: t };
  }

  // 값 축: 축 선, 눈금 표시와 값, 축 끝의 단위. 격자는 그리지 않는다.
  // o = {dir:'x'|'y', min, max, step?, unit?, at:{x0, y0, len}, fmt?(v)→글, b?}
  //   y 축은 (x0, y0) 에서 위로 len, x 축은 (x0, y0) 에서 오른쪽으로 len. min 이 y0(또는 x0) 자리다.
  //   눈금 글은 y 축이면 축 선 왼쪽(오른쪽 끝 맞춤), x 축이면 축 선 아래(가운데 맞춤).
  //   단위는 따로 한 글(.v-axis-unit)로 축 끝에 둔다: y 축은 맨 위 눈금 글 위(같은 오른쪽 끝), x 축은 마지막 눈금 글 오른쪽.
  //   숫자 열이 단위 때문에 어긋나지 않게 하려고 눈금 글에 붙이지 않았다(1920x1080 내보내기에서 확인).
  // 그림이 처음 그려지는 비트(o.b, 기본 c.b0)에 REVEAL fade 로 나타난다. 내보내기·정지·인쇄는 scene.js 가 끝 상태를 그린다.
  // 돌려주는 값: {g, ticks, labels, unit, step, pos(v)} 또는 null(min≥max, step≤0: console.error, 축 없음)
  function axis(c, svg, o) {
    o = o || {};
    var fig = c && c.fig;
    var dir = o.dir === "x" ? "x" : "y";
    var min = num(o.min, NaN), max = num(o.max, NaN);
    if (!isFinite(min) || !isFinite(max) || !(max > min)) {
      console.error("[vis] 축: min 이 max 보다 작아야 한다(min " + o.min + ", max " + o.max + "). 축을 그리지 않는다", fig);
      return null;
    }
    if (o.step !== undefined && o.step !== null && !(num(o.step, 0) > 0)) {
      console.error("[vis] 축: step 은 0 보다 커야 한다(step " + o.step + "). 축을 그리지 않는다", fig);
      return null;
    }
    var t = axisTicks(min, max, o.step);
    var at = o.at || {};
    var x0 = num(at.x0, 0), y0 = num(at.y0, dir === "y" ? (c ? c.H : 0) : 0);
    var len = num(at.len, dir === "y" ? y0 : (c ? c.W : 0) - x0);
    var pos = function (v) { return (v - min) / (max - min) * len; };
    var dec = decOf(t.ticks.concat([t.step]));
    var f = typeof o.fmt === "function" ? o.fmt : function (v) { return fmt(v, dec); };
    var unit = o.unit === undefined || o.unit === null ? "" : String(o.unit);
    var labels = t.ticks.map(function (v) { return f(v); });
    var g = mk("g", { "class": "v-axis v-axis-" + dir }, svg);
    var tick = "";
    var lx = x0 - AXIS_TICK - AXIS_LABEL_GAP;
    if (dir === "y") {
      mk("path", { "class": "v-axis-line", d: "M" + r1(x0) + "," + r1(y0) + "V" + r1(y0 - len) }, g);
      t.ticks.forEach(function (v, i) {
        var y = y0 - pos(v);
        tick += "M" + r1(x0 - AXIS_TICK) + "," + r1(y) + "H" + r1(x0);
        mk("text", { x: r1(lx), y: r1(y + 10), "class": "v-axis-text", "text-anchor": "end", "data-v": v }, g, labels[i]);
      });
      if (unit && t.ticks.length) mk("text", { x: r1(lx), y: r1(y0 - pos(t.ticks[t.ticks.length - 1]) - 34), "class": "v-axis-text v-axis-unit", "text-anchor": "end" }, g, unit);
    } else {
      mk("path", { "class": "v-axis-line", d: "M" + r1(x0) + "," + r1(y0) + "H" + r1(x0 + len) }, g);
      var ly = y0 + AXIS_TICK + AXIS_LABEL_GAP + 26;
      t.ticks.forEach(function (v, i) {
        var x = x0 + pos(v);
        tick += "M" + r1(x) + "," + r1(y0) + "V" + r1(y0 + AXIS_TICK);
        mk("text", { x: r1(x), y: r1(ly), "class": "v-axis-text", "text-anchor": "middle", "data-v": v }, g, labels[i]);
      });
      if (unit && t.ticks.length) {
        var lastX = x0 + pos(t.ticks[t.ticks.length - 1]);
        mk("text", { x: r1(lastX + textW(labels[labels.length - 1], 28) / 2 + 4), y: r1(ly), "class": "v-axis-text v-axis-unit", "text-anchor": "start" }, g, unit);
      }
    }
    if (tick) mk("path", { "class": "v-axis-tick", d: tick }, g);
    var b = c ? c.beat(o.b !== undefined && o.b !== null ? o.b : c.b0, "axis") : 0;
    fx(g, "fade", b, 0, REVEAL);
    if (c && c.desc) c.desc.push("값 축 " + labels[0] + "~" + labels[labels.length - 1] + unit);
    return { g: g, ticks: t.ticks, labels: labels, unit: unit, step: t.step, pos: pos };
  }

  // 0 기준 막대 배율. 막대형 원형은 이것만 쓴다(기준선을 자르는 옵션은 없다).
  // JSON min·base 가 0 이 아니거나 data-base 속성이 있으면 console.error 한 번 하고 0 에서 그린다(scene_check S10(a) 이 같은 경우를 FAIL 로 잡는다)
  // 돌려주는 값: {min: 0, max, frac(v) 0~1, len(v, L)}
  function barScale(c, values, opts) {
    opts = opts || {};
    var d = (c && c.data) || {};
    var fig = c && c.fig;
    var bad = [];
    if (d.min !== undefined && d.min !== null && num(d.min, 0) !== 0) bad.push("min " + d.min);
    if (d.base !== undefined && d.base !== null && num(d.base, NaN) !== 0) bad.push("base " + d.base);
    if (fig && fig.hasAttribute("data-base") && fig.getAttribute("data-base").trim() !== "0") bad.push('data-base="' + fig.getAttribute("data-base") + '"');
    if (bad.length && !(c && c._barZeroErr)) {
      if (c) c._barZeroErr = true;
      console.error("[vis] 막대는 0 에서 시작한다. 기준선을 자르는 옵션은 없다(" + bad.join(", ") + "). 0 에서 그린다", fig);
    }
    var max = num(opts.max, maxOf((values || []).map(function (v) { return num(v, 0); }))) || 1;
    return {
      min: 0,
      max: max,
      frac: function (v) { return Math.max(0, num(v, 0)) / max; },
      len: function (v, L) { return Math.max(0, num(v, 0)) / max * L; }
    };
  }

  // 닻 하나를 적는다. ref 는 "계열@항목". 좌표는 그 그림의 svg 좌표(viewBox 단위). 같은 이름이 또 오면 뒤의 것
  function anchorRef(c, ref, x, y) {
    c.anchors[String(ref)] = [x, y];
    return String(ref);
  }

  // ── compare: 합계에서 구성으로, 그리고 한 계열 강조 (visual-motion-lab compare) ──
  // data: {categories:[], series:[{name, values:[], tone?}], max?, suffix?, note?}
  // 속성: data-group="1"(쌓인 막대가 나란한 막대로 갈라지는 비트), data-start="stack|group", data-focus="2:계열이름"
  //       data-focus-by="series"(기본) | "category": category 면 data-focus 의 id 가 범주 이름이다(data-focus="1:12주").
  //       범주마다 막대·값·이름을 한 겹으로 감싸 계열이 하나여도 고른 구간만 남는다. 없는 범주 이름은 console.warn 한 번, 그 열쇠는 낮추지 않는다
  // 닻: 막대 윗변 가운데(끝 상태 자리)마다 "계열@범주"(DeckVis.anchor)
  // 요소에 걸린 CSS 길이 토큰(px)을 읽는다. 없거나 숫자가 아니면 기본값
  function cssPx(el, name, dflt) {
    var v = "";
    try { v = getComputedStyle(el).getPropertyValue(name).trim(); } catch (e) { v = ""; }
    var n = parseFloat(v);
    return isFinite(n) && n > 0 ? n : dflt;
  }

  // "이름=경로; 이름=경로" 를 {이름: 경로} 로. 비거나 틀린 조각은 건너뛴다
  function imgMap(v) {
    var out = {};
    String(v || "").split(";").forEach(function (part) {
      var k = part.indexOf("=");
      if (k <= 0) return;
      var name = part.slice(0, k).trim(), url = part.slice(k + 1).trim();
      if (name && url) out[name] = url;
    });
    return out;
  }
  function svgDefs(svg) {
    var d = svg.querySelector("defs");
    return d || mk("defs", {}, svg);
  }

  builders.compare = function (c, svg) {
    var d = c.data;
    var cats = d.categories || [];
    var ser = d.series || [];
    var ns = ser.length, nc = cats.length;
    if (!ns || !nc) throw new Error("compare 에 categories 와 series 가 필요하다");
    var G = c.attrB("data-group");
    var stack = G >= 0 || c.fig.getAttribute("data-start") === "stack";
    if (G >= 0 && G <= c.b0) G = Math.min(c.n - 1, c.b0 + 1);
    var B = c.b0;
    var suffix = d.suffix || "";
    var allVals = [];
    ser.forEach(function (s) { (s.values || []).forEach(function (v) { allVals.push(num(v, 0)); }); });
    var dec = decOf(allVals);
    var totals = cats.map(function (_, i) { return ser.reduce(function (m, s) { return m + num((s.values || [])[i], 0); }, 0); });
    var maxV = barScale(c, stack ? totals : allVals, { max: d.max }).max;
    var by = (c.fig.getAttribute("data-focus-by") || "series").trim();
    if (by !== "series" && by !== "category") { console.warn("[vis] data-focus-by 는 series 나 category 다(" + by + "). series 로 본다", c.fig); by = "series"; }
    var byCat = by === "category";
    if (byCat) {
      var known = {};
      cats.forEach(function (k) { known[String(k)] = true; });
      var unknown = [];
      c.focus.forEach(function (k) {
        if (!k.ids) return;
        var keep = k.ids.filter(function (id) { if (known[id]) return true; unknown.push(id); return false; });
        k.ids = keep.length ? keep : null;
      });
      if (unknown.length) console.warn("[vis] data-focus 의 범주 이름을 못 찾았다: " + unknown.join(", ") + " (범주: " + cats.join(", ") + "). 그 열쇠는 낮추지 않는다", c.fig);
      c.dimEnd = true;
    }
    var top = stack ? 104 : 64;
    var names = G >= 0 || !stack;
    // 범주 고르기에 계열이 하나면 막대마다 같은 계열 이름을 되풀이하지 않는다(값과 범주 이름만, 계열 이름은 제목·화면 읽기 글에)
    var oneSer = byCat && ns === 1;
    // data-series-names="first"(12/2): 막대 밑 계열 이름 대신 위쪽 범례 한 줄(색 칸 + 이름). 막대 밑이 비어 범주 이름이 바닥선 가까이 온다
    // 끝 화면이 나란한 막대인 차트만(쌓인 채 끝나는 차트는 제외. 쌓였다가 갈라지는 data-group 차트는 들어온다)
    var keyed = (c.fig.getAttribute("data-series-names") || "").trim() === "first" && !oneSer && !(stack && G < 0) && ns > 1;
    if (keyed) top = 104;   // 범례 줄 자리(쌓인 막대와 같은 높이). 가장 높은 막대의 값 글이 범례와 겹치지 않는다
    // 선택(12/2 사용자 "고깃배/여객선이면 숫자 위에 그 이미지를, 막대 안에 이미지를 넣어 느낌 있게"):
    //   data-series-images="고깃배=img/a.jpg; 여객선=img/b.jpg" 범례 색 칸을 사진 조각으로(아래 계열색 띠가 색을 잇는다). 범례 모드에서만
    //   data-bar-images="series" 또는 "이름=그림; …" 갈라진 뒤 막대 안에 사진이 비친다(막대 색 위에 겹침 섞기)
    var sImgs = imgMap(c.fig.getAttribute("data-series-images"));
    var bAttr = (c.fig.getAttribute("data-bar-images") || "").trim();
    var bImgs = bAttr === "series" ? sImgs : imgMap(bAttr);
    var chips = keyed && Object.keys(sImgs).length > 0;
    if (chips) top = 168;   // 사진 조각(56px)과 계열색 띠가 들어갈 자리
    var y0 = c.H - (names && !oneSer && !keyed ? 128 : 76);
    // 배율 묶음(data-scale-group, 12/11 slides-bar-floor): 같은 이름의 compare·facet 끼리 최댓값과 트랙 높이를 나눠 써서 px/단위가 같다.
    // 속성 없는 compare 는 이 줄을 그냥 지나간다(SVG 가 예전과 바이트까지 같다)
    if (c.fig.hasAttribute("data-scale-group")) {
      var own = compareFrame(c.fig, d, c.H);
      if (own.top !== top || own.y0 !== y0 || own.max !== maxV) console.error("[vis] 배율 묶음: compareFrame 이 그리는 값과 어긋났다(top " + own.top + "/" + top + ", y0 " + own.y0 + "/" + y0 + ", max " + own.max + "/" + maxV + ")", c.fig);
      var grp = scaleGroup(c, { max: maxV, track: y0 - top, unit: suffix });
      if (grp) { maxV = grp.max; top = y0 - grp.track; }
    }
    var sc = (y0 - top) / maxV;
    var cw = c.W / nc;
    // 막대 굵기 상한은 테마 토큰으로 바꿀 수 있다(12/2): --vis-bar-max(나란한 막대, 기본 170px), --vis-stack-max(쌓인 막대, 기본 260px).
    // 마감 테마(studio.css)는 가는 막대(64px)로 둔다. 칸을 다 채운 통 블록은 장면 사진과 따로 노는 기초 차트로 보였다(사용자 12/2)
    var barMax = cssPx(c.fig, "--vis-bar-max", 170), stackMax = cssPx(c.fig, "--vis-stack-max", 260);
    var sw = Math.min(cw * 0.46, stackMax);
    var gap = 14;
    var gw = Math.min((cw * 0.86 - (ns - 1) * gap) / ns, barMax);
    var gBars = mk("g", { "class": "v-bars" }, svg);
    var gText = mk("g", { "class": "v-texts" }, svg);
    // 선택(12/2): data-floor 는 막대가 서는 바닥에 머리카락 선을 긋는다(막대가 허공에서 자라지 않게).
    // data-series-names="first" 는 막대마다 붙던 계열 이름을 위쪽 범례 한 줄로 모은다(묶음마다 '고깃배 여객선' 을 되풀이하지 않는다).
    // 둘 다 속성을 단 장에서만 켜진다. 속성 없는 compare 의 SVG 는 예전과 바이트까지 같다(test_vis v1.1 스냅숏)
    if (c.fig.hasAttribute("data-floor")) {
      var floor = mk("line", { "class": "v-floor", x1: 0, y1: r1(y0), x2: r1(c.W), y2: r1(y0) }, gBars);
      fx(floor, "fade", B, 0, REVEAL);
    }
    if (keyed) {
      var skey = mk("g", { "class": "v-key v-key-series" }, svg);
      var skx = 0;
      ser.forEach(function (s, si) {
        var srow = placed(skey, skx, 0);
        // 범례 견본과 이름도 그 계열 막대가 낮아지는 비트에 같은 단계로 낮춘다(견본만 밝으면 고른 계열이 둘로 읽힌다)
        var url = chips ? sImgs[s.name] : null;
        if (url) {
          // 사진 조각 84x56(모서리 8) 아래에 계열색 띠 4px. 색이 계열을 잇고 사진이 무엇인지 말한다
          var cid = "vchip-" + c.id + "-" + si;
          var cp = mk("clipPath", { id: cid }, svgDefs(svg));
          mk("rect", { x: 0, y: 0, width: 84, height: 56, rx: 8 }, cp);
          var cm = wrapDim(c, srow, s.name, "mark");
          mk("image", { "class": "v-chip", href: url, x: 0, y: 0, width: 84, height: 56, preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#" + cid + ")" }, cm);
          mk("rect", { "class": "v-bar t-" + toneOf(s.tone, si), x: 0, y: 62, width: 84, height: 4, rx: 2 }, cm);
          label(wrapDim(c, srow, s.name, "text"), 100, 42, s.name, "v-small", "start");
          fx(srow, "fade", B, 0, REVEAL);
          skx += 100 + 28 * String(s.name).length * 0.95 + 56;
          return;
        }
        mk("rect", { "class": "v-bar t-" + toneOf(s.tone, si), x: 0, y: 12, width: 22, height: 22, rx: 4 }, wrapDim(c, srow, s.name, "mark"));
        label(wrapDim(c, srow, s.name, "text"), 36, 34, s.name, "v-small", "start");
        fx(srow, "fade", B, 0, REVEAL);
        skx += 36 + 28 * String(s.name).length * 0.95 + 44;
      });
    }

    cats.forEach(function (cat, i) {
      var cx = cw * (i + 0.5);
      var a = i * 0.12;
      // 막대는 범주 하나씩 바닥(y0)에서 자란다. 쌓인 조각도 함께 자라 틈이 생기지 않는다
      var grow = mk("g", { "class": "vis-growc", style: "--oy:" + r1(y0) + "px" }, gBars);
      fx(grow, "vis-growc", B, a, a + 0.75);
      // 범주 고르기: 막대와 글을 범주마다 한 겹씩(계열 고르기는 계열마다)
      var catBars = byCat ? wrapDim(c, grow, cat, "mark") : null;
      var catText = byCat ? wrapDim(c, gText, cat, "text") : null;
      var cum = 0;
      // 쌓인 상태에서 맨 위에 보이는 조각(값이 0 보다 큰 마지막 계열)
      var topSi = -1;
      ser.forEach(function (s, si) { if (num((s.values || [])[i], 0) > 0) topSi = si; });
      ser.forEach(function (s, si) {
        var v = num((s.values || [])[i], 0);
        var h = v * sc;
        var sx = cx - sw / 2, sy = y0 - cum * sc;
        var gx = cx - (ns * gw + (ns - 1) * gap) / 2 + si * (gw + gap);
        var from = stack ? [sx, sy, sw] : [gx, y0, gw];
        var to = G >= 0 ? [gx, y0, gw] : from;
        var tone = toneOf(s.tone, si);
        var host = byCat ? catBars : wrapDim(c, grow, s.name, "mark");
        // data-round(12/2): 막대 끝(위)만 둥글게. 막대는 폭 1 사각형을 배율로 늘리므로 사각형에 rx 를 주면 가로로 찌그러진다.
        // 배율이 없는 바깥 묶음(.v-cap)에 클립을 건다(vis.css .v-cap). 속성 없는 compare 의 SVG 는 예전과 같다
        // 막대마다 제 묶음(.v-ser)을 둔다. 고른 계열은 낮춤 겹이 없어 범주 묶음 전체에 빛이 걸려 이웃 회색 막대로 번졌다(12/2 심판 권고 3).
        // 쌓인 상태의 아래 조각(.v-cap-mid)은 모서리가 각진 채로 있다가 나란해지는 만큼(--k) 둥글어진다. 처음부터 둥글면 조각 사이 이음매에 쐐기가 파였다(권고 1)
        if (c.fig.hasAttribute("data-round")) {
          host = mk("g", { "class": "v-ser" }, host);
          var mid = stack && si < topSi;
          host = mk("g", { "class": mid ? "v-cap v-cap-mid" : "v-cap" }, host);
          if (mid) {
            if (G >= 0) fx(host, "vis-cap", G, a * 0.5, a * 0.5 + 0.7, { ease: "io3" });
            else host.style.setProperty("--k", "0");
          }
        }
        // 12/3: 사각형은 끝 폭(to[2]) 그대로 그리고 배율은 그 비율만 준다(폭 1 을 늘리면 움직이는 동안 가장자리가 번졌다)
        // data-round 를 고른 그림만 이 길로 간다. 속성 없는 compare 는 v1.1 직렬화와 바이트까지 같아야 한다(test_vis 계약)
        var round = c.fig.hasAttribute("data-round");
        var bw = round ? Math.max(1, to[2]) : 1;
        var mv = mk("g", { "class": "vis-morph", style: "--x0:" + r1(from[0]) + "px;--y0:" + r1(from[1]) + "px;--w0:" + (round ? (from[2] / bw).toFixed(5) : r2(from[2])) +
          ";--x1:" + r1(to[0]) + "px;--y1:" + r1(to[1]) + "px;--w1:" + (round ? (to[2] / bw).toFixed(5) : r2(to[2])) }, host);
        if (G >= 0) fx(mv, "vis-morph", G, a * 0.5, a * 0.5 + 0.7, { ease: "io3" });
        else still(mv);
        mk("rect", { "class": "v-bar t-" + tone, x: 0, y: r1(-h), width: round ? r2(bw) : 1, height: r1(Math.max(0, h)), "data-vis-id": s.name, "data-v": v }, mv);
        // data-bar-images: 끝 자리(나란한 막대)에 사진을 깔고 막대 모양으로 자른다. 갈라짐이 끝난 뒤(없으면 자란 뒤) 비쳐 나온다.
        // 클립 묶음(.v-cap) 안에 두면 그 묶음의 상자가 사진까지 넓어져 둥근 모서리 자리가 틀어진다. 그래서 한 겹 바깥(.v-ser)에 제 클립으로 둔다
        var bimg = bImgs[s.name];
        if (bimg && h > 0) {
          var rr = c.fig.hasAttribute("data-round") ? cssPx(c.fig, "--vis-bar-round", 8) : 0;
          var serHost = host.classList && host.classList.contains("v-cap") ? host.parentNode : host;
          var bid = "vbimg-" + c.id + "-" + si + "-" + i;
          var bcp = mk("clipPath", { id: bid }, svgDefs(svg));
          mk("rect", { x: r1(to[0]), y: r1(to[1] - h), width: r2(to[2]), height: r1(h + rr), rx: rr }, bcp);
          var bi = mk("image", { "class": "v-barimg", href: bimg, x: r1(to[0]), y: r1(to[1] - h), width: r2(to[2]), height: r1(h),
            preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#" + bid + ")" }, serHost);
          var bt = G >= 0 ? a * 0.5 + 0.7 : a + 0.75;
          fx(bi, "fade", G >= 0 ? G : B, bt, bt + REVEAL);
        }
        anchorRef(c, s.name + "@" + cat, to[0] + to[2] / 2, to[1] - Math.max(0, h));
        // 나란한 상태의 값과 계열 이름은 그 막대 바로 위·아래에 붙는다
        if (names) {
          var hostT = byCat ? catText : wrapDim(c, gText, s.name, "text");
          var vb = G >= 0 ? G : B;
          var vt = label(hostT, gx + gw / 2, y0 - h - 14, fmt(v, dec) + suffix, "v-val");
          fx(vt, G >= 0 ? "fade" : "fade count", vb, G >= 0 ? a * 0.5 + (round ? 0.72 : 0.35) : a + 0.1, G >= 0 ? a * 0.5 + (round ? 0.92 : 0.35 + REVEAL) : a + 0.85);
          if (!oneSer && !keyed) {
            var nt = label(hostT, gx + gw / 2, y0 + 42, s.name, "v-small");
            fx(nt, "fade", vb, G >= 0 ? 0.35 : a, (G >= 0 ? 0.35 : a) + REVEAL);
          }
        }
        c.desc.push(cat + " " + s.name + " " + fmt(v, dec) + suffix);
        cum += v;
      });
      // 쌓인 상태의 합계는 막대가 자라는 동안 함께 센다. 갈라지는 비트에 물러난다
      if (stack) {
        var tt = label(byCat ? catText : gText, cx, y0 - totals[i] * sc - 16, fmt(totals[i], dec) + suffix, "v-val");
        fx(tt, "fade count", B, a + 0.1, a + 0.85, { out: G });
      }
      var ct = label(byCat ? catText : gText, cx, y0 + (names && !oneSer && !keyed ? 92 : 48), cat, "v-cat");
      fx(ct, "fade", B, 0, REVEAL);
    });

    // 쌓인 상태에는 계열 이름을 붙일 자리가 없어 막대와 같은 색 사각형으로 짝을 짓는다(나란해지면 물러난다).
    // 범례 모드(keyed)면 처음부터 끝까지 남는 범례가 이미 있으니 이 범례는 만들지 않는다
    if (stack && !keyed) {
      var key = mk("g", { "class": "v-key" }, svg);
      var kx = 0;
      ser.forEach(function (s, si) {
        var row = placed(key, kx, 0);
        mk("rect", { "class": "v-bar t-" + toneOf(s.tone, si), x: 0, y: 10, width: 26, height: 26 }, row);
        label(row, 40, 34, s.name, "v-small", "start");
        fx(row, "fade", B, 0, REVEAL, { out: G });
        kx += 40 + 28 * String(s.name).length * 0.95 + 48;
      });
    }
    note(c);
  };

  // ── 배율 묶음(data-scale-group, v1.3 2026-12-11, 참조 장부 slides-bar-floor) ─────────────
  // 왜: 한 장에 막대 그림을 둘 두거나 이어진 장에서 같은 값을 다시 그리면 그림마다 제 최댓값으로 늘어나 같은 값이 다른 길이가 된다.
  //   막대 길이가 값이라는 약속이 그림 사이에서 깨진다(Claude Slides 형 'slides-bar-floor': 한 바닥선과 한 배율, 여러 묶음도 같은 트랙 높이,
  //   값은 막대 위, 범주는 트랙 아래).
  // 계약: <figure class="vis" data-vis="compare|facet" data-scale-group="이름">. 문서 전체(다른 장 포함)에서 같은 이름을 단 그림끼리
  //   최댓값은 가장 큰 값, 트랙 높이(바닥선에서 가장 큰 값의 막대 윗변까지)는 가장 짧은 트랙을 나눠 쓴다. 그래서 px/단위가 모두 같다.
  //   그림 높이(data-h)를 같게 두면 바닥선 y 도 같다. 바닥선은 그림마다 제 자리(compare 는 범주 이름 자리 위)에 그대로 선다.
  //   묶음에 든 그림에는 data-scale-px(px/단위, 소수 넷째 자리)를 단다(시험·검수가 읽는다).
  // 알림: 그림이 하나뿐인 묶음, 단위(suffix)가 다른 그림, 묶음에 못 드는 원형(compare·facet 의 막대 말고는)은 console.warn 한 번.
  var scaleFrames = {};
  var groupWarned = {};

  function warnOnce(key, msg, el) {
    if (groupWarned[key]) return;
    groupWarned[key] = true;
    console.warn(msg, el);
  }

  // 그림의 JSON 과 디자인 크기(context 와 같은 규칙). 못 읽으면 null
  function figData(fig) {
    var raw = fig.querySelector(':scope > script[type="application/json"]');
    var text = raw ? raw.textContent : fig.getAttribute("data-data");
    var data = {};
    try { if (text && text.trim()) data = JSON.parse(text); } catch (e) { return null; }
    return {
      data: data,
      W: Math.max(40, num(fig.getAttribute("data-w"), data.w || 1400)),
      H: Math.max(40, num(fig.getAttribute("data-h"), data.h || 600))
    };
  }

  // compare 의 바닥선·트랙·최댓값을 그리지 않고 낸다. builders.compare 의 top·y0·maxV 와 같은 식이다(어긋나면 compare 가 console.error)
  function compareFrame(fig, d, H) {
    var cats = d.categories || [];
    var ser = d.series || [];
    var hasG = fig.hasAttribute("data-group");
    var stack = hasG || fig.getAttribute("data-start") === "stack";
    var byCat = (fig.getAttribute("data-focus-by") || "series").trim() === "category";
    var oneSer = byCat && ser.length === 1;
    var keyed = (fig.getAttribute("data-series-names") || "").trim() === "first" && !oneSer && !(stack && !hasG) && ser.length > 1;
    var names = hasG || !stack;
    var chips = keyed && Object.keys(imgMap(fig.getAttribute("data-series-images"))).length > 0;
    var top = chips ? 168 : keyed ? 104 : stack ? 104 : 64;
    var y0 = H - (names && !oneSer && !keyed ? 128 : 76);
    var vals = [];
    ser.forEach(function (s) { (s.values || []).forEach(function (v) { vals.push(num(v, 0)); }); });
    var totals = cats.map(function (_, i) { return ser.reduce(function (m, s) { return m + num((s.values || [])[i], 0); }, 0); });
    var max = num(d.max, maxOf(stack ? totals : vals)) || 1;
    return { top: top, y0: y0, max: max, track: y0 - top, unit: String(d.suffix || "") };
  }
  scaleFrames.compare = function (fig, d, W, H) { return compareFrame(fig, d, H); };

  // own = {max, track, unit}: 이 그림이 혼자일 때의 값. 돌려주는 값: {max, track, n} 또는 null(속성 없음)
  function scaleGroup(c, own) {
    var name = (c.fig.getAttribute("data-scale-group") || "").trim();
    if (!name) return null;
    var maxs = [own.max], tracks = [own.track], units = [String(own.unit || "")];
    var list = document.querySelectorAll(".vis[data-scale-group]");
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f === c.fig || (f.getAttribute("data-scale-group") || "").trim() !== name) continue;
      var kind = (f.getAttribute("data-vis") || "").trim();
      var frame = scaleFrames[kind];
      if (!frame) {
        warnOnce(name + "|kind|" + kind, "[vis] 배율 묶음 " + name + ": " + kind + " 는 묶음에 들지 못한다(compare 와 막대 facet 만). 그 그림은 빼고 잰다", f);
        continue;
      }
      var fd = figData(f);
      var r = null;
      try { r = fd ? frame(f, fd.data, fd.W, fd.H) : null; } catch (err) { r = null; }
      if (!r) {
        warnOnce(name + "|skip|" + i, "[vis] 배율 묶음 " + name + ": 이 그림의 배율을 못 읽어 빼고 잰다(데이터 오류이거나 line facet)", f);
        continue;
      }
      maxs.push(r.max);
      tracks.push(r.track);
      units.push(String(r.unit || ""));
    }
    if (maxs.length < 2) warnOnce(name + "|one", "[vis] 배율 묶음 " + name + " 에 그림이 하나뿐이다. 같은 data-scale-group 을 단 compare·facet 이 둘 이상이어야 배율을 나눈다", c.fig);
    var uniq = units.filter(function (u, k) { return units.indexOf(u) === k; });
    if (uniq.length > 1) warnOnce(name + "|unit", "[vis] 배율 묶음 " + name + " 에 단위가 다른 그림이 있다(" + uniq.map(function (u) { return u || "단위 없음"; }).join(", ") + "). 단위가 다른 값의 길이는 견줄 수 없다", c.fig);
    var out = { max: maxOf(maxs), track: minOf(tracks), n: maxs.length };
    c.fig.setAttribute("data-scale-px", (out.track / out.max).toFixed(4));
    return out;
  }

  // ── diagram: 고정한 도해를 비트마다 확장하고(expand), 구간으로 확대하고(focus), 한 마디를 고른다 ──
  // data: {nodes:[{id,label,x?,y?,w?,h?,row?,col?,parent?,b?,accent?}],
  //        edges:[{from,to,route?,label?,dashed?,b?,side?,head?,points?}], regions:[{id,label,x,y,w,h,b?}],
  //        layout?:"tree", rows?, rowH?(120), cols?, colX0?, nodeW?, gapX?, lanes?:["이름",...], arrows?:false}
  // 자리: x/y/w/h 를 직접 주거나, row(행 표)·col(열 표)로 주거나, layout:"tree" 로 parent 를 따라 자동으로 놓는다.
  // 선: 상자를 먼저 놓고 선은 상자 변의 가운데 점에서 가운데 점으로 잇는다(손 좌표 없음). route 는 아래 연결선 절을 본다.
  // points(손 좌표)는 예전 덱을 위해 남겼다. 새 덱에는 쓰지 않는다(DeckVis.check 가 끝점을 잡아낸다)
  // 속성: data-zoom="1:구역id; 3:all", data-focus="2:마디id", data-crumbs="0:전체 경로; 1:전체 경로 > 처리 구간"
  builders.diagram = function (c, svg) {
    var d = c.data;
    var nodes = d.nodes || [];
    var edges = (d.edges || []).slice();
    var regions = d.regions || [];
    var top = c.fig.hasAttribute("data-crumbs") ? 64 : 0;
    var VW = c.W, VH = c.H - top;
    var lay = placeNodes(d, nodes, VW, VH);
    var byId = {};
    nodes.concat(regions).forEach(function (n) { byId[n.id] = n; });
    // 나무 배치는 부모와 자식을 버스로 잇는다(따로 적은 선이 있으면 그것을 쓴다)
    if (lay.tree) {
      nodes.forEach(function (n) {
        if (!n.parent || !byId[n.parent]) return;
        var has = edges.some(function (e) { return e.from === n.parent && e.to === n.id; });
        if (!has) edges.push({ from: n.parent, to: n.id, route: "bus" });
      });
    }
    var B = c.b0;
    nodes.forEach(function (n) { n._b = c.beat(n.b !== undefined ? n.b : B, "node " + n.id); });
    regions.forEach(function (r) { r._b = c.beat(r.b !== undefined ? r.b : B, "region " + r.id); });
    // 마디는 비트 안에서 차례로 0.06초씩 늦게 들어온다. 선은 잇는 상자가 다 들어온 뒤에 그린다
    var rank = {};
    nodes.forEach(function (n) {
      var k = rank[n._b] || 0;
      rank[n._b] = k + 1;
      n._a = Math.min(0.3, k * 0.06);
      n._z = n._a + NODE_IN;
    });
    edges.forEach(function (e) {
      var fb = byId[e.from] ? byId[e.from]._b : B, tb = byId[e.to] ? byId[e.to]._b : B;
      var need = Math.max(fb, tb);
      var want = e.b !== undefined ? parseInt(e.b, 10) || 0 : need;
      if (want < need) console.warn("[vis] 선 " + e.from + ">" + e.to + " 의 비트 " + want + " 가 잇는 상자보다 앞서 " + need + " 로 늦춘다", c.fig);
      e._b = c.beat(Math.max(want, need), "edge");
    });

    var frame = mk("g", { transform: "translate(0," + top + ")" }, svg);

    // 확대 사슬: 바깥 g 가 첫 확대, 안쪽 g 가 이전 확대에서 다음 확대로 가는 상대 변환이다(곱하면 다음 확대와 같다)
    var world = frame;
    var prev = { s: 1, tx: 0, ty: 0 };
    parseKeys(c.fig.getAttribute("data-zoom") || d.zoom || "").forEach(function (k) {
      var b = c.beat(k.b, "data-zoom");
      var T = { s: 1, tx: 0, ty: 0 };
      var t = k.ids && byId[k.ids[0]];
      if (t) {
        var pad = 40;
        var bw = t.w + pad * 2, bh = t.h + pad * 2;
        var s = Math.min(2.4, Math.min(VW / bw, VH / bh) * 0.92);
        T = { s: s, tx: VW / 2 - (t.x + t.w / 2) * s, ty: VH / 2 - (t.y + t.h / 2) * s };
      }
      var rel = { s: T.s / prev.s, tx: (T.tx - prev.tx) / prev.s, ty: (T.ty - prev.ty) / prev.s };
      var z = mk("g", { "class": "vis-zoom", style: "--tx:" + r1(rel.tx) + "px;--ty:" + r1(rel.ty) + "px;--s:" + r2(rel.s * 1000) / 1000 }, world);
      fx(z, "vis-zoom", b, 0, 1.0, { ease: "io3" });
      world = z;
      prev = T;
    });

    regions.forEach(function (r) {
      var rg = mk("g", { "class": "v-region" }, world);
      mk("rect", { x: r.x, y: r.y, width: r.w, height: r.h, "class": "v-region-box" }, wrapDim(c, rg, r.id, "line"));
      if (r.label) label(wrapDim(c, rg, r.id, "text"), r.x + 22, r.y + 42, r.label, "v-small", "start");
      fx(rg, "fade", r._b, 0, REVEAL);
    });

    // 기하 기록: 자체 검사(DeckVis.check)와 시험이 읽는다. 좌표는 도해 안(확대 전) 좌표다
    var geo = { W: VW, H: VH, byId: {}, boxes: [], paths: [], busPts: [], labels: [], rules: [], heads: [], texts: [], nodeTexts: [], rows: lay.tops, rowH: lay.rowH };
    nodes.forEach(function (n) {
      var bx = { id: n.id, x: n.x, y: n.y, w: n.w, h: n.h };
      geo.boxes.push(bx);
      geo.byId[n.id] = bx;
    });

    // 헤엄줄(swimlane): 줄 이름은 왼쪽 열, 줄 사이 가는 선은 두 줄 틈의 가운데. 상자·색 면을 깔지 않는다
    var lanes = d.lanes || [];
    if (lanes.length && lay.tops) {
      var lg = mk("g", { "class": "v-lanes" }, world);
      lanes.forEach(function (ln, i) {
        var o = typeof ln === "string" ? { label: ln, row: i } : ln;
        var row = num(o.row, i);
        if (lay.tops[row] === undefined) return;
        var ly = lay.tops[row] + lay.rowH / 2;
        var t = label(lg, 0, ly + 10, o.label, "v-cat v-lane-text", "start");
        fx(t, "fade", B, 0, REVEAL);
        geo.texts.push({ el: t, est: { x: 0, y: ly - 20, w: textW(o.label, 30), h: 40 } });
        if (lay.tops[row + 1] !== undefined && i < lanes.length - 1) {
          var ry = r1((lay.tops[row] + lay.rowH + lay.tops[row + 1]) / 2);
          var rule = mk("path", { "class": "v-lane-rule", d: "M0," + ry + "H" + r1(VW) }, lg);
          fx(rule, "fade", B, 0, REVEAL);
          geo.rules.push({ pts: [[0, ry], [VW, ry]] });
        }
      });
    }

    var links = mk("g", { "class": "v-links" }, world);
    var heads = d.arrows !== false;

    // 1) 버스(나무 결합): 부모 아래 가운데에서 내려와 자식 줄 윗변 C 의 24px 위(C-24)에서 막대로 펼치고, 자식마다 짧게 내려간다
    var groups = {};
    var order = [];
    edges.forEach(function (e) {
      if (e.route !== "bus") return;
      var P = byId[e.from], K = byId[e.to];
      if (!P || !K) return;
      var key = e.from + "|" + r1(K.y);
      if (!groups[key]) { groups[key] = { P: P, kids: [] }; order.push(key); }
      groups[key].kids.push({ e: e, K: K });
    });
    order.forEach(function (key, gi) {
      var G = groups[key];
      var P = G.P;
      var C = G.kids[0].K.y;
      var busY = r1(C - BUS_RISE);
      var px = P.x + P.w / 2, pb = P.y + P.h;
      if (busY - pb < LEG_MIN) {
        // 줄 틈이 좁아 버스가 안 들어간다. 자식마다 따로 잇는다(조용히 넘기지 않는다)
        console.warn("[vis] " + P.id + " 아래 줄 틈이 좁아 버스 대신 낱선으로 잇는다", c.fig);
        G.kids.forEach(function (k) { k.e.route = "auto"; });
        return;
      }
      var gid = "bus" + gi;
      var dropB = Math.min.apply(null, G.kids.map(function (k) { return k.e._b; }));
      var t0Of = function (b) {
        var t = P._b === b ? P._z : 0;
        G.kids.forEach(function (k) { if (k.K._b === b) t = Math.max(t, k.K._z); });
        return t;
      };
      var dropT = t0Of(dropB);
      var dropPts = [[px, pb], [px, busY]];
      drawPath(c, links, geo, { id: P.id, edge: P.id + ">*", pts: dropPts, b: dropB, a: dropT, z: dropT + 0.2, ease: "io3" });
      geo.paths.push({ from: P.id, to: null, kind: "bus", group: gid, pts: dropPts });
      geo.busPts.push([px, busY]);
      // 막대: 부모 x 에서 양쪽으로. 조각마다 그 조각이 처음 필요한 비트에 그린다
      [1, -1].forEach(function (side) {
        var list = G.kids.filter(function (k) { var x = k.K.x + k.K.w / 2; return side > 0 ? x > px + 0.5 : x < px - 0.5; });
        list.sort(function (a, b) { return Math.abs(a.K.x - px) - Math.abs(b.K.x - px); });
        var segs = [];
        var from = px;
        list.forEach(function (k, i) {
          var x = k.K.x + k.K.w / 2;
          var bb = Math.min.apply(null, list.slice(i).map(function (q) { return q.e._b; }));
          segs.push({ x0: from, x1: x, b: bb, id: P.id + ">" + k.K.id });
          from = x;
        });
        // 같은 비트의 조각은 한 줄처럼 이어서 자란다(0.3초)
        var byB = {};
        segs.forEach(function (s) { (byB[s.b] = byB[s.b] || []).push(s); });
        Object.keys(byB).forEach(function (bk) {
          var arr = byB[bk];
          var b = +bk;
          var tb = t0Of(b) + (b === dropB ? 0.18 : 0);
          var total = arr.reduce(function (m, s) { return m + Math.abs(s.x1 - s.x0); }, 0) || 1;
          var cum = 0;
          arr.forEach(function (s) {
            var len = Math.abs(s.x1 - s.x0);
            var pts = [[s.x0, busY], [s.x1, busY]];
            drawPath(c, links, geo, { id: s.id, edge: P.id + ">*", pts: pts, b: b, a: tb + 0.3 * cum / total, z: tb + 0.3 * (cum + len) / total, ease: "lin" });
            geo.paths.push({ from: P.id, to: null, kind: "bus", group: gid, pts: pts });
            geo.busPts.push([s.x1, busY]);
            cum += len;
          });
        });
      });
      // 자식마다 짧은 내림(C-24 에서 C 로). 화살촉은 모든 선과 같은 크기
      G.kids.forEach(function (k) {
        var kx = k.K.x + k.K.w / 2;
        var b = k.e._b;
        var tb = t0Of(b) + (b === dropB ? 0.18 : 0);
        var pts = [[kx, busY], [kx, C]];
        drawPath(c, links, geo, { id: P.id + ">" + k.K.id, edge: P.id + ">" + k.K.id, pts: pts, b: b, a: tb + 0.3, z: tb + 0.42, ease: "io3", head: heads });
        geo.paths.push({ from: P.id, to: k.K.id, kind: "bus", group: gid, pts: pts });
        if (k.e.label) console.warn("[vis] 버스 선에는 표지 글을 달지 않는다: " + k.e.label, c.fig);
      });
    });

    // 2) 낱선: 경로 종류를 골라 상자를 피하고 다른 선과 겹치지 않는 길을 찾는다
    var pending = [];
    edges.forEach(function (e, i) {
      if (e.route === "bus") return;
      var A = byId[e.from], Bn = byId[e.to];
      var pts, kind;
      if (e.points) {
        pts = e.points.map(function (p) { return [num(p[0], 0), num(p[1], 0)]; });
        kind = "points";
      } else {
        if (!A || !Bn || !geo.byId[e.from] || !geo.byId[e.to]) { console.error("[vis] 선의 끝 상자를 못 찾았다", e.from, e.to, c.fig); return; }
        var rt = routeEdge(e, geo.byId[e.from], geo.byId[e.to], geo);
        pts = rt.pts;
        kind = rt.kind;
        if (rt.problems.length) console.warn("[vis] " + e.from + ">" + e.to + " 깨끗한 길이 없다: " + rt.problems.join("; "), c.fig);
      }
      var t0 = 0;
      if (A && A._b === e._b && A._z !== undefined) t0 = Math.max(t0, A._z);
      if (Bn && Bn._b === e._b && Bn._z !== undefined) t0 = Math.max(t0, Bn._z);
      geo.paths.push({ from: e.from, to: e.to, kind: kind, group: "e" + i, pts: pts, dashed: !!e.dashed });
      drawPath(c, links, geo, { id: e.from + ">" + e.to, edge: e.from + ">" + e.to, pts: pts, b: e._b, a: t0, z: t0 + EDGE_LEN, ease: "io3", head: heads && e.head !== false, dashed: !!e.dashed, mask: c.id + "-e" + i });
      if (e.label) pending.push({ e: e, pts: pts, b: e._b, t0: t0 });
    });

    nodes.forEach(function (n) {
      // 등장(fade)은 마디 전체에, 고르기 낮춤은 선과 글에 따로 건다(겹치면 글이 0.28 x 0.74 로 너무 낮아진다)
      var ng = mk("g", { "class": "v-node" + (n.accent ? " is-accent" : ""), "data-node": n.id }, world);
      mk("rect", { x: n.x, y: n.y, width: n.w, height: n.h, "class": "v-node-box" }, wrapDim(c, ng, n.id, "line"));
      var gt = wrapDim(c, ng, n.id, "text");
      var nt = label(gt, n.x + n.w / 2, n.y + n.h / 2 + 11, n.label || n.id, "v-node-text");
      geo.nodeTexts.push({ id: n.id, el: nt });
      fx(ng, "fade", n._b, n._a, n._z);
      // 고른 마디는 강조색 겹선이 켜진다
      focusSpans(c, n.id).forEach(function (span) {
        var ring = mk("rect", { x: n.x - 6, y: n.y - 6, width: n.w + 12, height: n.h + 12, "class": "v-focus-ring" }, world);
        fx(ring, "fade", span.from, 0.2, 0.2 + REVEAL, { out: span.to });
      });
      c.desc.push(n.label || n.id);
    });

    // 3) 선 표지 글: 모든 선을 놓은 뒤에 자리를 고른다(선·상자·다른 글에서 8px 이상, 어림값에는 여유를 더 둔다)
    if (pending.length) {
      var lgp = mk("g", { "class": "v-edge-labels" }, world);
      pending.forEach(function (q) {
        var r = placeLabel(q.e.label, q.pts, geo);
        if (r.problem) console.warn("[vis] 선 표지 '" + q.e.label + "' 를 비켜 놓을 자리가 없다", c.fig);
        var host = wrapDim(c, lgp, q.e.from + ">" + q.e.to, "text");
        var t = mk("text", { x: r1(r.x + r.w / 2), y: r1(r.y + r.h / 2 + LABEL_SIZE * 0.36), "class": "v-edge-label", "text-anchor": "middle" }, host, q.e.label);
        fx(t, "fade", q.b, q.t0 + EDGE_LEN * 0.8, q.t0 + EDGE_LEN * 0.8 + 0.3);
        geo.labels.push({ el: t, est: r, text: q.e.label, edge: q.e.from + ">" + q.e.to });
        c.desc.push(q.e.label);
      });
    }

    // 지금 보는 자리(빵부스러기). 비트마다 문장 하나가 켜지고 다음 문장이 오면 물러난다. 확대 밖에 고정한다
    var crumbs = parseKeysRaw(c.fig.getAttribute("data-crumbs") || "");
    crumbs.forEach(function (k, j) {
      var b = c.beat(k.b, "data-crumbs");
      var next = j + 1 < crumbs.length ? c.beat(crumbs[j + 1].b) : -1;
      var t = label(svg, 0, 36, k.text, "v-crumb", "start");
      fx(t, "fade", b, j ? 0.3 : 0, (j ? 0.3 : 0) + REVEAL, { out: next, outLen: 0.25 });
    });
    c.fig.__visGeo = geo;
    note(c);
  };

  // ── 연결선(connectors) ────────────────────────────────────────────────
  // 규칙(Claude Slides 도해 규칙의 뜻만 옮김, 코드는 가져오지 않았다)
  // - 상자를 먼저 놓고, 선은 상자 변의 가운데 점에서 가운데 점으로 잇는다. 끝점은 상자 사각형에서 계산한다(손 좌표 없음)
  // - route: straight(한 줄, 가운데가 맞을 때만) | hv(가로 뒤 세로) | vh(세로 뒤 가로) | elbow(가로-세로-가로)
  //   | loop(바깥 띠로 돌아 되돌아감, side:"top|bottom") | bus(나무 결합) | auto(기본)
  // - elbow 는 가로 거리 >= 세로 거리이고 두 상자 사이 틈이 96px 이상일 때만 쓴다. 아니면 hv, vh, 세 토막(세로-가로-세로)으로 물러난다
  // - 다리는 줄·열 사이 틈으로만 다닌다. 상자를 지나거나 상자 변을 따라가지 않고, 잇지 않는 상자와는 8px 이상 떨어진다
  // - 표지 글은 선과 상자에서 8px 이상 떨어진다. 화살촉은 모든 선에서 같은 크기다
  var NODE_IN = 0.45;     // 마디가 들어오는 길이
  var EDGE_LEN = 0.5;     // 선 하나가 그려지는 길이
  var HEAD = 14;          // 화살촉 길이(모든 선 공통)
  var CLEAR = 8;          // 선과 잇지 않는 상자, 표지 글과 선·상자 사이 최소 간격
  var ELBOW_GAP = 96;     // elbow 를 허락하는 최소 틈
  var BUS_RISE = 24;      // 버스 막대 = 자식 줄 윗변 C - 24
  var LOOP_OUT = 72;      // 되돌림 선의 바깥 띠가 상자 무리에서 떨어진 거리
  var LEG_MIN = 16;       // 꺾이기 전 최소 다리 길이
  var LABEL_SIZE = 28;    // 선 표지 글 크기(1920 기준 하한)

  // 행 표: n 줄, 줄 높이 h 를 높이 H 에 고르게 편다. 700 높이 3줄(120)이면 윗변 0, 290, 580
  function rowTops(n, H, h) {
    n = Math.max(1, n | 0);
    if (n === 1) return [r1((H - h) / 2)];
    var out = [];
    for (var i = 0; i < n; i++) out.push(r1(i * (H - h) / (n - 1)));
    return out;
  }

  // 나무 배치: 잎은 왼쪽부터 같은 폭의 칸을 하나씩 차지하고, 부모는 첫 자식과 끝 자식 가운데 위에 선다.
  // 줄은 행 표를 따른다. 상자 사이는 32px 이상 띄운다
  function treeLayout(nodes, W, H, opt) {
    opt = opt || {};
    var byId = {}, kids = {}, roots = [];
    nodes.forEach(function (n) { byId[n.id] = n; });
    nodes.forEach(function (n) {
      if (n.parent && byId[n.parent]) (kids[n.parent] = kids[n.parent] || []).push(n);
      else roots.push(n);
    });
    var depth = 0;
    var seen = {};
    function setDepth(n, dd) {
      if (seen[n.id]) throw new Error("나무에 고리가 있다: " + n.id);
      seen[n.id] = true;
      n._depth = dd;
      depth = Math.max(depth, dd);
      (kids[n.id] || []).forEach(function (k) { setDepth(k, dd + 1); });
    }
    roots.forEach(function (r) { setDepth(r, 0); });
    var rowH = num(opt.rowH, 120);
    var rows = Math.max(depth + 1, num(opt.rows, 0));
    var tops = rowTops(rows, H, rowH);
    var leaves = 0;
    function slot(n) {
      var ks = kids[n.id] || [];
      if (!ks.length) { n._cx = leaves++; return; }
      ks.forEach(slot);
    }
    roots.forEach(slot);
    var slotW = W / Math.max(1, leaves);
    var gapX = Math.max(32, num(opt.gapX, 48));
    var nodeW = Math.min(num(opt.nodeW, 360), slotW - gapX);
    if (nodeW < 80) console.warn("[vis] 나무 잎이 많아 상자 폭이 " + r1(nodeW) + "px 로 좁다");
    function place(n) {
      var ks = kids[n.id] || [];
      if (!ks.length) n._cx = slotW * (n._cx + 0.5);
      else {
        ks.forEach(place);
        n._cx = (ks[0]._cx + ks[ks.length - 1]._cx) / 2;
      }
      if (n.w === undefined) n.w = r1(nodeW);
      if (n.h === undefined) n.h = rowH;
      if (n.x === undefined) n.x = r1(n._cx - n.w / 2);
      if (n.y === undefined) n.y = tops[n._depth];
    }
    roots.forEach(place);
    var gap = tops.length > 1 ? tops[1] - tops[0] - rowH : Infinity;
    if (gap < BUS_RISE + LEG_MIN + 8) console.warn("[vis] 나무 줄 틈 " + r1(gap) + "px 가 버스(C-24)에 좁다");
    return { rows: rows, tops: tops, rowH: rowH, slotW: slotW, nodeW: nodeW, kids: kids };
  }

  // 마디 자리 정하기: 나무, 행·열 표, 직접 좌표 순
  function placeNodes(d, nodes, W, H) {
    var rowH = num(d.rowH, 120);
    var info = { tree: null, tops: null, rowH: rowH };
    if (d.layout === "tree") {
      info.tree = treeLayout(nodes, W, H, { rows: d.rows, rowH: rowH, nodeW: d.nodeW, gapX: d.gapX });
      info.tops = info.tree.tops;
    } else {
      var maxRow = -1;
      nodes.forEach(function (n) { if (n.row !== undefined) maxRow = Math.max(maxRow, num(n.row, 0)); });
      if (maxRow >= 0 || d.rows) info.tops = rowTops(Math.max(maxRow + 1, num(d.rows, 0)), H, rowH);
      var cols = num(d.cols, 0), x0 = num(d.colX0, 0);
      var pitch = cols ? (W - x0) / cols : 0;
      var nw = num(d.nodeW, pitch ? Math.min(360, pitch - 64) : 280);
      nodes.forEach(function (n) {
        if (n.row !== undefined && n.y === undefined) {
          n.y = info.tops[num(n.row, 0)];
          if (n.h === undefined) n.h = rowH;
        }
        if (n.col !== undefined && n.x === undefined && cols) {
          if (n.w === undefined) n.w = nw;
          n.x = r1(x0 + pitch * (num(n.col, 0) + 0.5) - n.w / 2);
        }
      });
    }
    nodes.forEach(function (n) {
      ["x", "y", "w", "h"].forEach(function (k) {
        var v = num(n[k], NaN);
        if (!isFinite(v)) throw new Error("마디 " + n.id + " 의 " + k + " 가 없다(좌표, row/col, layout:tree 중 하나로 준다)");
        n[k] = v;
      });
    });
    return info;
  }

  function cxOf(b) { return b.x + b.w / 2; }
  function cyOf(b) { return b.y + b.h / 2; }
  // 변의 가운데 점: t 위, b 아래, l 왼쪽, r 오른쪽
  function mid(b, side) {
    if (side === "t") return [cxOf(b), b.y];
    if (side === "b") return [cxOf(b), b.y + b.h];
    if (side === "l") return [b.x, cyOf(b)];
    return [b.x + b.w, cyOf(b)];
  }
  function isH(p, q) { return Math.abs(p[1] - q[1]) < 0.01; }
  function isV(p, q) { return Math.abs(p[0] - q[0]) < 0.01; }

  // 선분이 사각형(pad 만큼 키운) 안쪽을 지나는가. 경계에 닿기만 하면 지나지 않는다(eps 는 반올림 여유)
  function segHitsRect(p, q, r, pad, eps) {
    var e = eps === undefined ? 0.5 : eps;
    var x0 = r.x - pad, x1 = r.x + r.w + pad, y0 = r.y - pad, y1 = r.y + r.h + pad;
    if (isH(p, q)) {
      var a = Math.min(p[0], q[0]), b = Math.max(p[0], q[0]);
      return p[1] > y0 + e && p[1] < y1 - e && b > x0 + e && a < x1 - e;
    }
    if (isV(p, q)) {
      var c0 = Math.min(p[1], q[1]), c1 = Math.max(p[1], q[1]);
      return p[0] > x0 + e && p[0] < x1 - e && c1 > y0 + e && c0 < y1 - e;
    }
    // 비스듬한 선(손 좌표 경로): 촘촘히 짚어 본다
    for (var i = 1; i < 64; i++) {
      var t = i / 64, X = p[0] + (q[0] - p[0]) * t, Y = p[1] + (q[1] - p[1]) * t;
      if (X > x0 + e && X < x1 - e && Y > y0 + e && Y < y1 - e) return true;
    }
    return false;
  }

  // 선분이 상자 변 위를 따라가는가(변과 한 줄에 겹친 길이가 1px 넘음)
  function segAlongRect(p, q, r) {
    var e = 0.6;
    if (isH(p, q)) {
      var a = Math.min(p[0], q[0]), b = Math.max(p[0], q[0]);
      return (Math.abs(p[1] - r.y) < e || Math.abs(p[1] - r.y - r.h) < e) && Math.min(b, r.x + r.w) - Math.max(a, r.x) > 1;
    }
    if (isV(p, q)) {
      var c0 = Math.min(p[1], q[1]), c1 = Math.max(p[1], q[1]);
      return (Math.abs(p[0] - r.x) < e || Math.abs(p[0] - r.x - r.w) < e) && Math.min(c1, r.y + r.h) - Math.max(c0, r.y) > 1;
    }
    return false;
  }

  // 두 선분이 같은 줄(6px 안)에서 1px 넘게 겹치는가. 수직으로 엇갈리는 것은 괜찮다
  function segOverlap(p, q, s, t) {
    if (isH(p, q) && isH(s, t) && Math.abs(p[1] - s[1]) < 6) {
      return Math.min(Math.max(p[0], q[0]), Math.max(s[0], t[0])) - Math.max(Math.min(p[0], q[0]), Math.min(s[0], t[0])) > 1;
    }
    if (isV(p, q) && isV(s, t) && Math.abs(p[0] - s[0]) < 6) {
      return Math.min(Math.max(p[1], q[1]), Math.max(s[1], t[1])) - Math.max(Math.min(p[1], q[1]), Math.min(s[1], t[1])) > 1;
    }
    return false;
  }

  function rectsHit(a, b, pad) {
    return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  }

  function eachSeg(pts, fn) { for (var i = 0; i < pts.length - 1; i++) fn(pts[i], pts[i + 1], i); }

  // 한 길이 어기는 것들. group 이 같은 선(한 버스의 조각들)끼리는 겹침을 보지 않는다. against 는 겹침을 볼 선 목록
  function pathProblems(pts, fromId, toId, group, geo, against) {
    var out = [];
    var others = against || geo.paths;
    eachSeg(pts, function (p, q) {
      if (!isH(p, q) && !isV(p, q)) out.push("비스듬한 다리");
      geo.boxes.forEach(function (bx) {
        var own = bx.id === fromId || bx.id === toId;
        if (!own && isH(p, q) && p[1] > bx.y && p[1] < bx.y + bx.h &&
          Math.min(Math.max(p[0], q[0]), bx.x + bx.w) - Math.max(Math.min(p[0], q[0]), bx.x) > 0) out.push("가로 다리 y=" + r1(p[1]) + " 가 상자 " + bx.id + " 를 지난다");
        else if (segHitsRect(p, q, bx, own ? 0 : CLEAR)) out.push("다리가 상자 " + bx.id + (own ? " 를 지난다" : " 에 8px 보다 가깝다"));
        else if (segAlongRect(p, q, bx)) out.push("다리가 상자 " + bx.id + " 의 변을 따라간다");
      });
      if (Math.min(p[0], q[0]) < -0.5 || Math.max(p[0], q[0]) > geo.W + 0.5 || Math.min(p[1], q[1]) < -0.5 || Math.max(p[1], q[1]) > geo.H + 0.5) out.push("다리가 그림 밖으로 나간다");
      others.forEach(function (o) {
        if (group && o.group === group) return;
        eachSeg(o.pts, function (s, t) { if (segOverlap(p, q, s, t)) out.push("다른 선(" + o.from + ">" + (o.to || "*") + ")과 겹친다"); });
      });
      geo.rules.forEach(function (o) { if (segOverlap(p, q, o.pts[0], o.pts[1])) out.push("줄 가름선과 겹친다"); });
    });
    return out;
  }

  // 틈 가운데부터 바깥으로 24px 씩 비켜 가며 고를 자리(다리는 양끝에서 LEG_MIN 이상)
  function channels(a, b) {
    var lo = Math.min(a, b) + LEG_MIN, hi = Math.max(a, b) - LEG_MIN, m = (a + b) / 2;
    var out = [r1(m)];
    for (var k = 1; k < 24; k++) {
      if (m + k * 24 <= hi) out.push(r1(m + k * 24));
      if (m - k * 24 >= lo) out.push(r1(m - k * 24));
    }
    return out;
  }

  // 경로 종류 하나의 후보들
  function candidates(kind, A, B, geo) {
    var ax = cxOf(A), ay = cyOf(A), bx = cxOf(B), by = cyOf(B);
    var dx = B.x >= A.x + A.w ? 1 : (A.x >= B.x + B.w ? -1 : 0);
    var dy = B.y >= A.y + A.h ? 1 : (A.y >= B.y + B.h ? -1 : 0);
    var out = [];
    var s, t;
    if (kind === "straight") {
      if (dx && Math.abs(ay - by) < 0.5) out.push([mid(A, dx > 0 ? "r" : "l"), mid(B, dx > 0 ? "l" : "r")]);
      else if (dy && Math.abs(ax - bx) < 0.5) out.push([mid(A, dy > 0 ? "b" : "t"), mid(B, dy > 0 ? "t" : "b")]);
    } else if (kind === "elbow") {
      var gap = dx > 0 ? B.x - (A.x + A.w) : A.x - (B.x + B.w);
      if (dx && gap >= ELBOW_GAP && Math.abs(bx - ax) >= Math.abs(by - ay) && Math.abs(ay - by) >= 0.5) {
        s = mid(A, dx > 0 ? "r" : "l");
        t = mid(B, dx > 0 ? "l" : "r");
        channels(s[0], t[0]).forEach(function (x) { out.push([s, [x, s[1]], [x, t[1]], t]); });
      }
    } else if (kind === "zv") {
      // 세 토막: 세로-가로-세로. 가로 다리는 두 줄 사이 틈에 둔다
      var vgap = dy > 0 ? B.y - (A.y + A.h) : A.y - (B.y + B.h);
      if (dy && vgap >= 2 * LEG_MIN && Math.abs(ax - bx) >= 0.5) {
        s = mid(A, dy > 0 ? "b" : "t");
        t = mid(B, dy > 0 ? "t" : "b");
        channels(s[1], t[1]).forEach(function (y) { out.push([s, [s[0], y], [t[0], y], t]); });
      }
    } else if (kind === "hv") {
      var sx = bx > ax ? 1 : -1, vd = by > ay ? 1 : -1;
      s = mid(A, sx > 0 ? "r" : "l");
      t = mid(B, vd > 0 ? "t" : "b");
      if ((bx - s[0]) * sx >= LEG_MIN && (t[1] - ay) * vd >= LEG_MIN) out.push([s, [bx, ay], t]);
    } else if (kind === "vh") {
      var vy = by > ay ? 1 : -1, hx = bx > ax ? 1 : -1;
      s = mid(A, vy > 0 ? "b" : "t");
      t = mid(B, hx > 0 ? "l" : "r");
      if ((by - s[1]) * vy >= LEG_MIN && (t[0] - ax) * hx >= LEG_MIN) out.push([s, [ax, by], t]);
    } else if (kind === "loop-b" || kind === "loop-t") {
      // 되돌림: 상자 무리 바깥 띠로 돈다. 띠에 이미 다른 되돌림이 있으면 40px 더 바깥
      var bot = kind === "loop-b";
      var ext = bot ? maxOf(geo.boxes.map(function (r) { return r.y + r.h; })) + LOOP_OUT : minOf(geo.boxes.map(function (r) { return r.y; })) - LOOP_OUT;
      s = mid(A, bot ? "b" : "t");
      t = mid(B, bot ? "b" : "t");
      for (var k = 0; k < 3; k++) {
        var y = r1(ext + (bot ? 1 : -1) * k * 40);
        out.push([s, [s[0], y], [t[0], y], t]);
      }
    }
    return out;
  }

  var ROUTE_ORDER = {
    auto: ["straight", "elbow", "zv", "hv", "vh", "loop-b", "loop-t"],
    straight: ["straight", "elbow", "zv", "hv", "vh"],
    elbow: ["elbow", "hv", "vh", "zv"],
    hv: ["hv", "vh", "zv"],
    vh: ["vh", "hv", "zv"],
    loop: ["loop-b", "loop-t"]
  };

  // 선 하나의 길: 원하는 종류부터 차례로 후보를 대 보고, 어기는 것이 없는 첫 길을 쓴다
  function routeEdge(e, A, B, geo) {
    var want = String(e.route || "auto");
    var order = (ROUTE_ORDER[want] || ROUTE_ORDER.auto).slice();
    if (want === "loop" && e.side === "top") order = ["loop-t", "loop-b"];
    var best = null;
    for (var i = 0; i < order.length; i++) {
      var list = candidates(order[i], A, B, geo);
      for (var j = 0; j < list.length; j++) {
        var probs = pathProblems(list[j], A.id, B.id, null, geo);
        var kind = order[i].indexOf("loop") === 0 ? "loop" : order[i];
        if (!probs.length) return { pts: list[j], kind: kind, problems: [] };
        if (!best || probs.length < best.problems.length) best = { pts: list[j], kind: kind, problems: probs };
      }
    }
    if (best) return best;
    // 후보가 하나도 없다(상자가 겹쳤다). 마주 보는 변의 가운데를 곧게 잇고 알린다
    return { pts: [mid(A, "r"), mid(B, "l")], kind: "straight", problems: ["상자가 겹쳐 길을 고를 수 없다"] };
  }

  // 선을 그린다(그리기 효과 draw, 점선은 같은 모양의 가림판을 그려서 드러낸다). 화살촉은 선이 다 그려질 때 켜진다
  function drawPath(c, layer, geo, o) {
    var g = wrapDim(c, layer, o.id, "line");
    // data-edge="부모>자식"(버스 내림·막대는 "부모>*"): 시험과 검수가 선과 잇는 상자를 짝짓는다
    var p = mk("path", { "class": "v-edge" + (o.dashed ? " is-dashed" : ""), d: pathD(o.pts, false), "data-edge": o.edge }, g);
    if (o.dashed) {
      var mm = mk("mask", { id: o.mask, maskUnits: "userSpaceOnUse", x: -40, y: -40, width: geo.W + 80, height: geo.H + 80 }, g);
      var mp = mk("path", { d: pathD(o.pts, false), "class": "v-mask" }, mm);
      fx(mp, "draw", o.b, o.a, o.z, { ease: o.ease });
      p.setAttribute("mask", "url(#" + o.mask + ")");
    } else {
      fx(p, "draw", o.b, o.a, o.z, { ease: o.ease });
    }
    if (o.head) {
      var n = o.pts.length;
      var h = arrowHead(g, o.pts[n - 1], o.pts[n - 2], HEAD);
      fx(h, "fade", o.b, o.z - 0.08, o.z + 0.1);
      geo.heads.push({ el: h });
    }
    return p;
  }

  // 글 폭 어림(그릴 때는 글꼴이 아직 안 왔을 수 있다). 2026-11-30 실측으로 잡은 글자별 폭(em): 원형 글이 쓰는 굵기
  // (400·700·800, 500 은 400 글꼴로 그려진다), 고정폭 숫자 켜고 끔 가운데 가장 넓은 폭을 0.01 올림. 글꼴마다 표가 따로다:
  // stage·방향 일곱 = 나눔스퀘어 네오, noir-gold = 나눔스퀘어 라운드(숫자가 모두 0.62em 이라 네오의 '1' 0.50em 보다 넓다).
  // 테마의 --font-sans 첫 글꼴로 표를 고르고, 모르는 글꼴이면 두 표의 큰 쪽을 쓴다.
  // 옛 어림(대문자·숫자 0.66, 나머지 0.58)은 '%' 0.97, 'M' 1.01, 'W' 1.10, 숫자 0.62~0.74, 'm' 0.97 을 좁게 봐서 글이 이웃에 붙거나
  // 그림 밖으로 나갔다(굵기 800 34px '9%' 실제 56.9 / 옛 어림 44.9). 한글은 실제 0.95em(라운드 0.91)이지만 1em, 빈칸은 실제 0.25em 이지만
  // 0.32em 그대로 둔다(글꼴이 오기 전 대체 글꼴 맑은 고딕은 한글 1em·빈칸 0.35em, 한글만 쓴 배치는 바뀌지 않는다).
  // 재는 법과 원자료: _pk2_20261130/LEFT/TEXTW/probe_widths.py, widths.json, gen_table2.py. 시험: test_vis.py [글 폭]
  var TW_FACES = { // U+0020 빈칸 ~ U+007E
    "NanumSquare Neo": [
      .32, .32, .48, .82, .69, .97, .78, .27, .42, .42, .51, .66, .28, .47, .28, .51,
      .74, .50, .70, .72, .72, .70, .72, .64, .74, .72, .32, .33, .60, .63, .60, .59,
      1.01, .79, .76, .78, .79, .66, .62, .78, .82, .28, .47, .73, .61, 1.01, .80, .80,
      .72, .83, .75, .71, .70, .80, .79, 1.10, .75, .73, .68, .42, .51, .42, .61, .55,
      .61, .63, .69, .63, .69, .65, .45, .68, .67, .31, .36, .61, .28, .97, .67, .66,
      .68, .69, .44, .60, .44, .67, .62, .94, .60, .61, .60, .44, .31, .44, .69
    ],
    "NanumSquare Round": [
      .32, .33, .41, .65, .63, .93, .70, .24, .37, .37, .49, .61, .27, .43, .27, .44,
      .63, .63, .63, .63, .63, .63, .63, .63, .63, .63, .36, .36, .63, .63, .63, .56,
      1.01, .70, .67, .66, .71, .61, .59, .69, .72, .30, .50, .67, .56, .88, .73, .73,
      .64, .72, .67, .63, .59, .70, .71, 1.00, .68, .65, .64, .43, .97, .43, .54, .53,
      .34, .58, .62, .53, .62, .59, .41, .62, .63, .29, .31, .59, .28, .93, .63, .61,
      .62, .62, .45, .52, .42, .62, .54, .79, .54, .57, .51, .48, .31, .48, .61
    ]
  };
  var TW_ANY = TW_FACES["NanumSquare Neo"].map(function (v, i) { return Math.max(v, TW_FACES["NanumSquare Round"][i]); });
  // 그 밖에 잰 글자(글자 번호 → em, 두 글꼴의 큰 쪽). 빼기 기호·곱하기·가운데 점·말줄임·대시·따옴표·퍼밀 등
  var TW_MORE = {
    0x2212: .77, 0xD7: .66, 0xF7: .64, 0xB7: .46, 0x2026: .92, 0x2013: .65, 0x2014: .88, 0x2248: .76, 0xB1: .66,
    0xB0: .48, 0x2030: 1.37, 0x2032: .46, 0x2033: .63, 0x2019: .24, 0x2018: .24, 0x201C: .43, 0x201D: .43, 0x2022: .51,
    // 1em 도형·기호(※ ○ ● △ ▲ ▼ ◆ ■ □ ★ ☆)는 실제가 1.000em 이라 0.01 올린다
    0x203B: 1.01, 0x25CB: 1.01, 0x25CF: 1.01, 0x25B3: 1.01, 0x25B2: 1.01, 0x25BC: 1.01, 0x25C6: 1.01, 0x25A0: 1.01,
    0x25A1: 1.01, 0x2605: 1.01, 0x2606: 1.01
  };
  var twTable = null;
  // 테마의 --font-sans 첫 글꼴에 맞는 표. 변수를 읽을 수 있게 된 뒤 한 번 정해 둔다(테마 CSS 전에 불리면 큰 쪽 표, 저장 안 함)
  function twFace() {
    if (twTable) return twTable;
    var fam = "";
    try { fam = getComputedStyle(document.documentElement).getPropertyValue("--font-sans"); } catch (e) { fam = ""; }
    var first = String(fam).split(",")[0].replace(/["']/g, "").trim();
    if (!first) return TW_ANY;
    twTable = TW_FACES[first] || TW_ANY;
    return twTable;
  }
  function textW(s, size) {
    var w = 0, tab = twFace();
    String(s).split("").forEach(function (ch) {
      var code = ch.charCodeAt(0);
      if (code >= 0x20 && code < 0x7F) w += tab[code - 0x20];
      else if (TW_MORE[code] !== undefined) w += TW_MORE[code];
      else if (code >= 0x1100) w += 1;   // 한글·한자·전각 기호·화살표·도형(잰 것 모두 1em 이하)
      else w += 0.8;                     // 잰 적 없는 라틴 확장 글자(악센트 글자 등)는 넉넉히
    });
    return w * size;
  }

  // 선 표지 글 자리: 긴 다리부터, 다리 가운데에서 앞뒤로 비켜 가며, 가로 다리는 위·아래, 세로 다리는 오른쪽·왼쪽.
  // 어림 사각형이 선·상자·줄 가름선·다른 글과 10px 이상 떨어지고 그림 안에 드는 첫 자리
  function placeLabel(text, pts, geo) {
    var w = textW(text, LABEL_SIZE) + 6, h = LABEL_SIZE * 1.3, off = 16, pad = CLEAR + 2;
    var segs = [];
    eachSeg(pts, function (p, q) { segs.push({ p: p, q: q, len: Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) }); });
    segs.sort(function (a, b) { return b.len - a.len; });
    var first = null;
    var ok = function (r) {
      if (r.x < 0 || r.y < 0 || r.x + r.w > geo.W || r.y + r.h > geo.H) return false;
      if (geo.boxes.some(function (bx) { return rectsHit(r, bx, pad); })) return false;
      if (geo.paths.some(function (o) { var hit = false; eachSeg(o.pts, function (s, t) { if (segHitsRect(s, t, r, pad, 0)) hit = true; }); return hit; })) return false;
      if (geo.rules.some(function (o) { return segHitsRect(o.pts[0], o.pts[1], r, pad, 0); })) return false;
      if (geo.labels.concat(geo.texts).some(function (L) { return rectsHit(r, L.est, pad); })) return false;
      return true;
    };
    var ts = [0.5, 0.38, 0.62, 0.28, 0.72, 0.18, 0.82];
    for (var i = 0; i < segs.length; i++) {
      var S = segs[i];
      for (var j = 0; j < ts.length; j++) {
        var X = S.p[0] + (S.q[0] - S.p[0]) * ts[j], Y = S.p[1] + (S.q[1] - S.p[1]) * ts[j];
        var cands = isH(S.p, S.q)
          ? [{ x: X - w / 2, y: Y - off - h, w: w, h: h }, { x: X - w / 2, y: Y + off, w: w, h: h }]
          : [{ x: X + off, y: Y - h / 2, w: w, h: h }, { x: X - off - w, y: Y - h / 2, w: w, h: h }];
        for (var k = 0; k < cands.length; k++) {
          if (!first) first = cands[k];
          if (ok(cands[k])) return cands[k];
        }
      }
    }
    first = first || { x: 0, y: 0, w: w, h: h };
    first.problem = true;
    return first;
  }

  // 그린 글의 실제 사각형(글꼴이 오기 전이거나 숨겨져 폭이 0 이면 어림값)
  function textRect(L) {
    try {
      var b = L.el.getBBox();
      if (b && b.width > 0) return { x: b.x, y: b.y, w: b.width, h: b.height };
    } catch (err) { /* 그려지기 전 */ }
    return L.est;
  }

  // 도해 자체 검사. 어긴 것 목록을 돌려준다(빈 목록이면 통과). 시험(test_vis.py)이 모든 도해에 돌린다
  function checkDiagram(fig) {
    var geo = fig && fig.__visGeo;
    if (!geo) return ["도해 기하 기록이 없다"];
    var P = [];
    var near = function (p, q) { return Math.abs(p[0] - q[0]) <= 0.6 && Math.abs(p[1] - q[1]) <= 0.6; };
    var isMid = function (id, p) { var b = id && geo.byId[id]; return !!b && ["t", "b", "l", "r"].some(function (s) { return near(mid(b, s), p); }); };
    var isBus = function (p) { return geo.busPts.some(function (q) { return near(q, p); }); };
    geo.paths.forEach(function (path, pi) {
      var name = path.from + ">" + (path.to || "*") + "(" + path.kind + ")";
      var s = path.pts[0], t = path.pts[path.pts.length - 1];
      if (!(isMid(path.from, s) || isBus(s))) P.push(name + ": 시작점 " + s + " 가 상자 변 가운데도 버스 점도 아니다");
      if (!(isMid(path.to, t) || isBus(t))) P.push(name + ": 끝점 " + t + " 가 상자 변 가운데도 버스 점도 아니다");
      // 다른 선과의 겹침은 짝마다 한 번만 센다(뒤에 놓인 선과만 본다)
      pathProblems(path.pts, path.from, path.to, path.group, geo, geo.paths.slice(pi + 1)).forEach(function (m) { P.push(name + ": " + m); });
      if (path.kind === "elbow") {
        var A = geo.byId[path.from], B = geo.byId[path.to];
        var gap = Math.max(B.x - (A.x + A.w), A.x - (B.x + B.w));
        if (gap < ELBOW_GAP || Math.abs(cxOf(B) - cxOf(A)) < Math.abs(cyOf(B) - cyOf(A))) P.push(name + ": elbow 조건(가로 >= 세로, 틈 96px 이상)을 어긴다");
      }
    });
    var others = geo.texts.map(function (L) { return { r: textRect(L), what: "줄 이름" }; });
    geo.labels.forEach(function (L) {
      var r = textRect(L);
      var name = "표지 '" + L.text + "'";
      geo.boxes.forEach(function (bx) { if (rectsHit(r, bx, CLEAR)) P.push(name + ": 상자 " + bx.id + " 와 8px 안"); });
      geo.paths.forEach(function (o) { eachSeg(o.pts, function (p, q) { if (segHitsRect(p, q, r, CLEAR, 0)) P.push(name + ": 선 " + o.from + ">" + (o.to || "*") + " 와 8px 안"); }); });
      geo.rules.forEach(function (o) { if (segHitsRect(o.pts[0], o.pts[1], r, CLEAR, 0)) P.push(name + ": 줄 가름선과 8px 안"); });
      others.forEach(function (o) { if (rectsHit(r, o.r, CLEAR)) P.push(name + ": " + o.what + " 와 8px 안"); });
      others.push({ r: r, what: name });
      if (r.x < 0 || r.y < 0 || r.x + r.w > geo.W || r.y + r.h > geo.H) P.push(name + ": 그림 밖");
    });
    geo.heads.forEach(function (hd) {
      var v = (hd.el.getAttribute("d") || "").match(/-?[\d.]+/g).map(Number);
      var a = Math.hypot(v[0] - v[2], v[1] - v[3]), b = Math.hypot(v[4] - v[2], v[5] - v[3]);
      if (Math.abs(a - HEAD) > 0.3 || Math.abs(b - HEAD) > 0.3) P.push("화살촉 크기가 다르다(" + r1(a) + ", " + r1(b) + ")");
    });
    geo.nodeTexts.forEach(function (nt) {
      var r = textRect({ el: nt.el, est: { x: 0, y: 0, w: 0, h: 0 } });
      var bx = geo.byId[nt.id];
      if (r.w > bx.w - 24 || r.h > bx.h - 8) P.push("마디 " + nt.id + ": 글이 상자 안 여백을 넘는다(" + r1(r.w) + " / " + bx.w + ")");
    });
    return P;
  }

  // 시험과 검수용 기하 사본(JSON 으로 넘길 수 있는 값만)
  function geometry(fig) {
    var geo = fig && fig.__visGeo;
    if (!geo) return null;
    return {
      W: geo.W, H: geo.H, rows: geo.rows, rowH: geo.rowH,
      boxes: geo.boxes.map(function (b) { return { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h }; }),
      paths: geo.paths.map(function (p) { return { from: p.from, to: p.to, kind: p.kind, group: p.group, dashed: !!p.dashed, pts: p.pts }; }),
      busPts: geo.busPts,
      rules: geo.rules.map(function (r) { return r.pts; }),
      labels: geo.labels.map(function (L) { var r = textRect(L); return { text: L.text, edge: L.edge, x: r.x, y: r.y, w: r.w, h: r.h }; }),
      heads: geo.heads.length
    };
  }

  // "0:문장; 1:문장" → [{b, text}] (쉼표를 그대로 둔다)
  function parseKeysRaw(spec) {
    var out = [];
    String(spec || "").split(";").forEach(function (part) {
      var m = part.trim().match(/^(\d+)\s*:\s*(.+)$/);
      if (m) out.push({ b: parseInt(m[1], 10), text: m[2].trim() });
    });
    out.sort(function (a, b) { return a.b - b.b; });
    return out;
  }

  // ── route: 길을 그리고, 막힌 자리를 짚고, 우회를 그린다 (visual-composition-lab routes) ──
  // data: {base:["M..."], paths:[{id, points:[[x,y]...] | d, kind:"main|alt|closed", label?, b?, at?, flow?, curve?}],
  //        places:[{id?,x,y,label,anchor?,dx?,dy?,b?}], blocks:[{id?,x,y,label?,b?}], key:{x,y}|false, note?}
  // kind 는 선 종류로도 갈린다: main 실선, alt 점선, closed 굵은 실선과 X 표시. 범례는 지도의 선과 같은 class 로 그린다
  builders.route = function (c, svg) {
    var d = c.data;
    var B = c.b0;
    var paths = d.paths || [];
    var places = d.places || [];
    var blocks = d.blocks || (d.block ? [d.block] : []);
    var stillNow = isStill();
    if (d.base && d.base.length) {
      var base = mk("g", { "class": "v-base" }, svg);
      d.base.forEach(function (bd) { mk("path", { d: bd }, base); });
    }
    var layer = mk("g", { "class": "v-routes" }, svg);
    var keyRows = [];
    paths.forEach(function (p, i) {
      var kind = /^(main|alt|closed)$/.test(p.kind) ? p.kind : "main";
      var pid = c.id + "-p" + i;
      var b = c.beat(p.b !== undefined ? p.b : B, "path " + (p.id || i));
      var win = String(p.at || "0-1.4").split("-");
      var a = num(win[0], 0), z = num(win[1], a + 1.4);
      var dd = p.d || pathD(p.points || [], p.curve !== false);
      var g = wrapDim(c, layer, p.id || pid, "line");
      var line = mk("path", { id: pid, "class": "v-path k-" + kind, d: dd, "data-vis-id": p.id || pid }, g);
      if (kind === "alt") {
        // 점선은 dasharray 를 자기 무늬로 쓰니, 같은 모양의 가림판(mask)을 그려서 드러낸다
        var mid = pid + "-m";
        var mask = mk("mask", { id: mid, maskUnits: "userSpaceOnUse", x: -20, y: -20, width: c.W + 40, height: c.H + 40 }, g);
        var mp = mk("path", { d: dd, "class": "v-mask" }, mask);
        fx(mp, "draw", b, a, z, { ease: "io3" });
        line.setAttribute("mask", "url(#" + mid + ")");
      } else {
        fx(line, "draw", b, a, z, { ease: "io3" });
      }
      // 흐르는 점: 길이 다 그려진 뒤 켜진다. 정지 화면·움직임 줄이기에서는 길 위에 고르게 멈춘 점이다
      var nflow = Math.max(0, Math.min(24, parseInt(p.flow, 10) || 0));
      if (nflow) {
        var fg = mk("g", { "class": "v-flow k-" + kind }, g);
        fx(fg, "fade", b, Math.max(a, z - 0.2), z + 0.4);
        var len = line.getTotalLength ? line.getTotalLength() : 0;
        // 점이 다니는 띠: 보이지 않는 사각형(길 상자에 점 반지름 7 을 더한 것). 점 무리의 상자가 점의 위상과 상관없이 늘 같다.
        // 없으면 움직이는 점과 정지 화면의 고른 점이 다른 상자를 가져 scene_runtime_check R1 이 끝 상태가 다르다고 봤다
        // (2026-11-29 route-detour 레시피). 점 자체의 위상 차이는 R1 의 저절로 움직이는 칸으로 빠진다
        var lb = null;
        try { lb = line.getBBox(); } catch (err) { lb = null; }
        if (lb && (lb.width > 0 || lb.height > 0)) {
          mk("rect", { "class": "v-flow-lane", x: r1(lb.x - 7), y: r1(lb.y - 7), width: r1(lb.width + 14), height: r1(lb.height + 14), fill: "none", stroke: "none" }, fg);
        }
        var period = Math.max(4, len / num(p.speed, 80));
        for (var q = 0; q < nflow; q++) {
          if (stillNow || !len) {
            var pt = len ? line.getPointAtLength(len * (q + 0.5) / nflow) : { x: 0, y: 0 };
            mk("circle", { cx: r1(pt.x), cy: r1(pt.y), r: 7 }, fg);
          } else {
            var dot = mk("circle", { r: 7 }, fg);
            var am = mk("animateMotion", { dur: r2(period) + "s", begin: r2(-period * q / nflow) + "s", repeatCount: "indefinite" }, dot);
            var mpath = mk("mpath", {}, am);
            mpath.setAttribute("href", "#" + pid);
            mpath.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#" + pid);
          }
        }
      }
      if (p.label && d.key !== false) keyRows.push({ kind: kind, label: p.label, b: b, at: z - 0.3, id: p.id || pid });
      c.desc.push((p.label || p.id || "경로") + (kind === "alt" ? "(우회)" : kind === "closed" ? "(막힘)" : ""));
    });

    blocks.forEach(function (k, i) {
      var b = c.beat(k.b !== undefined ? k.b : B, "block");
      var g = wrapDim(c, svg, k.id || c.id + "-x" + i, "line");
      var bg = mk("g", { "class": "v-block vis-pop" }, g);
      mk("circle", { cx: k.x, cy: k.y, r: 22 }, bg);
      mk("path", { d: "M" + (k.x - 8) + "," + (k.y - 8) + "l16,16m-16,0l16,-16" }, bg);
      fx(bg, "vis-pop", b, 0, POP_LEN, { ease: "out5" });
      if (k.label) {
        var ka = k.anchor || "start";
        var t = label(wrapDim(c, svg, k.id || c.id + "-x" + i, "text"), k.x + num(k.dx, ka === "start" ? 36 : ka === "end" ? -36 : 0), k.y + num(k.dy, ka === "middle" ? 62 : 10), k.label, "v-label v-halo v-strong", ka);
        fx(t, "fade", b, 0.15, 0.15 + REVEAL);
      }
      if (k.label && d.key !== false) keyRows.push({ kind: "block", label: k.keyLabel || k.label, b: b, at: 0.2, id: k.id || c.id + "-x" + i });
    });

    places.forEach(function (p, i) {
      var b = c.beat(p.b !== undefined ? p.b : B, "place");
      var g = wrapDim(c, svg, p.id || p.label || "place" + i, "text");
      var pg = mk("g", { "class": "v-place" }, g);
      mk("circle", { cx: p.x, cy: p.y, r: 8 }, pg);
      var anchor = p.anchor || "start";
      var dx = num(p.dx, anchor === "end" ? -18 : anchor === "middle" ? 0 : 18);
      var dy = num(p.dy, anchor === "middle" ? -22 : 10);
      label(pg, p.x + dx, p.y + dy, p.label, "v-label v-halo", anchor);
      fx(pg, "fade", b, 0.1 * (i % 4), 0.1 * (i % 4) + REVEAL);
    });

    // 범례: 지도의 선과 같은 class 의 짧은 선 + 이름. 상자 없이 한 줄씩
    if (keyRows.length) {
      var kp = d.key && typeof d.key === "object" ? d.key : { x: 0, y: c.H - keyRows.length * 46 - (d.note ? 46 : 0) };
      var kg = mk("g", { "class": "v-key", transform: "translate(" + num(kp.x, 0) + "," + num(kp.y, 0) + ")" }, svg);
      keyRows.forEach(function (row, j) {
        var g = wrapDim(c, kg, row.id, "text");
        var rg = placed(g, 0, j * 46);
        if (row.kind === "block") {
          var bk = mk("g", { "class": "v-block" }, rg);
          mk("circle", { cx: 32, cy: 18, r: 14 }, bk);
          mk("path", { d: "M27,13l10,10m-10,0l10,-10" }, bk);
        } else {
          mk("path", { "class": "v-path k-" + row.kind, d: "M0,18H64" }, rg);
        }
        label(rg, 84, 28, row.label, "v-small v-key-text", "start");
        fx(rg, "fade", row.b, Math.max(0, row.at), Math.max(0, row.at) + REVEAL);
      });
    }
    note(c);
  };

  // ── timeline: 시간축을 따라 사건이 차례로 쌓인다(원 면적 = 값), 그다음 하나를 고른다 ──
  // data: {events:[{id,t,v,label?,note?}], from?, to?, fromLabel?, toLabel?, count?:true, countLabel?, rmax?, unit?, note?}
  // 속성: data-dur(쌓이는 시간, 기본 그 비트 길이), data-focus="2:id"
  builders.timeline = function (c, svg) {
    var d = c.data;
    var ev = (d.events || []).slice().sort(function (a, b) { return num(a.t, 0) - num(b.t, 0); });
    if (!ev.length) throw new Error("timeline 에 events 가 필요하다");
    var B = c.b0;
    var L = Math.min(c.dur(B), num(c.fig.getAttribute("data-dur"), c.dur(B)));
    var tmin = num(d.from, num(ev[0].t, 0)), tmax = num(d.to, num(ev[ev.length - 1].t, 1));
    var vmax = maxOf(ev.map(function (e) { return num(e.v, 0); })) || 1;
    var rmax = num(d.rmax, Math.min(64, c.H * 0.12));
    var x0 = rmax + 8, x1 = c.W - rmax - 8;
    var railY = c.H - rmax - 64;
    var X = function (t) { return x0 + (x1 - x0) * (tmax > tmin ? (num(t, 0) - tmin) / (tmax - tmin) : 0); };
    var rail = mk("path", { "class": "v-rail", d: "M" + r1(x0 - rmax) + "," + railY + "H" + r1(x1 + rmax) }, svg);
    fx(rail, "draw", B, 0, L, { ease: "lin" });
    // 구간 띠(12/2, 선택): d.bands=[{from,to,label}]. 주장이 가리키는 시간 구간(예: 한겨울)을 축 뒤 옅은 띠로 묶는다
    (Array.isArray(d.bands) ? d.bands : []).forEach(function (bd) {
      var bx0 = X(num(bd.from, tmin)), bx1 = X(num(bd.to, tmax));
      var band = mk("rect", { "class": "v-band", x: r1(Math.min(bx0, bx1)), y: r1(railY - rmax - 24), width: r1(Math.abs(bx1 - bx0)), height: r1(rmax * 2 + 48) }, svg);
      fx(band, "fade", B, 0, REVEAL);
      if (bd.label) {
        var bl = label(svg, Math.max(bx0, bx1) - 12, railY - rmax - 40, bd.label, "v-small v-band-text", "end"); // 띠 오른쪽 끝에 붙여 띠 안 사건의 지시선과 비킨다
        fx(bl, "fade", B, 0.1, 0.1 + REVEAL);
      }
    });
    if (Array.isArray(d.ticks) && d.ticks.length) {
      // 눈금(12/2, 선택): d.ticks=[{t,label}]. 주면 끝 이름(fromLabel, toLabel) 대신 눈금마다 이름을 단다
      d.ticks.forEach(function (tk) {
        var tx = X(num(tk.t, tmin));
        mk("path", { "class": "v-tick", d: "M" + r1(tx) + "," + r1(railY + rmax + 6) + "V" + r1(railY + rmax + 14) }, svg);
        label(svg, tx, railY + rmax + 46, tk.label || String(tk.t), "v-small", "middle");
      });
    } else {
    // 시점 이름은 가장 큰 원 아래로 둔다(원과 겹치지 않게)
    label(svg, x0 - rmax, railY + rmax + 42, d.fromLabel || String(tmin), "v-small", "start");
    var endT = label(svg, x1 + rmax, railY + rmax + 42, d.toLabel || String(tmax), "v-small", "end");
    fx(endT, "fade", B, Math.max(0, L - 0.3), L + 0.3);
    }
    var marks = mk("g", { "class": "v-events" }, svg);
    var texts = mk("g", { "class": "v-texts" }, svg);
    ev.forEach(function (e, i) {
      var id = e.id || "e" + i;
      var x = X(e.t);
      var r = Math.max(4, radius(num(e.v, 0), vmax, rmax));
      var f = tmax > tmin ? (num(e.t, 0) - tmin) / (tmax - tmin) : 0;
      var a = f * L * 0.96;
      var g = wrapDim(c, marks, id, "mark");
      // 사건마다 계열 색(12/2, 선택): e.tone 또는 d.tone 이 accent·fg2·muted 면 그 색. 없으면 예전처럼 강조색
      var etone = e.tone || d.tone;
      var cg = mk("circle", { "class": "v-bub vis-pop" + (etone === "accent" || etone === "fg2" || etone === "muted" ? " t-" + etone : ""), cx: r1(x), cy: railY, r: r1(r), "data-vis-id": id, "data-v": e.v }, g);
      fx(cg, "vis-pop", B, a, a + POP_LEN, { ease: "out5" });
      if (e.label) {
        var tg = wrapDim(c, texts, id, "text");
        var t = label(tg, x, railY - r - 16, e.label, "v-small");
        fx(t, "fade", B, a + 0.1, a + 0.6);
      }
      focusSpans(c, id).forEach(function (span) {
        var ring = mk("circle", { "class": "v-focus-ring", cx: r1(x), cy: railY, r: r1(r + 10) }, svg);
        fx(ring, "fade", span.from, 0.2, 0.2 + REVEAL, { out: span.to });
        if (e.note) {
          var ny = Math.max(84, railY - rmax * 2 - 90);
          var lead = mk("path", { "class": "v-leader", d: "M" + r1(x) + "," + r1(railY - r - 12) + "V" + r1(ny + 14) }, svg);
          fx(lead, "draw", span.from, 0.3, 0.3 + REVEAL, { out: span.to });
          var nt = label(svg, x, ny, e.note, "v-label v-strong", x > c.W * 0.7 ? "end" : x < c.W * 0.3 ? "start" : "middle");
          fx(nt, "fade", span.from, 0.45, 0.45 + REVEAL, { out: span.to });
        }
      });
      c.desc.push((e.label || id) + " " + e.v + (d.unit || ""));
    });
    if (d.count !== false) {
      var n = mk("text", { x: 0, y: 84, "class": "v-big", "text-anchor": "start" }, svg, fmt(ev.length, 0));
      fx(n, "count", B, 0, L, { ease: "lin" });
      n.setAttribute("data-from", "0");
      label(svg, 0, 132, d.countLabel || "건", "v-small", "start");
    }
    sizeKey(c, svg, [vmax, vmax / 4], vmax, rmax, d.unit || "", c.W, 0);
    note(c);
  };

  // 크기 범례: 그림과 같은 원(같은 class, 같은 반지름 규칙)을 두 개 겹쳐 바닥을 맞춘다. 값 v 의 반지름은 radius(v, vmax, rmax)
  // 오른쪽 끝(xRight)에서 글 자리 200px 를 남기고 그린다
  function sizeKey(c, svg, vals, vmax, rmax, unit, xRight, yTop) {
    if (c.data.key === false) return;
    var g = mk("g", { "class": "v-key" }, svg);
    vals = vals.map(niceBelow);
    var dec = decOf(vals);
    var rs = vals.map(function (v) { return radius(v, vmax, rmax); });
    var big = rs[0];
    var cx = xRight - 200 - big;
    var bottom = yTop + 2 * big;
    vals.forEach(function (v, i) {
      mk("circle", { "class": "v-bub", cx: r1(cx), cy: r1(bottom - rs[i]), r: r1(rs[i]) }, g);
      label(g, xRight - 184, r1(i === 0 ? yTop + 24 : bottom - 2 * rs[i] + 24), fmt(v, dec) + unit, "v-small", "start");
    });
    fx(g, "fade", c.b0, 0, REVEAL);
  }

  // ── bubbles: 원 면적으로 크기를 견준다(반지름 = 제곱근 비례). 같은 바닥선에 앉혀 크기만 비교되게 한다 ──
  // data: {items:[{id,label,v,x?,y?,tone?}], rmax?, unit?, key?, note?}
  builders.bubbles = function (c, svg) {
    var d = c.data;
    var items = d.items || [];
    if (!items.length) throw new Error("bubbles 에 items 가 필요하다");
    var B = c.b0;
    var vmax = maxOf(items.map(function (it) { return num(it.v, 0); })) || 1;
    var dec = decOf(items.map(function (it) { return it.v; }));
    var placed = items.every(function (it) { return it.x !== undefined && it.y !== undefined; });
    var keyW = d.key === false ? 0 : 320;
    var rmax = num(d.rmax, Math.min((c.H - 170) / 2, 170));
    var base = c.H - 110;
    var xs = [];
    if (!placed) {
      var rs = items.map(function (it) { return radius(num(it.v, 0), vmax, rmax); });
      var need = rs.reduce(function (m, r) { return m + 2 * r; }, 0);
      var gap = Math.max(40, (c.W - keyW - need) / Math.max(1, items.length));
      if (need + gap * items.length > c.W - keyW) {
        var k = (c.W - keyW - 40 * items.length) / need;
        rmax *= Math.max(0.2, k);
        rs = rs.map(function (r) { return r * Math.max(0.2, k); });
        gap = 40;
      }
      var x = gap / 2;
      rs.forEach(function (r) { xs.push(x + r); x += 2 * r + gap; });
    }
    var marks = mk("g", { "class": "v-bubbles" }, svg);
    var texts = mk("g", { "class": "v-texts" }, svg);
    items.forEach(function (it, i) {
      var id = it.id || it.label || "b" + i;
      var r = Math.max(3, radius(num(it.v, 0), vmax, rmax));
      var cx = placed ? num(it.x, 0) : xs[i];
      var cy = placed ? num(it.y, 0) : base - r;
      var a = i * 0.12;
      var g = wrapDim(c, marks, id, "mark");
      var cg = mk("circle", { "class": "v-bub vis-pop t-" + toneOf(it.tone, 0), cx: r1(cx), cy: r1(cy), r: r1(r), "data-vis-id": id, "data-v": it.v }, g);
      fx(cg, "vis-pop", B, a, a + POP_LEN, { ease: "out5" });
      var tg = wrapDim(c, texts, id, "text");
      var ly = placed ? cy + r + 40 : base + 44;
      var v = label(tg, cx, ly, fmt(num(it.v, 0), dec) + (d.unit || ""), "v-val");
      fx(v, "fade count", B, a + 0.1, a + 0.1 + REVEAL);
      if (it.label) {
        var t = label(tg, cx, ly + 40, it.label, "v-small");
        fx(t, "fade", B, a + 0.15, a + 0.15 + REVEAL);
      }
      focusSpans(c, id).forEach(function (span) {
        var ring = mk("circle", { "class": "v-focus-ring", cx: r1(cx), cy: r1(cy), r: r1(r + 10) }, svg);
        fx(ring, "fade", span.from, 0.2, 0.2 + REVEAL, { out: span.to });
      });
      c.desc.push((it.label || id) + " " + it.v + (d.unit || ""));
    });
    sizeKey(c, svg, [vmax / 4, vmax / 16], vmax, rmax, d.unit || "", c.W, 0);
    note(c);
  };

  // ── line: 최소 선 그래프. 격자 없이 처음·끝 시점과 선 끝의 직접 라벨만 둔다 ──
  // data: {x:["1월",...], series:[{name, values:[], tone?}], min?, max?, suffix?, note?, axis?:{min, max?, step?, unit?}}
  // axis 가 있으면 왼쪽에 kit.axis 값 축(단위 = axis.unit 또는 suffix)과, 0 이 범위 안이면 0 기준선을 그린다. 아래 6% 여유는 두지 않는다.
  //   axis.min 이 자료 최솟값보다 크면 console.error 하고 축을 자료 최솟값(눈금 간격의 배수로 내림)까지 늘린다. axis 가 없으면 v1.1 과 같다
  // 닻: 점마다 "계열@x이름"(x 가 없으면 "계열@번호", DeckVis.anchor)
  var LINE_AXIS_GAP = 24;   // 값 축 선과 선 시작점 사이(1920x1080 내보내기로 확인, built.json defaults_verified)
  builders.line = function (c, svg) {
    var d = c.data;
    var xs = d.x || [];
    var ser = d.series || [];
    if (!ser.length) throw new Error("line 에 series 가 필요하다");
    var B = c.b0;
    var all = [];
    ser.forEach(function (s) { (s.values || []).forEach(function (v) { if (v !== null && v !== undefined) all.push(num(v, 0)); }); });
    var dec = decOf(all);
    var ax = d.axis && typeof d.axis === "object" ? d.axis : null;
    var lo, hi, axT = null, axisX = 0;
    var left = 8, right = c.W - 290, top = 56, bottom = c.H - 70;
    if (!ax) {
      lo = num(d.min, minOf(all));
      hi = num(d.max, maxOf(all));
      if (hi === lo) { hi += 1; lo -= 1; }
      var span = hi - lo;
      if (d.min === undefined) lo -= span * 0.06;
      if (d.max === undefined) hi += span * 0.06;
    } else {
      var dmin = minOf(all), dmax = maxOf(all);
      lo = num(ax.min, num(d.min, dmin));
      var stretched = false;
      if (lo > dmin) {
        console.error("[vis] line 축 min " + lo + " 이 자료 최솟값 " + dmin + " 보다 크다. 축을 자료 최솟값까지 늘린다", c.fig);
        lo = dmin;
        stretched = true;
      }
      hi = num(ax.max, num(d.max, dmax));
      if (hi < dmax) {
        console.error("[vis] line 축 max " + hi + " 이 자료 최댓값 " + dmax + " 보다 작다. 축을 자료 최댓값까지 늘린다", c.fig);
        hi = dmax;
      }
      if (!(hi > lo)) hi = lo + 1;
      if (ax.max === undefined && d.max === undefined) hi += (hi - lo) * 0.06;
      var stepOk = ax.step === undefined || ax.step === null || num(ax.step, 0) > 0;
      axT = stepOk ? axisTicks(lo, hi, ax.step) : null;
      // 늘린 min 과 적지 않은 min 은 눈금 간격의 배수로 내려 축이 눈금에서 시작하게 한다
      if ((stretched || (ax.min === undefined && d.min === undefined)) && axT) {
        lo = Math.floor(lo / axT.step) * axT.step;
        axT = axisTicks(lo, hi, ax.step);
      }
      // 눈금 글 폭(어림)만큼 왼쪽을 비우고 그 오른쪽에 축 선, 다시 LINE_AXIS_GAP 뒤에 선이 시작한다
      var unitA = ax.unit != null ? String(ax.unit) : String(d.suffix || "");
      var decA = axT ? decOf(axT.ticks.concat([axT.step])) : 0;
      var labW = axT ? maxOf(axT.ticks.map(function (v) { return textW(fmt(v, decA), 28); }).concat([textW(unitA, 28)])) : 0;
      axisX = Math.ceil(labW) + AXIS_TICK + AXIS_LABEL_GAP;
      left = axisX + LINE_AXIS_GAP;
    }
    var n = Math.max(2, xs.length || maxOf(ser.map(function (s) { return (s.values || []).length; })));
    var X = function (i) { return left + (right - left) * i / (n - 1); };
    var Y = function (v) { return bottom - (bottom - top) * (v - lo) / (hi - lo); };
    if (ax) {
      // 축은 선 아래 층. step 이 0 이하면 kit.axis 가 오류를 내고 축 없이 그린다
      axis(c, svg, { dir: "y", min: lo, max: hi, step: ax.step, unit: ax.unit != null ? ax.unit : d.suffix, at: { x0: axisX, y0: bottom, len: bottom - top }, b: B });
      if (lo <= 0 && hi >= 0) {
        var base0 = mk("path", { "class": "v-baseline", d: "M" + r1(axisX) + "," + r1(Y(0)) + "H" + r1(right) }, svg);
        fx(base0, "fade", B, 0, REVEAL);
      }
    }
    var lines = mk("g", { "class": "v-lines" }, svg);
    var texts = mk("g", { "class": "v-texts" }, svg);
    var ends = [];
    ser.forEach(function (s, si) {
      var pts = [];
      (s.values || []).forEach(function (v, i) { if (v !== null && v !== undefined) pts.push([X(i), Y(num(v, 0)), num(v, 0), i]); });
      pts.forEach(function (q) { anchorRef(c, s.name + "@" + (xs[q[3]] !== undefined ? xs[q[3]] : q[3]), q[0], q[1]); });
      if (!pts.length) return;
      var tone = toneOf(s.tone, si);
      var a = si * 0.15;
      var g = wrapDim(c, lines, s.name, "line");
      var p = mk("path", { "class": "v-line t-" + tone, d: pathD(pts, false), "data-vis-id": s.name }, g);
      fx(p, "draw", B, a, a + 1.3, { ease: "io3" });
      var last = pts[pts.length - 1];
      var dot = mk("circle", { "class": "v-dot t-" + tone, cx: r1(last[0]), cy: r1(last[1]), r: 8 }, g);
      fx(dot, "fade", B, a + 1.15, a + 1.5);
      ends.push({ s: s, y: last[1], x: last[0], v: last[2], a: a });
      c.desc.push(s.name + " " + pts.map(function (q) { return fmt(q[2], dec); }).join(", "));
    });
    // 끝 라벨이 겹치지 않게 위아래로 민다(값 줄과 이름 줄, 한 라벨 높이 78px)
    ends.sort(function (p, q) { return p.y - q.y; });
    ends.forEach(function (e, i) { e.ly = i ? Math.max(e.y, ends[i - 1].ly + 78) : e.y; });
    ends.forEach(function (e) {
      var ly = e.ly;
      var tg = wrapDim(c, texts, e.s.name, "text");
      var v = label(tg, e.x + 24, ly + 4, fmt(e.v, dec) + (d.suffix || ""), "v-val", "start");
      fx(v, "fade count", B, e.a, e.a + 1.3);
      var nm = label(tg, e.x + 24, ly + 40, e.s.name, "v-small", "start");
      fx(nm, "fade", B, e.a + 1.1, e.a + 1.1 + REVEAL);
    });
    if (xs.length) {
      label(svg, left, c.H - 16, xs[0], "v-small", "start");
      var lt = label(svg, X(xs.length - 1), c.H - 16, xs[xs.length - 1], "v-small", "end");
      fx(lt, "fade", B, 1.0, 1.0 + REVEAL);
    }
    note(c);
  };

  // ── facet: 같은 축·같은 배율의 작은 도표 여러 개(small multiples, v1.3 2026-12-11, 참조 장부 chart-facet-rules, Observable Plot Facets) ──
  // 왜: 계열이 넷을 넘거나 한 그림에 겹치면 선이 엉키고 막대가 범례 맞추기 놀이가 된다. 같은 틀의 작은 그림을 나란히 두고
  //   배율을 하나로 묶으면 눈은 높이만 견준다. 패싯마다 제 배율이면 작은 값이 큰 값처럼 보인다(그래서 배율을 엔진이 묶는다).
  // data: {categories:[], panels:[{name, values:[], tone?}], kind?:"bar"(기본)|"line", cols?, suffix?, max?, min?(line 만), tone?,
  //        labels?:"all"|"last"|"max"|"none", axis?:true|false, note?, title?}
  // 엔진이 지키는 것
  //   - 패싯은 모두 같은 값 범위(같은 px/단위)와 같은 트랙 높이를 쓰고, 한 줄의 패싯은 같은 바닥선 y 에 선다.
  //   - 축 표시는 가장자리 한 번: 값 축은 왼쪽 열 패싯에만(단위는 맨 윗줄 축에만), 범주 이름은 바로 아래에 패싯이 없는 패싯에만 단다.
  //   - 막대는 0 에서(kit.barScale 검사), 값은 막대 위, 범주는 트랙 아래. 패싯 제목은 짧게(FACET_TITLE_MAX 자를 넘으면 console.warn).
  //   - 축: bar 는 값을 모든 막대 위에 달면(labels "all", 기본) 축을 그리지 않는다. 값을 고르면(last·max·none) 왼쪽 열에 값 축을 단다.
  //     line 은 늘 축을 단다(labels 기본 last). axis:false 면 축을 끈다(그때는 읽을 값을 labels 로 다 단다).
  // 속성: data-facet-beats="each" 패싯 하나가 비트 하나씩(b0 부터 차례로. 비트가 모자라면 마지막 비트로 당기고 알린다).
  //       없으면 같은 비트(b0)에 패싯이 FACET_STAGGER 초 간격으로 차례로 들어온다.
  //       data-focus="2:패싯이름" 고른 패싯만 남긴다(막대·선은 면 단계, 제목·값은 글 단계로 낮춘다).
  //       data-scale-group="이름" 다른 compare·facet 과 배율을 나눈다(막대 facet 만, 위 '배율 묶음'). data-round 막대 끝을 둥글게(compare 와 같은 토큰).
  // 닻: "패싯@범주"(막대 윗변 가운데, line 은 점)
  var FACET_GAP_X = 72;     // 패싯 사이 가로 틈
  var FACET_GAP_Y = 40;     // 줄 사이 세로 틈
  var FACET_TITLE_H = 56;   // 패싯 제목 줄
  var FACET_VAL_H = 56;     // 가장 큰 막대 위 값 글 자리
  var FACET_CAT_H = 76;     // 바닥선 아래 범주 이름 자리(이름을 달지 않는 패싯도 같은 자리를 비워 트랙 높이를 맞춘다)
  var FACET_TITLE_MAX = 12; // 패싯 제목 글자 수 상한(넘으면 알린다)
  var FACET_PANELS_MAX = 12;
  var FACET_STAGGER = 0.3;  // 같은 비트에서 패싯 사이 간격(초)

  // 패싯 배치. 그리지 않고 낸다(배율 묶음이 다른 그림의 값을 읽을 때도 쓴다). hiOver 를 주면 그 최댓값으로 축 폭을 잰다
  function facetLayout(fig, d, W, H, hiOver) {
    var panels = Array.isArray(d.panels) ? d.panels : [];
    var cats = Array.isArray(d.categories) ? d.categories : [];
    var kind = d.kind === "line" ? "line" : "bar";
    var n = panels.length, nc = cats.length;
    var cols = Math.max(1, Math.min(Math.max(1, n), Math.round(num(d.cols, Math.min(Math.max(1, n), 4)))));
    var rows = Math.max(1, Math.ceil(n / cols));
    var labels = ["all", "last", "max", "none"].indexOf(d.labels) >= 0 ? d.labels : (kind === "line" ? "last" : "all");
    var showAxis = d.axis === false ? false : (d.axis === true || kind === "line" || labels !== "all");
    var all = [];
    panels.forEach(function (p) { (p.values || []).forEach(function (v) { if (v !== null && v !== undefined) all.push(num(v, 0)); }); });
    var unit = String(d.suffix || "");
    var lo, hi;
    if (kind === "bar") {
      lo = 0;
      hi = num(d.max, maxOf(all.map(function (v) { return Math.max(0, v); }))) || 1;
    } else {
      lo = num(d.min, Math.min(0, all.length ? minOf(all) : 0));
      hi = num(d.max, all.length ? maxOf(all) : 1);
      if (!(hi > lo)) hi = lo + 1;
    }
    if (hiOver !== undefined && hiOver !== null) hi = hiOver;
    var axisW = 0;
    if (showAxis) {
      var t = axisTicks(lo, hi);
      var dec = decOf(t.ticks.concat([t.step]));
      var labW = maxOf(t.ticks.map(function (v) { return textW(fmt(v, dec), 28); }).concat([textW(unit, 28)]));
      axisW = Math.ceil(labW) + AXIS_TICK + AXIS_LABEL_GAP + LINE_AXIS_GAP;
    }
    var pw = (W - axisW - (cols - 1) * FACET_GAP_X) / cols;
    var rh = (H - (rows - 1) * FACET_GAP_Y) / rows;
    var track = rh - FACET_TITLE_H - FACET_VAL_H - FACET_CAT_H;
    return { kind: kind, n: n, nc: nc, cols: cols, rows: rows, labels: labels, showAxis: showAxis, all: all, unit: unit,
      lo: lo, hi: hi, axisW: axisW, pw: pw, rh: rh, track: track };
  }
  scaleFrames.facet = function (fig, d, W, H) {
    var L = facetLayout(fig, d, W, H);
    if (L.kind !== "bar" || !L.n || !L.nc) return null;
    return { max: L.hi, track: L.track, unit: L.unit };
  };

  builders.facet = function (c, svg) {
    var d = c.data;
    var panels = Array.isArray(d.panels) ? d.panels : [];
    var cats = Array.isArray(d.categories) ? d.categories : [];
    var L = facetLayout(c.fig, d, c.W, c.H);
    if (!L.n || !L.nc) throw new Error("facet 에 categories 와 panels 가 필요하다");
    var B = c.b0;
    if (L.kind === "bar") barScale(c, L.all, { max: d.max }); // 기준선을 자르는 옵션(min·base·data-base)을 알린다. 그림은 늘 0 에서
    if (L.n > FACET_PANELS_MAX) console.warn("[vis] facet 패싯이 " + L.n + "개다. " + FACET_PANELS_MAX + "개를 넘으면 무대에서 하나하나가 안 읽힌다. 묶거나 장을 나눈다", c.fig);
    if (L.track < 80) console.warn("[vis] facet 트랙 높이가 " + Math.round(L.track) + "px 다. 줄(cols)을 늘리거나 data-h 를 키운다", c.fig);
    var bad = [];
    panels.forEach(function (p) {
      var nm = String(p.name || "");
      if (nm.length > FACET_TITLE_MAX) bad.push(nm);
      if ((p.values || []).length !== L.nc) console.warn("[vis] facet 패싯 '" + nm + "' 값이 " + (p.values || []).length + "개다(범주 " + L.nc + "개). 모자란 자리는 비운다", c.fig);
    });
    if (bad.length) console.warn("[vis] facet 패싯 제목은 짧게(" + FACET_TITLE_MAX + "자 이하): " + bad.join(", "), c.fig);
    if (L.kind === "bar" && L.all.some(function (v) { return v < 0; })) console.error("[vis] facet 막대에 음수가 있다. 막대는 0 에서 위로만 그린다(음수는 0 으로)", c.fig);
    var hi = L.hi, track = L.track;
    if (c.fig.hasAttribute("data-scale-group")) {
      if (L.kind === "bar") {
        var grp = scaleGroup(c, { max: hi, track: track, unit: L.unit });
        if (grp) { hi = grp.max; track = grp.track; if (L.showAxis) L = facetLayout(c.fig, d, c.W, c.H, hi); }
      } else {
        console.warn("[vis] facet line 은 배율 묶음에 들지 않는다(0 에서 서는 막대만 묶는다). data-scale-group 을 뺀다", c.fig);
      }
    }
    var lo = L.lo;
    var k = track / (hi - lo);
    var dec = decOf(L.all);
    var suffix = L.unit;
    var each = c.fig.hasAttribute("data-facet-beats");
    if (each && c.fig.getAttribute("data-facet-beats").trim() !== "each") {
      console.warn("[vis] data-facet-beats 는 each 만 안다(" + c.fig.getAttribute("data-facet-beats") + "). 같은 비트에 차례로 들인다", c.fig);
      each = false;
    }
    if (each && B + L.n - 1 > c.n - 1) console.warn("[vis] data-facet-beats=each: 패싯 " + L.n + "개에 비트가 " + (c.n - B) + "개뿐이다. 넘는 패싯은 마지막 비트에 함께 들어온다", c.fig);
    var barMax = cssPx(c.fig, "--vis-bar-max", 170);
    var round = c.fig.hasAttribute("data-round");
    var cw = L.pw / L.nc;
    var bw = Math.min(cw * 0.56, barMax);
    var floors = [];
    var gAxis = mk("g", { "class": "v-facet-axes" }, svg);
    panels.forEach(function (p, i) {
      var name = String(p.name || "p" + i);
      var col = i % L.cols, row = Math.floor(i / L.cols);
      var px = L.axisW + col * (L.pw + FACET_GAP_X);
      var rowTop = row * (L.rh + FACET_GAP_Y);
      var y0 = rowTop + L.rh - FACET_CAT_H;
      var below = i + L.cols < L.n;
      var b = each ? Math.min(c.n - 1, B + i) : B;
      var a = each ? 0 : i * FACET_STAGGER;
      var tone = toneOf(p.tone || d.tone, 0);
      var vals = (p.values || []).map(function (v) { return v === null || v === undefined ? null : Math.max(lo, num(v, 0)); });
      var Y = function (v) { return y0 - (v - lo) * k; };
      floors.push({ name: name, y0: y0, x: px, w: L.pw, top: y0 - track });
      var pg = mk("g", { "class": "v-facet", "data-facet": name }, svg);
      var tt = label(wrapDim(c, pg, name, "text"), px, rowTop + 34, name, "v-facet-title", "start");
      fx(tt, "fade", b, a, a + REVEAL);
      var fl = mk("line", { "class": "v-floor", x1: r1(px), y1: r1(y0), x2: r1(px + L.pw), y2: r1(y0) }, pg);
      fx(fl, "fade", b, a, a + REVEAL);
      var marks = wrapDim(c, pg, name, "mark");
      var texts = wrapDim(c, pg, name, "text");
      // 값을 달 자리: all 전부, last 마지막 값, max 그 패싯의 가장 큰 값, none 없음
      var lastJ = -1, maxJ = -1;
      vals.forEach(function (v, j) { if (v === null) return; lastJ = j; if (maxJ < 0 || v > vals[maxJ]) maxJ = j; });
      var shows = function (j) { return L.labels === "all" || (L.labels === "last" && j === lastJ) || (L.labels === "max" && j === maxJ); };
      var pts = [];
      cats.forEach(function (cat, j) {
        var cx = px + cw * (j + 0.5);
        var v = j < vals.length ? vals[j] : null;
        var aj = a + j * 0.08;
        if (v === null) return;
        var y = Y(v);
        anchorRef(c, name + "@" + cat, cx, y);
        if (L.kind === "bar") {
          var h = Math.max(0, y0 - y);
          var grow = mk("g", { "class": "vis-growc", style: "--oy:" + r1(y0) + "px" }, marks);
          fx(grow, "vis-growc", b, aj, aj + 0.75);
          var host = round ? mk("g", { "class": "v-cap" }, grow) : grow;
          mk("rect", { "class": "v-bar t-" + tone, x: r1(cx - bw / 2), y: r1(y0 - h), width: r2(bw), height: r1(h), "data-vis-id": name, "data-v": v, "data-cat": cat }, host);
        } else {
          pts.push([cx, y, v, j]);
        }
        if (shows(j)) {
          var vt = label(texts, cx, (L.kind === "bar" ? y : y - 10) - 14, fmt(v, dec) + suffix, "v-val");
          fx(vt, "fade count", b, aj + (L.kind === "bar" ? 0.1 : 0.9), aj + (L.kind === "bar" ? 0.85 : 1.4));
        }
      });
      if (L.kind === "line" && lo < 0 && hi > 0) {
        var z0 = mk("path", { "class": "v-baseline", d: "M" + r1(px) + "," + r1(Y(0)) + "H" + r1(px + L.pw) }, pg);
        fx(z0, "fade", b, a, a + REVEAL);
      }
      if (L.kind === "line" && pts.length) {
        var path = mk("path", { "class": "v-line t-" + tone, d: pathD(pts, false), "data-vis-id": name }, marks);
        fx(path, "draw", b, a, a + 1.0, { ease: "io3" });
        var last = pts[pts.length - 1];
        var dot = mk("circle", { "class": "v-dot t-" + tone, cx: r1(last[0]), cy: r1(last[1]), r: 8 }, marks);
        fx(dot, "fade", b, a + 0.9, a + 1.2);
      }
      // 범주 이름은 가장자리(바로 아래에 패싯이 없는 패싯)에만. 고르기로 낮추지 않는다(축 글)
      if (!below) {
        var cg = mk("g", { "class": "v-facet-cats" }, pg);
        cats.forEach(function (cat, j) {
          var ct = label(cg, px + cw * (j + 0.5), y0 + 42, cat, "v-cat");
          fx(ct, "fade", b, a, a + REVEAL);
        });
      }
      // 값 축은 왼쪽 열에만. 단위는 맨 윗줄 축에만 단다
      if (L.showAxis && col === 0) {
        axis(c, gAxis, { dir: "y", min: lo, max: hi, unit: row === 0 ? suffix : "", at: { x0: L.axisW - LINE_AXIS_GAP, y0: y0, len: track }, b: b });
      }
      c.desc.push(name + " " + cats.map(function (cat, j) { var v = j < vals.length ? vals[j] : null; return cat + " " + (v === null ? "없음" : fmt(v, dec) + suffix); }).join(", "));
    });
    c.fig.__visFacet = { kind: L.kind, lo: lo, max: hi, track: track, pxPerUnit: k, floors: floors };
    note(c);
  };

  // ── key: 따로 쓰는 범례 줄. 그림에 쓴 표식과 같은 class 로 그려서 모양이 그대로 맞는다 ──
  // data: {items:[{mark:"bar|main|alt|closed|bubble|line|dot", tone?, label, b?}], dir:"row|col"}
  builders.key = function (c, svg) {
    var d = c.data;
    var items = d.items || [];
    var col = d.dir === "col";
    var x = 0;
    items.forEach(function (it, i) {
      var b = c.beat(it.b !== undefined ? it.b : c.b0, "key");
      var g = wrapDim(c, svg, it.id || it.label, "text");
      var rg = col ? placed(g, 0, i * 50) : placed(g, x, 0);
      var tone = toneOf(it.tone, i);
      var m = it.mark || "bar";
      var gw = 64;
      if (m === "bar") { mk("rect", { "class": "v-bar t-" + tone, x: 0, y: 6, width: 28, height: 28 }, rg); gw = 28; }
      else if (m === "bubble") { mk("circle", { "class": "v-bub t-" + tone, cx: 16, cy: 20, r: 16 }, rg); gw = 32; }
      else if (m === "dot") { mk("circle", { "class": "v-dot t-" + tone, cx: 10, cy: 20, r: 8 }, rg); gw = 20; }
      else if (m === "line") mk("path", { "class": "v-line t-" + tone, d: "M0,20H64" }, rg);
      else if (m === "closed" || m === "main" || m === "alt") mk("path", { "class": "v-path k-" + m, d: "M0,20H64" }, rg);
      label(rg, col ? 80 : gw + 16, 30, it.label, "v-small v-key-text", "start");
      fx(rg, "fade", b, 0.1 * i, 0.1 * i + REVEAL);
      x += gw + 16 + String(it.label).length * 28 + 56;
    });
  };

  // ── 만들기 ──────────────────────────────────────────────────────────

  // 모르는 이름의 그림은 DOMContentLoaded 캡처 단계까지 보류(data-vis-pending)한다. 그 뒤로는 바로 오류다
  var pendingClosed = false;

  function buildOne(fig) {
    if (fig.hasAttribute("data-vis-built")) return;
    var name = (fig.getAttribute("data-vis") || "").trim();
    var fn = builders[name];
    if (!fn) {
      if (!pendingClosed) { fig.setAttribute("data-vis-pending", ""); return; }
      if (fig.hasAttribute("data-vis-missing")) return; // 이미 알렸다. define 이 늦게 오면 그때 만든다
      fig.setAttribute("data-vis-built", "");
      console.error("[vis] 모르는 원형", name, fig);
      return;
    }
    if (fig.hasAttribute("data-vis-pending")) fig.removeAttribute("data-vis-pending");
    if (fig.hasAttribute("data-vis-missing")) fig.removeAttribute("data-vis-missing");
    fig.setAttribute("data-vis-built", "");
    var c;
    try { c = context(fig); } catch (err) { console.error("[vis] 데이터를 못 읽었다", name, err, fig); return; }
    fig.style.width = c.W + "px";
    fig.style.height = c.H + "px";
    var svg = mk("svg", { viewBox: "0 0 " + c.W + " " + c.H, width: c.W, height: c.H, role: "img", "class": "vis-svg" });
    fig.appendChild(svg);
    try {
      fn(c, svg);
    } catch (err) {
      console.error("[vis] 그리다 멈췄다", name, err, fig);
      return;
    }
    // 화면 읽기: 제목 + 값 목록을 글로 남긴다
    var title = c.data.title || fig.getAttribute("aria-label") || name;
    var t = mk("title", {}, null, title);
    svg.insertBefore(t, svg.firstChild);
    if (c.desc.length) svg.insertBefore(mk("desc", {}, null, c.desc.join(". ") + (c.data.note ? ". " + c.data.note : "")), t.nextSibling);
    fig.classList.add("vis-" + name);
    fig.__visAnchors = c.anchors;
  }

  function build(root) {
    root = root || document;
    var list = root.querySelectorAll ? root.querySelectorAll(".vis[data-vis]") : [];
    for (var i = 0; i < list.length; i++) buildOne(list[i]);
    // scene.js 가 이미 준비한 장에 늦게 만든 그림은 움직임이 안 붙는다. 조용히 넘기지 않고 알린다
    if (lateWarned === false && window.DeckScene && window.stage && window.DeckScene.state && window.DeckScene.state()) {
      for (var j = 0; j < list.length; j++) {
        if (!list[j].hasAttribute("data-vis-early")) { lateWarned = true; console.warn("[vis] 장면 층이 붙은 뒤에 만든 그림이 있다. vis.js 를 stage.js 와 같은 묶음(body 끝)이나 head 에 둔다"); break; }
      }
    }
  }
  var lateWarned = false;

  function buildEarly() {
    var list = document.querySelectorAll(".vis[data-vis]:not([data-vis-built])");
    for (var i = 0; i < list.length; i++) if (!list[i].hasAttribute("data-vis-missing")) list[i].setAttribute("data-vis-early", "");
    build(document);
  }

  // 보류를 닫는다: 아직 모르는 이름이면 이름마다 오류 한 번. 원형 파일이 vis.js 보다 먼저 불려 스스로 알린 이름(DeckVisMisordered)은 다시 알리지 않는다
  function closePending() {
    if (pendingClosed) return;
    pendingClosed = true;
    var list = document.querySelectorAll(".vis[data-vis-pending]");
    var byName = {}, order = [];
    for (var i = 0; i < list.length; i++) {
      var nm = (list[i].getAttribute("data-vis") || "").trim();
      if (!byName[nm]) { byName[nm] = []; order.push(nm); }
      byName[nm].push(list[i]);
      list[i].removeAttribute("data-vis-pending");
      list[i].setAttribute("data-vis-missing", "");
    }
    var told = window.DeckVisMisordered || [];
    order.forEach(function (nm) {
      if (told.indexOf(nm) >= 0) return;
      console.error("[vis] 모르는 원형 " + nm + ": 그 원형 파일을 vis.js 뒤에 부르지 않았다(그림 " + byName[nm].length + "개)", byName[nm][0]);
    });
  }

  // 원형을 더한다. 그 이름의 보류 그림(또는 보류가 닫힌 뒤 늦게 온 그림)을 그 자리에서 만든다
  function define(name, fn) {
    builders[name] = fn;
    if (!document.querySelectorAll) return;
    var list = document.querySelectorAll(".vis[data-vis]:not([data-vis-built])");
    var late = false;
    for (var i = 0; i < list.length; i++) {
      if ((list[i].getAttribute("data-vis") || "").trim() !== name) continue;
      if (pendingClosed) late = true;
      buildOne(list[i]);
    }
    if (late && window.DeckScene && window.DeckScene.state && window.DeckScene.state()) {
      console.warn("[vis] 원형 " + name + " 이 장면 층이 붙은 뒤에 정의됐다. 그 그림은 움직이지 않는다. 원형 파일을 vis.js 바로 뒤에 부른다");
    }
  }

  // 그림의 offset 을 root(슬라이드) 기준으로 더한다. root 가 위치 지정이 아니어서 offsetParent 사슬이 root 를 건너뛰면 root 자신의 offset 을 뺀다
  function offsetIn(el, root) {
    var x = 0, y = 0, n = el;
    while (n && n !== root) {
      x += n.offsetLeft || 0;
      y += n.offsetTop || 0;
      var p = n.offsetParent;
      if (!p) break;
      if (p !== root && root && !root.contains(p)) {
        var r = offsetIn(root, p);
        x -= r.x;
        y -= r.y;
        break;
      }
      n = p;
    }
    return { x: x, y: y };
  }

  function figOf(target) {
    if (typeof target === "string") {
      try { return document.querySelector(target); } catch (err) { return null; }
    }
    return target || null;
  }

  // 닻: "계열@항목" 의 슬라이드 디자인 좌표(1920x1080 무대 px). 그림 상자 offset 과 svg viewBox 배율로 낸다(변형·글꼴에 기대지 않는다)
  function anchor(target, ref) {
    var fig = figOf(target);
    if (!fig || !fig.__visAnchors) { console.warn("[vis] 닻: 만들어진 그림을 못 찾았다", target); return null; }
    var p = fig.__visAnchors[String(ref)];
    if (!p) {
      var names = Object.keys(fig.__visAnchors);
      console.warn("[vis] 닻 '" + ref + "' 가 이 그림에 없다(있는 것: " + names.slice(0, 6).join(", ") + (names.length > 6 ? " 외 " + (names.length - 6) + "개" : "") + ")", fig);
      return null;
    }
    var slide = fig.closest(".slide") || document.body;
    var o = offsetIn(fig, slide);
    var svg = fig.querySelector(":scope > svg.vis-svg");
    var vb = svg && svg.viewBox && svg.viewBox.baseVal;
    var vbW = vb && vb.width ? vb.width : num(fig.style.width, 1);
    var sx = 0, sy = 0, k = 1;
    var fr = fig.getBoundingClientRect();
    if (svg && fr.width > 0 && fig.offsetWidth > 0) {
      var z = fr.width / fig.offsetWidth; // 바깥 변형(무대 배율, 장면 효과)의 배율. svg 에도 같이 걸려 나누면 빠진다
      var sr = svg.getBoundingClientRect();
      sx = (sr.left - fr.left) / z;
      sy = (sr.top - fr.top) / z;
      k = (sr.width / z) / vbW;
    } else if (svg) {
      k = num(svg.getAttribute("width"), vbW) / vbW;
    }
    return { x: o.x + sx + p[0] * k, y: o.y + sy + p[1] * k };
  }

  // 새 원형 파일이 쓰는 도구. 함수를 바꾸지 않고 참조만 내보낸다. 얼려서 덮어쓰기를 막는다
  var kit = Object.freeze({
    NS: NS,
    REVEAL: REVEAL,
    mk: mk, fx: fx, still: still, label: label, placed: placed,
    wrapDim: wrapDim, focusSpans: focusSpans, note: note,
    fmt: fmt, decOf: decOf, radius: radius, niceBelow: niceBelow, parseKeys: parseKeys, toneOf: toneOf,
    pathD: pathD, arrowHead: arrowHead, beatDurs: beatDurs,
    axis: axis, barScale: barScale, anchorRef: anchorRef,
    // 명세 목록 밖의 작은 도구(원형마다 다시 짓지 않게): 숫자 읽기, 반올림, 최대·최소, 정지 화면 판정, 글 폭 어림, 눈금 계산
    num: num, r1: r1, r2: r2, maxOf: maxOf, minOf: minOf, isStill: isStill, textW: textW, niceAbove: niceAbove, axisTicks: axisTicks
  });

  window.DeckVis = {
    version: "1.3.0",
    build: build,
    radius: radius,
    define: define,
    names: function () { return Object.keys(builders); },
    // 도해 연결선: 자체 검사, 기하 사본, 행 표, 나무 배치(시험과 덱 검수가 쓴다)
    check: checkDiagram,
    geometry: geometry,
    rowTops: rowTops,
    treeLayout: treeLayout,
    // 자료 닻(주석이 화면 좌표 대신 "계열@항목" 으로 자료를 가리킨다)
    anchor: anchor,
    anchors: function (target) { var f = figOf(target); return f && f.__visAnchors ? Object.keys(f.__visAnchors) : []; }
  };
  Object.defineProperty(window.DeckVis, "kit", { value: kit, writable: false, enumerable: true, configurable: false });

  // 지금까지 읽힌 그림을 바로 만든다(body 끝에 둔 경우). head 에 두었으면 DOMContentLoaded 를 window 캡처로 받아
  // document 에 붙은 stage.js·scene.js 의 처리보다 먼저 만든다. 그때 아직 모르는 원형이면 알린다(뒤에 정의되는 원형의 마감)
  buildEarly();
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", function () { buildEarly(); closePending(); }, true);
  } else {
    setTimeout(closePending, 0);
  }
})();
