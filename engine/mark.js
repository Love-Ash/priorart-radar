/*
  가리키기 일부 (mark.js, 2026-11-30 PK2-MARK). classic script, 의존성 없음. mark.css 와 짝이다.
  port_plan PK-MARK 의 부분집합: strike(줄 긋고 새 값), callout(자료 점을 가리키는 지시선과 상자), data-past(지난 항목 낮추기).
  data-state(목차의 지난·지금·다음)는 CSS 만이라 mark.css 에 있다. cells 는 PK2-MATRIX 몫이다.

  덱 계약
  - strike   <s data-fx="strike" data-b="1">6.8</s> <ins data-strike-new>4.9</ins>
             scene.js 가 s 에 쓰는 --k 로 mark.css 가 가운데 가로선(--accent, 2px)을 왼쪽에서 긋고 옛 값을 --fg-2 색으로 바꾼다
             (투명도는 낮추지 않는다, 결정 B3). 옛 값은 지우지 않는다. s·ins 의 브라우저 기본 장식은 mark.css 가 지운다(A3).
             data-at 이 없으면 "0-0.35"(선 0.35초)를 단다. 뒤 형제 ins[data-strike-new] 에 data-fx 가 없으면
             data-fx="fade", 같은 data-b, data-at "0.35-0.65"(선이 다 그어진 뒤 0.3초)를 단다. 뒤 형제가 없으면 console.warn.
  - callout  <p data-fx="callout" data-b="1" data-callout-to="#그림id:계열@항목">글</p>  (자료 참조, vis.js 의 DeckVis.anchor)
             <p data-fx="callout" data-b="1" data-callout-to="#요소id">글</p>          (그 요소 가운데)
             <div data-fx="callout" data-b="1" data-callout-to="#id"><b>제목</b><span>세부 1</span><span>세부 2</span></div>
             끝점은 자료에서 얻는다(화면 좌표를 쓰지 않는다, 결정 B12b).
             12/3 P2 기본은 지시선 문법(원리 E9·D11·A11, Apple·NVIDIA 실측): 상자·점 없이 가는 선(2px, 글색 64%)이 대상에서 19px(1%W)
             띄운 곳부터 글 쪽으로 0.4초 감속(cubic-bezier(0,0,.3,1))으로 자라고, 제목은 선 완료 0.133초 전에 0.2초로 켜지며 선 방향으로
             24px 미끄러진다. 세부 줄은 0.067초 간격. 선 path 에 data-fx="draw", 글에 data-fx="co-text" 를 이 파일이 단다(묶음의 data-b,
             data-at 시작, data-out, data-out-at 시작을 물려준다). 치울 때(data-out) 선 0.033초·글 0.15초, data-out-fx="cut" 이면 0ms.
             한 번에 한 묶음만 둔다(A11: 다음 묶음 전에 앞 묶음을 data-out 으로 치운다).
             상자 문법(예전 기본)은 data-callout="box": 글은 상자(.mk-callout-box)로 감싸고, 상자 가장자리에서 끝점까지 지시선을 그린다.
             data-at 이 없으면 "0-1.25", 앞 60%(0.75초)에 선, 뒤 40%(0.5초)에 상자가 왼쪽부터 열린다.
             없는 닻이나 요소 → 선 없이 상자만, console.error 한 번. 한 장에 넷 이상 → console.warn 한 번.
  - data-past ul·ol data-past="dim". 직계 li 가운데 data-b 가 있는 것만 본다(scene.js 의 data-fx·data-b 로 들어온다).
             DeckBeat.watch(beat.js)로 비트를 받아, 가장 최근에 들어온 항목(들)은 --fg(.mk-now), 그 앞 항목은 --fg-2(.mk-past),
             아직 안 들어온 항목은 .mk-next(색을 바꾸지 않는다). data-past-end="all" 이면 마지막 비트에 모두 .mk-now.
             data-b 가 있는 li 가 없으면 아무것도 하지 않는다. beat.js 가 없으면 console.error 한 줄을 내고 마지막 비트의 끝 상태로 그린다.

  싣는 순서: stage.js, scene.js, beat.js 뒤(vis.js 와는 어느 쪽이 먼저라도 된다). body 끝 묶음의 classic script 로 싣는다.
  strike·callout 은 이 파일이 평가될 때 요소에 data-at 과 감싸개를 단다. scene.js 는 DOMContentLoaded 뒤에 장을 준비하므로
  그 전에 평가되어야 한다(async·defer·동적 삽입 금지). 늦게 실리면 console.error 한 줄.
  data-past 는 DOMContentLoaded 에서 window.DeckBeat 를 찾는다(그래서 beat.js 가 이 파일보다 뒤에 실려도 된다).

  내보내기·정지·움직임 줄이기: scene.js 가 그 단계 끝 값(--k, --kr)을 한 번 쓰므로 선·색·상자가 끝 모습이다.
  data-past 는 DeckBeat 의 still 이 참이면 전환 없이 그린다. 인쇄는 mark.css @media print 가 끝 모습(선 다 그음, 상자 열림)을
  닫고, data-past 는 beat.js 가 인쇄 동안 모든 장을 마지막 비트로 알린다.

  공개 API(시험·디버그): DeckMark.version, DeckMark.defaults, DeckMark.layout()(지시선을 다시 잰다),
  DeckMark.callouts() → [{el, slide, to, ok, start:[x,y], end:[x,y]}](슬라이드 디자인 좌표), DeckMark.ready.
*/
(function () {
  "use strict";

  if (window.DeckMark) return;

  // 설계 기본값(1920x1080 내보내기 화면으로 확인했다, tools/test_mark.py 머리말)
  var STRIKE_LEN = 0.35;   // 선 긋기(초)
  var NEW_FADE = 0.3;      // 새 값 나타나기(초), 선이 다 그어진 뒤
  var CALL_LINE = 0.75;    // 지시선(초)
  var CALL_BOX = 0.5;      // 상자 열기(초)
  var MAX_CALLOUTS = 3;    // 한 장 개수
  var EDGE_INSET = 18;     // 지시선이 상자 둥근 모서리에서 떨어지는 거리(px)
  // 12/3 P2 지시선 문법(기본, 원리 E9·D11·A11. Apple·NVIDIA 지시선을 프레임으로 잰 값). 상자 문법은 data-callout="box" 로 고를 때만
  var LEAD_LINE = 0.40;    // 선: 대상 쪽 끝에서 바깥으로 0.4초 cubic-bezier(0,0,.3,1)(scene.js ease.leader)
  var LEAD_TEXT_AT = 0.267; // 제목: 선 완료 0.133초 전에 출발(E9 '글자 출발 = 선 완료 약 133ms 전')
  var LEAD_TEXT = 0.20;    // 글 하나가 켜지는 길이(D11 100~240ms)
  var LEAD_DETAIL = 0.067; // 세부 줄 간격(D11 기본 50~67ms)
  var LEAD_GAP = 19;       // 대상과 선 사이 간격(1%W, D11)
  var LEAD_LABEL_GAP = 10; // 선 끝과 글 사이 간격(px)
  var LEAD_OUT_LINE = 0.033; // 치울 때 선(NVIDIA 33ms), 글은 0.15초(A11·D11). data-out-fx="cut" 이면 0ms
  var LEAD_OUT_TEXT = 0.15;

  var NS = "http://www.w3.org/2000/svg";
  var callouts = [];
  var pastLists = [];

  function has(el, name) {
    return (" " + (el.getAttribute("data-fx") || "") + " ").indexOf(" " + name + " ") >= 0;
  }

  function once(el, key, fn) {
    var tag = "__mk_" + key;
    if (el[tag]) return;
    el[tag] = true;
    fn();
  }

  function fmtSec(x) { return String(Math.round(x * 1000) / 1000); }

  // ── strike ──────────────────────────────────────────────────────────

  function nextElement(el) {
    var n = el.nextSibling;
    while (n && n.nodeType !== 1) n = n.nextSibling;
    return n;
  }

  function prepStrike(el) {
    if (el.__mkStrike) return;
    el.__mkStrike = true;
    if (!el.hasAttribute("data-at")) el.setAttribute("data-at", "0-" + fmtSec(STRIKE_LEN));
    var nw = nextElement(el);
    if (!nw || !nw.hasAttribute("data-strike-new")) {
      console.warn("[mark] strike 뒤 형제에 data-strike-new 가 없다. 새 값을 <ins data-strike-new> 로 바로 뒤에 둔다", el);
      return;
    }
    if (!nw.hasAttribute("data-fx")) {
      var a = parseFloat((el.getAttribute("data-at") || "0").split("-")[0]) || 0;
      var z = (el.getAttribute("data-at") || "").split("-")[1];
      var lineEnd = z !== undefined && z !== "" && isFinite(parseFloat(z)) ? parseFloat(z) : a + STRIKE_LEN;
      nw.setAttribute("data-fx", "fade");
      nw.setAttribute("data-b", el.getAttribute("data-b") || "0");
      if (!nw.hasAttribute("data-at")) nw.setAttribute("data-at", fmtSec(lineEnd) + "-" + fmtSec(lineEnd + NEW_FADE));
    }
  }

  // ── callout ─────────────────────────────────────────────────────────

  function isBox(el) { return (el.getAttribute("data-callout") || "").trim() === "box"; }

  // 12/3 P2 지시선 문법(기본). 첫 자식 요소가 제목, 나머지가 세부 줄이다(글만 있으면 전체가 제목). 선과 글에 scene.js 효과를 직접 단다:
  // 선 path 는 draw(data-draw="callout", leader 곡선 0.4초), 글은 co-text(0.2초, 선 방향으로 24px 미끄럼). 묶음의 data-b·data-at 시작·
  // data-out·data-out-at 시작·data-out-fx 를 물려준다. 작성자가 자식에 직접 단 data-at 은 그대로 둔다
  function prepLeader(el) {
    var a0 = parseFloat((el.getAttribute("data-at") || "0").split("-")[0]) || 0;
    var kids = Array.prototype.filter.call(el.children, function (c) { return !/^(script|style|template)$/i.test(c.tagName); });
    var texts;
    if (!kids.length) {
      var t = document.createElement("span");
      t.className = "mk-co-title";
      while (el.firstChild) t.appendChild(el.firstChild);
      el.appendChild(t);
      texts = [t];
    } else {
      texts = kids;
      kids[0].classList.add("mk-co-title");
      for (var k = 1; k < kids.length; k++) kids[k].classList.add("mk-co-detail");
    }
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "mk-callout-line");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "1");
    svg.setAttribute("height", "1");
    svg.setAttribute("overflow", "visible");
    var path = document.createElementNS(NS, "path");
    path.setAttribute("class", "mk-callout-path");
    path.setAttribute("pathLength", "1");
    path.setAttribute("d", "M0 0");
    svg.appendChild(path);
    el.insertBefore(svg, el.firstChild);
    var b = el.getAttribute("data-b") || "0";
    var hasOut = el.hasAttribute("data-out");
    var oa = parseFloat((el.getAttribute("data-out-at") || "0").split("-")[0]) || 0;
    var cut = /\bcut\b/.test(el.getAttribute("data-out-fx") || "");
    function arm(node, fxName, at, outLen) {
      node.setAttribute("data-fx", fxName);
      node.setAttribute("data-b", b);
      if (!node.hasAttribute("data-at")) node.setAttribute("data-at", fmtSec(at) + "-" + fmtSec(at + (fxName === "draw" ? LEAD_LINE : LEAD_TEXT)));
      if (hasOut) {
        node.setAttribute("data-out", el.getAttribute("data-out"));
        if (cut) node.setAttribute("data-out-fx", "cut");
        else if (!node.hasAttribute("data-out-at")) node.setAttribute("data-out-at", fmtSec(oa) + "-" + fmtSec(oa + outLen));
      }
    }
    path.setAttribute("data-draw", "callout");
    path.setAttribute("data-ease", "leader");
    arm(path, "draw", a0, LEAD_OUT_LINE);
    texts.forEach(function (node, i) { arm(node, "co-text", a0 + LEAD_TEXT_AT + i * LEAD_DETAIL, LEAD_OUT_TEXT); });
    var total = LEAD_TEXT_AT + (texts.length - 1) * LEAD_DETAIL + LEAD_TEXT;
    if (!el.hasAttribute("data-at")) el.setAttribute("data-at", "0-" + fmtSec(total));
    el.classList.add("mk-callout", "mk-co", "mk-no-line");
    var c = { el: el, box: null, svg: svg, path: path, dot: null, texts: texts, leader: true,
      to: (el.getAttribute("data-callout-to") || "").trim(), ok: false, start: null, end: null, key: "" };
    el.__mkCallout = c;
    callouts.push(c);
  }

  function prepCallout(el) {
    if (el.__mkCallout) return;
    if (!isBox(el)) { prepLeader(el); return; }
    if (!el.hasAttribute("data-at")) el.setAttribute("data-at", "0-" + fmtSec(CALL_LINE + CALL_BOX));
    var box = document.createElement("span");
    box.className = "mk-callout-box";
    while (el.firstChild) box.appendChild(el.firstChild);
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "mk-callout-line");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "1");
    svg.setAttribute("height", "1");
    svg.setAttribute("overflow", "visible");
    var path = document.createElementNS(NS, "path");
    path.setAttribute("class", "mk-callout-path");
    path.setAttribute("pathLength", "1");
    path.setAttribute("d", "M0 0");
    var dot = document.createElementNS(NS, "circle");
    dot.setAttribute("class", "mk-callout-dot");
    dot.setAttribute("r", "7");
    dot.setAttribute("cx", "0");
    dot.setAttribute("cy", "0");
    svg.appendChild(path);
    svg.appendChild(dot);
    el.appendChild(svg);
    el.appendChild(box);
    el.classList.add("mk-callout", "mk-no-line");
    var c = { el: el, box: box, svg: svg, path: path, dot: dot, to: (el.getAttribute("data-callout-to") || "").trim(),
      ok: false, start: null, end: null, key: "" };
    el.__mkCallout = c;
    callouts.push(c);
  }

  function slideOf(el) { return el.closest(".slide"); }

  // 슬라이드 디자인 좌표(1920x1080). 변형(무대 배율, 장면 효과)에 기대지 않게 offset 사슬로 잰다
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

  // 요소 가운데. HTML 은 offset 사슬, SVG 요소는 가장 가까운 HTML 조상 안의 상자(그 조상의 배율로 나눈다)
  function centerIn(target, slide) {
    if (target instanceof HTMLElement) {
      var o = offsetIn(target, slide);
      return { x: o.x + target.offsetWidth / 2, y: o.y + target.offsetHeight / 2 };
    }
    var host = target.parentNode;
    while (host && !(host instanceof HTMLElement)) host = host.parentNode;
    if (!host) return null;
    var hr = host.getBoundingClientRect();
    var tr = target.getBoundingClientRect();
    var z = host.offsetWidth > 0 ? hr.width / host.offsetWidth : 1;
    if (!(z > 0)) z = 1;
    var ho = offsetIn(host, slide);
    return { x: ho.x + (tr.left - hr.left + tr.width / 2) / z, y: ho.y + (tr.top - hr.top + tr.height / 2) / z };
  }

  function fail(c, msg, final) {
    c.ok = false;
    c.start = c.end = null;
    c.el.classList.add("mk-no-line");
    if (!final) return;
    once(c.el, "err", function () { console.error(msg, c.el); });
  }

  // 끝점(슬라이드 디자인 좌표). null 이면 선을 그리지 않는다
  function resolve(c, slide, final) {
    var to = c.to;
    if (!to) { fail(c, "[mark] callout 에 data-callout-to 가 없다: \"#그림id:계열@항목\" 또는 \"#요소id\"", final); return null; }
    if (to.charAt(0) !== "#") { fail(c, "[mark] data-callout-to 는 #id 로 시작한다: " + to, final); return null; }
    var cut = to.indexOf(":");
    var id = (cut >= 0 ? to.slice(1, cut) : to.slice(1)).trim();
    var target = document.getElementById(id);
    if (!target) { fail(c, "[mark] callout 대상 #" + id + " 이 없다(" + to + "). 선 없이 상자만 그린다", final); return null; }
    if (cut < 0) return centerIn(target, slide);
    var ref = to.slice(cut + 1).trim();
    var V = window.DeckVis;
    if (!V || typeof V.anchor !== "function") { fail(c, "[mark] callout 이 자료 닻(" + to + ")을 쓰는데 vis.js 가 없다. 선 없이 상자만 그린다", final); return null; }
    var names = typeof V.anchors === "function" ? V.anchors(target) : [];
    if (!names.length && !target.__visAnchors) {
      // 그림이 아직 안 만들어졌다(vis.js 가 뒤에 실림). 마지막 재기에서만 알린다
      fail(c, "[mark] callout 대상 #" + id + " 이 만들어진 그림(figure.vis)이 아니다(" + to + "). 선 없이 상자만 그린다", final);
      return null;
    }
    if (names.indexOf(ref) < 0) {
      fail(c, "[mark] callout 닻 '" + ref + "' 이 #" + id + " 에 없다(있는 것: " + names.slice(0, 6).join(", ") +
        (names.length > 6 ? " 외 " + (names.length - 6) + "개" : "") + "). 선 없이 상자만 그린다", final);
      return null;
    }
    return V.anchor(target, ref);
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // 12/3 P2 지시선 문법의 자리 재기. 글 묶음(제목·세부)의 상자 가장자리에서 대상 쪽 점 S 를 고르고, 선은 대상 A 에서 1%W 띄운 곳부터
  // S 앞 10px 까지 긋는다(대상 → 바깥, E9). 옆에 선 글이면 S 는 제목 줄 가운데 높이다. 글의 미끄럼 방향(--co-dx·--co-dy)은 선 방향이다.
  // 재는 길은 offset 사슬이라 글이 미끄러지는 중(transform)에도 같은 값이다
  function layoutLeader(c, final) {
    var slide = slideOf(c.el);
    if (!slide) return;
    var A = resolve(c, slide, final);
    if (!A) return;
    var P = offsetIn(c.el, slide);
    var bx = Infinity, by = Infinity, bx2 = -Infinity, by2 = -Infinity, title = null;
    c.texts.forEach(function (t, i) {
      var o = offsetIn(t, slide);
      var x = o.x - P.x, y = o.y - P.y;
      if (i === 0) title = { y: y, h: t.offsetHeight };
      bx = Math.min(bx, x); by = Math.min(by, y);
      bx2 = Math.max(bx2, x + t.offsetWidth); by2 = Math.max(by2, y + t.offsetHeight);
    });
    if (!isFinite(bx) || !title) return;
    var bw = bx2 - bx, bh = by2 - by;
    var ax = A.x - P.x, ay = A.y - P.y;
    var ix = Math.min(EDGE_INSET, bw / 2);
    var ty = title.y + title.h / 2;
    var sx, sy;
    if (ax < bx) { sx = bx; sy = ty; }
    else if (ax > bx2) { sx = bx2; sy = ty; }
    else if (ay > by2) { sx = clamp(ax, bx + ix, bx2 - ix); sy = by2; }
    else if (ay < by) { sx = clamp(ax, bx + ix, bx2 - ix); sy = by; }
    else {
      fail(c, "[mark] callout 글이 가리키는 점(" + c.to + ")을 덮는다. 글을 옮긴다", final);
      return;
    }
    var dx = sx - ax, dy = sy - ay, len = Math.hypot(dx, dy);
    if (len < LEAD_GAP + LEAD_LABEL_GAP + 8) {
      fail(c, "[mark] callout 글이 가리키는 점(" + c.to + ")에 너무 붙었다(선 " + Math.round(len) + "px). 글을 더 떼어 둔다", final);
      return;
    }
    var ux = dx / len, uy = dy / len;
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var x0 = ax + ux * LEAD_GAP, y0 = ay + uy * LEAD_GAP, x1 = sx - ux * LEAD_LABEL_GAP, y1 = sy - uy * LEAD_LABEL_GAP;
    var key = [x0, y0, x1, y1].map(r2).join(",");
    c.ok = true;
    c.start = [r2(P.x + x1), r2(P.y + y1)];
    c.end = [r2(A.x), r2(A.y)];
    c.el.classList.remove("mk-no-line");
    if (key === c.key) return;
    c.key = key;
    c.path.setAttribute("d", "M" + r2(x0) + " " + r2(y0) + "L" + r2(x1) + " " + r2(y1));
    c.el.style.setProperty("--co-dx", r2(ux).toString());
    c.el.style.setProperty("--co-dy", r2(uy).toString());
  }

  function layoutOne(c, final) {
    // 그려지지 않은 글(조상이 display:none)은 잴 수 없다. 발표자 창은 본 문서의 무대를 display:none 으로 감추고 iframe 에 덱을 다시
    // 띄우는데, 감춰진 본 문서에서 재면 offset 이 전부 0 이라 글 상자와 점이 같은 자리로 나와 '글이 점을 덮는다'를 잘못 알렸다
    // (12/4 견본 sample_scene 8장, 창 크기와 무관). 판정은 실제로 그려지는 문서(무대 창, iframe, 청중, 내보내기)에서 한다
    if (!c.el.getClientRects().length) return;
    if (c.leader) { layoutLeader(c, final); return; }
    var slide = slideOf(c.el);
    if (!slide) return;
    var A = resolve(c, slide, final);
    if (!A) return;
    var P = offsetIn(c.el, slide);
    var bx = c.box.offsetLeft, by = c.box.offsetTop, bw = c.box.offsetWidth, bh = c.box.offsetHeight;
    var ax = A.x - P.x, ay = A.y - P.y;
    var ix = Math.min(EDGE_INSET, bw / 2), iy = Math.min(EDGE_INSET, bh / 2);
    var sx, sy;
    if (ay > by + bh) { sx = clamp(ax, bx + ix, bx + bw - ix); sy = by + bh; }
    else if (ay < by) { sx = clamp(ax, bx + ix, bx + bw - ix); sy = by; }
    else if (ax > bx + bw) { sx = bx + bw; sy = clamp(ay, by + iy, by + bh - iy); }
    else if (ax < bx) { sx = bx; sy = clamp(ay, by + iy, by + bh - iy); }
    else {
      fail(c, "[mark] callout 상자가 가리키는 점(" + c.to + ")을 덮는다. 상자를 옮긴다", final);
      return;
    }
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var key = [sx, sy, ax, ay].map(r2).join(",");
    c.ok = true;
    c.start = [r2(P.x + sx), r2(P.y + sy)];
    c.end = [r2(A.x), r2(A.y)];
    c.el.classList.remove("mk-no-line");
    if (key === c.key) return;
    c.key = key;
    c.path.setAttribute("d", "M" + r2(sx) + " " + r2(sy) + "L" + r2(ax) + " " + r2(ay));
    c.dot.setAttribute("cx", String(r2(ax)));
    c.dot.setAttribute("cy", String(r2(ay)));
  }

  function layout(final) {
    callouts.forEach(function (c) {
      try { layoutOne(c, final !== false); } catch (err) { console.error("[mark] callout 재기", err); }
    });
  }

  function countCallouts() {
    var bySlide = new Map();
    callouts.forEach(function (c) {
      var s = slideOf(c.el);
      if (!s) return;
      bySlide.set(s, (bySlide.get(s) || 0) + 1);
    });
    bySlide.forEach(function (n, s) {
      if (n > MAX_CALLOUTS) {
        once(s, "many", function () {
          console.warn("[mark] 한 장에 callout 이 " + n + "개다. " + MAX_CALLOUTS + "개 이하로 둔다(주석이 많으면 하나도 안 읽힌다)",
            s.getAttribute("data-id") || s);
        });
      }
    });
  }

  // ── data-past ───────────────────────────────────────────────────────

  function pastItems(list) {
    return Array.prototype.filter.call(list.children, function (li) {
      return li.tagName === "LI" && li.hasAttribute("data-b");
    }).map(function (li) {
      return { el: li, b: Math.max(0, parseInt(li.getAttribute("data-b"), 10) || 0) };
    });
  }

  function drawPast(p, beat, n, still) {
    var nowB = -1;
    p.items.forEach(function (it) { if (it.b <= beat && it.b > nowB) nowB = it.b; });
    var endAll = p.endAll && beat >= n - 1;
    p.items.forEach(function (it) {
      var st = it.b > beat ? "next" : (endAll || it.b === nowB) ? "now" : "past";
      it.el.classList.toggle("mk-past", st === "past");
      it.el.classList.toggle("mk-now", st === "now");
      it.el.classList.toggle("mk-next", st === "next");
    });
    p.list.classList.toggle("mk-still", !!still);
    p.list.setAttribute("data-past-beat", String(beat));
  }

  function setupPast() {
    var lists = Array.prototype.filter.call(document.querySelectorAll("ul[data-past], ol[data-past]"), function (l) {
      return !l.__mkPast;
    });
    var DB = window.DeckBeat;
    var missing = !DB || typeof DB.watch !== "function";
    var used = [];
    lists.forEach(function (list) {
      list.__mkPast = true;
      var mode = list.getAttribute("data-past");
      if (mode !== "dim") console.warn("[mark] data-past 는 \"dim\" 만 안다(받은 값: " + mode + "). dim 으로 그린다", list);
      var items = pastItems(list);
      if (!items.length) return;
      var p = { list: list, items: items, endAll: list.getAttribute("data-past-end") === "all", unwatch: null };
      pastLists.push(p);
      used.push(p);
    });
    if (!used.length) return;
    if (missing) {
      console.error("[mark] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다(data-past 목록 " + used.length + "개를 마지막 비트의 끝 상태로 그린다)");
      used.forEach(function (p) { drawPast(p, Infinity, Infinity, true); });
      return;
    }
    used.forEach(function (p) {
      p.unwatch = DB.watch(p.list, function (beat, info) { drawPast(p, beat, info.n, info.still); });
    });
  }

  var api = {
    version: "1.0.0",
    ready: false,
    defaults: Object.freeze({ strike: STRIKE_LEN, strikeNew: NEW_FADE, calloutLine: CALL_LINE, calloutBox: CALL_BOX, maxCallouts: MAX_CALLOUTS,
      leaderLine: LEAD_LINE, leaderTextAt: LEAD_TEXT_AT, leaderText: LEAD_TEXT, leaderDetail: LEAD_DETAIL, leaderGap: LEAD_GAP }),
    layout: function () { layout(true); },
    callouts: function () {
      return callouts.map(function (c) {
        var s = slideOf(c.el);
        return { el: c.el, slide: s ? s.getAttribute("data-id") : null, to: c.to, ok: c.ok,
          start: c.start ? c.start.slice() : null, end: c.end ? c.end.slice() : null };
      });
    },
    pastLists: function () { return pastLists.map(function (p) { return p.list; }); }
  };
  window.DeckMark = api;

  // ── 붙이기 ──────────────────────────────────────────────────────────

  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-fx]"), function (el) {
      if (has(el, "strike")) prepStrike(el);
      if (has(el, "callout")) prepCallout(el);
    });
  }

  var late = !!(window.DeckScene && typeof window.DeckScene.state === "function" && window.DeckScene.state() !== null);
  if (late && document.querySelector('[data-fx~="strike"], [data-fx~="callout"]')) {
    console.error("[mark] mark.js 가 scene.js 가 장을 준비한 뒤에 실렸다. strike·callout 의 구간이 늦게 붙어 지금 장에서 안 움직일 수 있다. " +
      "body 끝 묶음에 classic script 로 싣는다(async·defer·동적 삽입 금지)");
  }
  scan();
  layout(false);
  countCallouts();

  var mqPrint = window.matchMedia ? window.matchMedia("print") : null;
  function relayout() { layout(true); }
  function onReady() {
    scan();
    layout(true);
    countCallouts();
    setupPast();
    window.addEventListener("load", relayout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", relayout);
    document.addEventListener("slidechange", relayout);
    window.addEventListener("beforeprint", relayout);
    if (mqPrint) {
      if (mqPrint.addEventListener) mqPrint.addEventListener("change", relayout);
      else if (mqPrint.addListener) mqPrint.addListener(relayout);
    }
    api.ready = true;
  }
  // DOMContentLoaded 의 document 듣개는 vis.js 가 그림을 만든 뒤(vis.js 는 head 에 두면 window 캡처로 먼저 만든다)에 불린다
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onReady);
  else onReady();

})();
