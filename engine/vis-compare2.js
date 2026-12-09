/*
  둘과 여럿 비교 원형 (vis-compare2 v1, 2026-11-30 PK2-COMPARE). classic script, 의존성 없음, ES2018.
  vis.js 의 뒤에 정의되는 원형 파일이다. vis.css 와 이 파일의 짝 vis-compare2.css 를 함께 건다.

  원형 넷
  - pair      막대 둘(0 기준, 같은 배율)과 차이·배수 꺾쇠. 차이와 배수는 엔진이 계산한다(손으로 적은 숫자를 쓰지 않는다)
  - hbar      0 에서 시작하는 정렬 가로 막대 여러 개. 막대마다 나눈 식(formula), 합계(total), 기준선(ref)
  - dumbbell  행마다 두 점(앞 값 속 빈 원, 뒤 값 채운 원)과 잇는 선, 오른쪽에 부호 있는 차이. 점이라 0 아닌 축도 정직하다
  - slope     두 열(같은 눈금, 엔진이 강제하고 그림 아래 적는다) 사이를 잇는 기울기 선

  덱 계약(작가가 적는 것. 자세한 예는 _pk2_20261130/PK2-COMPARE/built.json)
  - <figure class="vis" data-vis="pair|hbar|dumbbell|slope" data-w data-h><script type="application/json">{...}</script></figure>
  - pair     {a:{label, v, claim?, unit?}, b:{label, v, claim?, unit?}, unit, show:"diff"|"ratio"|"both"(기본), better?:"higher"|"lower", note?}
             차이 = |b - a|(단위가 % 면 %p), 배수 = 큰 값 / 작은 값(소수 둘). 배수가 10 을 넘으면 "막대 길이는 실제 비율, N배" 한 줄.
             a.v·b.v 가 음수거나 수가 아니면, 또는 a.unit·b.unit 이 unit 과 다르면 console.error 하고 그리지 않는다.
             색: better 를 주면 나쁜 쪽 막대가 강조색, 아니면 a 가 강조색. 다른 막대는 --fg-2.
             속성 data-beat-diff(꺾쇠와 차이 글의 비트, 기본 첫 비트 + 1)
  - hbar     {unit, items:[{id, label, v, formula?, claim?}], sort:"desc"(기본)|"asc"|"given", ref?:{v, label}, total?:true, note?}
             data-focus="2:id"(고른 항목만 남김). 항목 9개 이상, 이름 세 줄이면 console.warn. 속성 data-beat-detail(식·합계 비트, 기본 첫 비트 + 1)
  - dumbbell {aLabel, bLabel, unit, axis:{min, max, step?}, rows:[{id, label, a, b}]}  data-focus="2:id"
             값이 axis 밖이면 console.warn 하고 축을 눈금 간격 배수로 늘린다. 행 9개 이상이면 console.warn.
             속성 data-beat-a(앞 값 점, 기본 첫 비트 + 1), data-beat-b(뒤 값 점·선·차이, 기본 첫 비트 + 2)
  - slope    {left, right, unit, rows:[{id, label, a, b}]}  data-focus="2:id,id"(강조 선. 강조 밖 선은 --muted)
             두 열은 같은 눈금 하나다(따로 눈금을 주는 열쇠는 무시하고 console.warn). 그림 아래 "두 열 같은 눈금(위가 큼)".
             행 x 46px 이 높이 - 위아래 여백(128px)을 넘거나 9행 이상이면 console.warn. 촘촘한 값의 이름은 무리로 묶어 점 높이 평균에 맞춘다.
             속성 data-beat-right(오른쪽 값, 기본 첫 비트 + 1), data-beat-lines(선, 기본 첫 비트 + 2)
  - claim(pair, hbar 항목): "fact|estimate|assume|unknown"(certainty.js 와 같은 낱말·별칭). fact 가 아니면 막대를 옅은 면 + 점선 테두리로
    그리고 값 앞에 certainty 와 같은 모양(반 원, 점선 고리, X)을 SVG 로 그린다. 그림 안에 숨은 <span data-claim> 을 두어
    certainty.js 의 범례(claim-key)와 audit() 가 이 상태를 센다.

  닻(DeckVis.anchor): pair "값@a"·"값@b", hbar "값@id", dumbbell "aLabel@id"·"bLabel@id", slope "left@id"·"right@id".
  내보내기·정지·움직임 줄이기·인쇄는 scene.js 와 vis.css 가 끝 상태를 그린다(고르기 낮춤은 인쇄에서도 끝 상태, data-dim-end).
*/
(function () {
  "use strict";

  var NAMES = ["pair", "hbar", "dumbbell", "slope"];
  if (!window.DeckVis || !window.DeckVis.kit) {
    NAMES.forEach(function (n) { (window.DeckVisMisordered = window.DeckVisMisordered || []).push(n); });
    console.error("[vis] 원형 " + NAMES.join(", ") + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
    return;
  }
  var K = window.DeckVis.kit;

  // 글 폭 어림(slope·dumbbell 자리 잡기). K.textW 는 '%'·대문자 M 을 좁게 본다: 굵기 800 34px 에서 '9%' 실제 56.9 / 어림 44.9, '900%' 실제 107 / 어림 81,
  // 굵기 700 30px 'NCM' 실제 75.8 / 어림 59.4(2026-11-30 getComputedTextLength 실측). 그래서 slope 이름과 왼쪽 값이 붙고
  // 오른쪽 값·차이 글이 그림 오른쪽 끝을 넘었다. 실측에 맞춘 글자 폭과 K.textW 중 큰 쪽을 쓴다(좁게 보는 쪽으로는 안 바꾼다)
  function tw(s, size) {
    var w = 0;
    String(s).split("").forEach(function (ch) {
      var code = ch.charCodeAt(0);
      if (code >= 0x1100) w += 1;
      else if (ch === "%") w += 1.04;
      else if (ch === "M" || ch === "W") w += 0.96;
      else if (/[A-Z]/.test(ch)) w += 0.78;
      else if (/[0-9]/.test(ch)) w += 0.74;
      else if (ch === "+" || ch === "−" || ch === "-") w += 0.7;
      else if (ch === "." || ch === "," || ch === " ") w += 0.32;
      else w += 0.62;
    });
    return Math.max(w * size, K.textW(s, size));
  }

  // ── 1920x1080 내보내기로 정한 값(built.json defaults_verified) ──
  var MAX_ITEMS = 8;          // hbar·dumbbell·slope 항목 상한. 넘으면 경고(그리기는 한다)
  var MIN_BAR = 4;            // 0 보다 큰 값의 막대 최소 폭(pair·hbar). 4px 이면 1920 화면에서 보이고 길이 왜곡은 0.3% 안쪽
  var HBAR_H = 44;            // hbar 막대 높이
  var NAME_MAX = 14;          // hbar 이름 한 줄 최대 글자. 넘으면 두 줄, 세 줄이면 경고
  var SLOPE_PUSH = 46;        // slope 라벨을 밀어내는 간격. 한 줄 라벨(값 34px)의 높이 + 12px. line 의 78 은 두 줄 라벨 값이라 여기서는 라벨이 점에서 멀어졌다(verify/_export_*/03_slope6.png)
  var SLOPE_HEAD = 64, SLOPE_FOOT = 64; // slope 위(열 이름)·아래(눈금 고지) 여백
  var RATIO_NOTE = 10;        // pair 배수가 이 값을 넘으면 비율 고지

  var CLAIM_ALIAS = {
    fact: "fact", known: "fact", established: "fact", confirmed: "fact", measured: "fact", "사실": "fact", "확인": "fact",
    estimate: "estimate", est: "estimate", hypo: "estimate", hypothesis: "estimate", inferred: "estimate", "추정": "estimate",
    assume: "assume", assumption: "assume", assumed: "assume", spec: "assume", speculation: "assume", "가정": "assume",
    unknown: "unknown", unk: "unknown", "모름": "unknown", "미상": "unknown"
  };

  function claimOf(c, v, who) {
    if (v === undefined || v === null || v === "") return null;
    var s = CLAIM_ALIAS[String(v).trim().toLowerCase()];
    if (!s) console.warn("[vis] " + who + " 의 claim '" + v + "' 은 fact, estimate, assume, unknown 중 하나가 아니다. 표시하지 않는다", c.fig);
    return s || null;
  }

  // 값 앞 확실성 모양(certainty.css 의 네 모양을 SVG 로). 상자 22px, 가운데 (x+11, cy).
  // 자리는 바깥 g 의 transform 속성, 효과는 안쪽 g 에 단다(scene.css 의 .is-full 이 효과 요소의 transform 을 none 으로 덮는다, kit.placed)
  function claimMark(parent, x, cy, state) {
    var g = K.placed(parent, x + 11, cy);
    g.setAttribute("class", "v-claim cg-" + state);
    if (state === "fact") K.mk("circle", { "class": "v-claim-fill", r: 9.7 }, g);
    else if (state === "estimate") {
      K.mk("circle", { "class": "v-claim-ring", r: 8.4 }, g);
      K.mk("path", { "class": "v-claim-fill", d: "M0,-9.7A9.7,9.7 0 0 0 0,9.7Z" }, g);
    } else if (state === "assume") K.mk("circle", { "class": "v-claim-ring is-dashed", r: 8.4 }, g);
    else K.mk("path", { "class": "v-claim-x", d: "M-6.3,-6.3L6.3,6.3M6.3,-6.3L-6.3,6.3" }, g);
    return g;
  }

  // certainty.js 범례·audit 가 그림 속 상태를 세게 숨은 글을 둔다(SVG 글에는 ::before 모양을 달 수 없어 모양은 SVG 로 그렸다)
  function claimSource(c, state, text) {
    var s = document.createElement("span");
    s.className = "vis-claim-src";
    s.hidden = true;
    s.setAttribute("data-claim", state);
    s.textContent = text;
    c.fig.appendChild(s);
    c._claims = true;
  }

  function claimsDone(c) {
    if (c._claims && window.DeckCertainty && typeof window.DeckCertainty.refresh === "function") {
      try { window.DeckCertainty.refresh(); } catch (err) { console.error("[vis] certainty refresh", err); }
    }
  }

  // 차이 단위: % 면 %p
  function diffUnit(u) { u = String(u || ""); return u === "%" ? "%p" : u; }

  function signed(v, dec, unit) {
    var r = Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec);
    return (r > 0 ? "+" : "") + K.fmt(r === 0 ? 0 : r, dec) + unit;
  }

  // 기본 비트: 첫 비트 + k 를 그 장 비트 수 안으로. 속성을 적었으면 그것(넘치면 vis.js 가 알리고 당긴다)
  function beatAttr(c, name, plus) {
    var b = c.attrB(name);
    return b >= 0 ? Math.max(b, c.b0) : Math.min(c.b0 + plus, c.n - 1);
  }

  // data-focus 의 모르는 id 를 알린다(그 id 는 아무것도 고르지 않는다)
  function checkFocusIds(c, ids) {
    var known = {};
    ids.forEach(function (id) { known[String(id)] = true; });
    var bad = [];
    c.focus.forEach(function (k) { (k.ids || []).forEach(function (id) { if (!known[id] && bad.indexOf(id) < 0) bad.push(id); }); });
    if (bad.length) console.warn("[vis] data-focus 의 id 를 못 찾았다: " + bad.join(", ") + " (있는 id: " + ids.join(", ") + ")", c.fig);
  }

  // 고른 id 모음. known(있는 id 목록)을 주면 그 안의 id 만 넣는다. 오타·옛 id 는 아무것도 고르지 않으므로
  // 강조 모음에 들어가면 안 된다(slope 가 모르는 id 하나로 '강조 있음'이 되어 차이 열 폭이 -Infinity 가 됐다)
  function focused(c, known) {
    var ok = null;
    if (known) { ok = {}; known.forEach(function (id) { ok[String(id)] = true; }); }
    var out = {};
    c.focus.forEach(function (k) { (k.ids || []).forEach(function (id) { if (!ok || ok[id]) out[id] = true; }); });
    return out;
  }

  function firstFocusBeat(c, id) {
    for (var i = 0; i < c.focus.length; i++) if (c.focus[i].ids && c.focus[i].ids.indexOf(String(id)) >= 0) return c.focus[i].b;
    return -1;
  }

  // 이름을 한 줄 max 글자로 나눈다(빈칸에서 먼저, 긴 낱말은 글자로)
  function wrapName(s, max) {
    s = String(s);
    if (s.length <= max) return [s];
    var out = [];
    var cur = "";
    s.split(" ").forEach(function (w) {
      while (w.length > max) {
        if (cur) { out.push(cur); cur = ""; }
        out.push(w.slice(0, max));
        w = w.slice(max);
      }
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= max) cur += " " + w;
      else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    return out;
  }

  // 막대 폭: 0 보다 크면 MIN_BAR 이상
  function barLen(S, v, L) {
    var w = S.len(v, L);
    return v > 0 ? Math.max(MIN_BAR, w) : 0;
  }

  // data.max 는 배율을 넓힐 때만 쓴다. 가장 큰 값보다 작으면 막대가 그림 밖으로 나가 길이가 거짓이 되므로
  // 무시하고(가장 큰 값에 맞춘다) console.error 한 번. 수가 아니거나 0 이하여도 같다
  function scaleMax(c, kind, values) {
    var d = c.data;
    if (d.max === undefined || d.max === null) return undefined;
    var m = parseFloat(d.max);
    var top = K.maxOf(values.map(function (v) { return Math.max(0, K.num(v, 0)); }));
    var why = !isFinite(m) || m <= 0 ? "수가 아니거나 0 이하다"
      : m < top ? "가장 큰 값 " + top + " 보다 작다. 막대가 그림 밖으로 나가 길이가 거짓이 된다" : "";
    if (!why) return m;
    console.error("[vis] " + kind + ": max " + d.max + " 이 " + why + ". max 를 무시하고 가장 큰 값에 맞춘다", c.fig);
    c.fig.setAttribute("data-vis-max-ignored", String(d.max));
    return undefined;
  }

  // ── pair ─────────────────────────────────────────────────────────────
  window.DeckVis.define("pair", function (c, svg) {
    var d = c.data;
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    var A = d.a || {}, Bv = d.b || {};
    var bad = [];
    [["a", A], ["b", Bv]].forEach(function (p) {
      var v = parseFloat(p[1].v);
      if (!isFinite(v)) bad.push(p[0] + ".v 가 수가 아니다(" + p[1].v + ")");
      else if (v < 0) bad.push(p[0] + ".v 가 음수다(" + p[1].v + "). 막대는 0 에서 시작하는 크기만 그린다");
      if (p[1].unit !== undefined && p[1].unit !== null && String(p[1].unit) !== unit) bad.push(p[0] + ".unit '" + p[1].unit + "' 이 unit '" + unit + "' 과 다르다. 단위가 다른 두 값은 견주지 않는다");
    });
    if (bad.length) { console.error("[vis] pair: " + bad.join("; ") + ". 그리지 않는다", c.fig); return; }
    var show = d.show || "both";
    if (show !== "diff" && show !== "ratio" && show !== "both") { console.warn("[vis] pair show 는 diff, ratio, both 중 하나다(" + show + "). both 로 본다", c.fig); show = "both"; }
    var va = K.num(A.v, 0), vb = K.num(Bv.v, 0);
    var dec = K.decOf([A.v, Bv.v]);
    var B = c.b0;
    var DB = beatAttr(c, "data-beat-diff", 1);
    var S = K.barScale(c, [va, vb], { max: scaleMax(c, "pair", [va, vb]) });
    var big = Math.max(va, vb), small = Math.min(va, vb);
    var diff = Math.abs(vb - va);
    var ratio = small > 0 ? big / small : null;
    if (ratio === null && (show === "ratio" || show === "both")) console.warn("[vis] pair: 작은 값이 0 이라 배수를 적지 않는다", c.fig);
    var diffTxt = "차이 " + K.fmt(diff, dec) + diffUnit(unit);
    // 배수: 반올림 소수 둘까지, 끝의 0 은 뺀다(1.35배, 13.33배, 500배, 2배). scene_check S9 가 같은 식으로 대조한다(결정 B4)
    var ratioTxt = ratio === null ? "" : Number(ratio).toLocaleString("ko-KR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + "배";
    var lines = [];
    if (show !== "ratio") lines.push(diffTxt);
    if (show !== "diff" && ratioTxt) lines.push(ratioTxt);
    // 색: better 가 있으면 나쁜 쪽이 강조색(문제를 보인다), 없으면 a
    var hot = "a";
    if (d.better === "lower") hot = va >= vb ? "a" : "b";
    else if (d.better === "higher") hot = va <= vb ? "a" : "b";
    else if (d.better !== undefined && d.better !== null) console.warn("[vis] pair better 는 higher 나 lower 다(" + d.better + ")", c.fig);
    var rows = [{ k: "a", it: A, v: va }, { k: "b", it: Bv, v: vb }];
    rows.forEach(function (r) {
      r.claim = claimOf(c, r.it.claim, "pair " + r.k);
      r.txt = K.fmt(r.v, dec) + unit;
    });
    var labelW = Math.ceil(K.maxOf(rows.map(function (r) { return K.textW(r.it.label || r.k, 30); }))) + 32;
    var valW = Math.ceil(K.maxOf(rows.map(function (r) { return K.textW(r.txt, 34) + (r.claim ? 32 : 0); }))) + 18;
    // 차이 글은 굵기 800·고정폭 숫자라 K.textW 어림보다 넓다(23·17 % 에서 '차이 6%p' 가 8px 넘쳤다). 1.1 배로 잡는다
    var textW = lines.length ? Math.ceil(K.maxOf(lines.map(function (t) { return K.textW(t, 34) * 1.1; }))) : 0;
    var BR_GAP = 28, BR_W = 16, BR_TXT = 24;
    var right = valW + (lines.length ? BR_GAP + BR_W + BR_TXT + textW : 0);
    var note10 = ratio !== null && ratio > RATIO_NOTE;
    var footH = note10 ? 52 : 0;
    var L = Math.max(80, c.W - labelW - right);
    var pitch = (c.H - footH) / 2;
    var barH = Math.min(88, pitch * 0.45);
    var x0 = labelW;
    var gText = K.mk("g", { "class": "v-texts" }, svg);
    var ends = [];
    rows.forEach(function (r, i) {
      var cy = pitch * (i + 0.5);
      var w = barLen(S, r.v, L);
      var a = i * 0.15;
      var tone = r.k === hot ? "accent" : "fg2";
      var grow = K.mk("g", { "class": "vis-growx", style: "--ox:" + x0 + "px" }, svg);
      K.fx(grow, "vis-growx", B, a, a + 0.75);
      K.mk("rect", { "class": "v-bar t-" + tone + (r.claim && r.claim !== "fact" ? " is-claim" : ""), x: x0, y: K.r1(cy - barH / 2), width: K.r2(w), height: K.r1(barH), "data-v": r.v, "data-vis-id": r.k }, grow);
      var nm = K.label(gText, 0, cy + 11, r.it.label || r.k, "v-cat", "start");
      K.fx(nm, "fade", B, a, a + K.REVEAL);
      var tx = x0 + w + 18;
      if (r.claim) {
        var cm = claimMark(gText, tx, cy, r.claim);
        K.fx(cm, "fade", B, a + 0.3, a + 0.3 + K.REVEAL);
        claimSource(c, r.claim, (r.it.label || r.k) + " " + r.txt);
        tx += 32;
      }
      var vt = K.label(gText, tx, cy + 12, r.txt, "v-val", "start");
      vt.setAttribute("data-vis-val", r.k);
      K.fx(vt, "fade count", B, a + 0.1, a + 0.85);
      ends.push({ x: tx + K.textW(r.txt, 34), cy: cy, w: w });
      K.anchorRef(c, "값@" + r.k, x0 + w, cy);
      c.desc.push((r.it.label || r.k) + " " + r.txt + (r.claim && r.claim !== "fact" ? "(" + r.claim + ")" : ""));
    });
    // 0 기준선
    var base = K.mk("path", { "class": "v-baseline", d: "M" + x0 + "," + K.r1(pitch * 0.5 - barH / 2 - 14) + "V" + K.r1(pitch * 1.5 + barH / 2 + 14) }, svg);
    K.fx(base, "fade", B, 0, K.REVEAL);
    var t0 = DB === B ? 1.0 : 0;
    if (lines.length) {
      var bx = K.r1(Math.max(ends[0].x, ends[1].x) + BR_GAP);
      var y1 = K.r1(ends[0].cy), y2 = K.r1(ends[1].cy);
      var gb = K.mk("g", { "class": "v-cmp2-diff" }, svg);
      K.mk("path", { "class": "v-bracket", d: "M" + bx + "," + y1 + "H" + K.r1(bx + BR_W) + "V" + y2 + "H" + bx }, gb);
      var ym = (y1 + y2) / 2;
      var ty = lines.length === 2 ? ym - 8 : ym + 12;
      lines.forEach(function (t, j) {
        var lt = K.label(gb, bx + BR_W + BR_TXT, ty + j * 44, t, "v-val v-diff", "start");
        lt.setAttribute("data-vis-diff", j === 0 && show !== "ratio" ? "diff" : "ratio");
      });
      K.fx(gb, "fade", DB, t0, t0 + K.REVEAL);
      c.desc.push(lines.join(", "));
    }
    if (note10) {
      var nt = K.label(svg, x0, c.H - 14, "막대 길이는 실제 비율, " + ratioTxt, "v-small v-ratio-note", "start");
      K.fx(nt, "fade", DB, t0 + 0.2, t0 + 0.2 + K.REVEAL);
      c.desc.push("막대 길이는 실제 비율, " + ratioTxt);
    }
    c.fig.__visCalc = { diff: diff, ratio: ratio, diffText: diffTxt, ratioText: ratioTxt, unit: diffUnit(unit) };
    K.note(c);
    claimsDone(c);
  });

  // ── hbar ─────────────────────────────────────────────────────────────
  window.DeckVis.define("hbar", function (c, svg) {
    var d = c.data;
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    var items = (d.items || []).map(function (it, i) { return { it: it, id: String(it.id !== undefined ? it.id : (it.label !== undefined ? it.label : i)), v: K.num(it.v, NaN), i: i }; });
    if (!items.length) throw new Error("hbar 에 items 가 필요하다");
    var neg = items.filter(function (r) { return !isFinite(r.v) || r.v < 0; });
    if (neg.length) {
      console.error("[vis] hbar: 값이 수가 아니거나 음수다(" + neg.map(function (r) { return r.id + " " + r.it.v; }).join(", ") + "). 막대는 0 에서 시작하는 크기만 그린다. 그 항목은 0 으로 그린다", c.fig);
      neg.forEach(function (r) { r.v = 0; });
    }
    if (items.length > MAX_ITEMS) console.warn("[vis] hbar 항목이 " + items.length + "개다. " + MAX_ITEMS + "개 이하로 줄이거나 장을 나눈다", c.fig);
    var sort = d.sort || "desc";
    if (sort !== "desc" && sort !== "asc" && sort !== "given") { console.warn("[vis] hbar sort 는 desc, asc, given 중 하나다(" + sort + "). desc 로 본다", c.fig); sort = "desc"; }
    if (sort === "desc") items.sort(function (p, q) { return q.v - p.v || p.i - q.i; });
    else if (sort === "asc") items.sort(function (p, q) { return p.v - q.v || p.i - q.i; });
    checkFocusIds(c, items.map(function (r) { return r.id; }));
    c.dimEnd = true;
    var B = c.b0;
    var DB = beatAttr(c, "data-beat-detail", 1);
    var dec = K.decOf(items.map(function (r) { return r.it.v; }));
    var ref = d.ref && typeof d.ref === "object" && isFinite(parseFloat(d.ref.v)) ? d.ref : null;
    var scaleVals = items.map(function (r) { return r.v; }).concat(ref ? [Math.max(0, K.num(ref.v, 0))] : []);
    var S = K.barScale(c, scaleVals, { max: scaleMax(c, "hbar", scaleVals) });
    var anyFormula = false;
    items.forEach(function (r) {
      r.lines = wrapName(r.it.label !== undefined ? r.it.label : r.id, NAME_MAX);
      if (r.lines.length > 2) console.warn("[vis] hbar 이름 '" + r.it.label + "' 이 " + r.lines.length + "줄이다. " + NAME_MAX + "자 두 줄 안으로 줄인다", c.fig);
      r.formula = r.it.formula ? String(r.it.formula) : "";
      if (r.formula) anyFormula = true;
      r.claim = claimOf(c, r.it.claim, "hbar " + r.id);
      r.txt = K.fmt(r.v, dec) + unit;
    });
    // 이름·식 열: 가장 긴 글(이름 30px, 식 28px) 폭을 어림해 막대 영역에서 뺀다
    var colW = Math.ceil(K.maxOf(items.map(function (r) {
      return Math.max(K.maxOf(r.lines.map(function (t) { return K.textW(t, 30); })), r.formula ? K.textW(r.formula, 28) : 0);
    }))) + 36;
    var valW = Math.ceil(K.maxOf(items.map(function (r) { return K.textW(r.txt, 34) + (r.claim ? 32 : 0); }))) + 24;
    var top = ref ? 56 : 0;
    var foot = d.total ? 64 : 0;
    var L = Math.max(80, c.W - colW - valW);
    var x0 = colW;
    var LINE = 38, FLINE = 36;
    var need = K.maxOf(items.map(function (r) { return Math.max(HBAR_H, r.lines.length * LINE + (r.formula ? FLINE : 0)); })) + 16;
    var pitch = (c.H - top - foot) / items.length;
    if (pitch < need) console.warn("[vis] hbar 높이 " + c.H + " 에 항목 " + items.length + "개가 안 들어간다(한 줄 " + Math.round(pitch) + "px, 필요 " + Math.round(need) + "px). data-h 를 늘리거나 항목을 줄인다", c.fig);
    var gBars = K.mk("g", { "class": "v-bars" }, svg);
    var gText = K.mk("g", { "class": "v-texts" }, svg);
    var t0 = DB === B ? 0.9 : 0;
    var sum = 0;
    items.forEach(function (r, i) {
      var cy = top + pitch * (i + 0.5);
      var w = barLen(S, r.v, L);
      var a = i * 0.12;
      var tone = r.it.tone ? K.toneOf(r.it.tone, 0) : "accent";
      var grow = K.mk("g", { "class": "vis-growx", style: "--ox:" + x0 + "px" }, gBars);
      K.fx(grow, "vis-growx", B, a, a + 0.75);
      var host = K.wrapDim(c, grow, r.id, "mark");
      K.mk("rect", { "class": "v-bar t-" + tone + (r.claim && r.claim !== "fact" ? " is-claim" : ""), x: x0, y: K.r1(cy - HBAR_H / 2), width: K.r2(w), height: HBAR_H, "data-v": r.v, "data-vis-id": r.id }, host);
      var th = K.wrapDim(c, gText, r.id, "text");
      var blockH = r.lines.length * LINE + (r.formula ? FLINE : 0);
      var by = cy - blockH / 2;
      r.lines.forEach(function (t, j) {
        var nt = K.label(th, 0, by + 28 + j * LINE, t, "v-cat", "start");
        K.fx(nt, "fade", B, a, a + K.REVEAL);
      });
      if (r.formula) {
        var ft = K.label(th, 0, by + r.lines.length * LINE + 28, r.formula, "v-formula", "start");
        ft.setAttribute("data-vis-formula", r.id);
        K.fx(ft, "fade", DB, t0 + a, t0 + a + K.REVEAL);
      }
      var tx = x0 + w + 18;
      if (r.claim) {
        var cm = claimMark(th, tx, cy, r.claim);
        K.fx(cm, "fade", B, a + 0.3, a + 0.3 + K.REVEAL);
        claimSource(c, r.claim, (r.it.label || r.id) + " " + r.txt);
        tx += 32;
      }
      var vt = K.label(th, tx, cy + 12, r.txt, "v-val", "start");
      vt.setAttribute("data-vis-val", r.id);
      K.fx(vt, "fade count", B, a + 0.1, a + 0.85);
      K.anchorRef(c, "값@" + r.id, x0 + w, cy);
      c.desc.push((r.it.label || r.id) + " " + r.txt + (r.formula ? " (" + r.formula + ")" : ""));
      sum += r.v;
    });
    var yTop = top + pitch * 0.5 - HBAR_H / 2 - 12, yBot = top + pitch * (items.length - 0.5) + HBAR_H / 2 + 12;
    var base = K.mk("path", { "class": "v-baseline", d: "M" + x0 + "," + K.r1(yTop) + "V" + K.r1(yBot) }, svg);
    K.fx(base, "fade", B, 0, K.REVEAL);
    if (ref) {
      var rv = Math.max(0, K.num(ref.v, 0));
      var rx = x0 + S.len(rv, L);
      var gr = K.mk("g", { "class": "v-ref" }, svg);
      K.mk("path", { "class": "v-ref-line", d: "M" + K.r1(rx) + "," + K.r1(top - 8) + "V" + K.r1(yBot) }, gr);
      var rlab = (ref.label ? ref.label + " " : "") + K.fmt(rv, K.decOf([ref.v])) + unit;
      var rw = K.textW(rlab, 28);
      var rtx = Math.min(Math.max(rx, x0 + rw / 2), c.W - rw / 2);
      K.label(gr, rtx, top - 20, rlab, "v-small v-ref-text", "middle");
      K.fx(gr, "fade", B, 0.6, 0.6 + K.REVEAL);
      c.desc.push("기준 " + rlab);
    }
    if (d.total) {
      var totTxt = "합계 " + K.fmt(sum, dec) + unit;
      var tt = K.label(svg, x0, c.H - 16, totTxt, "v-val v-total", "start");
      tt.setAttribute("data-vis-total", String(sum));
      K.fx(tt, "fade", DB, t0 + 0.2, t0 + 0.2 + K.REVEAL);
      c.desc.push(totTxt);
      c.fig.__visCalc = { total: sum, totalText: totTxt };
    }
    if (anyFormula) c.fig.setAttribute("data-vis-formula-col", String(colW));
    K.note(c);
    claimsDone(c);
  });

  // ── dumbbell ─────────────────────────────────────────────────────────
  window.DeckVis.define("dumbbell", function (c, svg) {
    var d = c.data;
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    var rows = (d.rows || []).map(function (r, i) { return { r: r, id: String(r.id !== undefined ? r.id : (r.label !== undefined ? r.label : i)), a: K.num(r.a, NaN), b: K.num(r.b, NaN) }; });
    if (!rows.length) throw new Error("dumbbell 에 rows 가 필요하다");
    var badv = rows.filter(function (q) { return !isFinite(q.a) || !isFinite(q.b); });
    if (badv.length) { console.error("[vis] dumbbell: a·b 가 수가 아닌 행이 있다(" + badv.map(function (q) { return q.id; }).join(", ") + "). 그리지 않는다", c.fig); return; }
    if (rows.length > MAX_ITEMS) console.warn("[vis] dumbbell 행이 " + rows.length + "개다. " + MAX_ITEMS + "개 이하로 줄이거나 장을 나눈다", c.fig);
    checkFocusIds(c, rows.map(function (q) { return q.id; }));
    c.dimEnd = true;
    var all = [];
    rows.forEach(function (q) { all.push(q.a, q.b); });
    var dmin = K.minOf(all), dmax = K.maxOf(all);
    var ax = d.axis && typeof d.axis === "object" ? d.axis : {};
    var lo = K.num(ax.min, NaN), hi = K.num(ax.max, NaN);
    if (!isFinite(lo) || !isFinite(hi)) {
      var span0 = (dmax - dmin) || Math.abs(dmax) || 1;
      if (!isFinite(lo)) lo = dmin - span0 * 0.1;
      if (!isFinite(hi)) hi = dmax + span0 * 0.1;
      var t0s = K.axisTicks(lo, hi, ax.step).step;
      lo = Math.floor(lo / t0s) * t0s;
      hi = Math.ceil(hi / t0s) * t0s;
    }
    if (dmin < lo || dmax > hi) {
      var st = K.axisTicks(Math.min(lo, dmin), Math.max(hi, dmax), ax.step).step;
      var nlo = dmin < lo ? Math.floor(dmin / st) * st : lo;
      var nhi = dmax > hi ? Math.ceil(dmax / st) * st : hi;
      console.warn("[vis] dumbbell: 값이 축(" + lo + "~" + hi + ") 밖에 있다(" + dmin + "~" + dmax + "). 축을 " + nlo + "~" + nhi + " 로 늘린다", c.fig);
      lo = nlo; hi = nhi;
    }
    var B = c.b0;
    var BA = beatAttr(c, "data-beat-a", 1);
    var BB = beatAttr(c, "data-beat-b", 2);
    if (BB < BA) BB = BA;
    var tA = BA === B ? 0.5 : 0;
    var tB = BB === BA ? tA + 0.7 : 0;
    var dec = K.decOf(all);
    var du = diffUnit(unit);
    rows.forEach(function (q) { q.diffTxt = signed(q.b - q.a, dec, du); q.aTxt = K.fmt(q.a, dec) + unit; q.bTxt = K.fmt(q.b, dec) + unit; });
    var colW = Math.ceil(K.maxOf(rows.map(function (q) { return tw(q.r.label !== undefined ? q.r.label : q.id, 30); }))) + 40;
    var diffW = Math.ceil(K.maxOf(rows.map(function (q) { return tw(q.diffTxt, 34); })));
    var unitW = unit ? tw(unit, 28) + 40 : 30;
    var right = Math.max(unitW, 0) + 32 + diffW;
    var len = Math.max(120, c.W - colW - right);
    var x0 = colW;
    var LEG = 60;           // 범례 줄
    var y0 = c.H - 64;      // x 축 선(눈금 글은 그 아래)
    var A = K.axis(c, svg, { dir: "x", min: lo, max: hi, step: ax.step, unit: unit, at: { x0: x0, y0: y0, len: len }, b: B });
    var pos = A ? A.pos : function (v) { return (v - lo) / (hi - lo) * len; };
    var pitch = (y0 - 24 - LEG) / rows.length;
    var R = 13;
    // 범례: 속 빈 원 = aLabel, 채운 원 = bLabel
    var aName = d.aLabel !== undefined ? String(d.aLabel) : "앞", bName = d.bLabel !== undefined ? String(d.bLabel) : "뒤";
    var key = K.mk("g", { "class": "v-key v-dumb-key" }, svg);
    var ka = K.placed(key, x0, 0);
    K.mk("circle", { "class": "v-hollow", cx: R + 2, cy: 26, r: R }, ka);
    K.label(ka, 2 * R + 18, 36, aName, "v-small v-key-text", "start");
    K.fx(ka, "fade", BA, tA, tA + K.REVEAL);
    var kb = K.placed(key, x0 + 2 * R + 18 + tw(aName, 28) + 48, 0);
    K.mk("circle", { "class": "v-dot t-accent", cx: R + 2, cy: 26, r: R }, kb);
    K.label(kb, 2 * R + 18, 36, bName, "v-small v-key-text", "start");
    K.fx(kb, "fade", BB, tB, tB + K.REVEAL);
    var gLines = K.mk("g", { "class": "v-lines" }, svg);
    var gDots = K.mk("g", { "class": "v-dots" }, svg);
    var gText = K.mk("g", { "class": "v-texts" }, svg);
    var diffX = x0 + len + unitW + 32;
    rows.forEach(function (q, i) {
      var cy = LEG + pitch * (i + 0.5) + 14;
      var xa = x0 + pos(q.a), xb = x0 + pos(q.b);
      var s = i * 0.1;
      var th = K.wrapDim(c, gText, q.id, "text");
      var nm = K.label(th, 0, cy + 11, q.r.label !== undefined ? q.r.label : q.id, "v-cat", "start");
      K.fx(nm, "fade", B, s, s + K.REVEAL);
      var lh = K.wrapDim(c, gLines, q.id, "line");
      var ln = K.mk("path", { "class": "v-dumb-line", d: "M" + K.r1(xa) + "," + K.r1(cy) + "H" + K.r1(xb) }, lh);
      K.fx(ln, "draw", BB, tB + s, tB + s + 0.6, { ease: "io3" });
      var dh = K.wrapDim(c, gDots, q.id, "mark");
      var da = K.mk("circle", { "class": "v-hollow", cx: K.r1(xa), cy: K.r1(cy), r: R, "data-v": q.a }, dh);
      K.fx(da, "fade", BA, tA + s, tA + s + K.REVEAL);
      var db = K.mk("circle", { "class": "v-dot t-accent", cx: K.r1(xb), cy: K.r1(cy), r: R, "data-v": q.b }, dh);
      K.fx(db, "fade", BB, tB + s + 0.45, tB + s + 0.45 + K.REVEAL);
      // 값 글: 두 점 위. 왼쪽 점의 글은 오른쪽 끝을, 오른쪽 점의 글은 왼쪽 끝을 점에 맞춰 서로 비켜 선다
      var left = xa <= xb ? "a" : "b";
      var lx = Math.min(xa, xb), rx = Math.max(xa, xb);
      var lTxt = left === "a" ? q.aTxt : q.bTxt, rTxt = left === "a" ? q.bTxt : q.aTxt;
      var same = Math.abs(xa - xb) < 1;
      var vl = K.label(th, same ? lx : Math.max(lx + R, x0 + tw(lTxt, 28)), cy - R - 12, same ? q.bTxt : lTxt, "v-small v-dumb-val", same ? "middle" : "end");
      var vr = same ? null : K.label(th, rx - R, cy - R - 12, rTxt, "v-small v-dumb-val", "start");
      var aT = left === "a" ? vl : vr, bT = left === "a" ? vr : vl;
      if (same) { vl.setAttribute("data-vis-val", "b"); K.fx(vl, "fade", BB, tB + s + 0.45, tB + s + 0.45 + K.REVEAL); }
      else {
        aT.setAttribute("data-vis-val", "a");
        bT.setAttribute("data-vis-val", "b");
        K.fx(aT, "fade", BA, tA + s + 0.1, tA + s + 0.1 + K.REVEAL);
        K.fx(bT, "fade", BB, tB + s + 0.5, tB + s + 0.5 + K.REVEAL);
      }
      var dt = K.label(th, diffX, cy + 12, q.diffTxt, "v-val v-diff", "start");
      dt.setAttribute("data-vis-diff", q.id);
      K.fx(dt, "fade", BB, tB + s + 0.6, tB + s + 0.6 + K.REVEAL);
      K.anchorRef(c, aName + "@" + q.id, xa, cy);
      K.anchorRef(c, bName + "@" + q.id, xb, cy);
      c.desc.push((q.r.label !== undefined ? q.r.label : q.id) + " " + aName + " " + q.aTxt + ", " + bName + " " + q.bTxt + ", 차이 " + q.diffTxt);
    });
    K.note(c);
  });

  // ── slope ────────────────────────────────────────────────────────────
  window.DeckVis.define("slope", function (c, svg) {
    var d = c.data;
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    var rows = (d.rows || []).map(function (r, i) { return { r: r, id: String(r.id !== undefined ? r.id : (r.label !== undefined ? r.label : i)), a: K.num(r.a, NaN), b: K.num(r.b, NaN) }; });
    if (!rows.length) throw new Error("slope 에 rows 가 필요하다");
    var badv = rows.filter(function (q) { return !isFinite(q.a) || !isFinite(q.b); });
    if (badv.length) { console.error("[vis] slope: a·b 가 수가 아닌 행이 있다(" + badv.map(function (q) { return q.id; }).join(", ") + "). 그리지 않는다", c.fig); return; }
    ["leftAxis", "rightAxis", "leftMax", "rightMax", "leftMin", "rightMin", "scales", "dual"].forEach(function (k) {
      if (d[k] !== undefined) console.warn("[vis] slope: '" + k + "' 는 무시한다. 두 열은 같은 눈금 하나로 그린다", c.fig);
    });
    if (rows.length > MAX_ITEMS) console.warn("[vis] slope 선이 " + rows.length + "개다. " + MAX_ITEMS + "개 이하로 줄인다", c.fig);
    var avail = c.H - SLOPE_HEAD - SLOPE_FOOT;
    if (rows.length * SLOPE_PUSH > avail) console.warn("[vis] slope: 행 " + rows.length + "개 x " + SLOPE_PUSH + "px 가 그림 높이 " + c.H + " - 위아래 여백 " + (SLOPE_HEAD + SLOPE_FOOT) + "(= " + avail + ")를 넘는다. 밀어낸 이름이 그림 밖으로 나간다. 행을 줄이거나 data-h 를 늘린다", c.fig);
    checkFocusIds(c, rows.map(function (q) { return q.id; }));
    c.dimEnd = true;
    var hot = focused(c, rows.map(function (q) { return q.id; }));
    var B = c.b0;
    var BR = beatAttr(c, "data-beat-right", 1);
    var BL = beatAttr(c, "data-beat-lines", 2);
    if (BL < BR) BL = BR;
    var tR = BR === B ? 0.5 : 0;
    var tL = BL === BR ? tR + 0.6 : 0;
    var all = [];
    rows.forEach(function (q) { all.push(q.a, q.b); });
    var dec = K.decOf(all);
    var du = diffUnit(unit);
    var lo = K.minOf(all), hi = K.maxOf(all);
    if (hi === lo) { hi += 1; lo -= 1; }
    rows.forEach(function (q) {
      q.name = q.r.label !== undefined ? String(q.r.label) : q.id;
      q.aTxt = K.fmt(q.a, dec) + unit;
      q.bTxt = K.fmt(q.b, dec) + unit;
      q.diffTxt = signed(q.b - q.a, dec, du);
      q.hot = !!hot[q.id];
    });
    var hotRows = rows.filter(function (q) { return q.hot; });
    var anyHot = hotRows.length > 0;
    var nameW = Math.ceil(K.maxOf(rows.map(function (q) { return tw(q.name, 30); })));
    var aW = Math.ceil(K.maxOf(rows.map(function (q) { return tw(q.aTxt, 34); })));
    var bW = Math.ceil(K.maxOf(rows.map(function (q) { return tw(q.bTxt, 34); })));
    var dW = anyHot ? Math.ceil(K.maxOf(hotRows.map(function (q) { return tw(q.diffTxt, 34); }))) + 32 : 0;
    var xAv = nameW + 24 + aW;       // 왼쪽 값 글 오른쪽 끝
    var xL = xAv + 26;               // 왼쪽 점
    var xR = c.W - (26 + bW + dW);   // 오른쪽 점
    if (!isFinite(xL) || !isFinite(xR)) { console.error("[vis] slope: 열 자리를 못 정했다(xL " + xL + ", xR " + xR + "). 그리지 않는다", c.fig); return; }
    if (xR - xL < 200) console.warn("[vis] slope: 선 자리가 " + Math.round(xR - xL) + "px 뿐이다. data-w 를 늘린다", c.fig);
    var top = SLOPE_HEAD + 20, bot = c.H - SLOPE_FOOT - 20;
    var Y = function (v) { return top + (hi - v) / (hi - lo) * (bot - top); };
    // 라벨 밀기: 겹치는 라벨을 무리로 묶어 무리의 점 높이 평균에 가운데를 맞추고 SLOPE_PUSH 간격으로 편다.
    // 한쪽으로만 밀면 촘촘한 값의 라벨이 이웃 점 옆에 서서 짝이 바뀌어 읽혔다(verify 03_slope6). 무리는 위(열 이름 아래)와
    // 아래(눈금 고지 위) 안에 둔다. 그 안에 안 들어가면 넘친 채 그리고 알린다
    var labTop = SLOPE_HEAD - 4, labBot = c.H - 72;
    var spill = false;
    function push(list) {
      list.sort(function (p, q) { return p.y - q.y; });
      var groups = list.map(function (e) { return { m: [e], c: e.y }; });
      var start = function (g) { return Math.min(Math.max(g.c - (g.m.length - 1) * SLOPE_PUSH / 2, labTop), labBot - (g.m.length - 1) * SLOPE_PUSH); };
      for (var guard = 0; guard < 64; guard++) {
        var merged = false;
        for (var i = 0; i + 1 < groups.length; i++) {
          var a = groups[i], b = groups[i + 1];
          if (start(a) + (a.m.length - 1) * SLOPE_PUSH + SLOPE_PUSH > start(b) + 0.01) {
            var m = a.m.concat(b.m);
            groups.splice(i, 2, { m: m, c: m.reduce(function (s, e) { return s + e.y; }, 0) / m.length });
            merged = true;
            break;
          }
        }
        if (!merged) break;
      }
      groups.forEach(function (g) {
        var s0 = start(g);
        if (s0 < labTop - 0.5) spill = true;
        g.m.forEach(function (e, j) { e.ly = s0 + j * SLOPE_PUSH; });
      });
    }
    var L = rows.map(function (q) { return { q: q, y: Y(q.a) }; });
    var Rr = rows.map(function (q) { return { q: q, y: Y(q.b) }; });
    push(L); push(Rr);
    if (spill && !(rows.length * SLOPE_PUSH > avail)) console.warn("[vis] slope: 촘촘한 값의 이름이 그림 높이 " + c.H + " 안에 다 안 들어가 위로 넘친다. 행을 줄이거나 data-h 를 늘린다", c.fig);
    L.forEach(function (e) { e.q.lyA = e.ly; });
    Rr.forEach(function (e) { e.q.lyB = e.ly; });
    // 열 이름
    var hd = K.mk("g", { "class": "v-slope-head" }, svg);
    var hl = K.label(hd, xL, 36, d.left !== undefined ? d.left : "", "v-strong", "middle");
    K.fx(hl, "fade", B, 0, K.REVEAL);
    var hr = K.label(hd, xR, 36, d.right !== undefined ? d.right : "", "v-strong", "middle");
    K.fx(hr, "fade", BR, tR, tR + K.REVEAL);
    var gLines = K.mk("g", { "class": "v-lines" }, svg);
    var gDots = K.mk("g", { "class": "v-dots" }, svg);
    var gText = K.mk("g", { "class": "v-texts" }, svg);
    // 강조 행을 마지막에 그려 다른 선 위에 놓는다
    var order = rows.slice().sort(function (p, q) { return (p.hot ? 1 : 0) - (q.hot ? 1 : 0); });
    order.forEach(function (q, i) {
      var tone = anyHot ? (q.hot ? "accent" : "muted") : "fg2";
      var ya = Y(q.a), yb = Y(q.b);
      var s = i * 0.08;
      var ln = K.mk("path", { "class": "v-slope-line t-" + tone + (q.hot ? " is-hot" : ""), d: "M" + K.r1(xL) + "," + K.r1(ya) + "L" + K.r1(xR) + "," + K.r1(yb), "data-vis-id": q.id }, gLines);
      K.fx(ln, "draw", BL, tL + s, tL + s + 0.9, { ease: "io3" });
      var dA = K.mk("circle", { "class": "v-dot t-" + tone, cx: K.r1(xL), cy: K.r1(ya), r: 8 }, gDots);
      K.fx(dA, "fade", B, s, s + K.REVEAL);
      var dB = K.mk("circle", { "class": "v-dot t-" + tone, cx: K.r1(xR), cy: K.r1(yb), r: 8 }, gDots);
      K.fx(dB, "fade", BR, tR + s, tR + s + K.REVEAL);
      var th = K.wrapDim(c, gText, q.id, "text");
      var nm = K.label(th, 0, q.lyA + 11, q.name, "v-cat", "start");
      K.fx(nm, "fade", B, s, s + K.REVEAL);
      var va = K.label(th, xAv, q.lyA + 12, q.aTxt, "v-val", "end");
      va.setAttribute("data-vis-val", "a");
      K.fx(va, "fade", B, s, s + K.REVEAL);
      var vb = K.label(th, xR + 26, q.lyB + 12, q.bTxt, "v-val", "start");
      vb.setAttribute("data-vis-val", "b");
      K.fx(vb, "fade", BR, tR + s, tR + s + K.REVEAL);
      if (q.hot) {
        var fb = Math.max(BL, firstFocusBeat(c, q.id));
        var ft = fb === BL ? tL + s + 0.8 : 0;
        var dt = K.label(th, xR + 26 + tw(q.bTxt, 34) + 32, q.lyB + 12, q.diffTxt, "v-val v-diff", "start");
        dt.setAttribute("data-vis-diff", q.id);
        K.fx(dt, "fade", fb, ft, ft + K.REVEAL);
      }
      K.anchorRef(c, String(d.left) + "@" + q.id, xL, ya);
      K.anchorRef(c, String(d.right) + "@" + q.id, xR, yb);
      c.desc.push(q.name + " " + d.left + " " + q.aTxt + ", " + d.right + " " + q.bTxt + (q.hot ? ", 차이 " + q.diffTxt : ""));
    });
    var sc = K.label(svg, 0, c.H - 14, "두 열 같은 눈금(위가 큼)", "v-small v-slope-scale", "start");
    K.fx(sc, "fade", B, 0, K.REVEAL);
    c.desc.push("두 열 같은 눈금, 위가 큼");
    K.note(c);
  });
})();
