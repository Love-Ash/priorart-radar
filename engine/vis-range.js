/*
  범위·전망·민감도 원형 (vis-range v1, 2026-11-30 PK2-RANGE). classic script, 의존성 없음, ES2018. vis-range.css 와 짝이다.
  vis.js 뒤에 부른다(같은 body 끝 묶음). DeckVis.kit 의 값 축·효과·고르기 도구만 쓴다.

  원형 셋
  - range   값 눈금 위의 범위 막대(lo~hi) 또는 값±오차 띠(mid±err). 추정 행은 빗금. point 는 세로선과 이름.
            gap 은 두 행의 차이와 합친 오차, 배수를 엔진이 계산해 글로 적는다(결정 B8).
  - fan     실적 실선이 경계(forecast.from)에서 멈추고, 다음 비트에 전망 점선과 띠(또는 시나리오 점선)가 왼쪽에서 오른쪽으로 열린다.
            띠는 띠마다 source 가 있거나 figure 에 data-claim 이 있어야 그린다(결정 A6). 없으면 띠 없이 그림 아래 '띠 근거 없음'.
  - tornado 기준값 세로선 양쪽으로 가정마다 낮게·높게 둔 결과 값까지 막대. 막대 끝에 '±2%p → 51%'. 기본은 폭 큰 순.

  덱 계약(작가가 적는 것)
  - <figure class="vis" data-vis="range" data-w="1500" data-h="520"><script type="application/json">{
      "unit": "도", "axis": {"min": 20, "max": 60, "step": 10},
      "rows": [{"id": "a", "label": "가", "mid": 52, "err": 3}, {"id": "b", "label": "나", "lo": 2.1, "hi": 4.0, "claim": "estimate"}],
      "point": {"v": 4.9, "label": "이 발표가 쓰는 값"}, "gap": {"from": "a", "to": "b"}, "errors": "independent"|"sum"}</script></figure>
      비트: data-b(기본 0) 축과 행 이름, 다음 비트 막대(data-b-rows), 그다음 비트 point·gap(data-b-mark). 비트가 모자라면 같은 비트 안에서 차례로.
  - <figure class="vis" data-vis="fan" data-w="1500" data-h="600" [data-claim="estimate"] [data-stop-at-boundary="off"]>{
      "x": ["2024", ...], "unit": "억 원", "axis": {"min": 0},
      "actual": [12, 18, 26, null, null],
      "forecast": {"from": "2026", "mid": [null, null, 26, 34, 44], "bands": [{"label": "80% 구간", "lo": [...], "hi": [...], "source": "..."}]},
      "scenarios": [{"name": "기본", "values": [...], "assume": "..."}]}
      비트: data-b 실적, 다음 비트 전망(data-b-forecast), 그다음 비트 끝 범위 글·나머지 시나리오(data-b-ends).
      data-stop-at-boundary="off" 면 전망이 실적과 같은 비트에 이어서 열린다.
  - <figure class="vis" data-vis="tornado" data-w="1500" data-h="460">{
      "base": {"label": "A등급 비율", "v": 38, "unit": "%"}, "sort": "span"|"given",
      "rows": [{"id": "err", "label": "진단 오차", "lo": {"set": "±7%p", "v": 38}, "hi": {"set": "±2%p", "v": 51}}]}
      비트: data-b 기준선, 다음 비트 막대(data-b-rows), 그다음 비트 가장 폭이 큰 가정만 남기기(data-b-mark, data-emphasis="off" 로 끔,
      data-focus 를 적으면 그것이 이긴다).
  - 세 원형 모두 data-focus="비트:id,id" 를 받는다(range·tornado 는 행 id, fan 은 시나리오 이름). note 는 그림 아래 한 줄.

  정직 규칙
  - 합친 오차는 sqrt(e1^2 + e2^2)(서로 독립인 오차), 한쪽만 있으면 그 값, errors:"sum" 이면 e1 + e2 와 고지 한 줄.
    배수는 화면에 쓴 합친 오차(반올림한 값)로 나눈다. 차이가 합친 오차 이하면 '차이가 오차 안' 이라고 쓴다.
    합친 오차가 0 이거나 화면 자리(소수 셋째 자리까지)에서 0 이 되면 배수를 쓰지 않는다: '차이 18도, 오차가 주어지지 않음' 과
    둘째 줄에 까닭('두 값의 오차를 0 으로 적어 …', '합친 오차가 소수 3자리에서 0 이 되어 …'), data-gap-zero="true", console.warn.
    행 값 글은 적힌 오차를 그대로 보인다(52±0.0001도, 52.00±0.00 이 아니다).
  - 범위 막대는 값의 길이가 아니라 자리를 읽는 그림이라 축이 0 에서 시작하지 않아도 된다. 대신 축을 늘 그린다(kit.axis).
  - 토네이도 막대는 기준값에서 시작한다(바뀐 폭이 길이다). 기준값은 세로선과 글로 늘 보인다.
  - 전망은 점선, 띠는 옅은 면, 실적은 실선. 인쇄에서도 점선·실선 차이가 남는다.
  - 폭(range·tornado): 값 글은 그림 밖으로 밀리지 않는다. 막대 자리가 240px(LEN_MIN) 보다 좁으면 긴 행 이름을 두 줄로,
    토네이도는 긴 끝 글도 '설정' / '→ 값' 두 줄로 접는다(행 높이 80px 이상일 때). 그래도 좁으면 console.warn 과
    data-w 권장값을 내고 남은 폭에 그린다. 120px(LEN_HARD) 보다 좁으면 그리지 않고 그림 안에 까닭을 쓴다(console.error,
    figure data-vis-refused="width"). 놓은 글의 어림 상자가 그림 폭 밖이면 console.warn(figure data-vis-overflow 에 수).

  내보내기·정지·움직임 줄이기·인쇄: 효과는 모두 data-fx/data-b/data-at 이라 scene.js 가 그 단계 끝 상태를 바로 그린다.
  전망 열기(vis-wipex)는 다 열리면(.is-full) 자르기를 풀고, 인쇄는 자르기 없이 끝 상태다(vis-range.css).

  공개 API: window.DeckVisRange = { version, gap(m1, e1, m2, e2, mode, unit, dec) → 계산 결과 }(시험과 통합 검사가 같은 식을 쓴다)
*/
(function () {
  "use strict";

  var NAMES = ["range", "fan", "tornado"];
  if (!window.DeckVis || !window.DeckVis.kit) {
    NAMES.forEach(function (n) { (window.DeckVisMisordered = window.DeckVisMisordered || []).push(n); });
    console.error("[vis] 원형 " + NAMES.join(", ") + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
    return;
  }

  var K = window.DeckVis.kit;
  var mk = K.mk, fx = K.fx, label = K.label, num = K.num, r1 = K.r1, r2 = K.r2, REVEAL = K.REVEAL;

  // ── 설계 값(1920x1080 내보내기로 확인한 값. built.json defaults_verified 에 화면 경로) ──
  var ROWS_MAX = 8;          // range·tornado 행 수 상한. 넘으면 경고만 하고 그린다
  var BANDS_MAX = 4;         // fan 띠 수 상한
  var SCEN_MAX = 3;          // fan 시나리오 수 상한(명세 기본 넷: 넷째부터 계열 색이 되풀이되고 끝 라벨이 점에서 멀어져 셋으로 줄였다)
  var ROW_H_MAX = 104;       // 행 높이 상한(행이 적을 때 막대가 너무 떨어지지 않게)
  var BAR_H = 40;            // 범위 막대 두께(행 높이의 0.56 을 넘지 않는다)
  var BAND_H = 26;           // 값±오차 띠 두께
  var DOT_R = 12;            // 가운데 값 점
  var AXIS_ROOM = 60;        // 그림 바닥에서 x 값 축 선까지(눈금 글 28px + 단위)
  var LEGEND_GAP = 40;       // 범례 칸 사이
  var END_LINE = 40;         // 끝 라벨 줄 사이(34px 값 줄 + 28px 보조 줄)
  var END_GAP = 18;          // 끝 라벨 묶음 사이
  var ROW_H_MIN = 52;        // 행 높이 하한(34px 값 글 두 줄이 겹치지 않는 높이). 모자라면 경고
  var GAP_H = 104;           // 차이 꺾쇠와 글 한 줄이 차지하는 높이(방법 줄이 있으면 + 40)
  var ZERO_ERR_DEC = 3;      // 합친 오차가 0 으로 보이면 볼 마지막 소수 자리. 여기서도 0 이면 배수를 쓰지 않는다
  var ERR_DEC_MAX = 6;       // 행 값 글이 아주 작은 오차에 늘릴 수 있는 소수 자리. 여기서도 0 이면 '오차 0.000001 미만'
  var LEN_MIN = 240;         // range·tornado 값 축(막대 자리) 바라는 길이. 모자라면 긴 이름·글을 두 줄로 접고, 그래도 모자라면 경고하고 남은 폭에 그린다
  var LEN_HARD = 120;        // 접어도 막대 자리가 이보다 좁으면 그리지 않는다(그림 안에 까닭, 콘솔 오류). 값 글을 그림 밖으로 밀지 않는다
  var ROW_H_FOLD = 80;       // 이름·끝 글을 두 줄(30px 글, 줄 간격 36)로 접을 수 있는 행 높이
  var LINE_H = 36;           // 두 줄 글 줄 간격(30px 글)

  var EST_WORDS = { estimate: 1, est: 1, hypo: 1, hypothesis: 1, inferred: 1, "추정": 1 };
  var ASSUME_WORDS = { assume: 1, assumption: 1, assumed: 1, spec: 1, speculation: 1, "가정": 1 };
  var FACT_WORDS = { fact: 1, measured: 1, known: 1, established: 1, confirmed: 1, "측정": 1, "사실": 1, "확인": 1, "확인된 사실": 1 };

  // ── 작은 도구 ────────────────────────────────────────────────────────

  function val(v) {
    if (v === null || v === undefined || v === "") return NaN;
    return num(v, NaN);
  }

  function ok(v) { return typeof v === "number" && isFinite(v); }

  // 소수 자리를 dec 까지만(끝의 0 은 뺀다): 4.2, 6, 4.3
  function fmtUp(v, dec) {
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: 0, maximumFractionDigits: Math.max(0, dec || 0) });
  }

  // 값 하나를 제 소수 자리로(37.5 는 37.5, 38 은 38). 토네이도는 값마다 자리가 달라 묶음 자리를 쓰지 않는다
  function fmtOwn(v) { return K.fmt(v, K.decOf([v])); }

  function roundTo(v, dec) {
    var p = Math.pow(10, dec);
    return Math.round(v * p) / p;
  }

  function maxW(list, size) {
    return list.reduce(function (m, s) { return Math.max(m, K.textW(s, size)); }, 0);
  }

  // 비트: 속성이 있으면 그것(넘치면 kit 이 알린다), 없으면 앞 비트 + k 를 조용히 그 장의 마지막 비트 안으로
  function beatOf(c, attr, after, k) {
    var b = c.attrB(attr);
    if (b >= 0) return b;
    return Math.min(c.n - 1, after + k);
  }

  function claimKind(v) {
    var s = String(v === null || v === undefined ? "" : v).trim().toLowerCase();
    if (!s) return "fact";
    if (FACT_WORDS[s]) return "fact";
    if (EST_WORDS[s]) return "estimate";
    if (ASSUME_WORDS[s]) return "assume";
    return "?";
  }

  // 빗금 무늬(색은 무늬 요소의 tone 에서 받는다). 그림마다 tone 하나에 하나
  function hatchOf(c, svg, tone) {
    c._hatch = c._hatch || {};
    if (c._hatch[tone]) return c._hatch[tone];
    var defs = svg.querySelector(":scope > defs") || mk("defs", {}, null);
    if (!defs.parentNode) svg.insertBefore(defs, svg.firstChild);
    var id = c.id + "-hatch-" + tone;
    var p = mk("pattern", { id: id, "class": "v-hatch t-" + tone, patternUnits: "userSpaceOnUse", width: 12, height: 12, patternTransform: "rotate(45)" }, defs);
    mk("rect", { "class": "v-hatch-bg", x: 0, y: 0, width: 12, height: 12 }, p);
    mk("path", { "class": "v-hatch-line", d: "M3,0V12" }, p);
    c._hatch[tone] = "url(#" + id + ")";
    return c._hatch[tone];
  }

  // 범례 한 칸: 표식 그림 함수 + 글. 칸을 왼쪽에서 오른쪽으로 놓고 maxX 를 넘으면 다음 줄로
  function legend(c, svg, items, x0, y0, maxX, align) {
    var g = mk("g", { "class": "v-range-key" }, svg);
    var widths = items.map(function (it) { return (it.sw ? it.sw + 14 : 0) + K.textW(it.text, 28); });
    var total = widths.reduce(function (s, w) { return s + w; }, 0) + LEGEND_GAP * Math.max(0, items.length - 1);
    var x = align === "end" ? Math.max(x0, maxX - total) : x0;
    var y = y0;
    var lineStart = x;
    var placedBoxes = [];
    items.forEach(function (it, i) {
      if (x > lineStart && x + widths[i] > maxX) { x = lineStart; y += 44; }
      var row = K.placed(g, x, y);
      it.draw(row);
      label(row, it.sw ? it.sw + 14 : 0, 10, it.text, "v-small v-key-text", "start");
      fx(row, "fade", it.b, it.a || 0, (it.a || 0) + REVEAL);
      placedBoxes.push({ x: x, y: y - 24, w: widths[i], h: 40 });
      x += widths[i] + LEGEND_GAP;
    });
    return { g: g, boxes: placedBoxes, bottom: y + 16 };
  }

  // ── 폭 맞추기(검증 결함: 바닥값 240 이 글을 그림 밖으로 밀어 '→ 60%' 가 '→ 6' 으로 잘렸다) ──

  // 글을 빈칸에서 두 줄로: 긴 줄이 가장 짧아지는 자리. 빈칸이 없으면 한 줄 그대로
  function split2(s, size) {
    var words = String(s).split(" ");
    if (words.length < 2) return [String(s)];
    var best = null;
    for (var k = 1; k < words.length; k++) {
      var a = words.slice(0, k).join(" "), b = words.slice(k).join(" ");
      var w = Math.max(K.textW(a, size), K.textW(b, size));
      if (!best || w < best.w) best = { w: w, lines: [a, b] };
    }
    return best.lines;
  }

  // 글을 폭 maxw 안의 줄들로(빈칸에서, 앞에서부터 채움)
  function wrapTo(s, size, maxw) {
    var out = [], cur = "";
    String(s).split(" ").forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (cur && K.textW(t, size) > maxw) { out.push(cur); cur = w; } else cur = t;
    });
    if (cur) out.push(cur);
    return out;
  }

  // 한 열의 글을 접기: 두 줄 판의 가장 넓은 줄을 열 폭으로 삼고, 그보다 넓은 한 줄 글만 두 줄로 바꾼다(짧은 글은 한 줄 그대로)
  function foldCol(items, size) {
    if (!items.length) return;
    var target = items.reduce(function (m, it) { return Math.max(m, maxW(it.two, size)); }, 0);
    items.forEach(function (it) { if (K.textW(it.one, size) > target + 0.5 && it.two.length > 1) it.set(it.two); });
  }

  // 여러 줄 글: 한 줄이면 K.label 과 같다. 두 줄이면 tspan 둘(첫 줄 기준선 y - lh/2, 둘째 줄 + lh), 줄 수는 data-lines
  function labelLines(parent, x, y, lines, cls, anchor) {
    if (lines.length < 2) return label(parent, x, y, lines[0], cls, anchor);
    var t = mk("text", { x: r1(x), y: r1(y - LINE_H * (lines.length - 1) / 2), "class": cls || "", "text-anchor": anchor || "middle", "data-lines": lines.length }, parent);
    lines.forEach(function (s, k) { mk("tspan", { x: r1(x), dy: k ? LINE_H : 0 }, t, s); });
    return t;
  }

  // 글 어림 상자(가로만): anchor 에 맞춰 왼쪽 끝을 센다
  function hbox(x, lines, size, anchor, t) {
    var w = maxW(lines, size);
    return { x: anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x, w: w, t: t || lines.join(" ") };
  }

  // 놓은 글의 어림 상자가 그림 폭 밖으로 나가면 경고(글꼴 폭 어림 기준, 1px 여유). 배치가 맞으면 나오지 않는다
  function widthCheck(c, kind, boxes) {
    var out = boxes.filter(function (b) { return b.x < -1 || b.x + b.w > c.W + 1; });
    if (out.length) {
      console.warn("[vis] " + kind + ": 글이 그림 폭 " + c.W + "px 밖으로 나간다(" + out.map(function (b) {
        return "'" + b.t + "' " + Math.ceil(b.x < -1 ? -b.x : b.x + b.w - c.W) + "px";
      }).join(", ") + "). data-w 를 늘리거나 글을 줄인다", c.fig);
    }
    c.fig.setAttribute("data-vis-overflow", out.length ? String(out.length) : "0");
    return out;
  }

  // 막대 자리 판정: 바라는 길이보다 좁으면 경고, 그리지 않을 만큼 좁으면 그림 안에 까닭을 쓰고 콘솔 오류(돌려주는 값 false 면 그리지 않는다)
  function lenGate(c, svg, kind, len, folded) {
    var needW = Math.ceil(c.W + LEN_MIN - len);
    c.fig.setAttribute("data-vis-len", String(Math.round(len)));
    if (len < LEN_HARD) {
      console.error("[vis] " + kind + ": 그림 폭 " + c.W + "px 에 행 이름과 끝 글을 넣으면 막대 자리가 " + Math.round(len) + "px 다(" + LEN_HARD + "px 아래). 값 글이 그림 밖으로 밀려 잘리므로 그리지 않는다. data-w 를 " + needW + " 이상으로 두거나 이름·글을 줄인다", c.fig);
      c.fig.setAttribute("data-vis-refused", "width");
      var msg = "그림 폭이 모자라 그리지 않았다(data-w " + needW + " 이상 필요)";
      var g = mk("g", { "class": "v-range-refuse" }, svg);
      wrapTo(msg, 34, Math.max(120, c.W - 8)).forEach(function (s, k) { label(g, 0, 44 + k * 44, s, "v-val", "start"); });
      c.desc.push(msg);
      return false;
    }
    if (len < LEN_MIN) {
      console.warn("[vis] " + kind + ": 그림 폭 " + c.W + "px 에 행 이름과 끝 글을 넣으면 막대 자리가 " + Math.round(len) + "px 다(" + LEN_MIN + "px 아래, " + (folded ? "빈칸이 있는 긴 글은 두 줄로 접었다" : "행이 낮아 두 줄로 접지 못했다") + "). 남은 폭에 그린다. data-w 를 " + needW + " 이상으로 두면 넉넉하다", c.fig);
    }
    return true;
  }

  function hit(a, b, pad) {
    pad = pad || 0;
    return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  }

  // ── 차이와 합친 오차(결정 B8). 화면 글과 시험·통합 검사가 같은 식을 쓴다 ──
  // 돌려주는 값: {d, dShown, e, eShown, ratio, inside, mode, text, method, missing(오차 둘 다 없음), zero(합친 오차가 화면에서 0)}
  function gap(m1, e1, m2, e2, mode, unit, dec) {
    unit = unit || "";
    var d = Math.abs(m2 - m1);
    var dd = dec === undefined ? Math.max(K.decOf([m1, m2]), 0) : dec;
    var dShown = roundTo(d, dd);
    var has1 = ok(e1), has2 = ok(e2);
    var out = { d: d, dShown: dShown, mode: mode === "sum" ? "sum" : "independent" };
    var dTxt = "차이 " + fmtUp(dShown, dd) + unit;
    if (!has1 && !has2) {
      out.missing = true;
      out.e = null; out.eShown = null; out.ratio = null; out.inside = null;
      out.text = dTxt + ", 오차를 적지 않음";
      out.method = "";
      return out;
    }
    var e = out.mode === "sum" ? (has1 ? e1 : 0) + (has2 ? e2 : 0) : Math.sqrt((has1 ? e1 * e1 : 0) + (has2 ? e2 * e2 : 0));
    var known = [];
    if (has1) known.push(e1);
    if (has2) known.push(e2);
    // 화면 오차 자리는 max(1, 오차들의 소수 자리, 둘까지), 그 자리에서 0 이 되면 셋째 자리까지 본다(한쪽 0.004 → ±0.004).
    // 셋째 자리에서도 0 이면(오차를 0 으로 적었거나 0.0001 처럼 화면 자리보다 작으면) 배수를 쓰지 않는다:
    // 0 으로 나눈 배수(±0의 0배)나 보이지 않는 오차로 나눈 배수(90,000배)는 거짓이다. 차이만 쓰고 오차는 주어지지 않았다고 쓴다
    var ed = Math.max(1, K.decOf(known));
    var eShown = roundTo(e, ed);
    if (!(eShown > 0) && ed < ZERO_ERR_DEC) { ed = ZERO_ERR_DEC; eShown = roundTo(e, ed); }
    out.e = e;
    var kd = Math.max.apply(null, known.map(ownDec));
    if (!(eShown > 0)) {
      out.zero = true;
      out.eShown = 0;
      out.ratio = null;
      out.inside = null;
      out.text = dTxt + ", 오차가 주어지지 않음";
      if (e > 0) out.method = "합친 오차가 소수 " + ed + "자리에서 0 이 되어 배수를 셀 수 없다";
      else if (has1 && has2) out.method = "두 값의 오차를 0 으로 적어 배수를 셀 수 없다";
      else out.method = "한쪽 오차만 0 으로 적혀 배수를 셀 수 없다";
      return out;
    }
    var eTxt = "±" + fmtUp(eShown, ed) + unit;
    out.eShown = eShown;
    out.inside = !(dShown > eShown);
    out.ratio = roundTo(dShown / eShown, 1);
    if (out.inside) out.text = dTxt + ", 합친 오차 " + eTxt + ": 차이가 오차 안";
    else out.text = dTxt + ", 합친 오차 " + eTxt + "의 " + fmtUp(out.ratio, 1) + "배";
    if (out.mode === "sum") out.method = "오차를 단순 합으로 셈(서로 독립이 아님)";
    else if (has1 && has2) out.method = "합친 오차 √(" + fmtUp(e1, kd) + "² + " + fmtUp(e2, kd) + "²), 서로 독립인 오차로 셈";
    else out.method = "오차는 한쪽(±" + fmtUp(has1 ? e1 : e2, kd) + unit + ")만 있다";
    return out;
  }

  // 값이 제 값 그대로 보이는 소수 자리(0.0001 → 4, 2.5 → 1, 3 → 0). K.decOf 는 둘 자리에서 자르므로 오차 글에는 이것을 쓴다
  function ownDec(v) {
    if (!ok(v) || v === 0) return 0;
    var d = 0;
    while (d < 15 && Math.abs(roundTo(v, d) - v) > Math.abs(v) * 1e-12) d += 1;
    return d;
  }

  // 오차 글의 자리: 묶음 자리 dec 로 0 이 되는 양수 오차는 첫 유효 숫자가 보일 때까지 늘린다(52±0.00 이 되지 않게)
  function errDec(err, dec) {
    if (!(err > 0) || roundTo(err, dec) > 0) return dec;
    var d = dec;
    while (d < ERR_DEC_MAX && !(roundTo(err, d) > 0)) d += 1;
    return d;
  }

  // ── range: 값 눈금 위 범위 막대·값±오차 띠 ─────────────────────────────

  window.DeckVis.define("range", function (c, svg) {
    var d = c.data;
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    var src = Array.isArray(d.rows) ? d.rows : [];
    if (!src.length) throw new Error("range 에 rows 가 필요하다");
    var rows = [];
    src.forEach(function (r, i) {
      r = r || {};
      var name = r.label !== undefined && r.label !== null ? String(r.label) : (r.id !== undefined && r.id !== null ? String(r.id) : "행 " + (i + 1));
      var id = r.id !== undefined && r.id !== null ? String(r.id) : name;
      var lo = val(r.lo), hi = val(r.hi), mid = val(r.mid), err = val(r.err);
      if (ok(lo) !== ok(hi)) {
        console.error("[vis] range: '" + name + "' 는 lo 와 hi 를 함께 적는다(lo " + r.lo + ", hi " + r.hi + "). 그 행을 그리지 않는다", c.fig);
        return;
      }
      if (ok(lo) && lo > hi) {
        console.error("[vis] range: '" + name + "' 의 lo " + lo + " 가 hi " + hi + " 보다 크다. 그 행을 그리지 않는다", c.fig);
        return;
      }
      if (!ok(lo) && !ok(mid)) {
        console.error("[vis] range: '" + name + "' 에 값이 없다(lo·hi 또는 mid). 그 행을 그리지 않는다", c.fig);
        return;
      }
      if (ok(err) && !ok(mid)) {
        console.error("[vis] range: '" + name + "' 의 err 는 mid 와 함께 적는다. err 를 쓰지 않는다", c.fig);
        err = NaN;
      }
      if (ok(err) && err < 0) {
        console.error("[vis] range: '" + name + "' 의 err " + err + " 가 0 보다 작다. err 를 쓰지 않는다", c.fig);
        err = NaN;
      }
      var kind = claimKind(r.claim);
      if (kind === "?") {
        console.warn("[vis] range: '" + name + "' 의 claim '" + r.claim + "' 은 estimate·assume·fact 가 아니다. 추정으로 빗금을 친다", c.fig);
        kind = "estimate";
      }
      rows.push({ id: id, name: name, lo: lo, hi: hi, mid: mid, err: err, kind: kind, tone: K.toneOf(r.tone, 0) });
    });
    if (rows.length > ROWS_MAX) console.warn("[vis] range: 행이 " + rows.length + "개다. " + ROWS_MAX + "개 이하로 둔다(글이 28px 아래로 좁아진다)", c.fig);
    if (!rows.length) { K.note(c); return; }

    // 값 범위와 축
    var vals = [];
    rows.forEach(function (r) {
      if (ok(r.lo)) { vals.push(r.lo, r.hi); }
      if (ok(r.mid)) { vals.push(r.mid); if (ok(r.err)) vals.push(r.mid - r.err, r.mid + r.err); }
    });
    var pt = d.point && typeof d.point === "object" ? d.point : null;
    var ptV = pt ? val(pt.v) : NaN;
    if (pt && !ok(ptV)) { console.error("[vis] range: point.v 가 수가 아니다(" + pt.v + "). point 를 그리지 않는다", c.fig); pt = null; }
    if (pt) vals.push(ptV);
    var dmin = K.minOf(vals), dmax = K.maxOf(vals);
    var ax = d.axis && typeof d.axis === "object" ? d.axis : {};
    var lo = val(ax.min), hi = val(ax.max);
    var autoMin = !ok(lo), autoMax = !ok(hi);
    if (!autoMin && lo > dmin) { console.error("[vis] range 축 min " + lo + " 이 자료 최솟값 " + dmin + " 보다 크다. 축을 자료 최솟값까지 늘린다", c.fig); autoMin = true; }
    if (!autoMax && hi < dmax) { console.error("[vis] range 축 max " + hi + " 이 자료 최댓값 " + dmax + " 보다 작다. 축을 자료 최댓값까지 늘린다", c.fig); autoMax = true; }
    if (autoMin) lo = dmin >= 0 ? 0 : dmin;
    if (autoMax) hi = dmax;
    if (!(hi > lo)) hi = lo + 1;
    var stepOk = ax.step === undefined || ax.step === null || num(ax.step, 0) > 0;
    if (stepOk && (autoMin || autoMax)) {
      var t0 = K.axisTicks(lo, hi, ax.step);
      if (autoMin) lo = Math.floor(lo / t0.step + 1e-9) * t0.step;
      if (autoMax) hi = Math.ceil(hi / t0.step - 1e-9) * t0.step;
      if (!(hi > lo)) hi = lo + t0.step;
    }

    // 글
    // 묶음 소수 자리는 적힌 값(lo·hi·mid·err)에서 센다. mid±err 합은 0.1 + 0.2 같은 부동소수 꼬리가 붙으므로 세지 않는다.
    // 둘째 자리에서 0 이 되는 아주 작은 양수 오차는 묶음 자리에 넣지 않고 제 자리로 따로 쓴다(52±0.0001, 52.00±0.00 이 아니다)
    var written = [];
    rows.forEach(function (r) {
      if (ok(r.lo)) written.push(r.lo, r.hi);
      if (ok(r.mid)) written.push(r.mid);
      if (ok(r.err) && !(r.err > 0 && !(roundTo(r.err, 2) > 0))) written.push(r.err);
    });
    var dec = K.decOf(written);
    rows.forEach(function (r) {
      if (ok(r.lo)) r.text = K.fmt(r.lo, dec) + "~" + K.fmt(r.hi, dec) + unit;
      else if (ok(r.err) && r.err > 0 && !(roundTo(r.err, ERR_DEC_MAX) > 0)) {
        // 소수 여섯째 자리에서도 0 인 오차는 ±0.000000 처럼 0 으로 보이지 않게 '미만' 으로 쓴다
        r.text = K.fmt(r.mid, dec) + unit + "(오차 " + K.fmt(Math.pow(10, -ERR_DEC_MAX), ERR_DEC_MAX) + unit + " 미만)";
      }
      else if (ok(r.err)) r.text = K.fmt(r.mid, dec) + "±" + K.fmt(r.err, errDec(r.err, dec)) + unit;
      else r.text = K.fmt(r.mid, dec) + unit;
    });

    // gap
    var G = null;
    if (d.gap && typeof d.gap === "object") {
      var find = function (key) {
        key = String(key);
        for (var i = 0; i < rows.length; i++) if (rows[i].id === key || rows[i].name === key) return rows[i];
        return null;
      };
      var ra = find(d.gap.from), rb = find(d.gap.to);
      if (!ra || !rb) console.error("[vis] range: gap 의 행을 못 찾았다(from " + d.gap.from + ", to " + d.gap.to + "). 차이 글을 쓰지 않는다", c.fig);
      else if (!ok(ra.mid) || !ok(rb.mid)) console.error("[vis] range: gap 은 mid 가 있는 두 행에 건다('" + (ok(ra.mid) ? rb.name : ra.name) + "' 에 mid 가 없다). 차이 글을 쓰지 않는다", c.fig);
      else if (ra === rb) console.error("[vis] range: gap 의 from 과 to 가 같은 행이다. 차이 글을 쓰지 않는다", c.fig);
      else {
        if (d.errors !== undefined && d.errors !== "independent" && d.errors !== "sum") {
          console.warn("[vis] range: errors 는 'independent'(기본) 나 'sum' 이다('" + d.errors + "'). independent 로 센다", c.fig);
        }
        var gd = gap(ra.mid, ra.err, rb.mid, rb.err, d.errors === "sum" ? "sum" : "independent", unit, K.decOf([ra.mid, rb.mid]));
        if (gd.missing) console.warn("[vis] range: gap 의 두 행 모두 err 가 없다. 차이만 쓴다", c.fig);
        if (gd.zero) console.warn("[vis] range: gap 의 합친 오차가 0 이거나 소수 " + ZERO_ERR_DEC + "자리에서 0 이 된다(" + gd.e + "). 배수 없이 차이만 쓴다", c.fig);
        G = { a: ra, b: rb, r: gd };
      }
    }

    // 배치: 왼쪽 행 이름 열, 가운데 막대, 오른쪽 값 글 열. 아래 값 축, 그 위 차이 꺾쇠
    var axisY = c.H - AXIS_ROOM;
    var gapH = G ? (G.r.method ? GAP_H + 40 : GAP_H) : 0;
    var hasEst = rows.some(function (r) { return r.kind !== "fact"; });
    var top = (pt || hasEst) ? 64 : 16;
    var rowsBot = axisY - 24 - gapH;
    var rowH = Math.min(ROW_H_MAX, (rowsBot - top) / rows.length);
    if (rowH < ROW_H_MIN) console.warn("[vis] range: 그림 높이가 모자라 행 글(34px)이 겹친다. 행 " + rows.length + "개면 data-h 를 " + Math.ceil(c.H + (ROW_H_MIN - rowH) * rows.length) + " 이상으로 둔다", c.fig);
    // 가로: 이름 열 + 막대 자리 + 값 글 열 = 그림 폭. 막대 자리가 LEN_MIN 보다 좁으면 긴 이름을 두 줄로 접는다.
    // 그래도 좁으면 경고하고 남은 폭에 그린다(바닥값으로 늘려 값 글을 그림 밖으로 밀지 않는다), LEN_HARD 보다 좁으면 그리지 않는다
    rows.forEach(function (r) { r.nameLines = [r.name]; });
    var labOf = function () { return Math.max(120, maxW([].concat.apply([], rows.map(function (r) { return r.nameLines; })), 30)) + 32; };
    var valW = maxW(rows.map(function (r) { return r.text; }), 34) + 28;
    var labW = labOf();
    if (c.W - labW - valW < LEN_MIN && rowH >= ROW_H_FOLD) {
      foldCol(rows.map(function (r) { return { one: r.name, two: split2(r.name, 30), set: function (l) { r.nameLines = l; } }; }), 30);
      labW = labOf();
    }
    var x0 = labW;
    var len = c.W - labW - valW;
    if (!lenGate(c, svg, "range", len, rowH >= ROW_H_FOLD)) { K.note(c); return; }
    var X = function (v) { return x0 + (v - lo) / (hi - lo) * len; };
    var boxes = [];
    var blockTop = rowsBot - rowH * rows.length;
    var barH = Math.min(BAR_H, rowH * 0.56);
    var bandH = Math.min(BAND_H, rowH * 0.4);

    var bA = c.b0;
    var bR = beatOf(c, "data-b-rows", bA, 1);
    var bM = beatOf(c, "data-b-mark", bR, 1);
    var tR = bR === bA ? 0.5 : 0;
    var tM = bM === bR ? tR + rows.length * 0.15 + 0.75 : 0;

    K.axis(c, svg, { dir: "x", min: lo, max: hi, step: ax.step, unit: ax.unit !== undefined && ax.unit !== null ? ax.unit : unit, at: { x0: x0, y0: axisY, len: len }, b: bA });

    var under = mk("g", { "class": "v-range-under" }, svg); // 세로선·안내선은 막대와 글 아래
    var marks = mk("g", { "class": "v-range-rows" }, svg);
    var texts = mk("g", { "class": "v-texts" }, svg);
    rows.forEach(function (r, i) {
      var cy = blockTop + rowH * (i + 0.5);
      r.cy = cy;
      var a = tR + i * 0.15;
      var tg = K.wrapDim(c, texts, r.id, "text");
      var nm = labelLines(tg, 0, cy + 10, r.nameLines, "v-cat", "start");
      boxes.push(hbox(0, r.nameLines, 30, "start", r.name));
      fx(nm, "fade", bA, i * 0.08, i * 0.08 + REVEAL);
      var mg = K.wrapDim(c, marks, r.id, "mark");
      var right;
      if (ok(r.lo)) {
        var xa = X(r.lo), xb = X(r.hi);
        var w = Math.max(4, xb - xa);
        var gb = mk("g", { "class": "vis-growx", style: "--ox:" + r1(xa) + "px" }, mg);
        fx(gb, "vis-growx", bR, a, a + 0.75, { ease: "io3" });
        var rect = mk("rect", { "class": "v-range-bar t-" + r.tone + (r.kind !== "fact" ? " is-est" : ""), x: r1(xa), y: r1(cy - barH / 2), width: r2(w), height: r1(barH),
          "data-lo": r.lo, "data-hi": r.hi, "data-claim-kind": r.kind }, gb);
        if (r.kind !== "fact") rect.setAttribute("style", "fill:" + hatchOf(c, svg, r.tone));
        if (ok(r.mid)) {
          var tick = mk("path", { "class": "v-range-midtick", d: "M" + r1(X(r.mid)) + "," + r1(cy - barH / 2 - 8) + "V" + r1(cy + barH / 2 + 8) }, mg);
          fx(tick, "fade", bR, a + 0.5, a + 0.5 + REVEAL);
        }
        right = xa + w;
        K.anchorRef(c, "lo@" + r.name, xa, cy);
        K.anchorRef(c, "hi@" + r.name, xa + w, cy);
      } else {
        var xm = X(r.mid);
        if (ok(r.err) && r.err > 0) {
          var xl = X(r.mid - r.err), xr = X(r.mid + r.err);
          var gband = mk("g", { "class": "vis-growx", style: "--ox:" + r1(xm) + "px" }, mg);
          fx(gband, "vis-growx", bR, a, a + 0.75, { ease: "io3" });
          var band = mk("rect", { "class": "v-range-err t-" + r.tone + (r.kind !== "fact" ? " is-est" : ""), x: r1(xl), y: r1(cy - bandH / 2), width: r2(Math.max(2, xr - xl)), height: r1(bandH),
            "data-mid": r.mid, "data-err": r.err, "data-claim-kind": r.kind }, gband);
          if (r.kind !== "fact") band.setAttribute("style", "fill:" + hatchOf(c, svg, r.tone));
          right = xr;
          K.anchorRef(c, "lo@" + r.name, xl, cy);
          K.anchorRef(c, "hi@" + r.name, xr, cy);
        } else {
          right = xm + DOT_R;
        }
        var dot = mk("circle", { "class": "v-dot t-" + r.tone, cx: r1(xm), cy: r1(cy), r: DOT_R }, mg);
        fx(dot, "fade", bR, a, a + REVEAL);
      }
      if (ok(r.mid)) K.anchorRef(c, "mid@" + r.name, X(r.mid), cy);
      // 값 글 뒤에 바탕색 판(보이지 않는 상자)을 깔아 point 세로선·안내선이 글을 가르지 않게 한다
      var vg = mk("g", { "class": "v-range-val" }, tg);
      mk("rect", { "class": "v-knock", x: r1(right + 10), y: r1(cy - 20), width: r1(K.textW(r.text, 34) + 16), height: 44 }, vg);
      label(vg, right + 18, cy + 12, r.text, "v-val", "start");
      boxes.push(hbox(right + 18, [r.text], 34, "start"));
      fx(vg, "fade", bR, a + 0.35, a + 0.35 + REVEAL);
      c.desc.push(r.name + " " + r.text + (r.kind !== "fact" ? "(추정)" : ""));
    });

    // 범례(추정 행이 있을 때): 빗금 칸과 측정 칸
    var keyBoxes = [];
    if (hasEst) {
      var kinds = {};
      rows.forEach(function (r) { kinds[r.kind] = 1; });
      var estLabel = kinds.estimate && kinds.assume ? "추정·가정" : kinds.assume ? "가정" : "추정";
      var lab = d.legend && typeof d.legend === "object" ? d.legend : {};
      var items = [];
      if (kinds.fact) items.push({ sw: 40, text: lab.fact || "측정", b: bR, a: tR, draw: function (g) { mk("rect", { "class": "v-range-bar t-accent", x: 0, y: -12, width: 40, height: 28 }, g); } });
      items.push({ sw: 40, text: lab.estimate || estLabel, b: bR, a: tR, draw: function (g) { var rr = mk("rect", { "class": "v-range-bar is-est t-accent", x: 0, y: -12, width: 40, height: 28 }, g); rr.setAttribute("style", "fill:" + hatchOf(c, svg, "accent")); } });
      var ky = blockTop - 30;
      var L = legend(c, svg, items, x0, ky, c.W, "end");
      keyBoxes = L.boxes;
      keyBoxes.forEach(function (b, k) { boxes.push({ x: b.x, w: b.w, t: items[k].text }); });
    }

    // 우리가 쓰는 값: 세로선과 이름
    if (pt) {
      var px = X(ptV);
      var pg = mk("g", { "class": "v-range-point-g" }, svg);
      var pl = mk("path", { "class": "v-range-point", d: "M" + r1(px) + "," + r1(blockTop - 8) + "V" + r1(axisY) }, under);
      fx(pl, "fade", bM, tM, tM + REVEAL);
      var ptxt = (pt.label ? String(pt.label) + " " : "") + K.fmt(ptV, dec) + unit;
      var tw = K.textW(ptxt, 30);
      var tx = Math.max(tw / 2, Math.min(c.W - tw / 2, px));
      var anchorP = "middle";
      var box = { x: tx - tw / 2, y: blockTop - 58, w: tw, h: 40 };
      // 범례와 겹치면 선 왼쪽(또는 오른쪽)으로 비킨다
      if (keyBoxes.some(function (b) { return hit(box, b, 12); })) {
        anchorP = "end";
        tx = px - 14;
        box = { x: tx - tw, y: box.y, w: tw, h: 40 };
        if (keyBoxes.some(function (b) { return hit(box, b, 12); }) || box.x < 0) { anchorP = "start"; tx = px + 14; }
      }
      var ptl = label(pg, tx, blockTop - 30, ptxt, "v-strong v-range-point-text", anchorP);
      boxes.push(hbox(tx, [ptxt], 30, anchorP));
      fx(ptl, "fade", bM, tM + 0.1, tM + 0.1 + REVEAL);
      K.anchorRef(c, "point@" + (pt.label || "값"), px, blockTop - 8);
      c.desc.push(ptxt);
    }

    // 차이 꺾쇠와 엔진 계산 글
    if (G) {
      var xa2 = X(G.a.mid), xb2 = X(G.b.mid);
      var gy = rowsBot + 34;
      var gg = mk("g", { "class": "v-range-gap", "data-gap-d": r2(G.r.dShown), "data-gap-e": G.r.eShown === null ? "" : G.r.eShown,
        "data-gap-ratio": G.r.ratio === null ? "" : G.r.ratio, "data-gap-mode": G.r.mode, "data-gap-inside": G.r.inside === null ? "" : String(G.r.inside), "data-gap-zero": G.r.zero ? "true" : "" }, svg);
      var guides = mk("g", { "class": "v-range-guides" }, under);
      [G.a, G.b].forEach(function (r) {
        var off = ok(r.err) && r.err > 0 ? bandH / 2 : DOT_R;
        mk("path", { "class": "v-range-guide", d: "M" + r1(X(r.mid)) + "," + r1(r.cy + off + 4) + "V" + r1(gy) }, guides);
      });
      var lx = Math.min(xa2, xb2), rx = Math.max(xa2, xb2);
      mk("path", { "class": "v-range-bracket", d: "M" + r1(lx) + "," + r1(gy - 14) + "V" + r1(gy) + "H" + r1(rx) + "V" + r1(gy - 14) }, gg);
      var gw = Math.max(K.textW(G.r.text, 34), G.r.method ? K.textW(G.r.method, 28) : 0);
      var gx = lx, ganchor = "start";
      if (gx + gw > c.W) { gx = Math.max(0, c.W - gw); }
      var gt = label(gg, gx, gy + 50, G.r.text, "v-val v-range-gap-text", ganchor);
      if (G.r.method) label(gg, gx, gy + 90, G.r.method, "v-small v-range-gap-method", ganchor);
      boxes.push(hbox(gx, [G.r.text], 34, ganchor));
      if (G.r.method) boxes.push(hbox(gx, [G.r.method], 28, ganchor));
      fx(gg, "fade", bM, tM + (pt ? 0.3 : 0), tM + (pt ? 0.3 : 0) + REVEAL);
      fx(guides, "fade", bM, tM + (pt ? 0.3 : 0), tM + (pt ? 0.3 : 0) + REVEAL);
      gt.setAttribute("data-gap-text", "");
      c.desc.push(G.r.text + (G.r.method ? ". " + G.r.method : ""));
      c.fig.__visRangeGap = G.r;
    }
    widthCheck(c, "range", boxes);
    K.note(c);
  });

  // ── fan: 실적 실선 → 경계 → 전망 점선과 띠(또는 시나리오) ───────────────

  var SCEN_ORDER = { "기본": 0, "기준": 0, base: 0, baseline: 0, "낙관": 1, optimistic: 1, high: 1, "상승": 1, "비관": 2, pessimistic: 2, low: 2, "하락": 2 };

  window.DeckVis.define("fan", function (c, svg) {
    var d = c.data;
    var xs = (Array.isArray(d.x) ? d.x : []).map(function (v) { return String(v); });
    var n = xs.length;
    if (n < 2) throw new Error("fan 에 x(둘 이상)가 필요하다");
    var unit = d.unit === undefined || d.unit === null ? "" : String(d.unit);
    var act = (Array.isArray(d.actual) ? d.actual : []).map(val);
    var fc = d.forecast && typeof d.forecast === "object" ? d.forecast : null;
    var fig = c.fig;
    var stop = (fig.getAttribute("data-stop-at-boundary") || "on").trim().toLowerCase() !== "off";
    var figClaim = (fig.getAttribute("data-claim") || "").trim();
    var lastAct = -1;
    for (var i = 0; i < Math.min(n, act.length); i++) if (ok(act[i])) lastAct = i;
    if (lastAct < 0) throw new Error("fan 에 실적(actual) 값이 하나도 없다");

    // 경계
    var B = lastAct;
    if (fc) {
      var fi = xs.indexOf(String(fc.from));
      if (fi < 0) {
        console.error("[vis] fan: forecast.from '" + fc.from + "' 이 x 에 없다(x: " + xs.join(", ") + "). 전망을 그리지 않는다", fig);
        fc = null;
      } else B = fi;
    }
    var after = [];
    for (var j = B + 1; j < Math.min(n, act.length); j++) if (ok(act[j])) after.push(xs[j]);
    if (after.length) console.warn("[vis] fan: 실적이 경계(" + xs[B] + ") 뒤에도 있다(" + after.join(", ") + "). 경계에서 자른다", fig);
    if (!ok(act[B])) console.warn("[vis] fan: 경계 " + xs[B] + " 에 실적 값이 없다. 실적과 전망이 경계 점을 공유하지 않는다", fig);

    var mid = fc ? (Array.isArray(fc.mid) ? fc.mid : []).map(val) : [];
    if (fc && ok(act[B]) && !(ok(mid[B]) && Math.abs(mid[B] - act[B]) < 1e-9)) {
      console.warn("[vis] fan: 실적과 전망이 경계 점(" + xs[B] + ")을 공유하지 않는다(실적 " + act[B] + ", 전망 " + (ok(mid[B]) ? mid[B] : "없음") + "). 적힌 값 그대로 그린다", fig);
    }

    // 띠: 근거(source 또는 figure data-claim)가 있는 것만
    var bands = [];
    var noBasis = [];
    if (fc && Array.isArray(fc.bands)) {
      fc.bands.forEach(function (bd, k) {
        bd = bd || {};
        var name = bd.label ? String(bd.label) : "띠 " + (k + 1);
        var source = bd.source ? String(bd.source).trim() : "";
        if (!source && !figClaim) { noBasis.push(name); return; }
        var blo = (Array.isArray(bd.lo) ? bd.lo : []).map(val), bhi = (Array.isArray(bd.hi) ? bd.hi : []).map(val);
        var bad = false;
        for (var q = 0; q < n; q++) {
          if (ok(blo[q]) !== ok(bhi[q])) bad = true;
          if (ok(blo[q]) && blo[q] > bhi[q]) bad = true;
        }
        if (bad) { console.error("[vis] fan: 띠 '" + name + "' 의 lo·hi 가 어긋난다(한쪽만 있거나 lo > hi). 그 띠를 그리지 않는다", fig); return; }
        var lastQ = -1;
        for (var q2 = 0; q2 < n; q2++) if (ok(blo[q2])) lastQ = q2;
        if (lastQ < 0) return;
        bands.push({ name: name, lo: blo, hi: bhi, source: source, last: lastQ, w: bhi[lastQ] - blo[lastQ] });
      });
    }
    if (noBasis.length) {
      console.warn("[vis] fan: 띠 " + noBasis.join(", ") + " 에 근거가 없다(띠마다 source, 또는 figure 에 data-claim). 그 띠를 그리지 않는다(결정 A6)", fig);
    }
    if (bands.length > BANDS_MAX) console.warn("[vis] fan: 띠가 " + bands.length + "개다. " + BANDS_MAX + "개 이하로 둔다", fig);
    // 바깥(넓은) 띠부터 깐다. 겹칠수록 진해져 가운데가 가장 진하다
    bands.sort(function (p, q) { return q.w - p.w; });

    // 시나리오
    var scen = [];
    (Array.isArray(d.scenarios) ? d.scenarios : []).forEach(function (s, k) {
      s = s || {};
      var name = s.name ? String(s.name) : "시나리오 " + (k + 1);
      var v = (Array.isArray(s.values) ? s.values : []).map(val);
      if (ok(v[B]) && ok(act[B]) && Math.abs(v[B] - act[B]) > 1e-9) {
        console.warn("[vis] fan: 시나리오 '" + name + "' 가 경계(" + xs[B] + ")에서 실적과 다르다(" + v[B] + " 대 " + act[B] + "). 적힌 값 그대로 그린다", fig);
      }
      if (!ok(v[B]) && ok(act[B])) v[B] = act[B]; // 시나리오는 마지막 실적 점에서 갈라진다
      var lastS = -1;
      for (var q = B; q < n; q++) if (ok(v[q])) lastS = q;
      if (lastS <= B) { console.error("[vis] fan: 시나리오 '" + name + "' 에 경계 뒤 값이 없다. 그리지 않는다", fig); return; }
      var ord = Object.prototype.hasOwnProperty.call(SCEN_ORDER, name.toLowerCase()) ? SCEN_ORDER[name.toLowerCase()] : 3;
      scen.push({ name: name, v: v, assume: s.assume ? String(s.assume) : "", last: lastS, ord: ord, k: k, tone: s.tone });
    });
    if (scen.length > SCEN_MAX) console.warn("[vis] fan: 시나리오가 " + scen.length + "개다. " + SCEN_MAX + "개 이하로 둔다", fig);
    scen.sort(function (p, q) { return p.ord - q.ord || p.k - q.k; });

    // 값 범위와 축
    var all = [];
    for (var a1 = 0; a1 <= B; a1++) if (ok(act[a1])) all.push(act[a1]);
    if (fc) mid.forEach(function (v) { if (ok(v)) all.push(v); });
    bands.forEach(function (bd) { bd.lo.forEach(function (v) { if (ok(v)) all.push(v); }); bd.hi.forEach(function (v) { if (ok(v)) all.push(v); }); });
    scen.forEach(function (s) { s.v.forEach(function (v) { if (ok(v)) all.push(v); }); });
    var dec = K.decOf(all);
    var dmin = K.minOf(all), dmax = K.maxOf(all);
    var ax = d.axis && typeof d.axis === "object" ? d.axis : {};
    var lo = val(ax.min), hi = val(ax.max);
    var stretched = false;
    if (!ok(lo)) lo = dmin >= 0 ? 0 : dmin;
    else if (lo > dmin) { console.error("[vis] fan 축 min " + lo + " 이 자료 최솟값 " + dmin + " 보다 크다. 축을 자료 최솟값까지 늘린다", fig); lo = dmin; stretched = true; }
    var autoMax = !ok(hi);
    if (autoMax) hi = dmax;
    else if (hi < dmax) { console.error("[vis] fan 축 max " + hi + " 이 자료 최댓값 " + dmax + " 보다 작다. 축을 자료 최댓값까지 늘린다", fig); hi = dmax; autoMax = true; }
    if (!(hi > lo)) hi = lo + 1;
    if (autoMax) hi += (hi - lo) * 0.06;
    var stepOk = ax.step === undefined || ax.step === null || num(ax.step, 0) > 0;
    var axT = stepOk ? K.axisTicks(lo, hi, ax.step) : null;
    if (axT && (stretched || dmin < 0 && !ok(val(ax.min)))) {
      lo = Math.floor(lo / axT.step + 1e-9) * axT.step;
      axT = K.axisTicks(lo, hi, ax.step);
    }
    var unitA = ax.unit !== undefined && ax.unit !== null ? String(ax.unit) : unit;
    var decA = axT ? K.decOf(axT.ticks.concat([axT.step])) : 0;
    var labA = axT ? K.maxOf(axT.ticks.map(function (v) { return K.textW(K.fmt(v, decA), 28); }).concat([K.textW(unitA, 28)])) : 0;
    var axisX = Math.ceil(labA) + 18;

    // 끝 라벨 글을 먼저 만들어 오른쪽 여백을 정한다
    var fName = fc && fc.label ? String(fc.label) : "전망";
    var aName = d.actualLabel ? String(d.actualLabel) : "실적";
    var ends = [];
    var fLast = -1;
    if (fc) for (var m1 = B; m1 < n; m1++) if (ok(mid[m1])) fLast = m1;
    if (fc && fLast > B) {
      var lines = [{ t: fName + " " + K.fmt(mid[fLast], dec) + unit, cls: "v-val", when: "f" }];
      bands.slice().reverse().forEach(function (bd) {
        if (bd.last === fLast) lines.push({ t: K.fmt(bd.lo[fLast], dec) + "~" + K.fmt(bd.hi[fLast], dec) + unit + "(" + bd.name + ")", cls: "v-small v-fan-range", when: "e" });
      });
      ends.push({ key: fName, idx: fLast, v: mid[fLast], lines: lines, kind: "f" });
    }
    scen.forEach(function (s, k) {
      var ln = [{ t: s.name + " " + K.fmt(s.v[s.last], dec) + unit, cls: "v-val", when: k === 0 ? "f" : "e" }];
      if (s.assume) ln.push({ t: "가정: " + s.assume, cls: "v-small v-fan-assume", when: k === 0 ? "f" : "e" });
      ends.push({ key: s.name, idx: s.last, v: s.v[s.last], lines: ln, kind: "s", s: s, k: k });
    });
    var endW = 0;
    ends.forEach(function (e) { e.lines.forEach(function (l) { endW = Math.max(endW, K.textW(l.t, l.cls.indexOf("v-val") >= 0 ? 34 : 28)); }); });
    var left = axisX + 24, right = c.W - Math.max(160, endW + 30);

    var b0 = c.b0;
    var bF = stop ? beatOf(c, "data-b-forecast", b0, 1) : (fig.hasAttribute("data-b-forecast") ? beatOf(c, "data-b-forecast", b0, 0) : b0);
    var bE = beatOf(c, "data-b-ends", bF, 1);
    var tF = bF === b0 ? 1.4 : 0;            // 같은 비트면 실적이 다 그려진 뒤에 연다
    var tE = bE === bF ? tF + 1.3 : 0;

    // 범례(그림 맨 위): 실적(실선), 전망(점선), 띠마다 뜻과 근거. 띠 표식은 그 띠 자리의 겹친 진하기 그대로(가운데 띠가 가장 진하다).
    // 띠 근거가 모두 같으면 근거는 한 칸으로 모은다. 범례 줄 수에 따라 그림 위 끝이 내려간다
    var items = [{ sw: 56, text: aName, b: b0, a: 0, draw: function (g) { mk("path", { "class": "v-line t-accent", d: "M0,0H56" }, g); } }];
    if (fc && fLast > B) items.push({ sw: 56, text: fName + "(가운데)", b: bF, a: tF, draw: function (g) { mk("path", { "class": "v-fan-mid t-accent", d: "M0,0H56" }, g); } });
    var oneSrc = bands.length > 1 && bands.every(function (bd) { return bd.source && bd.source === bands[0].source; });
    bands.slice().reverse().forEach(function (bd, r) {
      var depth = bands.length - r; // 가장 좁은 띠 = 겹 수가 가장 많다
      var basis = oneSrc ? "" : bd.source ? ", " + bd.source : "(추정)";
      items.push({ sw: 40, text: bd.name + basis, b: bF, a: tF + 0.2, draw: function (g) {
        for (var z = 0; z < depth; z++) mk("rect", { "class": "v-fan-band t-accent", x: 0, y: -14, width: 40, height: 28 }, g);
        mk("rect", { "class": "v-fan-key-band t-accent", x: 0, y: -14, width: 40, height: 28 }, g);
      } });
    });
    if (oneSrc) items.push({ sw: 0, text: "띠 근거: " + bands[0].source, b: bF, a: tF + 0.2, draw: function () {} });
    if (scen.length && !(fc && fLast > B)) items.push({ sw: 56, text: "시나리오(점선)", b: bF, a: tF, draw: function (g) { mk("path", { "class": "v-fan-mid t-accent", d: "M0,0H56" }, g); } });
    var keyL = legend(c, svg, items, left, 30, c.W, "start");
    var top = keyL.bottom + 46, bottom = c.H - 70;
    var X = function (k) { return left + (right - left) * k / (n - 1); };
    var Y = function (v) { return bottom - (bottom - top) * (v - lo) / (hi - lo); };

    if (axT) K.axis(c, svg, { dir: "y", min: lo, max: hi, step: ax.step, unit: unitA, at: { x0: axisX, y0: bottom, len: bottom - top }, b: b0 });
    else console.error("[vis] fan: axis.step 은 0 보다 커야 한다(" + ax.step + "). 축 없이 그린다", fig);
    if (lo <= 0 && hi >= 0 && lo < 0) {
      var base0 = mk("path", { "class": "v-baseline", d: "M" + r1(axisX) + "," + r1(Y(0)) + "H" + r1(right) }, svg);
      fx(base0, "fade", b0, 0, REVEAL);
    }

    // 전망(띠와 가운데 점선): 경계에서 오른쪽으로 열린다
    var layer = mk("g", { "class": "v-fan" }, svg);
    var fcG = null;
    if (fc && (bands.length || fLast > B)) {
      fcG = mk("g", { "class": "vis-wipex v-fan-forecast" }, layer);
      fx(fcG, "vis-wipex", bF, tF, tF + 1.2, { ease: "io3" });
      bands.forEach(function (bd, k) {
        var up = [], dn = [];
        for (var q = 0; q < n; q++) if (ok(bd.hi[q])) { up.push([X(q), Y(bd.hi[q])]); dn.push([X(q), Y(bd.lo[q])]); }
        var dpath = K.pathD(up.concat(dn.reverse()), false) + "Z";
        mk("path", { "class": "v-fan-band t-accent" + (k === 0 ? " is-outer" : ""), d: dpath, "data-band": bd.name, "data-source": bd.source || "data-claim" }, fcG);
        for (var q3 = 0; q3 < n; q3++) if (ok(bd.hi[q3])) {
          K.anchorRef(c, bd.name + " 위@" + xs[q3], X(q3), Y(bd.hi[q3]));
          K.anchorRef(c, bd.name + " 아래@" + xs[q3], X(q3), Y(bd.lo[q3]));
        }
        c.desc.push(bd.name + " " + xs[bd.last] + " " + K.fmt(bd.lo[bd.last], dec) + "~" + K.fmt(bd.hi[bd.last], dec) + unit + (bd.source ? "(" + bd.source + ")" : "(추정)"));
        bd.k = k;
      });
      var mpts = [];
      for (var q4 = 0; q4 < n; q4++) if (ok(mid[q4])) { mpts.push([X(q4), Y(mid[q4])]); K.anchorRef(c, fName + "@" + xs[q4], X(q4), Y(mid[q4])); }
      if (mpts.length > 1) mk("path", { "class": "v-fan-mid t-accent", d: K.pathD(mpts, false), "data-vis-id": fName }, fcG);
      if (fLast > B) c.desc.push(fName + " " + xs[B] + "~" + xs[fLast] + ", 끝 " + K.fmt(mid[fLast], dec) + unit);
    }

    // 시나리오 점선: 기본은 전망 비트, 나머지는 끝 비트
    scen.forEach(function (s, k) {
      var tone = K.toneOf(s.tone, k);
      s.toneName = tone;
      var g = K.wrapDim(c, layer, s.name, "line");
      var sg = mk("g", { "class": "vis-wipex v-fan-scen" }, g);
      var sb = k === 0 ? bF : bE, sa = k === 0 ? tF : tE;
      s.b = sb; s.a = sa;
      fx(sg, "vis-wipex", sb, sa, sa + 1.2, { ease: "io3" });
      var pts = [];
      for (var q = B; q < n; q++) if (ok(s.v[q])) { pts.push([X(q), Y(s.v[q])]); K.anchorRef(c, s.name + "@" + xs[q], X(q), Y(s.v[q])); }
      mk("path", { "class": "v-fan-mid v-fan-scen-line t-" + tone, d: K.pathD(pts, false), "data-vis-id": s.name }, sg);
      c.desc.push(s.name + " " + xs[s.last] + " " + K.fmt(s.v[s.last], dec) + unit + (s.assume ? ", 가정: " + s.assume : ""));
    });

    // 실적 실선(위층): 비트 0 에 그려지다 경계에서 멈춘다
    var apts = [];
    for (var a2 = 0; a2 <= B; a2++) if (ok(act[a2])) { apts.push([X(a2), Y(act[a2])]); K.anchorRef(c, aName + "@" + xs[a2], X(a2), Y(act[a2])); }
    var ag = mk("g", { "class": "v-fan-actual-g" }, layer);
    var ap = mk("path", { "class": "v-line v-fan-actual t-accent", d: K.pathD(apts, false), "data-vis-id": aName }, ag);
    fx(ap, "draw", b0, 0, 1.3, { ease: "io3" });
    var lastP = apts[apts.length - 1];
    var adot = mk("circle", { "class": "v-dot t-accent", cx: r1(lastP[0]), cy: r1(lastP[1]), r: 8 }, ag);
    fx(adot, "fade", b0, 1.15, 1.5);
    c.desc.push(aName + " " + apts.length + "점, 마지막 " + xs[B] + " " + (ok(act[B]) ? K.fmt(act[B], dec) + unit : ""));

    // 경계선과 '여기부터 전망'
    if (fc || scen.length) {
      var bx = X(B);
      var bg = mk("g", { "class": "v-fan-boundary-g" }, svg);
      mk("path", { "class": "v-fan-boundary", d: "M" + r1(bx) + "," + r1(top - 18) + "V" + r1(bottom) }, bg);
      label(bg, bx + 14, top + 12, d.boundaryLabel ? String(d.boundaryLabel) : "여기부터 전망", "v-small v-fan-boundary-text", "start");
      fx(bg, "fade", b0, 1.2, 1.2 + REVEAL);
      // 실적 마지막 값: 선이 오른 쪽이면 점 왼쪽 위, 내린 쪽이면 왼쪽 아래
      var prev = apts.length > 1 ? apts[apts.length - 2] : null;
      var rising = !prev || prev[1] >= lastP[1];
      var vy = rising ? lastP[1] - 52 : lastP[1] + 48;
      var tg = mk("g", { "class": "v-texts" }, svg);
      var av = label(tg, lastP[0] - 18, vy, (ok(act[B]) ? K.fmt(act[B], dec) : "") + unit, "v-val", "end");
      var an = label(tg, lastP[0] - 18, vy + 36, aName + " " + xs[B], "v-small", "end");
      fx(av, "fade", b0, 1.2, 1.2 + REVEAL);
      fx(an, "fade", b0, 1.3, 1.3 + REVEAL);
    } else {
      // 전망 없이 실적만: 끝 라벨만
      var tg2 = mk("g", { "class": "v-texts" }, svg);
      var av2 = label(tg2, lastP[0] + 24, lastP[1] + 4, K.fmt(act[B], dec) + unit, "v-val", "start");
      fx(av2, "fade", b0, 1.2, 1.2 + REVEAL);
    }

    // 끝 라벨: 겹치지 않게 위아래로 민다
    ends.forEach(function (e) {
      e.y = e.kind === "f" ? Y(e.v) : Y(e.v);
      e.h = END_LINE * e.lines.length;
    });
    ends.sort(function (p, q) { return p.y - q.y; });
    ends.forEach(function (e, k) { e.ly = k ? Math.max(e.y, ends[k - 1].ly + ends[k - 1].h + END_GAP) : e.y; });
    var over = ends.length ? ends[ends.length - 1].ly + ends[ends.length - 1].h - (c.H - 64) : 0; // 시간 눈금 글 위에서 멈춘다
    if (over > 0) ends.forEach(function (e) { e.ly -= over; });
    var etexts = mk("g", { "class": "v-texts v-fan-ends" }, svg);
    ends.forEach(function (e) {
      var g = e.kind === "s" ? K.wrapDim(c, etexts, e.key, "text") : etexts;
      var ex = X(e.idx) + 22;
      e.lines.forEach(function (l, k) {
        var t = label(g, ex, e.ly + 10 + k * END_LINE, l.t, l.cls, "start");
        var b = l.when === "f" ? (e.kind === "s" ? e.s.b : bF) : (e.kind === "s" ? e.s.b : bE);
        var a = l.when === "f" ? (e.kind === "s" ? e.s.a : tF) + 1.0 : (e.kind === "s" ? e.s.a + 1.0 : tE);
        fx(t, "fade", b, a + k * 0.1, a + k * 0.1 + REVEAL);
      });
      var dot = mk("circle", { "class": "v-dot t-" + (e.kind === "s" ? e.s.toneName : "accent"), cx: r1(X(e.idx)), cy: r1(Y(e.v)), r: 8 }, e.kind === "s" ? K.wrapDim(c, layer, e.key, "line") : layer);
      fx(dot, "fade", e.kind === "s" ? e.s.b : bF, (e.kind === "s" ? e.s.a : tF) + 1.0, (e.kind === "s" ? e.s.a : tF) + 1.0 + REVEAL);
    });

    // 시간 눈금: 다 들어가면 모두, 아니면 처음·경계·끝
    var spacing = (right - left) / (n - 1);
    var fitAll = xs.every(function (s) { return K.textW(s, 28) < spacing - 16; });
    var xg = mk("g", { "class": "v-fan-x" }, svg);
    xs.forEach(function (s, k) {
      if (!fitAll && k !== 0 && k !== B && k !== n - 1) return;
      var anc = k === 0 && !fitAll ? "start" : "middle";
      label(xg, X(k), c.H - 16, s, "v-small" + (k === B && (fc || scen.length) ? " v-strong" : ""), anc);
    });
    fx(xg, "fade", b0, 0, REVEAL);

    K.note(c);
    // 띠 근거가 없어 띠를 뺐으면 그림 아래에 그 사실을 적는다(A6)
    if (noBasis.length && !bands.length) {
      var cap = fig.querySelector(":scope > figcaption.vis-note");
      if (cap) cap.textContent = cap.textContent + " · 띠 근거 없음";
      else {
        cap = document.createElement("figcaption");
        cap.className = "vis-note";
        cap.textContent = "띠 근거 없음";
        fig.appendChild(cap);
        fx(cap, "fade", bF, tF, tF + REVEAL);
      }
      cap.setAttribute("data-no-basis", noBasis.join(", "));
      c.desc.push("띠 근거 없음");
    }
    fig.__visFan = { boundary: xs[B], actualLast: act[B], forecastLast: fLast > B ? mid[fLast] : null, bands: bands.map(function (bd) { return { name: bd.name, lo: bd.lo[bd.last], hi: bd.hi[bd.last], source: bd.source }; }), dropped: noBasis };
  });

  // ── tornado: 가정마다 결과의 폭 ─────────────────────────────────────

  window.DeckVis.define("tornado", function (c, svg) {
    var d = c.data;
    var fig = c.fig;
    var base = d.base && typeof d.base === "object" ? d.base : null;
    var bv = base ? val(base.v) : NaN;
    if (!ok(bv)) throw new Error("tornado 에 base.v(기준값)가 필요하다");
    var unit = base.unit !== undefined && base.unit !== null ? String(base.unit) : (d.unit ? String(d.unit) : "");
    var rows = [];
    (Array.isArray(d.rows) ? d.rows : []).forEach(function (r, i) {
      r = r || {};
      var name = r.label !== undefined && r.label !== null ? String(r.label) : (r.id !== undefined && r.id !== null ? String(r.id) : "가정 " + (i + 1));
      var id = r.id !== undefined && r.id !== null ? String(r.id) : name;
      var bad = [];
      ["lo", "hi"].forEach(function (side) {
        var s = r[side];
        if (!s || typeof s !== "object") { bad.push(side + " 가 없다"); return; }
        if (s.set === undefined || s.set === null || !String(s.set).trim()) bad.push(side + ".set 이 비었다");
        if (!ok(val(s.v))) bad.push(side + ".v 가 수가 아니다");
      });
      if (bad.length) {
        console.error("[vis] tornado: '" + name + "' 의 " + bad.join(", ") + ". 그 행을 그리지 않는다", fig);
        return;
      }
      var lv = val(r.lo.v), hv = val(r.hi.v);
      rows.push({ id: id, name: name, k: i, lo: { set: String(r.lo.set).trim(), v: lv }, hi: { set: String(r.hi.set).trim(), v: hv },
        span: Math.max(lv, hv, bv) - Math.min(lv, hv, bv) });
    });
    var sort = d.sort === undefined || d.sort === null ? "span" : String(d.sort);
    if (sort !== "span" && sort !== "given") {
      console.warn("[vis] tornado: sort 는 'span'(기본, 폭 큰 순) 이나 'given'(적은 순서) 이다('" + sort + "'). span 으로 둔다", fig);
      sort = "span";
    }
    if (sort === "span") rows.sort(function (p, q) { return q.span - p.span || p.k - q.k; });
    if (rows.length > ROWS_MAX) console.warn("[vis] tornado: 행이 " + rows.length + "개다. " + ROWS_MAX + "개 이하로 둔다", fig);

    var vals = [bv];
    rows.forEach(function (r) { vals.push(r.lo.v, r.hi.v); });
    // 글: 결과가 기준보다 작으면 막대 왼쪽 끝 바깥, 크면 오른쪽 끝 바깥. 같으면 다른 쪽 반대편
    rows.forEach(function (r) {
      [r.lo, r.hi].forEach(function (s) { s.text = s.set + " → " + fmtOwn(s.v) + unit; });
      var sideOf = function (s, other) {
        if (s.v < bv) return "l";
        if (s.v > bv) return "r";
        return other.v > bv ? "l" : "r";
      };
      r.lo.side = sideOf(r.lo, r.hi);
      r.hi.side = sideOf(r.hi, r.lo);
      if (r.lo.side === r.hi.side) {
        // 둘 다 같은 쪽이면 기준에 가까운 쪽 글을 반대편으로 보낸다(겹치지 않게)
        var near = Math.abs(r.lo.v - bv) <= Math.abs(r.hi.v - bv) ? r.lo : r.hi;
        near.side = near.side === "l" ? "r" : "l";
        near.flip = true;
      }
    });
    var TS = 30;
    var axisY = c.H - AXIS_ROOM;
    var top = 70;
    var rowsBot = axisY - 24;
    var rowH = Math.min(ROW_H_MAX, (rowsBot - top) / Math.max(1, rows.length));
    // 가로: 이름 열 + 왼쪽 끝 글 열 + 막대 자리 + 오른쪽 끝 글 열 = 그림 폭. 막대 자리가 LEN_MIN 보다 좁으면
    // 긴 이름을 두 줄로, 그래도 좁으면 긴 끝 글을 '설정' / '→ 값' 두 줄로 접는다. 그래도 좁으면 경고하고 남은 폭에 그린다
    // (바닥값으로 늘려 끝 글을 그림 밖으로 밀지 않는다: 검증에서 '→ 60%' 가 '→ 6' 으로 잘렸다), LEN_HARD 보다 좁으면 그리지 않는다
    rows.forEach(function (r) { r.nameLines = [r.name]; r.lo.lines = [r.lo.text]; r.hi.lines = [r.hi.text]; });
    var layT = function () {
      var lw = 0, rw = 0;
      rows.forEach(function (r) { [r.lo, r.hi].forEach(function (s) { var w = maxW(s.lines, TS); if (s.side === "l") lw = Math.max(lw, w); else rw = Math.max(rw, w); }); });
      var labW = Math.max(120, maxW([].concat.apply([], rows.map(function (r) { return r.nameLines; })), 30)) + 32;
      var a = labW + (lw ? lw + 20 : 0), b = c.W - (rw ? rw + 20 : 0);
      return { x0: a, len: b - a };
    };
    var LT = layT();
    var canFold = rowH >= ROW_H_FOLD;
    if (LT.len < LEN_MIN && canFold) {
      foldCol(rows.map(function (r) { return { one: r.name, two: split2(r.name, 30), set: function (l) { r.nameLines = l; } }; }), 30);
      LT = layT();
    }
    if (LT.len < LEN_MIN && canFold) {
      ["l", "r"].forEach(function (side) {
        var items = [];
        rows.forEach(function (r) { [r.lo, r.hi].forEach(function (s) {
          if (s.side === side) items.push({ one: s.text, two: [s.set, "→ " + fmtOwn(s.v) + unit], set: function (l) { s.lines = l; } });
        }); });
        foldCol(items, TS);
      });
      LT = layT();
    }
    var x0 = LT.x0;
    var len = LT.len;
    if (rows.length && !lenGate(c, svg, "tornado", len, canFold)) { K.note(c); return; }
    if (!rows.length) len = Math.max(LEN_MIN, len - 140); // 행이 하나도 없으면(모두 오류로 빠짐) 오른쪽 끝 글 열이 없어 축 끝 눈금·단위 글 자리를 남긴다
    var boxes = [];

    var ax = d.axis && typeof d.axis === "object" ? d.axis : {};
    var dmin = K.minOf(vals), dmax = K.maxOf(vals);
    var lo = val(ax.min), hi = val(ax.max);
    var autoMin = !ok(lo), autoMax = !ok(hi);
    if (!autoMin && lo > dmin) { console.error("[vis] tornado 축 min " + lo + " 이 자료 최솟값 " + dmin + " 보다 크다. 축을 자료 최솟값까지 늘린다", fig); autoMin = true; }
    if (!autoMax && hi < dmax) { console.error("[vis] tornado 축 max " + hi + " 이 자료 최댓값 " + dmax + " 보다 작다. 축을 자료 최댓값까지 늘린다", fig); autoMax = true; }
    if (autoMin) lo = dmin;
    if (autoMax) hi = dmax;
    if (!(hi > lo)) { hi = lo + 1; lo = lo - 1; }
    var stepOk = ax.step === undefined || ax.step === null || num(ax.step, 0) > 0;
    if (stepOk && (autoMin || autoMax)) {
      var t0 = K.axisTicks(lo, hi, ax.step);
      if (autoMin) lo = Math.floor(lo / t0.step + 1e-9) * t0.step;
      if (autoMax) hi = Math.ceil(hi / t0.step - 1e-9) * t0.step;
      // 값이 눈금 끝에 딱 붙으면 한 칸 늘린다(끝 글이 축 끝 눈금 글과 겹치지 않게)
      if (autoMin && lo === dmin) lo -= t0.step;
      if (autoMax && hi === dmax) hi += t0.step;
    }
    var X = function (v) { return x0 + (v - lo) / (hi - lo) * len; };
    var blockTop = rowsBot - rowH * rows.length;
    var barH = Math.min(BAR_H + 6, rowH * 0.56);
    if (rows.length && rowH < ROW_H_MIN) console.warn("[vis] tornado: 그림 높이가 모자라 행 글이 겹친다. 행 " + rows.length + "개면 data-h 를 " + Math.ceil(c.H + (ROW_H_MIN - rowH) * rows.length) + " 이상으로 둔다", fig);

    var b0 = c.b0;
    var bR = beatOf(c, "data-b-rows", b0, 1);
    var bM = beatOf(c, "data-b-mark", bR, 1);
    var tR = bR === b0 ? 0.5 : 0;
    // 가장 큰 가정 강조: data-focus 가 있으면 그것, 없으면 마크 비트가 따로 있을 때 맨 위(폭이 가장 큰) 행
    var emph = (fig.getAttribute("data-emphasis") || "top").trim().toLowerCase();
    if (!c.focus.length && emph !== "off" && rows.length > 1 && bM > bR && sort === "span") {
      c.focus = [{ b: bM, ids: [rows[0].id] }];
      c.dimEnd = true;
    } else if (c.focus.length) {
      c.dimEnd = true;
    }

    K.axis(c, svg, { dir: "x", min: lo, max: hi, step: ax.step, unit: ax.unit !== undefined && ax.unit !== null ? ax.unit : unit, at: { x0: x0, y0: axisY, len: len }, b: b0 });
    var xb = X(bv);
    var bgp = mk("g", { "class": "v-tornado-base-g" }, svg);
    mk("path", { "class": "v-tornado-base", d: "M" + r1(xb) + "," + r1(blockTop - 6) + "V" + r1(axisY) }, bgp);
    var btxt = (base.label ? String(base.label) + " " : "기준 ") + fmtOwn(bv) + unit;
    var bw = K.textW(btxt, 34);
    var bx = Math.max(bw / 2, Math.min(c.W - bw / 2, xb));
    label(bgp, bx, blockTop - 24, btxt, "v-val v-tornado-base-text", "middle");
    boxes.push(hbox(bx, [btxt], 34, "middle"));
    fx(bgp, "fade", b0, 0, REVEAL);
    K.anchorRef(c, "기준@" + (base.label || "기준"), xb, blockTop - 6);
    c.desc.push("기준 " + btxt);

    var marks = mk("g", { "class": "v-tornado-rows" }, svg);
    var texts = mk("g", { "class": "v-texts" }, svg);
    rows.forEach(function (r, i) {
      var cy = blockTop + rowH * (i + 0.5);
      var a = tR + i * 0.15;
      var tg = K.wrapDim(c, texts, r.id, "text");
      var nm = labelLines(tg, 0, cy + 10, r.nameLines, "v-cat", "start");
      boxes.push(hbox(0, r.nameLines, 30, "start", r.name));
      fx(nm, "fade", b0, i * 0.08, i * 0.08 + REVEAL); // 행 이름은 기준선과 같은 비트(왼쪽 기준선 x=0 을 처음부터 잡는다)
      var mg = K.wrapDim(c, marks, r.id, "mark");
      var grow = mk("g", { "class": "vis-growx", style: "--ox:" + r1(xb) + "px" }, mg);
      fx(grow, "vis-growx", bR, a, a + 0.75, { ease: "io3" });
      // 기준에서 먼 쪽 막대를 먼저(아래) 깔아 같은 쪽 두 막대도 둘 다 보인다
      [["lo", "fg2"], ["hi", "accent"]].sort(function (p, q) { return Math.abs(r[q[0]].v - bv) - Math.abs(r[p[0]].v - bv); }).forEach(function (pair) {
        var s = r[pair[0]];
        var xr = X(s.v);
        var w = Math.abs(xr - xb);
        if (w < 0.5) return;
        mk("rect", { "class": "v-bar v-tornado-bar t-" + pair[1], x: r1(Math.min(xr, xb)), y: r1(cy - barH / 2), width: r2(w), height: r1(barH), "data-side": pair[0], "data-v": s.v }, grow);
      });
      [["lo", r.lo], ["hi", r.hi]].forEach(function (pair) {
        var s = pair[1];
        var xr = X(s.v);
        var tx = s.side === "l" ? Math.min(xr, xb) - 16 : Math.max(xr, xb) + 16;
        var anc = s.side === "l" ? "end" : "start";
        var t = labelLines(tg, tx, cy + 11, s.lines, "v-tornado-text", anc);
        boxes.push(hbox(tx, s.lines, TS, anc, s.text));
        t.setAttribute("data-side", pair[0]);
        fx(t, "fade", bR, a + 0.45, a + 0.45 + REVEAL);
        K.anchorRef(c, r.name + "@" + (pair[0] === "lo" ? "낮게" : "높게"), xr, cy);
      });
      c.desc.push(r.name + ": " + r.lo.text + ", " + r.hi.text);
    });
    widthCheck(c, "tornado", boxes);
    K.note(c);
  });

  window.DeckVisRange = { version: "1.0.0", gap: gap, names: NAMES.slice() };
})();
