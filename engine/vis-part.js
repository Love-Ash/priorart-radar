/*
  부분과 전체 원형 (vis-part v1, 2026-11-30 PK2-PART). classic script, 의존성 없음, ES2018. vis.css·vis-part.css 와 짝이다.

  부르는 자리
  - vis.js 바로 뒤, 같은 body 끝 묶음: stage.js, scene.js, (transitions.js), vis.js, vis-part.js.
    head 에 vis.js 를 두었으면 그 바로 뒤에 두어도 된다. DOMContentLoaded 전에 실행되어야 한다(async·defer 금지).
    vis.js 보다 먼저 불리면 오류 한 줄을 내고 아무것도 정의하지 않는다(vis.js 가 같은 이름에 두 번째 오류를 내지 않는다).
  - 이 묶음이 지어 붙이는 클래스는 v-part- 로 시작한다(vis-part.css 가 꾸미는 것 전부). 그 밖의 클래스는 vis.css 공통
    (v-val, v-small, v-cat, v-bar, v-bub, v-halo, v-baseline, v-key-text, v-texts, v-bars, v-key, t-*, vis-grow*, vis-pop)뿐이다.
  - 그림은 DeckVis.kit 으로만 그린다. 움직임은 data-fx/data-b/data-at 속성이고 시계·되감기·내보내기·인쇄는 scene.js 가 맡는다.

  원형 다섯(JSON 은 <figure class="vis" data-vis="이름" data-w data-h> 안 <script type="application/json">)
  - split      한 합계를 가로 막대 하나의 칸으로 나눈다.
               {unit, total?, mode?:'amount'|'share', items:[{id, label, v, claim?, tone?}], other?:{under, label?}, note?}
  - stack100   범주마다 100% 막대, 막대 위에 그 범주의 합계(전체 크기) 글.
               {categories:[...], series:[{name, values:[...], tone?, claim?}], unit?:'%', totals:{label, unit, values:[...]}, note?}
  - nested     바닥을 맞춘 겹원(면적 = 값). items 는 바깥에서 안쪽 순.
               {unit, order?:'inner-first'|'outer-first', items:[{id, label, v, basis?, claim?, tone?}], formula?, note?}
  - waterfall  시작 합계에서 증감 요인을 쌓아 끝 합계로(끝 합계는 엔진이 계산한다).
               {unit, mode?:'bridge'|'deltas', start:{label, v}, steps:[{id, label, v, kind?:'delta'|'subtotal', claim?}], end:{label, v?}, note?}
  - funnel     가운데 맞춘 단계 막대, 단계마다 이전 대비, 마지막 단계에 처음 대비(비율은 엔진이 계산한다).
               {unit, stages:[{id, label, v}], show?:'prev'|'both', note?}

  공통 속성
  - data-b="n"     그림이 처음 나오는 비트(기본 0).
  - data-step="1"  부분이 전체 뒤에 비트를 따라 나온다. split: 칸이 다음 비트에 한꺼번에(왼쪽부터 차례로).
                   stack100: 첫 막대가 data-b, 나머지 막대가 다음 비트. nested: 식이 data-b, 원이 order 순서로 한 비트씩.
                   waterfall: 시작 막대가 data-b, 요인마다 한 비트, 끝 합계가 그다음 비트. funnel: 단계마다 한 비트.
                   비트가 모자라면 vis.js 가 알리고 마지막 비트로 당긴다.
  - data-focus="2:id,id; 4:none"  그 비트부터 고른 것만 남기고 면 .22·글 .8(vis.css 토큰)로 낮춘다.
                   id 는 split·nested·waterfall·funnel 은 항목 id(waterfall 의 시작·끝은 start·end), stack100 은 계열 이름.
                   인쇄(청중 PDF)는 마지막 비트의 고르기를 그대로 찍는다(낮춘 글도 var(--vis-dim-text) 로 읽힌다).
  - 닻(DeckVis.anchor): split·nested·waterfall·funnel 은 '값@id'(waterfall 은 '값@start', '값@end' 도), stack100 은 '계열@범주'.

  정직한 그림 규칙(조용히 넘기지 않는다)
  - 막대는 0 에서 시작한다. JSON min·base 나 data-base 는 kit.barScale 이 오류를 내고 0 에서 그린다(기준선 자르기 없음, B7).
  - 합계·비중·끝 합계·비율은 엔진이 계산한다. 적은 값과 다르면 화면에 '오류:' 글과 console.error.
  - 추정(claim:'estimate')은 점선 테두리와 '(추정)' 글. svg 안이라 data-claim 은 달지 않고 data-claim-state 를 단다
    (certainty.js 가 [data-claim] 안에 HTML span 을 넣어 svg 글이 깨지기 때문).
  - 줄어듦은 색과 빗금 둘 다로 가른다. 미배분 칸은 빗금이다.
*/
(function () {
  "use strict";

  var NAMES = ["split", "stack100", "nested", "waterfall", "funnel"];
  if (!window.DeckVis || !window.DeckVis.kit) {
    NAMES.forEach(function (n) { (window.DeckVisMisordered = window.DeckVisMisordered || []).push(n); });
    console.error("[vis] 원형 " + NAMES.join(", ") + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
    return;
  }
  var K = window.DeckVis.kit;
  var mk = K.mk, fx = K.fx, num = K.num, r1 = K.r1, r2 = K.r2, label = K.label, REVEAL = K.REVEAL;

  // ── 기본값(1920x1080 내보내기로 확인한 값은 built.json defaults_verified 에 화면 경로와 함께) ──
  var EST_K = 0.95;          // 글 폭 어림: 글자 수 x 글자 크기 x 0.95(vis.js 범례 어림과 같은 식, 글꼴 전 getBBox 금지)
  var SPLIT_MAX = 6;         // 구성 수 상한(r4 스택 막대 5~6개)
  var SPLIT_IN_MIN = 160;    // 칸 안에 글을 넣는 최소 칸 폭
  var SPLIT_PAD = 20;        // 칸 안 글의 왼쪽 여백
  var SPLIT_ROW = 84;        // 칸 아래 글 한 줄 묶음 높이(이름 + 값)
  var STACK_MAX = 6;         // 막대·계열 수 상한
  var STACK_TOL = 0.5;       // 합이 100±0.5 안이면 이미 비중으로 본다
  var STACK_GAP = 48;        // 막대 사이 간격(port_plan multiples_gap)
  var STACK_IN_PX = 44;      // 조각 높이가 이보다 낮으면 바깥 지시선(값 글 34px 의 숫자 높이 약 25px + 위아래 약 9px, 1920x1080 에서 47px 조각의 10% 가 읽힘)
  var NEST_DOT_RATIO = 1000; // 바깥 원 대비 이 배수보다 작으면 원 대신 점과 고지
  var NEST_DOT_R = 6;        // 점 반지름
  var WF_MAX = 15;           // 요인 수 상한
  var WF_SUBTOTAL_HINT = 6;  // 요인이 이만큼 이상이고 소계가 없으면 알림(console.info)
  var FUN_GAP = 0;           // 퍼널 단계 사이 틈
  var FUN_LEADER = 20;       // 퍼널 바깥 지시선 길이
  var FUN_RIGHT = 400;       // 퍼널 오른쪽 값·비율 글 열 폭
  var FUN_LAB_MIN = 200;     // 퍼널 이름 열 최소 폭
  var FUN_AREA_MIN = 0.35;   // 퍼널 막대 자리 최소 = 그림 폭의 35%(첫 단계 막대가 이보다 좁아지지 않는다)
  var FUN_AREA_PX = 240;     // 막대 자리 최소 px(좁은 그림에서도)
  var FUN_LINE = 36;         // 이름을 접을 때 줄 간격(30px 글)
  var MINUS = "−";      // 빼기 표시(낱말 사이 하이픈과 구별)

  // ── 작은 도구 ────────────────────────────────────────────────────────

  // 글 폭 어림. 칸 안에 넣을지 정하는 데는 vis.js 의 글자 종류별 어림(K.textW: 한글 1em, 빈칸 .32em, 숫자·대문자 .66em)을 쓴다.
  // 명세의 '글자 수 x 크기 x 0.95'는 숫자·빈칸이 섞인 글을 25% 넘게 크게 잡아 268px 칸('1부 문제 · 2쪽')까지 밖으로 밀었다(built.json deviations).
  // 그 식(estW)은 겹침을 피하는 자리 잡기(오른쪽 열 폭, 지시선 글 줄)에만 넉넉한 쪽으로 쓴다
  function estW(s, size) { return String(s).length * size * EST_K; }
  function fitW(s, size) { return K.textW(String(s), size); }

  // 이름을 폭 maxW 안의 줄로 접는다(estW 어림, 빈칸에서 먼저 끊고 한 낱말이 넘치면 글자 단위로)
  function wrapLabel(s, maxW, size) {
    var per = Math.max(1, Math.floor(maxW / (size * EST_K)));
    var lines = [], cur = "";
    String(s).split(/\s+/).filter(Boolean).forEach(function (w) {
      while (w.length > per) { if (cur) { lines.push(cur); cur = ""; } lines.push(w.slice(0, per)); w = w.slice(per); }
      var t = cur ? cur + " " + w : w;
      if (estW(t, size) <= maxW) cur = t; else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [String(s)];
  }

  function same(a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); }

  // 비중 글: 10% 미만만 소수 한 자리(반올림한 값으로 가른다. 9.96 은 10%)
  function pct(x) { var r = Math.round(x * 10) / 10; return (Math.abs(r) < 10 && r !== 0 ? K.fmt(r, 1) : K.fmt(x, 0)) + "%"; }

  // 기본 색: 첫 항목만 강조색, 나머지는 fg2·muted 를 번갈아(강조색이 되풀이되지 않게). tone 을 적으면 그것
  function toneAt(t, i) {
    if (t === "accent" || t === "fg2" || t === "muted") return t;
    return i === 0 ? "accent" : (i % 2 ? "fg2" : "muted");
  }

  function amount(v, dec, unit) { return K.fmt(v, dec) + (unit || ""); }

  function signed(v, dec, unit) {
    return (v > 0 ? "+" : v < 0 ? MINUS : "") + K.fmt(Math.abs(v), dec) + (unit || "");
  }

  function say(kind, name, c, msg) { console[kind]("[vis] " + name + ": " + msg, c.fig); }

  // 그리지 못한 그림에 남기는 글(작가가 화면에서 바로 본다). 효과 속성이 없어 모든 모드에서 보인다
  function errText(c, svg, msg, y) {
    var t = label(svg, 0, y || 40, "오류: " + msg, "v-part-err", "start");
    c.desc.push("오류: " + msg);
    return t;
  }

  function idOf(it, i, pre) { return String(it.id !== undefined && it.id !== null ? it.id : (it.label !== undefined ? it.label : pre + i)); }

  function isEst(claim) { return /^(estimate|est|hypo|hypothesis|inferred|추정)$/i.test(String(claim || "")); }

  function markClaim(node, claim) {
    if (claim) node.setAttribute("data-claim-state", isEst(claim) ? "estimate" : String(claim));
    return node;
  }

  // 고르기에 한 번이라도 오르는 id
  function focusIds(c) {
    var s = {};
    c.focus.forEach(function (k) { (k.ids || []).forEach(function (id) { s[id] = true; }); });
    return s;
  }

  // data-step="1" 이면 부분이 비트를 따라 나온다
  function stepped(c) {
    var v = (c.fig.getAttribute("data-step") || (c.data.step !== undefined ? String(c.data.step) : "")).trim();
    return v !== "" && v !== "0" && v !== "false";
  }

  function publicReview() {
    var m = document.querySelector('meta[name="deck-context"]');
    return !!m && /(^|[\s,])public-review([\s,]|$)/.test(m.getAttribute("content") || "");
  }

  // 빗금 무늬(그림마다 하나씩). kind line: 바탕 위 --muted 빗금(미배분), cut: 막대를 가르는 --bg 빗금(줄어듦)
  function hatch(c, svg, kind) {
    var id = c.id + "-h-" + kind;
    if (svg.querySelector("#" + id)) return id;
    var defs = svg.querySelector(":scope > defs");
    if (!defs) { defs = mk("defs", {}, null); svg.insertBefore(defs, svg.firstChild); }
    var p = mk("pattern", { id: id, patternUnits: "userSpaceOnUse", width: 14, height: 14, patternTransform: "rotate(45)" }, defs);
    mk("line", { x1: 3, y1: 0, x2: 3, y2: 14, "class": "v-part-hatch-" + kind }, p);
    return id;
  }

  // 글을 칸 폭 안에서 빈칸 단위로 두 줄까지 나눈다(넘치면 둘째 줄이 길어질 뿐 자르지 않는다)
  function wrap2(s, width, size) {
    s = String(s);
    if (estW(s, size) <= width || s.indexOf(" ") < 0) return [s];
    var words = s.split(" ");
    var a = "";
    for (var i = 0; i < words.length; i++) {
      var t = a ? a + " " + words[i] : words[i];
      if (a && estW(t, size) > width) return [a, words.slice(i).join(" ")];
      a = t;
    }
    return [a];
  }

  function multi(parent, x, y, lines, cls, lh) {
    var t = mk("text", { x: r1(x), y: r1(y), "class": cls, "text-anchor": "start" }, parent);
    lines.forEach(function (ln, i) { mk("tspan", { x: r1(x), dy: i ? lh : 0 }, t, ln); });
    return t;
  }

  // 위아래로 밀어 겹치지 않게(작은 y 부터). 항목 e.h 는 기준선 아래로 더 차지하는 높이(둘째 줄부터).
  // 이웃 기준선 사이는 gap + 앞 항목 h 이상. lo~hi(마지막 줄 아래 끝) 안에 넣고, 넘치면 아래에서 위로 다시 민다
  function spread(list, gap, lo, hi) {
    list.sort(function (a, b) { return a.y - b.y; });
    list.forEach(function (e, i) { e.ly = Math.max(lo, i ? Math.max(e.y, list[i - 1].ly + gap + (list[i - 1].h || 0)) : e.y); });
    for (var j = list.length - 1; j >= 0; j--) {
      var cap = j === list.length - 1 ? hi - (list[j].h || 0) : list[j + 1].ly - gap - (list[j].h || 0);
      if (list[j].ly > cap) list[j].ly = cap;
    }
    return list;
  }

  // ── split: 한 합계를 가로 막대 하나의 칸으로 ─────────────────────────────
  // 비트: 막대 윤곽과 합계(data-b) → 칸이 왼쪽부터(data-b, data-step="1" 이면 다음 비트) → data-focus
  // 칸 폭 = 값 / 합계. total 이 구성 합보다 크면 차이를 빗금 '미배분' 칸으로(console.warn), 작으면 오류.
  // other:{under:비중%, label:'기타'} 는 비중이 under 미만인 칸(고르기 대상 제외)을 둘 이상일 때 하나로 묶는다.
  // 묶은 칸에 추정 구성이 하나라도 있으면 묶은 칸이 '기타(추정 포함)', 점선 테두리, data-claim-state="estimate" 이고 console.warn 1건.
  // 덱 head 에 <meta name="deck-context" content="public-review"> 가 있으면 묶지 않고 알린다(A6)
  window.DeckVis.define("split", function (c, svg) {
    var N = "split";
    c.dimEnd = true; // 인쇄(청중 PDF)가 마지막 비트의 고르기를 그대로 찍는다. wrapDim 이 이 값을 읽으니 맨 앞에 둔다
    var d = c.data;
    var share = d.mode === "share";
    if (d.mode !== undefined && d.mode !== "share" && d.mode !== "amount") say("warn", N, c, "mode 는 amount 나 share 다(" + d.mode + "). amount 로 본다");
    var unit = d.unit !== undefined && d.unit !== null ? String(d.unit) : (share ? "%" : "");
    var raw = d.items || [];
    if (!raw.length) throw new Error("split 에 items 가 필요하다");
    if (raw.length > SPLIT_MAX) say("warn", N, c, "구성이 " + raw.length + "개다. " + SPLIT_MAX + "개를 넘으면 칸 글이 읽히지 않는다. 장을 나눈다");
    var items = [];
    raw.forEach(function (it, i) {
      var id = idOf(it, i, "p");
      var v = num(it.v, NaN);
      if (!isFinite(v)) { say("error", N, c, "구성 " + id + " 의 값이 수가 아니다(" + it.v + "). 그 칸은 그리지 않는다"); return; }
      if (v < 0) { say("error", N, c, "음수 구성 " + id + "(" + v + ")은 그리지 않는다. 늘고 주는 몫은 waterfall 로 그린다"); return; }
      items.push({ id: id, label: it.label !== undefined ? String(it.label) : id, v: v, claim: it.claim, tone: it.tone, i: i });
    });
    if (!items.length) { errText(c, svg, "그릴 구성이 없다"); return; }
    var dec = K.decOf(raw.map(function (it) { return it.v; }).concat(d.total !== undefined ? [d.total] : []));
    var sum = items.reduce(function (m, it) { return m + it.v; }, 0);
    var given = d.total !== undefined && d.total !== null && isFinite(num(d.total, NaN));
    var total = given ? num(d.total, 0) : (share ? 100 : sum);
    K.barScale(c, [total]); // JSON min·base·data-base 검사(0 에서 그린다)
    var bad = null;
    if (sum > total && !same(sum, total)) {
      bad = "구성 합 " + amount(sum, dec, unit) + " 이 적은 합계 " + amount(total, dec, unit) + " 보다 크다";
      say("error", N, c, bad + ". 구성 합으로 그린다");
      total = sum;
    }
    if (!(total > 0)) { errText(c, svg, "합계가 0 이다"); say("error", N, c, "합계가 0 이라 칸을 나눌 수 없다"); return; }

    // '기타' 묶기
    var focus = focusIds(c);
    if (d.other) {
      if (publicReview()) {
        say("warn", N, c, "'기타' 묶기는 public-review 덱에서 쓰지 않는다(A6). 구성을 모두 그린다");
      } else {
        var under = num(d.other.under, 0);
        var small = items.filter(function (it) { return it.v / total * 100 < under && !focus[it.id]; });
        if (small.length >= 2) {
          var keep = items.filter(function (it) { return small.indexOf(it) < 0; });
          var ov = small.reduce(function (m, it) { return m + it.v; }, 0);
          // 추정 구성이 섞이면 묶은 칸도 추정으로 그린다(점선 테두리, '(추정 포함)', data-claim-state). 실측처럼 보이게 두지 않는다
          var estIn = small.filter(function (it) { return isEst(it.claim); });
          var ot = { id: "other", label: d.other.label ? String(d.other.label) : "기타", v: ov, tone: "muted", i: items.length,
            merged: small.map(function (it) { return it.label + (isEst(it.claim) ? "(추정)" : ""); }) };
          if (estIn.length) {
            ot.claim = "estimate";
            ot.estPart = true;
            say("warn", N, c, "'" + ot.label + "' 에 추정 구성 " + estIn.map(function (it) { return it.id; }).join(", ") + " 이 섞여 '" + ot.label + "(추정 포함)'으로 점선 테두리를 단다. 따로 보이려면 other.under 를 낮춘다");
          }
          keep.push(ot);
          items = keep;
        }
      }
    }

    var gapV = total - sum;
    var cells = items.map(function (it) { return it; });
    if (gapV > 0 && !same(total, sum)) {
      say("warn", N, c, "합계 " + amount(total, dec, unit) + " 와 구성 합 " + amount(sum, dec, unit) + " 이 달라 차이 " + amount(gapV, dec, unit) + " 를 '미배분' 칸으로 그린다");
      cells.push({ id: "unallocated", label: "미배분", v: gapV, gap: true, i: items.length });
    }

    // 자리: 위 합계 줄, 막대, (좁은 칸이 있으면) 아래 지시선 글
    var TOP = 64;
    var x = 0;
    cells.forEach(function (it) {
      it.x = x;
      it.w = it.v / total * c.W;
      x += it.w;
      it.share = it.v / total * 100;
      it.name = it.label + (isEst(it.claim) ? (it.estPart ? "(추정 포함)" : "(추정)") : "");
      it.valText = amount(it.v, dec, unit);
      it.shareText = share ? "" : pct(it.share);
      var need = Math.max(fitW(it.name, 30), fitW(it.valText, 34) + (it.shareText ? 14 + fitW(it.shareText, 28) : 0));
      it.inside = it.w >= SPLIT_IN_MIN && it.w - 2 * SPLIT_PAD >= need;
      // 아래 글 자리는 넉넉한 어림으로(글이 서로 겹치지 않게)
      it.need = Math.max(estW(it.name, 30), estW(it.valText, 34) + (it.shareText ? 14 + estW(it.shareText, 28) : 0));
    });
    // 아래 글은 한 줄에 왼쪽부터: 제 칸 왼쪽 끝에서 시작하되 앞 글과 32px 띄우고, 그림 오른쪽 끝을 넘으면 뒤에서부터 왼쪽으로 당긴다.
    // 지시선은 칸 아래에서 내려와 꺾여 제 글 왼쪽 위로 간다(지시선끼리, 지시선과 글이 엇갈리지 않는다)
    var outs = cells.filter(function (it) { return !it.inside; });
    var prevEnd = -Infinity;
    outs.forEach(function (it) { it.lx = Math.max(it.x, prevEnd + 32); prevEnd = it.lx + it.need; });
    for (var o = outs.length - 1; o >= 0; o--) {
      var lim = o === outs.length - 1 ? c.W - outs[o].need : outs[o + 1].lx - 32 - outs[o].need;
      if (outs[o].lx > lim) outs[o].lx = Math.max(0, lim);
    }
    // 꺾임 높이: 왼쪽으로 꺾는 지시선은 앞 것이 위, 오른쪽으로 꺾는 것은 뒤 것이 위(가로 토막이 서로의 세로 토막을 건너지 않는다)
    var nl = 0, nr = 0;
    outs.forEach(function (it) { if (it.lx + 6 < it.x + it.w / 2) nl++; else nr++; });
    var kl = 0, kr = nr;
    outs.forEach(function (it) { it.hy = it.lx + 6 < it.x + it.w / 2 ? kl++ : --kr; });
    var below = outs.length ? 40 + 12 * Math.max(0, Math.max(nl, nr) - 1) + SPLIT_ROW : 0;
    var barH = Math.max(112, Math.min(150, c.H - TOP - below));
    if (TOP + barH + below > c.H + 1) say("warn", N, c, "칸 아래 글이 그림 높이(" + c.H + ")를 넘는다. data-h 를 " + Math.ceil(TOP + barH + below) + " 이상으로");
    var y0 = TOP, y1 = TOP + barH;

    var B = c.b0;
    var P = stepped(c) ? c.beat(B + 1, "data-step") : B;
    var a0 = P === B ? 0.25 : 0;
    var outline = mk("rect", { "class": "v-part-outline", x: 0, y: y0, width: r2(c.W), height: barH }, svg);
    fx(outline, "fade", B, 0, REVEAL);
    var tg = mk("g", { "class": "v-texts" }, svg);
    var tl = label(tg, 0, 40, "합계", "v-small", "start");
    fx(tl, "fade", B, 0, REVEAL);
    var tv = label(tg, estW("합계", 28) + 14, 40, amount(total, dec, unit), "v-val v-part-total", "start");
    tv.setAttribute("data-v", String(total));
    fx(tv, "fade", B, 0.1, 0.1 + REVEAL);
    if (bad) errText(c, svg, bad, c.H - 8);

    var gCells = mk("g", { "class": "v-part-cells" }, svg);
    var hatchId = cells.some(function (it) { return it.gap; }) ? hatch(c, svg, "line") : null;
    cells.forEach(function (it, i) {
      var a = a0 + i * 0.15;
      var host = K.wrapDim(c, gCells, it.id, "mark");
      var grow = mk("g", { "class": "vis-growx", style: "--ox:" + r1(it.x) + "px" }, host);
      fx(grow, "vis-growx", P, a, a + 0.6, { ease: "out3" });
      var cw = Math.max(0, it.w - 4);
      var rect;
      if (it.gap) {
        rect = mk("rect", { "class": "v-part-unalloc", x: r2(it.x + 2), y: y0, width: r2(cw), height: barH, style: "fill:url(#" + hatchId + ")" }, grow);
      } else {
        // v-part-solid: 추정이 아닌 칸. 기본 그림은 같고, 테마(studio.css)가 이 칸을 실면으로 칠하고 칸 안 글을 어두운 글로 바꿀 때 쓴다(12/2)
        rect = mk("rect", { "class": "v-part-cell t-" + toneAt(it.tone, it.i) + (isEst(it.claim) ? " v-part-est" : " v-part-solid"), x: r2(it.x + 2), y: y0 + 1.5, width: r2(Math.max(0, cw)), height: barH - 3 }, grow);
        markClaim(rect, it.claim);
      }
      rect.setAttribute("data-part-id", it.id);
      rect.setAttribute("data-v", String(it.v));
      rect.setAttribute("data-w", String(r2(it.w)));
      var th = K.wrapDim(c, tg, it.id, "text");
      var halo = it.gap ? " v-halo" : (!isEst(it.claim) ? " v-part-on-solid" : "");
      var at = a + 0.35;
      if (it.inside) {
        var nt = label(th, it.x + SPLIT_PAD, y0 + 48, it.name, "v-part-in" + halo, "start");
        var vt = mk("text", { x: r1(it.x + SPLIT_PAD), y: r1(y0 + 96), "class": "v-part-in v-val" + halo, "text-anchor": "start", "data-on": it.id }, th);
        mk("tspan", {}, vt, it.valText);
        if (it.shareText) mk("tspan", { "class": "v-part-share", dx: 14 }, vt, it.shareText);
        nt.setAttribute("data-on", it.id);
        fx(nt, "fade", P, at, at + REVEAL);
        fx(vt, "fade", P, at + 0.05, at + 0.05 + REVEAL);
      } else {
        var sx = it.x + it.w / 2;
        var hyy = y1 + 14 + it.hy * 12;
        var ty = y1 + 40 + 12 * Math.max(0, Math.max(nl, nr) - 1);
        var ld = mk("g", {}, th);
        mk("path", { "class": "v-part-leader", d: "M" + r1(sx) + "," + r1(y1 + 4) + "V" + r1(hyy) + "H" + r1(it.lx + 6) + "V" + r1(ty) }, ld);
        label(ld, it.lx, ty + 30, it.name, "v-cat", "start");
        var bt = mk("text", { x: r1(it.lx), y: r1(ty + 68), "class": "v-val", "text-anchor": "start" }, ld);
        mk("tspan", {}, bt, it.valText);
        if (it.shareText) mk("tspan", { "class": "v-part-share", dx: 14 }, bt, it.shareText);
        fx(ld, "fade", P, at, at + REVEAL);
      }
      K.anchorRef(c, "값@" + it.id, it.x + it.w / 2, y0);
      c.desc.push(it.name + (it.merged ? "(" + it.merged.join(", ") + ")" : "") + " " + it.valText + (it.shareText ? " " + it.shareText : ""));
    });
    // 글 묶음을 칸 위로 올린다. 글 묶음(tg)을 칸(gCells)보다 먼저 만들어 칸 아래에 깔렸다. 반투명 칸에서는 비쳐 보였지만
    // 실면 칸(테마 studio)에서는 글이 가려졌다(12/2 실측). 맨 끝으로 옮겨도 다른 그림 순서와 비트는 그대로다
    svg.appendChild(tg);
    c.desc.unshift("합계 " + amount(total, dec, unit));
    K.note(c);
  });

  // ── stack100: 범주마다 100% 막대와 그 범주의 합계 ─────────────────────────
  // 비트: 첫 막대(data-b) → 나머지 막대(data-step="1" 이면 다음 비트) → data-focus(계열 이름).
  // 막대마다 값을 그 막대 합으로 나눈다. 합이 100±0.5 밖이면 다시 나누고 note 에 '합계로 나눠 비중으로 그렸다'.
  // 첫 계열이 바닥이다. totals 가 없으면 console.error 와 그림 아래 '합계 없음: 전체 크기가 바뀌었는지 읽을 수 없다'(A6)
  window.DeckVis.define("stack100", function (c, svg) {
    var N = "stack100";
    c.dimEnd = true; // 인쇄(청중 PDF)가 마지막 비트의 고르기를 그대로 찍는다. wrapDim 이 이 값을 읽으니 맨 앞에 둔다
    var d = c.data;
    var cats = d.categories || [];
    var ser = d.series || [];
    if (!cats.length || !ser.length) throw new Error("stack100 에 categories 와 series 가 필요하다");
    var badLen = ser.filter(function (s) { return !Array.isArray(s.values) || s.values.length !== cats.length; });
    if (badLen.length) {
      var m = "categories 는 " + cats.length + "개인데 계열 " + badLen.map(function (s) { return "'" + s.name + "' 의 values 는 " + (Array.isArray(s.values) ? s.values.length : 0) + "개"; }).join(", ");
      say("error", N, c, m + "다. 그리지 않는다");
      errText(c, svg, m + "다");
      return;
    }
    var neg = [];
    ser.forEach(function (s) { s.values.forEach(function (v, i) { if (!(num(v, NaN) >= 0)) neg.push(s.name + "@" + cats[i] + " " + v); }); });
    if (neg.length) {
      say("error", N, c, "음수나 수가 아닌 값은 100% 막대로 그릴 수 없다(" + neg.join(", ") + "). 그리지 않는다");
      errText(c, svg, "음수나 수가 아닌 값: " + neg.join(", "));
      return;
    }
    if (cats.length > STACK_MAX) say("warn", N, c, "막대가 " + cats.length + "개다. " + STACK_MAX + "개를 넘으면 장을 나눈다");
    if (ser.length > STACK_MAX) say("warn", N, c, "계열이 " + ser.length + "개다. " + STACK_MAX + "개를 넘으면 장을 나눈다");
    var unit = d.unit !== undefined && d.unit !== null ? String(d.unit) : "%";
    var notes = [];
    if (d.note) notes.push(String(d.note));

    // 합계 글(전체 크기)
    var tot = d.totals;
    var totOk = !!(tot && Array.isArray(tot.values) && tot.values.length === cats.length && tot.values.every(function (v) { return isFinite(num(v, NaN)); }));
    if (!totOk) {
      say("error", N, c, tot && Array.isArray(tot.values)
        ? "totals.values 가 " + tot.values.length + "개다(범주 " + cats.length + "개). 막대마다 합계 글을 달아야 전체 크기가 읽힌다(A6)"
        : "totals 가 없다. 100% 막대만으로는 전체 크기가 바뀌었는지 읽을 수 없다. totals:{label, unit, values} 를 적는다(A6)");
      notes.push("합계 없음: 전체 크기가 바뀌었는지 읽을 수 없다");
    }
    var totDec = totOk ? K.decOf(tot.values) : 0;

    // 막대마다 비중
    var renorm = false;
    var bars = cats.map(function (cat, i) {
      var vals = ser.map(function (s) { return num(s.values[i], 0); });
      var sum = vals.reduce(function (m, v) { return m + v; }, 0);
      var re = Math.abs(sum - 100) > STACK_TOL;
      if (re) renorm = true;
      var sh = vals.map(function (v) { return sum > 0 ? v / sum * 100 : 0; });
      return { cat: cat, i: i, vals: vals, sum: sum, re: re, sh: sh,
        // 이미 비중이면 적은 숫자 그대로(소수 자리도 그 값대로), 다시 나눴으면 비중 규칙
        text: vals.map(function (v, si) { return re ? pct(sh[si]) : K.fmt(v, K.decOf([ser[si].values[i]])) + unit; }) };
    });
    bars.forEach(function (b) { if (!(b.sum > 0)) say("error", N, c, "막대 '" + b.cat + "' 의 합이 0 이다. 빈 막대로 둔다"); });
    if (renorm) {
      notes.push("합계로 나눠 비중으로 그렸다");
      say("warn", N, c, "막대 " + bars.filter(function (b) { return b.re; }).map(function (b) { return "'" + b.cat + "' 합 " + K.fmt(b.sum, 1); }).join(", ") + " 이 100±" + STACK_TOL + " 밖이라 합계로 나눠 비중으로 그렸다");
    }
    d.note = notes.join(" · ");

    // 고르기 변화 글: 계열 하나를 고른 열쇠
    var fkey = null;
    c.focus.forEach(function (k) { if (!fkey && k.ids && k.ids.length === 1) { for (var q = 0; q < ser.length; q++) if (String(ser[q].name) === k.ids[0]) fkey = { b: k.b, si: q }; } });

    // 자리
    var TOP = 70;
    var base = c.H - 58;
    var plotH = base - TOP;
    var outNeed = FUN_LEADER + 8 + estW("10.0%", 34) * 0.8;
    bars.forEach(function (b) {
      var cum = 0;
      b.seg = b.sh.map(function (s) {
        var h = s / 100 * plotH;
        var o = { h: h, y: base - cum - h, small: h < STACK_IN_PX };
        cum += h;
        return o;
      });
      b.hasSmall = b.seg.some(function (s, si) { return s.small && b.vals[si] > 0; });
      // 바깥 글 높이: 조각 가운데에서 시작해 38px 간격으로 민다(작은 조각이 붙어 있어도 글이 겹치지 않는다)
      var outs = [];
      b.seg.forEach(function (s, si) { if (s.small && b.vals[si] > 0) outs.push({ si: si, y: s.y + s.h / 2 }); });
      spread(outs, 38, TOP + 10, base - 4);
      b.outY = {};
      outs.forEach(function (e) { b.outY[e.si] = e.ly; });
    });
    var nameW = Math.max.apply(null, ser.map(function (s) { return estW(s.name, 30); }).concat([estW("각 막대 = 100%", 28), totOk && tot.label ? estW(tot.label, 28) : 0]));
    if (fkey) nameW = Math.max(nameW, estW("56.2% → 23%", 28));
    var RC = 36 + 32 + nameW;
    var gaps = bars.slice(0, -1).map(function (b) { return b.hasSmall ? Math.max(STACK_GAP, outNeed) : STACK_GAP; });
    var lastOut = bars[bars.length - 1].hasSmall ? outNeed : 0;
    var sumGap = gaps.reduce(function (m, g) { return m + g; }, 0);
    var bw = Math.min(300, (c.W - RC - sumGap - lastOut) / bars.length);
    if (bw < 80) say("warn", N, c, "막대 폭이 " + Math.round(bw) + "px 다. data-w 를 늘리거나 막대를 줄인다");
    var bx = 0;
    bars.forEach(function (b, i) { b.x = bx; bx += bw + (gaps[i] || 0); });
    var lastRight = bars[bars.length - 1].x + bw;
    var colX = lastRight + lastOut + 32;

    var B = c.b0;
    var P = stepped(c) ? c.beat(B + 1, "data-step") : B;
    var gBars = mk("g", { "class": "v-bars" }, svg);
    var gText = mk("g", { "class": "v-texts" }, svg);
    bars.forEach(function (b, i) {
      var bb = i === 0 ? B : P;
      var rank = i === 0 || P === B ? i : i - 1;
      var a = rank * 0.15;
      // 조각마다 제 바닥에서, 바닥 조각부터 차례로 자란다(막대 전체를 한 번에 키우면 조각 경계선 여럿이 안쪽 글 상자를 쓸고 지나가
      // 밝은 판에서 런타임 게이트 R3 깜빡임 5회/초로 잡혔다. 조각 하나씩이면 한 상자를 지나는 경계선이 하나다)
      var GROW = 0.75;
      ser.forEach(function (s, si) {
        var sg = b.seg[si];
        if (!(b.vals[si] > 0)) return;
        var host = K.wrapDim(c, gBars, s.name, "mark");
        var f0 = (base - (sg.y + sg.h)) / plotH, f1 = (base - sg.y) / plotH;
        var grow = mk("g", { "class": "vis-growc", style: "--oy:" + r1(sg.y + sg.h) + "px", "data-cat": b.cat }, host);
        fx(grow, "vis-growc", bb, a + GROW * f0, a + GROW * f1, { ease: "lin" });
        var rect = mk("rect", { "class": "v-part-cell t-" + toneAt(s.tone, si) + (isEst(s.claim) ? " v-part-est" : ""), x: r2(b.x), y: r2(sg.y + 1.5), width: r2(bw), height: r2(Math.max(0, sg.h - 3)),
          "data-series": s.name, "data-cat": b.cat, "data-v": b.vals[si], "data-share": r2(b.sh[si]) }, grow);
        markClaim(rect, s.claim);
        K.anchorRef(c, s.name + "@" + b.cat, b.x + bw / 2, sg.y);
        var th = K.wrapDim(c, gText, s.name, "text");
        var at = a + GROW * f1 + 0.05;
        if (!sg.small) {
          var t = label(th, b.x + 18, sg.y + sg.h / 2 + 12, b.text[si], "v-part-in v-val", "start");
          t.setAttribute("data-on", s.name + "@" + b.cat);
          fx(t, "fade", bb, at, at + REVEAL);
        } else {
          var lg = mk("g", {}, th);
          var my = sg.y + sg.h / 2;
          var ly = b.outY[si];
          mk("path", { "class": "v-part-leader", d: "M" + r1(b.x + bw + 2) + "," + r1(my) + "H" + r1(b.x + bw + 8) + "L" + r1(b.x + bw + FUN_LEADER) + "," + r1(ly) }, lg);
          label(lg, b.x + bw + FUN_LEADER + 8, ly + 12, b.text[si], "v-val", "start");
          fx(lg, "fade", bb, at, at + REVEAL);
        }
        c.desc.push(b.cat + " " + s.name + " " + b.text[si]);
      });
      if (totOk) {
        var tt = label(gText, b.x, 44, amount(num(tot.values[i], 0), totDec, tot.unit || ""), "v-val v-part-total", "start");
        tt.setAttribute("data-v", String(tot.values[i]));
        fx(tt, "fade", bb, a + 0.2, a + 0.2 + REVEAL);
        c.desc.push(b.cat + " " + (tot.label || "합계") + " " + tt.textContent);
      }
      var ct = label(gText, b.x, base + 44, b.cat, "v-cat", "start");
      fx(ct, "fade", bb, a, a + REVEAL);
    });

    // 오른쪽 열: 계열 이름(마지막 막대 조각 가운데 높이), 합계 이름, '각 막대 = 100%'
    var last = bars[bars.length - 1];
    var rows = ser.map(function (s, si) { return { s: s, si: si, y: last.seg[si].y + last.seg[si].h / 2, h: fkey && fkey.si === si ? 36 : 0 }; });
    spread(rows, 44, TOP + 20, base - 10);
    rows.forEach(function (r) {
      var th = K.wrapDim(c, gText, r.s.name, "text");
      var g = mk("g", {}, th);
      mk("rect", { "class": "v-part-cell t-" + toneAt(r.s.tone, r.si), x: r1(colX), y: r1(r.ly - 13), width: 22, height: 22 }, g);
      label(g, colX + 34, r.ly + 10, r.s.name, "v-cat", "start");
      fx(g, "fade", B, 0.2, 0.2 + REVEAL);
      if (fkey && fkey.si === r.si) {
        var first = bars[0], lastB = bars[bars.length - 1];
        var ft = label(svg, colX + 34, r.ly + 46, first.text[r.si] + " → " + lastB.text[r.si], "v-small v-part-change", "start");
        fx(ft, "fade", fkey.b, 0.2, 0.2 + REVEAL);
        c.desc.push(r.s.name + " " + ft.textContent);
      }
    });
    if (totOk && tot.label) {
      var tl = label(gText, colX, 44, String(tot.label), "v-small", "start");
      fx(tl, "fade", B, 0.2, 0.2 + REVEAL);
    }
    var hundred = label(gText, colX, base + 44, "각 막대 = 100%", "v-small", "start");
    fx(hundred, "fade", B, 0.2, 0.2 + REVEAL);
    K.note(c);
  });

  // ── nested: 바닥을 맞춘 겹원(면적 = 값, 반지름 = 제곱근) ─────────────────
  // 비트: formula(data-b) → 원이 order 순서로(data-step="1" 이면 한 비트씩). 이름·값·basis 는 오른쪽 지시선 글.
  // 바깥 원 대비 1000배 넘게 작은 원은 점(반지름 6px)과 고지. 안쪽 값이 바깥보다 크면 오류, 그리지 않는다
  window.DeckVis.define("nested", function (c, svg) {
    var N = "nested";
    c.dimEnd = true; // 인쇄(청중 PDF)가 마지막 비트의 고르기를 그대로 찍는다. wrapDim 이 이 값을 읽으니 맨 앞에 둔다
    var d = c.data;
    var raw = d.items || [];
    if (!raw.length) throw new Error("nested 에 items 가 필요하다(바깥에서 안쪽 순)");
    var unit = d.unit !== undefined && d.unit !== null ? String(d.unit) : "";
    var items = raw.map(function (it, i) { return { id: idOf(it, i, "n"), label: it.label !== undefined ? String(it.label) : idOf(it, i, "n"), v: num(it.v, NaN), basis: it.basis, claim: it.claim, tone: it.tone, i: i }; });
    var badV = items.filter(function (it) { return !(it.v > 0); });
    if (badV.length) {
      say("error", N, c, "값은 0 보다 커야 한다(" + badV.map(function (it) { return it.id + " " + it.v; }).join(", ") + "). 그리지 않는다");
      errText(c, svg, "값이 0 이하이거나 수가 아니다: " + badV.map(function (it) { return it.id; }).join(", "));
      return;
    }
    for (var q = 1; q < items.length; q++) {
      if (items[q].v > items[q - 1].v) {
        var msg = "안쪽 " + items[q].label + " " + K.fmt(items[q].v, 0) + unit + " 이 바깥 " + items[q - 1].label + " " + K.fmt(items[q - 1].v, 0) + unit + " 보다 크다";
        say("error", N, c, msg + ". items 는 바깥에서 안쪽 순이고 안쪽이 바깥의 부분이어야 한다. 그리지 않는다");
        errText(c, svg, msg);
        return;
      }
    }
    var order = d.order === "outer-first" ? "outer-first" : "inner-first";
    if (d.order !== undefined && d.order !== "outer-first" && d.order !== "inner-first") say("warn", N, c, "order 는 inner-first 나 outer-first 다(" + d.order + "). inner-first 로 본다");
    var dec = K.decOf(raw.map(function (it) { return it.v; }));
    var vmax = items[0].v;
    var formula = d.formula ? String(d.formula) : "";
    var base = c.H - (formula ? 92 : 20);
    var labW = Math.max.apply(null, items.map(function (it) {
      return Math.max(estW(it.label + " " + amount(it.v, dec, unit), 32), it.basis ? estW(it.basis, 28) : 0, estW("점으로 그림: 바깥의 1/1,000,000", 28));
    }));
    var rmax = Math.max(40, Math.min((base - 24) / 2, (c.W - 120 - labW) / 2));
    var cx = rmax;
    var colX = 2 * rmax + 72;
    var B = c.b0;
    var st = stepped(c);
    var seq = items.map(function (it) { return it; });
    if (order === "inner-first") seq.reverse();
    if (formula) {
      var ft = label(svg, 0, c.H - 26, formula, "v-part-formula", "start");
      fx(ft, "fade", B, 0, REVEAL);
      c.desc.push(formula);
    }
    seq.forEach(function (it, k) {
      it.b = st ? c.beat(B + (formula ? 1 : 0) + k, "data-step") : B;
      it.a = st ? 0 : (formula ? 0.3 : 0) + k * 0.25;
      it.dot = vmax / it.v > NEST_DOT_RATIO;
      it.r = it.dot ? NEST_DOT_R : K.radius(it.v, vmax, rmax);
      it.cy = base - it.r;
      it.top = base - 2 * it.r;
    });
    var marks = mk("g", { "class": "v-part-bubbles" }, svg);
    var texts = mk("g", { "class": "v-texts" }, svg);
    // 큰 원을 먼저(아래 층), 작은 원이 위
    items.forEach(function (it, i) {
      var tone = toneAt(it.tone, items.length - 1 - i);
      var host = K.wrapDim(c, marks, it.id, "mark");
      var cl = it.dot ? "v-part-dotmark t-" + tone : "v-bub vis-pop t-" + tone + (isEst(it.claim) ? " v-part-est" : "");
      var ci = mk("circle", { "class": cl, cx: r1(cx), cy: r2(it.cy), r: r2(it.r), "data-part-id": it.id, "data-v": it.v }, host);
      markClaim(ci, it.claim);
      fx(ci, it.dot ? "fade" : "vis-pop", it.b, it.a, it.a + REVEAL, it.dot ? null : { ease: "out3" });
      K.anchorRef(c, "값@" + it.id, cx, it.top);
    });
    // 오른쪽 지시선 글: 원 꼭대기 높이에서, 겹치면 민다
    // 글 묶음: 첫 줄(이름·값) 아래로 basis, 점 고지가 34px 씩. h = 첫 줄 아래로 더 차지하는 높이
    var rows = items.map(function (it) {
      var lines = [];
      if (it.basis) lines.push(String(it.basis));
      if (it.dot) lines.push("점으로 그림: 바깥의 1/" + K.fmt(Math.round(vmax / it.v), 0));
      return { it: it, y: it.top + 12, lines: lines, h: lines.length ? 4 + lines.length * 36 : 0 };
    });
    spread(rows, 50, 30, base - 4);
    rows.forEach(function (r) {
      var it = r.it;
      var th = K.wrapDim(c, texts, it.id, "text");
      var g = mk("g", {}, th);
      var ly = r.ly;
      mk("path", { "class": "v-part-leader", d: "M" + r1(cx) + "," + r1(it.top) + "H" + r1(cx + 24) + "L" + r1(colX - 40) + "," + r1(ly - 10) + "H" + r1(colX - 14) }, g);
      var t = mk("text", { x: r1(colX), y: r1(ly), "class": "v-cat", "text-anchor": "start" }, g);
      mk("tspan", {}, t, it.label + (isEst(it.claim) ? "(추정)" : ""));
      mk("tspan", { "class": "v-val", dx: 14 }, t, amount(it.v, dec, unit));
      var lines = r.lines;
      if (lines.length) multi(g, colX, ly + 38, lines, "v-small", 34);
      fx(g, "fade", it.b, it.a + 0.2, it.a + 0.2 + REVEAL);
      c.desc.push(it.label + " " + amount(it.v, dec, unit) + (it.basis ? " " + it.basis : "") + (it.dot ? " (점으로 그림)" : ""));
    });
    if (items.some(function (it) { return it.dot; })) say("warn", N, c, "바깥 원보다 " + NEST_DOT_RATIO + "배 넘게 작은 원은 점으로 그렸다. 숫자로 적는 편이 낫다");
    K.note(c);
  });

  // ── waterfall: 시작 합계 → 증감 요인 → 끝 합계(엔진 계산) ──────────────────
  // bridge: 시작·소계·끝 합계는 0 에서, 요인은 앞 막대 끝 높이에서 뜬다. deltas: 요인만 0 기준선에서 위아래로, 시작·소계·끝은 숫자 글(B7).
  // 끝 = start.v + delta 합(subtotal 은 그 자리 누계를 그릴 뿐 합에 넣지 않는다, A10). end.v·subtotal v 를 적었는데 다르면 오류 글과 console.error.
  // 색 셋(늘어남 accent, 줄어듦 muted + 빗금, 합계 fg-2), 범례는 오른쪽 위
  window.DeckVis.define("waterfall", function (c, svg) {
    var N = "waterfall";
    c.dimEnd = true; // 인쇄(청중 PDF)가 마지막 비트의 고르기를 그대로 찍는다. wrapDim 이 이 값을 읽으니 맨 앞에 둔다
    var d = c.data;
    var mode = d.mode === "deltas" ? "deltas" : "bridge";
    if (d.mode !== undefined && d.mode !== "deltas" && d.mode !== "bridge") say("warn", N, c, "mode 는 bridge 나 deltas 다(" + d.mode + "). bridge 로 본다");
    if (d.order !== undefined && d.order !== "given") say("warn", N, c, "order 는 given 만 있다(적은 순서 그대로). 시간 순 자료를 이야기 순으로 다시 정렬하지 않는다");
    var start = d.start || {};
    if (!isFinite(num(start.v, NaN))) throw new Error("waterfall 에 start:{label, v} 가 필요하다");
    var unit = d.unit !== undefined && d.unit !== null ? String(d.unit) : "";
    var steps = d.steps || [];
    var end = d.end || {};
    if (steps.length > WF_MAX) say("warn", N, c, "요인이 " + steps.length + "개다. " + WF_MAX + "개를 넘으면 라벨이 겹친다. 작은 요인을 묶거나 장을 나눈다");
    var nDelta = steps.filter(function (s) { return s.kind !== "subtotal"; }).length;
    if (nDelta >= WF_SUBTOTAL_HINT && !steps.some(function (s) { return s.kind === "subtotal"; })) console.info("[vis] waterfall: 요인이 " + nDelta + "개다. 중간 소계(kind:'subtotal')를 넣으면 읽는 쉼표가 생긴다", c.fig);
    var dec = K.decOf([start.v].concat(steps.map(function (s) { return s.v; })).concat(end.v !== undefined ? [end.v] : []).filter(function (v) { return v !== undefined && v !== null; }));
    var errs = [];
    var run = num(start.v, 0);
    var cols = [{ id: "start", label: start.label || "시작", kind: "total", from: 0, to: run, v: run }];
    steps.forEach(function (s, i) {
      var id = idOf(s, i, "s");
      var lab = (s.label !== undefined ? String(s.label) : id) + (isEst(s.claim) ? "(추정)" : "");
      if (s.kind === "subtotal") {
        if (s.v !== undefined && s.v !== null && !same(num(s.v, NaN), run)) {
          errs.push("소계 " + lab + ": 적은 값 " + amount(num(s.v, 0), dec, unit) + ", 계산 값 " + amount(run, dec, unit));
        }
        cols.push({ id: id, label: lab, kind: "subtotal", from: 0, to: run, v: run, claim: s.claim });
        return;
      }
      if (s.kind !== undefined && s.kind !== "delta") say("warn", N, c, "kind 는 delta 나 subtotal 이다(" + id + ": " + s.kind + "). delta 로 본다");
      var v = num(s.v, NaN);
      if (!isFinite(v)) { say("error", N, c, "요인 " + id + " 의 값이 수가 아니다(" + s.v + "). 0 으로 본다"); v = 0; }
      cols.push({ id: id, label: lab, kind: v < 0 ? "down" : "up", from: run, to: run + v, v: v, claim: s.claim });
      run += v;
    });
    cols.push({ id: "end", label: end.label || "끝", kind: "total", from: 0, to: run, v: run });
    if (end.v !== undefined && end.v !== null && !same(num(end.v, NaN), run)) errs.push("끝 합계: 적은 값 " + amount(num(end.v, 0), dec, unit) + ", 계산 값 " + amount(run, dec, unit));
    errs.forEach(function (e) { say("error", N, c, e + ". 계산 값으로 그린다(끝 = 시작 + 요인 합, 소계는 합에 넣지 않는다)"); });

    // 높이 범위(0 을 늘 포함). deltas 는 요인 막대만
    var ext = [0];
    cols.forEach(function (col) {
      if (mode === "deltas") { if (col.kind === "up" || col.kind === "down") ext.push(col.v); }
      else ext.push(col.from, col.to);
    });
    var lo = Math.min.apply(null, ext), hi = Math.max.apply(null, ext);
    K.barScale(c, [hi]); // JSON min·base·data-base 검사. 기준선은 늘 0 이다
    if (!(hi > lo)) hi = lo + 1;
    var top = mode === "deltas" ? 152 : 112, bottom = c.H - 100 - (errs.length ? 40 * errs.length : 0);
    var Y = function (v) { return bottom - (v - lo) / (hi - lo) * (bottom - top); };
    var ncol = cols.length;
    var cw = c.W / ncol;
    var bw = Math.min(cw * 0.62, 200);
    if (cw < 96) say("warn", N, c, "열 폭이 " + Math.round(cw) + "px 다. 라벨이 겹친다. data-w 를 늘리거나 요인을 묶는다");
    var st = stepped(c);
    var B = c.b0;
    cols.forEach(function (col, i) {
      col.x = i * cw;
      col.b = st ? c.beat(B + i, "data-step") : B;
      col.a = st ? 0 : i * 0.12;
      col.isBar = mode === "bridge" || col.kind === "up" || col.kind === "down";
      col.y0 = mode === "deltas" ? Y(0) : Y(col.from);
      col.y1 = mode === "deltas" && col.isBar ? Y(col.v) : Y(col.to);
      col.level = col.to;
    });

    // 0 기준선
    var bl = mk("path", { "class": "v-baseline", d: "M0," + r1(Y(0)) + "H" + r1(c.W) }, svg);
    fx(bl, "fade", B, 0, REVEAL);
    // 이음선(bridge: 앞 막대 끝 높이에서 다음 막대로)
    var links = mk("g", { "class": "v-part-wf-links" }, svg);
    if (mode === "bridge") {
      for (var i = 0; i < ncol - 1; i++) {
        var L = cols[i], R = cols[i + 1];
        var ly = Y(L.level);
        var ln = mk("path", { "class": "v-part-wf-link", d: "M" + r1(L.x + bw) + "," + r1(ly) + "H" + r1(R.x) }, links);
        fx(ln, "fade", R.b, R.a, R.a + 0.3);
      }
    }
    var cutId = cols.some(function (col) { return col.kind === "down"; }) ? hatch(c, svg, "cut") : null;
    var gBars = mk("g", { "class": "v-bars" }, svg);
    var gText = mk("g", { "class": "v-texts" }, svg);
    var TONE = { total: "fg2", subtotal: "fg2", up: "accent", down: "muted" };
    cols.forEach(function (col) {
      var host = K.wrapDim(c, gBars, col.id, "mark");
      var th = K.wrapDim(c, gText, col.id, "text");
      var valStr = col.kind === "up" || col.kind === "down" ? signed(col.v, dec, unit) : amount(col.v, dec, unit);
      var a = col.a;
      if (col.isBar) {
        var grow = mk("g", { "class": "vis-growc", style: "--oy:" + r1(col.y0) + "px" }, host);
        fx(grow, "vis-growc", col.b, a + 0.1, a + 0.75, { ease: "out3" });
        var ya = Math.min(col.y0, col.y1), h = Math.abs(col.y1 - col.y0);
        var rect = mk("rect", { "class": "v-bar t-" + TONE[col.kind] + " k-" + col.kind, x: r1(col.x), y: r2(ya), width: r1(bw), height: r2(Math.max(0, h)),
          "data-part-id": col.id, "data-v": col.v, "data-from": col.from, "data-to": col.to }, grow);
        markClaim(rect, col.claim);
        if (col.kind === "down") mk("rect", { "class": "v-part-cut", x: r1(col.x), y: r2(ya), width: r1(bw), height: r2(Math.max(0, h)), style: "fill:url(#" + cutId + ")" }, grow);
        if (isEst(col.claim)) mk("rect", { "class": "v-part-est-outline", x: r1(col.x - 4), y: r2(ya - 4), width: r1(bw + 8), height: r2(h + 8) }, grow);
        var vt = label(th, col.x, Math.min(col.y0, col.y1) - 16, valStr, "v-val", "start");
        vt.setAttribute("data-v", String(col.v));
        fx(vt, "fade", col.b, a + 0.55, a + 0.55 + REVEAL);
        K.anchorRef(c, "값@" + col.id, col.x + bw / 2, Math.min(col.y0, col.y1));
      } else {
        // deltas 의 시작·소계·끝: 0 기준선 위 숫자 글
        var nt = label(th, col.x, Y(0) - 16, valStr, "v-val v-part-total", "start");
        nt.setAttribute("data-v", String(col.v));
        nt.setAttribute("data-part-id", col.id);
        fx(nt, "fade", col.b, a, a + REVEAL);
        K.anchorRef(c, "값@" + col.id, col.x, Y(0));
      }
      var lines = wrap2(col.label, cw - 16, 30);
      var ct = multi(th, col.x, bottom + 46, lines, "v-cat", 36);
      fx(ct, "fade", col.b, a, a + REVEAL);
      c.desc.push(col.label + " " + valStr);
    });

    // 범례(쓴 종류만, 색과 빗금 둘 다): 오른쪽 위
    var kinds = [["up", "늘어남", "accent"], ["down", "줄어듦", "muted"], ["total", "합계", "fg2"]].filter(function (k) {
      return cols.some(function (col) { return col.isBar && (col.kind === k[0] || (k[0] === "total" && col.kind === "subtotal")); });
    });
    var kw = kinds.reduce(function (m, k) { return m + 26 + 12 + estW(k[1], 28) + 36; }, 0) - 36;
    var kx = c.W - kw;
    var key = mk("g", { "class": "v-key" }, svg);
    kinds.forEach(function (k) {
      var g = mk("g", {}, key);
      mk("rect", { "class": "v-bar t-" + k[2], x: r1(kx), y: 14, width: 26, height: 26 }, g);
      if (k[0] === "down") mk("rect", { "class": "v-part-cut", x: r1(kx), y: 14, width: 26, height: 26, style: "fill:url(#" + cutId + ")" }, g);
      label(g, kx + 38, 37, k[1], "v-small v-key-text", "start");
      fx(g, "fade", B, 0, REVEAL);
      kx += 26 + 12 + estW(k[1], 28) + 36;
    });
    if (mode === "deltas") {
      // 증감만 그린 판은 막대가 합계가 아님을 범례 줄에 적는다
      var dn = label(svg, c.W, 80, "막대 = 증감, 합계는 숫자", "v-small", "end");
      fx(dn, "fade", B, 0, REVEAL);
    }
    errs.forEach(function (e, i) { errText(c, svg, e, c.H - 8 - (errs.length - 1 - i) * 40); });
    c.desc.unshift(mode === "deltas" ? "증감만 0 기준선에서" : "시작에서 끝까지 증감 다리");
    K.note(c);
  });

  // ── funnel: 가운데 맞춘 단계 막대(폭 ∝ 값) ──────────────────────────────
  // 비트: 단계마다(data-step="1"), 아니면 한 비트 안에서 위에서부터. 단계마다 이전 대비 %, 마지막 단계에 처음 대비 %.
  // show:'both' 면 단계마다 둘 다. 뒤 단계가 앞보다 크면 부분집합이 아니라 오류, 그리지 않는다.
  // 이름이 길어도 막대 자리는 그림 폭의 35%(최소 240px)를 남긴다. 긴 이름은 이름 열 안에서 줄을 접고 console.warn,
  // 이름 200 + 막대 240 + 값 400px 도 안 되는 좁은 그림(data-w 840 미만)은 오류 글과 console.error, 그리지 않는다
  window.DeckVis.define("funnel", function (c, svg) {
    var N = "funnel";
    c.dimEnd = true; // 인쇄(청중 PDF)가 마지막 비트의 고르기를 그대로 찍는다. wrapDim 이 이 값을 읽으니 맨 앞에 둔다
    var d = c.data;
    var raw = d.stages || [];
    if (!raw.length) throw new Error("funnel 에 stages 가 필요하다");
    var unit = d.unit !== undefined && d.unit !== null ? String(d.unit) : "";
    var show = d.show === "both" ? "both" : "prev";
    if (d.show !== undefined && d.show !== "both" && d.show !== "prev") say("warn", N, c, "show 는 prev 나 both 다(" + d.show + "). prev 로 본다");
    var st = raw.map(function (s, i) { return { id: idOf(s, i, "f"), label: s.label !== undefined ? String(s.label) : idOf(s, i, "f"), v: num(s.v, NaN), i: i }; });
    var bad = st.filter(function (s) { return !(s.v >= 0); });
    if (bad.length) {
      say("error", N, c, "값은 0 이상인 수여야 한다(" + bad.map(function (s) { return s.id + " " + s.v; }).join(", ") + "). 그리지 않는다");
      errText(c, svg, "값이 음수이거나 수가 아니다: " + bad.map(function (s) { return s.id; }).join(", "));
      return;
    }
    for (var q = 1; q < st.length; q++) {
      if (st[q].v > st[q - 1].v) {
        var msg = "단계 " + st[q].label + " " + K.fmt(st[q].v, 0) + unit + " 이 앞 단계 " + st[q - 1].label + " " + K.fmt(st[q - 1].v, 0) + unit + " 보다 크다(부분집합이 아니다)";
        say("error", N, c, msg + ". 그리지 않는다");
        errText(c, svg, msg);
        return;
      }
    }
    if (st.length < 3) say("warn", N, c, "단계가 " + st.length + "개다. 셋 미만이면 퍼널보다 두 숫자(이전 대비)가 낫다");
    var dec = K.decOf(raw.map(function (s) { return s.v; }));
    var S = K.barScale(c, st.map(function (s) { return s.v; }), { max: st[0].v || 1 });
    // 자리: 이름 열 | 막대 자리 | 값·비율 열. 막대 자리는 그림 폭의 FUN_AREA_MIN 아래로 줄이지 않는다.
    // 이름이 길어 넘치면 이름 열 안에서 줄을 접고 console.warn(한 줄로 둘 data-w 를 알린다). 그래도 자리가 없으면 오류 글, 그리지 않는다
    var rightW = FUN_RIGHT;
    if (c.W - rightW - FUN_LAB_MIN < FUN_AREA_PX) {
      var needW = Math.ceil(FUN_LAB_MIN + rightW + FUN_AREA_PX);
      var nm = "그림 폭 data-w " + c.W + " 이 좁아 막대 자리가 없다(이름 " + FUN_LAB_MIN + " + 막대 " + FUN_AREA_PX + " + 값 " + rightW + "px). data-w 를 " + needW + " 이상으로";
      say("error", N, c, nm + ". 그리지 않는다");
      errText(c, svg, nm);
      return;
    }
    // 이름 열 상한: 막대 자리 max(240px, 그림 폭 35%)를 남긴다(좁은 그림에서는 이름 열 최소 200px 를 지키고 막대 자리가 그만큼 준다)
    var labMax = Math.max(FUN_LAB_MIN, c.W - rightW - Math.max(FUN_AREA_PX, c.W * FUN_AREA_MIN));
    var natural = Math.max(FUN_LAB_MIN, Math.max.apply(null, st.map(function (s) { return estW(s.label, 30); })) + 40);
    var labW = Math.min(natural, labMax);
    var wrapped = [];
    st.forEach(function (s) {
      s.lines = estW(s.label, 30) + 40 <= labW ? [s.label] : wrapLabel(s.label, labW - 40, 30);
      if (s.lines.length > 1) wrapped.push(s.id);
    });
    if (wrapped.length) {
      labW = Math.max(FUN_LAB_MIN, Math.max.apply(null, st.map(function (s) { return Math.max.apply(null, s.lines.map(function (l) { return estW(l, 30); })); })) + 40);
      say("warn", N, c, "단계 이름이 길어(" + wrapped.join(", ") + ") 이름 열 " + Math.round(labW) + "px 안에서 줄을 접었다. 한 줄로 두려면 data-w 를 " + Math.ceil(Math.max(natural + rightW + FUN_AREA_PX, (natural + rightW) / (1 - FUN_AREA_MIN))) + " 이상으로 하거나 이름을 줄인다");
    }
    var area = c.W - labW - rightW;
    var cx = labW + area / 2;
    var rowH = c.H / st.length;
    var maxLines = Math.max.apply(null, st.map(function (s) { return s.lines.length; }));
    if (maxLines * FUN_LINE + 8 > rowH) say("warn", N, c, "접은 단계 이름(" + maxLines + "줄)이 단계 높이 " + Math.round(rowH) + "px 를 넘는다. 이름을 줄이거나 data-h 를 " + Math.ceil(st.length * (maxLines * FUN_LINE + 8)) + " 이상으로");
    var barH = rowH - FUN_GAP;
    var step = stepped(c);
    var B = c.b0;
    var first = st[0].v;
    var gBars = mk("g", { "class": "v-bars" }, svg);
    var gText = mk("g", { "class": "v-texts" }, svg);
    st.forEach(function (s, i) {
      var b = step ? c.beat(B + i, "data-step") : B;
      var a = step ? 0 : i * 0.2;
      var w = S.len(s.v, area);
      var y = i * rowH;
      var mid = y + barH / 2;
      var host = K.wrapDim(c, gBars, s.id, "mark");
      var grow = mk("g", { "class": "vis-growx", style: "--ox:" + r1(cx) + "px" }, host);
      fx(grow, "vis-growx", b, a, a + 0.6, { ease: "out3" });
      mk("rect", { "class": "v-part-cell t-" + toneAt(raw[i].tone, 0), x: r2(cx - w / 2), y: r1(y + 1.5), width: r2(w), height: r1(Math.max(0, barH - 3)), "data-part-id": s.id, "data-v": s.v }, grow);
      var th = K.wrapDim(c, gText, s.id, "text");
      var lt;
      if (s.lines.length === 1) lt = label(th, 0, mid + 11, s.label, "v-cat", "start");
      else {
        lt = mk("text", { x: 0, y: r1(mid + 11 - (s.lines.length - 1) * FUN_LINE / 2), "class": "v-cat", "text-anchor": "start" }, th);
        s.lines.forEach(function (ln, k) { mk("tspan", k ? { x: 0, dy: FUN_LINE } : { x: 0 }, lt, ln); });
      }
      fx(lt, "fade", b, a, a + REVEAL);
      var g = mk("g", {}, th);
      var ex = cx + w / 2;
      mk("path", { "class": "v-part-leader", d: "M" + r1(ex + 2) + "," + r1(mid) + "H" + r1(ex + FUN_LEADER) }, g);
      var tx = ex + FUN_LEADER + 10;
      var lines = [];
      if (i > 0) lines.push(pct(st[i - 1].v > 0 ? s.v / st[i - 1].v * 100 : 0) + "(이전 대비)");
      // 둘째 단계는 이전이 곧 처음이라 같은 비율을 두 번 적지 않는다(마지막 단계면 처음 대비를 꼭 적는다)
      if (i > 0 && (i === st.length - 1 || (show === "both" && i > 1))) lines.push(pct(first > 0 ? s.v / first * 100 : 0) + "(처음 대비)");
      var vy = mid + 12 - lines.length * 19;
      var vt = label(g, tx, vy, amount(s.v, dec, unit), "v-val", "start");
      vt.setAttribute("data-v", String(s.v));
      lines.forEach(function (ln, k) { label(g, tx, vy + 40 + k * 38, ln, "v-small v-part-ratio", "start"); });
      fx(g, "fade", b, a + 0.4, a + 0.4 + REVEAL);
      K.anchorRef(c, "값@" + s.id, ex, mid);
      c.desc.push(s.label + " " + amount(s.v, dec, unit) + (lines.length ? " " + lines.join(" ") : ""));
    });
    if (rowH < 40 + 38 * (show === "both" ? 2 : 1) + 20) say("warn", N, c, "단계 높이가 " + Math.round(rowH) + "px 라 비율 글이 겹친다. data-h 를 늘린다");
    K.note(c);
  });
})();
