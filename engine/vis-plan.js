/*
  일정 원형 (vis-plan v1.0, 2026-11-30 PK2-PLAN). classic script, 의존성 없음, ES2018. vis-plan.css 와 짝이다.
  vis.js(v1.2) 의 DeckVis.define 과 DeckVis.kit 으로 짓는다. 덱은 이 파일을 vis.js 바로 뒤, 같은 body 끝 묶음에 부른다.

  왜 있나
  - "언제 무엇을, 지금은 어디"와 "일이 겹치고 그 길이가 주장"인 장을 같은 날짜 축 위에 그린다(레시피 milestones-today,
    roadmap-lanes, gap-cover, use-of-funds). 원리는 4차 카드 r4(로드맵 간트: 완료는 실선, 진행 중은 오늘선까지, 미래는 외곽선)에서 옮겼다.

  날짜
  - 'YYYY-MM' 또는 'YYYY-MM-DD'. 축은 from 달의 첫날부터 to 달의 마지막 날까지다(to 를 넣는다).
  - 점 날짜(마일스톤 t, today)는 그 달의 첫날이다. 달 안 자리가 필요하면 'YYYY-MM-DD' 로 적는다.
  - 일의 기간(start~end)은 start 달 첫날부터 end 달 마지막 날까지다(end 를 넣는다). 그래서 2027-04~2030-03 은 36개월이다.
  - today 가 없으면 오늘 선을 그리지 않는다(지금 날짜를 지어내지 않는다). 범위 밖이면 경고하고 그리지 않는다.

  덱 계약
  - <figure class="vis" data-vis="milestones" data-w="1600" data-h="420" data-b="0"><script type="application/json">
      {"from": "2026-01", "to": "2030-12", "ticks": "year|quarter|month"(없으면 기간 길이로 고른다), "today"?: "2026-11",
       "place"?: "above"(기본, 모두 축 위) | "alternate"(위아래 번갈아),
       "items": [{"id", "label", "t": "2027-04", "state": "done|active|planned", "claim"?: "fact|estimate|assume|unknown",
                  "tone"?: "accent|fg2|muted", "b"?: 비트}],
       "legend"?: false, "labels"?: {"done": "지난 것", "active": "진행 중", "planned": "앞으로", "today": "오늘"}, "note"?}
    </script></figure>
    비트: 그림의 첫 비트(data-b, 기본 0)에 축·끝 날짜·오늘 선·범례, 그다음 비트에 done·active, 그다음 비트에 planned 가 차례로.
    비트 수가 모자라면 마지막 비트로 당긴다(기본 자리만 조용히. 작가가 적은 b 가 넘치면 vis.js 가 경고한다).
    이름 자리: 시간순으로 모두 축 위에 두고, 글자 수로 어림한 폭이 같은 칸의 이름과 겹치면 한 칸 더 위로 민다(줄기로 표식과 잇는다).
    명세의 설계 기본값은 위아래 번갈아였지만 1920x1080 내보내기에서 축 아래 이름이 같은 날짜의 눈금 글 바로 밑에 놓여
    ("2026.4 / 프로토타입 / 2026.4") 읽기가 꼬여서 위로 모았다. place:"alternate" 로 번갈아 둘 수 있다(아래 이름은 눈금 글 띠 밑).
    항목이 여덟을 넘으면 경고한다. t 가 축 밖이면 경고하고 표식을 가까운 축 끝에 붙인다(날짜 글은 적힌 그대로 + "(축 밖)").
  - <figure class="vis" data-vis="roadmap" data-w="1600" data-h="520"><script type="application/json">
      {"from", "to", "ticks"?, "today"?, "lanes"?: ["이름" | {"id", "label"}],
       "tasks": [{"id", "label", "start": "2026-01", "end": "2026-12", "state": "done|active|planned|gap|cover",
                  "lane"?, "after"?: "앞 일 id", "on"?: "덮는 gap id"(cover 만), "claim"?, "tone"?, "b"?}],
       "milestones"?: [{"t", "label", "state"?: "done|planned", "b"?}], "legend"?: false, "labels"?: {...}, "note"?}
    </script></figure>
    줄: 일마다 한 줄(왼쪽에 이름과 기간, 오른쪽에 막대). lanes 가 있으면 그 이름이 묶음 머리줄이 되고 일은 lane 순서로 묶인다.
    상태: done 채움, active 는 오늘 선까지 채우고 그다음은 외곽선, planned 외곽선, gap 45도 빗금(왼쪽 기간 옆에 길이를 엔진이 센다),
    cover 는 덮는 gap 줄의 빗금 위에 겹쳐 채운다(on 이 없으면 기간이 가장 많이 겹치는 gap). 덮지 못한 기간은 빗금이 그대로
    남고 그 아래에 엔진이 센 기간과 길이를 적는다.
    비트: 첫 비트에 축·줄 이름·오늘 선·범례, done 1, active 2, planned 3, gap 1, cover 2, 마일스톤 3(task 마다 b 로 덮어쓴다).
    검사(그리기는 계속한다): 일이 일곱을 넘으면 경고(제목 있는 장에 드는 수, 명세 기본 열은 넘친다), end < start 면 오류(그 일을 빼고 그린다), after 가 앞 일 끝 다음 달에 시작하지
    않으면 경고, 이름의 "N개월·N년" 이 기간과 다르면 경고, active 에 today 가 없으면 경고(채우지 않고 외곽선만).
    마일스톤 마름모는 축 위 마지막 줄에 놓고, state 가 없으면 today 보다 앞이면 채움, 아니면 외곽선(today 가 없으면 외곽선).
  - 다른 그림과 잇는 선은 긋지 않는다(결정 B12c). 짝은 같은 tone 과 같은 이름으로 보인다(use-of-funds).
  - 색은 테마 토큰만(--accent, --fg, --fg-2, --muted, --line, --bg). 기본 tone: done·planned fg2, active·cover accent, 오늘 선 accent.
  - 닻(DeckVis.anchor): milestones "마일스톤@id"(표식 가운데), roadmap "일@id"(막대 끝 가운데), "마일스톤@이름"(마름모),
    둘 다 "오늘@선"(오늘 선의 축 위 끝점).
  - 내보내기·정지·움직임 줄이기는 scene.js 가 그 단계 끝 상태를 그리고, 인쇄(청중 PDF)는 모든 항목·오늘 선·범례가 보인다
    (효과는 fade, vis-pop, vis-growx 뿐이라 scene.css 인쇄 규칙이 끝 상태로 푼다).
  - 공개: window.DeckVisPlan = { version, parse(날짜) → {start, end, text} | null, format(달 번호) → "2026.11" }(얼림).
*/
(function () {
  "use strict";

  var NAMES = ["milestones", "roadmap"];
  if (!window.DeckVis || !window.DeckVis.kit) {
    NAMES.forEach(function (n) { (window.DeckVisMisordered = window.DeckVisMisordered || []).push(n); });
    console.error("[vis] 원형 " + NAMES.join(", ") + ": vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
    return;
  }
  var K = window.DeckVis.kit;
  var REVEAL = K.REVEAL;

  // ── 조율한 값(1920x1080 내보내기로 확인, _pk2_20261130/PK2-PLAN/built.json defaults_verified) ──
  var MS_MAX = 8;          // 마일스톤 수 상한(넘으면 경고)
  var RM_MAX = 7;          // 일 수 상한(넘으면 경고). 명세 기본 10 은 제목 있는 장에서 슬라이드를 넘는다(줄 84px, demo/_export_evidence/05_rm10.png). 일곱이 든다(04_rm7.png)
  var NAME_SIZE = 30;      // 이름 글(.v-plan-name)
  var DATE_SIZE = 28;      // 날짜 글(.v-plan-date, 28px 하한)
  var MARK_R = 14;         // 마일스톤 원 반지름
  var LEVEL = 78;          // 이름 한 칸(이름 + 날짜 두 줄)의 높이
  var LABEL_GAP = 24;      // 같은 칸 이름끼리 띄울 최소 가로 틈
  var BAND = 64;           // 축 아래 눈금 글 띠(아래쪽 이름은 이 밑에서 시작)
  var TODAY_ROW = 44;      // 오늘 날짜 글 줄
  var BAR_H = 44;          // 일 막대 높이
  var ROW = 84;            // 일 한 줄(이름 + 기간 두 줄)
  var SUB = 76;            // gap 줄에 붙는 cover 한 개의 이름 두 줄
  var HEAD = 50;           // lane 머리줄
  var M_ROW = 56;          // 마일스톤 줄(roadmap)
  var M_LEVEL = 42;        // 마일스톤 글이 겹칠 때 한 칸
  var HATCH = 14;          // 빗금 간격(45도)
  var LABEL_COL_GAP = 40;  // roadmap 왼쪽 글 열과 막대 사이
  var LEGEND_PAD = 10;     // 범례 글 기준선 아래 여유(필요 높이 셈)
  var SWATCH = 28;         // tone 표식(지름 18)과 이름 사이 틈 10 을 더한 폭
  var LEGEND_GAP = 58;    // 맨 아래 글 줄(눈금 글이나 아래 이름)의 기준선에서 범례 가운데까지
  var LABEL_COL_MAX = 0.4; // roadmap 왼쪽 글 열의 최대 폭(그림 폭 비율)

  var STATES_M = { done: 1, active: 1, planned: 1 };
  var STATES_R = { done: 1, active: 1, planned: 1, gap: 1, cover: 1 };
  var BEAT_M = { done: 1, active: 1, planned: 2 };
  var BEAT_R = { done: 1, active: 2, planned: 3, gap: 1, cover: 2, milestone: 3 };
  var TONE_DEF = { done: "fg2", active: "accent", planned: "fg2", gap: "muted", cover: "accent", milestone: "accent" };
  var LABELS = {
    done: "지난 것", active: "진행 중", planned: "앞으로", today: "오늘",
    r_done: "끝남", r_active: "진행 중", r_planned: "예정", r_gap: "공백", r_cover: "대책", r_milestone: "마일스톤", r_today: "오늘"
  };
  var CLAIM = { fact: "확인", estimate: "추정", assume: "가정", unknown: "모름" };
  var CLAIM_ALIAS = { known: "fact", confirmed: "fact", measured: "fact", est: "estimate", hypo: "estimate", assumption: "assume", unk: "unknown" };
  var TONES = { accent: 1, fg2: 1, muted: 1 };

  // ── 날짜 ────────────────────────────────────────────────────────────

  // "2026-11" → {start: 달 번호(y*12+m-1), end: start+1, day: false}. "2026-11-15" 는 그 날의 시작·끝(달 비율)
  function parse(s) {
    var m = String(s === undefined || s === null ? "" : s).trim().match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2];
    if (mo < 1 || mo > 12) return null;
    var base = y * 12 + mo - 1;
    if (m[3] === undefined) return { start: base, end: base + 1, day: false, y: y, m: mo, text: y + "." + mo };
    var d = +m[3];
    var dim = new Date(y, mo, 0).getDate();
    if (d < 1 || d > dim) return null;
    return { start: base + (d - 1) / dim, end: base + d / dim, day: true, y: y, m: mo, d: d, text: y + "." + mo + "." + d };
  }

  function format(idx) {
    var i = Math.floor(idx + 1e-9);
    return Math.floor(i / 12) + "." + (i % 12 + 1);
  }

  // 기간 글: 같은 해면 "2026.1~12", 아니면 "2026.11~2027.2", 한 달이면 "2027.4"
  function rangeText(a, b) {
    if (a.day || b.day) return a.text === b.text ? a.text : a.text + "~" + b.text;
    if (a.y === b.y && a.m === b.m) return a.text;
    if (a.y === b.y) return a.text + "~" + b.m;
    return a.text + "~" + b.text;
  }

  // 달 수 글: 12 의 배수면 "3년", 아니면 "37개월"(소수는 한 자리)
  function monthsText(n) {
    var r = Math.round(n * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 1e-9) {
      r = Math.round(r);
      return r >= 12 && r % 12 === 0 ? r / 12 + "년" : r + "개월";
    }
    return r.toFixed(1) + "개월";
  }

  // 이름에 적힌 길이(“개발 12개월”, “공백 3년”)를 기간과 대조한다. 연도(2027년)는 읽지 않는다
  function statedMonths(label) {
    var m = String(label || "").match(/(?:^|[^\d.])(\d{1,2}(?:\.\d)?)\s*(개월|년)/);
    if (!m) return null;
    return parseFloat(m[1]) * (m[2] === "년" ? 12 : 1);
  }

  function claimOf(v) {
    if (v === undefined || v === null || v === "") return null;
    var k = String(v).trim().toLowerCase();
    k = CLAIM_ALIAS[k] || k;
    return CLAIM[k] ? k : "";
  }

  function toneOf(t, state) {
    if (t !== undefined && t !== null && TONES[t]) return t;
    return TONE_DEF[state] || "accent";
  }

  // ── 축 ──────────────────────────────────────────────────────────────

  // 공통 기간과 축. 실패하면 null(오류를 알린 뒤)
  function span(c, name) {
    var d = c.data;
    var a = parse(d.from), z = parse(d.to);
    if (!a || !z) {
      console.error("[vis] " + name + ": from·to 는 'YYYY-MM' 이다(from " + d.from + ", to " + d.to + "). 그리지 않는다", c.fig);
      return null;
    }
    if (!(z.end > a.start)) {
      console.error("[vis] " + name + ": to 가 from 보다 앞이다(" + d.from + " ~ " + d.to + "). 그리지 않는다", c.fig);
      return null;
    }
    var mode = d.ticks;
    var months = z.end - a.start;
    if (mode !== undefined && mode !== "year" && mode !== "quarter" && mode !== "month") {
      console.warn("[vis] " + name + ": ticks 는 year, quarter, month 다(" + mode + "). 기간 길이로 고른다", c.fig);
      mode = undefined;
    }
    var step;
    if (mode === "year") step = 12;
    else if (mode === "quarter") step = 3;
    else if (mode === "month") step = 1;
    else if (months <= 9) { mode = "month"; step = 1; }
    else if (months <= 30) { mode = "quarter"; step = 3; }
    else if (months <= 120) { mode = "year"; step = 12; }
    else { mode = "year"; step = 24; }
    return { T0: a.start, T1: z.end, from: a, to: z, mode: mode, step: step, months: months };
  }

  // 날짜 축: kit.axis(x) 에 달 번호를 값으로 넘긴다. 눈금은 해(1월)·분기(1·4·7·10월)·달의 첫날에 선다.
  // 축 양끝은 따로 날짜 글(from 달, to 달)을 단다. 끝 글과 겹치거나 앞 눈금 글과 붙는 눈금 글은 비운다(눈금 표시는 남는다)
  function dateAxis(c, svg, S, x0, len, y0) {
    var lenOf = function (v) { return (v - S.T0) / (S.T1 - S.T0) * len; };
    var leftT = S.from.text, rightT = S.to.text;
    var wL = K.textW(leftT, DATE_SIZE), wR = K.textW(rightT, DATE_SIZE);
    var lastRight = x0 + wL;
    var first = true;
    var fmtTick = function (v) {
      var i = Math.round(v);
      var y = Math.floor(i / 12), m = i % 12 + 1;
      var t;
      if (S.mode === "year") t = String(y);
      else if (S.mode === "quarter") t = y + "." + m;
      else t = (m === 1 || first) ? y + "." + m : m + "월";
      var x = x0 + lenOf(v);
      var w = K.textW(t, DATE_SIZE);
      var ok = x - w / 2 >= lastRight + LABEL_GAP && x + w / 2 <= x0 + len - wR - LABEL_GAP;
      if (!ok && S.mode === "month" && first) {
        // 첫 글이 끝 글에 밀리면 다음 글이 해를 단다
        return "";
      }
      if (!ok) return "";
      first = false;
      lastRight = x + w / 2;
      return t;
    };
    var A = K.axis(c, svg, { dir: "x", min: S.T0, max: S.T1, step: S.step, at: { x0: x0, y0: y0, len: len }, fmt: fmtTick, b: c.b0 });
    // kit.axis 가 넣은 "값 축 …" 화면 읽기 글을 기간 글로 바꾼다(끝 눈금 글을 비워 둔 탓에 비어 보인다)
    if (c.desc.length && /^값 축/.test(c.desc[c.desc.length - 1])) c.desc.pop();
    c.desc.push("기간 " + rangeText(S.from, S.to));
    var ly = y0 + 10 + 8 + 26; // kit.axis 의 x 축 눈금 글 자리(눈금 10 + 틈 8 + 글 26)와 같은 줄
    var ends = K.mk("g", { "class": "v-plan-ends" }, svg);
    K.mk("text", { x: K.r1(x0), y: K.r1(ly), "class": "v-axis-text v-plan-end", "text-anchor": "start" }, ends, leftT);
    K.mk("text", { x: K.r1(x0 + len), y: K.r1(ly), "class": "v-axis-text v-plan-end", "text-anchor": "end" }, ends, rightT);
    K.fx(ends, "fade", c.b0, 0, REVEAL);
    return { A: A, X: function (v) { return x0 + lenOf(v); } };
  }

  // 오늘: 범위 안이면 {p, x}, 없거나 밖이면 null(밖이면 경고)
  function todayOf(c, S, name) {
    var d = c.data;
    if (d.today === undefined || d.today === null || d.today === "") return null;
    var p = parse(d.today);
    if (!p) { console.error("[vis] " + name + ": today 는 'YYYY-MM' 이다(" + d.today + "). 오늘 선을 그리지 않는다", c.fig); return null; }
    if (p.start < S.T0 || p.start > S.T1) {
      console.warn("[vis] " + name + ": today " + d.today + " 가 축(" + rangeText(S.from, S.to) + ") 밖이다. 오늘 선을 그리지 않는다", c.fig);
      return null;
    }
    return p;
  }

  function drawToday(c, svg, X, tp, yTop, yBot, labelText) {
    var x = X(tp.start);
    var g = K.mk("g", { "class": "v-plan-today-g" }, svg);
    K.mk("path", { "class": "v-plan-today", d: "M" + K.r1(x) + "," + K.r1(yTop + 12) + "V" + K.r1(yBot) }, g);
    var t = labelText + " " + tp.text;
    var w = K.textW(t, DATE_SIZE);
    var anchor = "middle", tx = x;
    if (x - w / 2 < 0) { anchor = "start"; tx = 0; }
    else if (x + w / 2 > c.W) { anchor = "end"; tx = c.W; }
    K.mk("text", { x: K.r1(tx), y: K.r1(yTop), "class": "v-plan-today-text v-halo", "text-anchor": anchor }, g, t);
    K.fx(g, "fade", c.b0, 0, REVEAL);
    K.anchorRef(c, "오늘@선", x, yBot);
    c.desc.push(t);
    return x;
  }

  // 범례 한 줄: 그림에 쓴 표식과 같은 class 로 그린다. items = [{draw(g) → 폭, label}]
  function legend(c, svg, items, x0, y) {
    if (c.data.legend === false || !items.length) return;
    var g = K.mk("g", { "class": "v-key v-plan-key" }, svg);
    var x = x0;
    items.forEach(function (it) {
      var row = K.placed(g, x, y);
      var w = it.draw(row);
      K.label(row, w + 12, 10, it.label, "v-small v-key-text", "start");
      x += w + 12 + K.textW(it.label, 28) + 44;
    });
    K.fx(g, "fade", c.b0, 0, REVEAL);
  }

  function labelsOf(c) {
    var out = {};
    for (var k in LABELS) if (Object.prototype.hasOwnProperty.call(LABELS, k)) out[k] = LABELS[k];
    var u = c.data.labels || {};
    for (var j in u) if (Object.prototype.hasOwnProperty.call(u, j)) { out[j] = u[j]; out["r_" + j] = u[j]; }
    return out;
  }

  // 비트 안 차례: 같은 비트에 든 것들을 그 비트 길이 안에 고르게(최대 간격 0.3초)
  function staggerer(c) {
    var counts = {};
    var seen = {};
    return {
      add: function (b) { counts[b] = (counts[b] || 0) + 1; },
      next: function (b, len) {
        var n = counts[b] || 1;
        var j = seen[b] || 0;
        seen[b] = j + 1;
        var room = Math.max(0, c.dur(b) - (len || REVEAL) - 0.05);
        var st = n > 1 ? Math.min(0.3, room / (n - 1)) : 0;
        return K.r2(j * st);
      }
    };
  }

  function beatOf(c, explicit, def, what) {
    var b = explicit !== undefined && explicit !== null ? c.beat(explicit, what) : Math.min(def, c.n - 1);
    return Math.max(b, c.b0);
  }

  // ── milestones: 날짜 축 위 마일스톤과 오늘 선 ──────────────────────────
  window.DeckVis.define("milestones", function (c, svg) {
    var d = c.data;
    var S = span(c, "milestones");
    if (!S) return;
    var L = labelsOf(c);
    var raw = d.items || [];
    if (raw.length > MS_MAX) console.warn("[vis] milestones: 항목이 " + raw.length + "개다. " + MS_MAX + "개 이하로 줄이거나 단계로 묶는다", c.fig);
    var items = [];
    raw.forEach(function (it, i) {
      var id = it.id !== undefined ? String(it.id) : "m" + i;
      var p = parse(it.t);
      if (!p) { console.error("[vis] milestones: 항목 " + id + " 의 t 는 'YYYY-MM' 이다(" + it.t + "). 빼고 그린다", c.fig); return; }
      var st = it.state;
      if (!STATES_M[st]) { console.warn("[vis] milestones: 항목 " + id + " 의 state 는 done, active, planned 다(" + st + "). planned 로 본다", c.fig); st = "planned"; }
      var v = p.start, out = false;
      if (v < S.T0 || v >= S.T1) {
        console.warn("[vis] milestones: 항목 " + id + " 의 t " + it.t + " 가 축(" + rangeText(S.from, S.to) + ") 밖이다. 가까운 끝에 붙인다", c.fig);
        v = v < S.T0 ? S.T0 : S.T1;
        out = true;
      }
      var cl = claimOf(it.claim);
      if (cl === "") console.warn("[vis] milestones: 항목 " + id + " 의 claim 은 fact, estimate, assume, unknown 이다(" + it.claim + ")", c.fig);
      var date = p.text + (out ? " (축 밖)" : "") + (cl ? " · " + CLAIM[cl] : "");
      items.push({ id: id, i: i, label: String(it.label || id), p: p, v: v, state: st, tone: toneOf(it.tone, st), toneSet: !!TONES[it.tone],
        claim: cl, date: date, b: it.b, at: Math.max(0, Number(it.at) || 0) }); // at: 비트 안에서 더 기다릴 초(길이 닿은 뒤 켜기)
    });
    items.sort(function (a, b) { return a.v - b.v || a.i - b.i; });
    // 같은 날짜(표식이 반지름 넘게 겹치는 것)는 동심원으로: 뒤의 것이 6px 씩 작아져 위에 앉는다. 색(tone)이 모두 보인다
    items.forEach(function (it, k) {
      var ring = 0;
      for (var q = 0; q < k; q++) if (Math.abs(items[q].v - it.v) * c.W / (S.T1 - S.T0) < MARK_R) ring++;
      it.r = Math.max(5, MARK_R - ring * 6);
    });

    var place = d.place === "alternate" ? "alternate" : "above";
    if (d.place !== undefined && d.place !== "above" && d.place !== "alternate") console.warn("[vis] milestones: place 는 alternate 나 above 다(" + d.place + ")", c.fig);
    var x0 = 0, len = c.W;
    var X0 = function (v) { return x0 + (v - S.T0) / (S.T1 - S.T0) * len; };
    // 자리 정하기: 시간순으로 위·아래 번갈아, 같은 쪽·같은 칸에서 어림 폭이 겹치면 한 칸 더
    var placedList = [];
    var La = 0, Lb = 0;
    items.forEach(function (it, k) {
      var side = place === "above" ? "up" : (k % 2 === 0 ? "up" : "down");
      // tone 을 적은 항목은 이름 앞에 같은 색 표식(지름 18 + 틈 10)을 단다(use-of-funds 의 짝: 같은 색과 같은 이름)
      var w = Math.max(K.textW(it.label, NAME_SIZE) + (it.toneSet ? SWATCH : 0), K.textW(it.date, DATE_SIZE));
      var x = X0(it.v);
      var bx = Math.min(Math.max(0, x - w / 2), c.W - w);
      var lv = 1;
      var hit = function (q) { return q.side === side && q.level === lv && bx < q.bx + q.w + LABEL_GAP && q.bx < bx + w + LABEL_GAP; };
      while (placedList.some(hit)) lv++;
      it.side = side; it.level = lv; it.bx = bx; it.w = w; it.x = x;
      placedList.push(it);
      if (side === "up") La = Math.max(La, lv); else Lb = Math.max(Lb, lv);
    });
    var tp = todayOf(c, S, "milestones");
    var hasLegend = d.legend !== false;
    // 세로 자리: 오늘 글 줄, 위 칸들, 축, 눈금 띠, 아래 칸들, 범례
    var top = tp ? TODAY_ROW : 0;
    var y0 = La ? top + 104 + (La - 1) * LEVEL : top + MARK_R + 18;
    var bottomText = Lb ? y0 + BAND + 26 + (Lb - 1) * LEVEL + 34 : y0 + 44;
    var legendY = bottomText + LEGEND_GAP;
    var need = (hasLegend ? legendY + LEGEND_PAD : bottomText + 10);
    if (need > c.H + 0.5) console.warn("[vis] milestones: 그림 높이 " + c.H + " 가 모자란다(필요 " + Math.ceil(need) + "). data-h 를 늘리거나 place:\"alternate\" 로 칸을 줄인다", c.fig);
    var oy = Math.max(0, Math.floor((c.H - need) / 2));
    y0 += oy; bottomText += oy; legendY += oy; top += oy;

    // 1. 오늘 선(맨 뒤)
    if (tp) drawToday(c, svg, X0, tp, oy + 30, y0 + 10, L.today);
    // 2. 축과 끝 날짜
    var ax = dateAxis(c, svg, S, x0, len, y0);
    var X = ax.X;
    // 3. 항목
    var stag = staggerer(c);
    items.forEach(function (it) {
      it.beat = beatOf(c, it.b, BEAT_M[it.state], "item " + it.id);
      stag.add(it.beat);
    });
    var gStem = K.mk("g", { "class": "v-plan-stems" }, svg);
    var gMark = K.mk("g", { "class": "v-plan-marks" }, svg);
    var gText = K.mk("g", { "class": "v-texts" }, svg);
    items.forEach(function (it) {
      var a = stag.next(it.beat, REVEAL + 0.1) + it.at;
      var x = X(it.v);
      var yN, stem;
      if (it.side === "up") {
        yN = y0 - 72 - (it.level - 1) * LEVEL;
        stem = [y0 - MARK_R - 3, yN + 34 + 8];
      } else {
        yN = y0 + BAND + 26 + (it.level - 1) * LEVEL;
        stem = [y0 + BAND - 4, yN - 26];
      }
      if (Math.abs(stem[0] - stem[1]) >= 12) {
        var sp = K.mk("path", { "class": "v-plan-stem", d: "M" + K.r1(x) + "," + K.r1(stem[0]) + "V" + K.r1(stem[1]) }, gStem);
        K.fx(sp, "fade", it.beat, a, a + REVEAL);
      }
      var mg = K.mk("g", { "class": "v-plan-m t-" + it.tone, "data-plan-id": it.id, "data-state": it.state }, gMark);
      if (it.claim) mg.setAttribute("data-plan-claim", it.claim);
      if (it.state === "active") K.mk("circle", { "class": "v-plan-ring", cx: K.r1(x), cy: K.r1(y0), r: it.r + 7 }, mg);
      K.mk("circle", { "class": "v-plan-mark is-" + it.state, cx: K.r1(x), cy: K.r1(y0), r: it.r, "data-v": it.p.text }, mg);
      mg.classList.add("vis-pop");
      K.fx(mg, "vis-pop", it.beat, a, a + 0.5, { ease: "outBack(1.4)" });
      var cx = it.bx + it.w / 2;
      var tg = K.mk("g", { "class": "v-plan-label", "data-plan-id": it.id }, gText);
      if (it.toneSet) {
        var nw = K.textW(it.label, NAME_SIZE) + SWATCH;
        var sx = cx - nw / 2;
        var sg = K.mk("g", { "class": "t-" + it.tone }, tg);
        K.mk("circle", { "class": "v-plan-mark v-plan-swatch is-" + it.state, cx: K.r1(sx + 9), cy: K.r1(yN - 10), r: 9 }, sg);
        K.mk("text", { x: K.r1(sx + SWATCH), y: K.r1(yN), "class": "v-plan-name v-halo", "text-anchor": "start" }, tg, it.label);
      } else {
        K.mk("text", { x: K.r1(cx), y: K.r1(yN), "class": "v-plan-name v-halo", "text-anchor": "middle" }, tg, it.label);
      }
      K.mk("text", { x: K.r1(cx), y: K.r1(yN + 34), "class": "v-plan-date v-halo", "text-anchor": "middle" }, tg, it.date);
      K.fx(tg, "fade", it.beat, a + 0.1, a + 0.1 + REVEAL);
      K.anchorRef(c, "마일스톤@" + it.id, x, y0);
      c.desc.push(it.label + " " + it.date + " " + (it.state === "done" ? L.done : it.state === "active" ? L.active : L.planned));
    });
    // 4. 범례: 쓴 상태만, 지난 것·진행 중·앞으로·오늘 순서
    var used = {};
    items.forEach(function (it) { used[it.state] = true; });
    var keys = [];
    ["done", "active", "planned"].forEach(function (s) {
      if (!used[s]) return;
      keys.push({ label: L[s], draw: function (row) {
        var g = K.mk("g", { "class": "t-" + TONE_DEF[s] }, row);
        if (s === "active") K.mk("circle", { "class": "v-plan-ring", cx: 21, cy: 0, r: 18 }, g);
        K.mk("circle", { "class": "v-plan-mark is-" + s, cx: 21, cy: 0, r: 11 }, g);
        return 42;
      } });
    });
    if (tp) keys.push({ label: L.today, draw: function (row) { K.mk("path", { "class": "v-plan-today", d: "M14,-22V22" }, row); return 28; } });
    legend(c, svg, keys, 0, legendY - 10);
    K.note(c);
  });

  // ── roadmap: 날짜 축 위 줄 일정(간트 간단판), 공백과 대책 ─────────────
  window.DeckVis.define("roadmap", function (c, svg) {
    var d = c.data;
    var S = span(c, "roadmap");
    if (!S) return;
    var L = labelsOf(c);
    var raw = d.tasks || [];
    if (raw.length > RM_MAX) console.warn("[vis] roadmap: 일이 " + raw.length + "개다. " + RM_MAX + "개 이하로 줄이거나 단계로 묶는다", c.fig);
    var tp = todayOf(c, S, "roadmap");
    var tasks = [], byId = {};
    raw.forEach(function (t, i) {
      var id = t.id !== undefined ? String(t.id) : "t" + i;
      var a = parse(t.start), z = parse(t.end);
      if (!a || !z) { console.error("[vis] roadmap: 일 " + id + " 의 start·end 는 'YYYY-MM' 이다(" + t.start + " ~ " + t.end + "). 빼고 그린다", c.fig); return; }
      if (z.end <= a.start) { console.error("[vis] roadmap: 일 " + id + " 의 end(" + t.end + ")가 start(" + t.start + ")보다 앞이다. 빼고 그린다", c.fig); return; }
      var st = t.state;
      if (!STATES_R[st]) { console.warn("[vis] roadmap: 일 " + id + " 의 state 는 done, active, planned, gap, cover 다(" + st + "). planned 로 본다", c.fig); st = "planned"; }
      if (a.start < S.T0 || z.end > S.T1) console.warn("[vis] roadmap: 일 " + id + " (" + rangeText(a, z) + ")가 축(" + rangeText(S.from, S.to) + ") 밖으로 나간다. 축 안만 그린다", c.fig);
      var label = String(t.label || id);
      var months = z.end - a.start;
      var said = statedMonths(label);
      if (said !== null && Math.abs(said - months) > 0.05) console.warn("[vis] roadmap: 일 " + id + " 의 이름은 " + monthsText(said) + " 인데 기간 " + rangeText(a, z) + " 은 " + monthsText(months) + " 이다", c.fig);
      var cl = claimOf(t.claim);
      if (cl === "") console.warn("[vis] roadmap: 일 " + id + " 의 claim 은 fact, estimate, assume, unknown 이다(" + t.claim + ")", c.fig);
      var task = { id: id, i: i, label: label, a: a, z: z, s: Math.max(S.T0, a.start), e: Math.min(S.T1, z.end), months: months,
        state: st, tone: toneOf(t.tone, st), claim: cl, lane: t.lane, after: t.after, on: t.on, b: t.b, covers: [] };
      if (st === "active") {
        if (!tp) console.warn("[vis] roadmap: 진행 중인 일 " + id + " 을 오늘 선까지 채우려면 today 가 있어야 한다. 외곽선만 그린다", c.fig);
        else if (tp.start <= a.start) console.warn("[vis] roadmap: 진행 중인 일 " + id + " 이 오늘(" + tp.text + ") 뒤에 시작한다. 채우지 않는다", c.fig);
        else if (tp.start >= z.end) console.warn("[vis] roadmap: 진행 중인 일 " + id + " 이 오늘(" + tp.text + ") 전에 끝났다. done 으로 적는다", c.fig);
      }
      tasks.push(task);
      byId[id] = task;
    });
    // after: 앞 일이 끝난 다음 달(바로 그 자리)에 시작하는지만 본다
    tasks.forEach(function (t) {
      if (t.after === undefined || t.after === null) return;
      var p = byId[String(t.after)];
      if (!p) { console.warn("[vis] roadmap: 일 " + t.id + " 의 after " + t.after + " 를 못 찾았다", c.fig); return; }
      if (Math.abs(t.a.start - p.z.end) > 1e-6) {
        console.warn("[vis] roadmap: 일 " + t.id + " 은 " + p.id + " 뒤(after)인데 " + p.id + " 이 " + p.z.text + " 에 끝나고 " + t.id + " 은 " + t.a.text + " 에 시작한다", c.fig);
      }
    });
    // cover 를 덮는 gap 줄에 붙인다(on, 아니면 가장 많이 겹치는 gap). 못 찾으면 제 줄
    var gaps = tasks.filter(function (t) { return t.state === "gap"; });
    var rows = [];
    tasks.forEach(function (t) {
      if (t.state !== "cover") return;
      var host = null;
      if (t.on !== undefined && t.on !== null) {
        host = byId[String(t.on)];
        if (!host || host.state !== "gap") { console.warn("[vis] roadmap: cover " + t.id + " 의 on " + t.on + " 이 gap 이 아니다. 겹치는 gap 을 찾는다", c.fig); host = null; }
      }
      if (!host) {
        var best = 0;
        gaps.forEach(function (g) {
          var ov = Math.min(g.e, t.e) - Math.max(g.s, t.s);
          if (ov > best + 1e-9) { best = ov; host = g; }
        });
      }
      if (host) { host.covers.push(t); t.host = host; }
      else console.warn("[vis] roadmap: cover " + t.id + " 와 겹치는 gap 이 없다. 제 줄에 그린다", c.fig);
    });
    // 줄 목록. lanes 가 있으면 lane 순서로 묶고 머리줄을 단다
    var lanes = (d.lanes || []).map(function (l) {
      return typeof l === "object" && l ? { id: String(l.id !== undefined ? l.id : l.label), label: String(l.label !== undefined ? l.label : l.id) } : { id: String(l), label: String(l) };
    });
    var own = tasks.filter(function (t) { return !t.host; });
    if (lanes.length) {
      var laneOf = function (t) {
        if (t.lane === undefined || t.lane === null) return -1;
        for (var q = 0; q < lanes.length; q++) if (lanes[q].id === String(t.lane) || lanes[q].label === String(t.lane)) return q;
        console.warn("[vis] roadmap: 일 " + t.id + " 의 lane " + t.lane + " 이 lanes 에 없다. 맨 뒤에 둔다", c.fig);
        return -1;
      };
      var groups = lanes.map(function () { return []; });
      var rest = [];
      own.forEach(function (t) { var q = laneOf(t); if (q >= 0) groups[q].push(t); else rest.push(t); });
      lanes.forEach(function (l, q) {
        if (!groups[q].length) return;
        rows.push({ kind: "head", label: l.label });
        groups[q].forEach(function (t) { rows.push({ kind: "task", t: t }); });
      });
      rest.forEach(function (t) { rows.push({ kind: "task", t: t }); });
    } else {
      own.forEach(function (t) { rows.push({ kind: "task", t: t }); });
    }
    // 마일스톤
    var ms = [];
    (d.milestones || []).forEach(function (m, i) {
      var p = parse(m.t);
      if (!p) { console.error("[vis] roadmap: 마일스톤 " + (m.label || i) + " 의 t 는 'YYYY-MM' 이다(" + m.t + "). 빼고 그린다", c.fig); return; }
      var v = p.start;
      if (v < S.T0 || v >= S.T1) {
        console.warn("[vis] roadmap: 마일스톤 " + (m.label || i) + " 의 t " + m.t + " 가 축 밖이다. 가까운 끝에 붙인다", c.fig);
        v = v < S.T0 ? S.T0 : S.T1;
      }
      var st = m.state === "done" || m.state === "planned" ? m.state : (tp && p.start < tp.start ? "done" : "planned");
      ms.push({ label: String(m.label || "마일스톤 " + (i + 1)), p: p, v: v, state: st, tone: toneOf(m.tone, "milestone"), b: m.b, i: i });
    });
    ms.sort(function (a, b) { return a.v - b.v || a.i - b.i; });

    // 왼쪽 글 열 폭: 이름·기간·머리줄 중 가장 긴 어림 폭
    var lw = 0;
    var dateLine = function (t) {
      var s = rangeText(t.a, t.z);
      if (t.state === "gap") s += " · " + monthsText(t.months);
      if (t.claim) s += " · " + CLAIM[t.claim];
      return s;
    };
    rows.forEach(function (r) {
      if (r.kind === "head") { lw = Math.max(lw, K.textW(r.label, 28)); return; }
      lw = Math.max(lw, K.textW(r.t.label, NAME_SIZE), K.textW(dateLine(r.t), DATE_SIZE));
      r.t.covers.forEach(function (cv) { lw = Math.max(lw, K.textW(cv.label, NAME_SIZE), K.textW(dateLine(cv), DATE_SIZE)); });
    });
    if (ms.length) lw = Math.max(lw, K.textW(L.r_milestone, 30));
    var colMax = c.W * LABEL_COL_MAX;
    if (lw > colMax) console.warn("[vis] roadmap: 왼쪽 이름이 길다(어림 " + Math.round(lw) + "px, 한도 " + Math.round(colMax) + "px). 이름을 줄인다", c.fig);
    var x0 = Math.min(colMax, lw) + LABEL_COL_GAP;
    var len = c.W - x0;
    var X0 = function (v) { return x0 + (v - S.T0) / (S.T1 - S.T0) * len; };

    // 마일스톤 글 자리: 칸마다 마름모 오른쪽, 왼쪽, (둘째 칸부터) 마름모 아래 가운데 순서로 본다. 그림 안에 들고, 같은 칸 글과
    // 어림 폭이 겹치지 않고, 오늘 선을 가로지르지 않는 첫 자리. 셋 다 안 되면 한 칸 아래로
    var mPlaced = [], mLevels = 0;
    var todayX0 = tp ? X0(tp.start) : null;
    ms.forEach(function (m) {
      var x = X0(m.v);
      var nameW = K.textW(m.label, NAME_SIZE), dateW = K.textW(m.p.text, DATE_SIZE);
      var w = nameW + 10 + dateW;
      var free = function (bx, lv) {
        if (bx < x0 || bx + w > c.W) return false;
        if (todayX0 !== null && todayX0 > bx - 8 && todayX0 < bx + w + 8) return false;
        return !mPlaced.some(function (q) { return q.level === lv && bx < q.bx + q.w + LABEL_GAP && q.bx < bx + w + LABEL_GAP; });
      };
      var lv = 1, bx = null;
      for (; lv < 8 && bx === null; lv++) {
        var cand = [x + 20, x - 20 - w];
        if (lv > 1) cand.push(Math.min(Math.max(x0, x - w / 2), c.W - w));
        for (var q = 0; q < cand.length; q++) if (free(cand[q], lv)) { bx = cand[q]; break; }
      }
      lv--;
      if (bx === null) { bx = x + 20 + w <= c.W ? x + 20 : x - 20 - w; lv = 1; }
      m.x = x; m.bx = bx; m.w = w; m.nameW = nameW; m.level = lv;
      mPlaced.push(m);
      mLevels = Math.max(mLevels, lv);
    });

    // 세로 자리
    var top = tp ? TODAY_ROW : 0;
    var y = top;
    rows.forEach(function (r) {
      r.y = y;
      if (r.kind === "head") { r.h = HEAD; }
      else r.h = ROW + r.t.covers.length * SUB;
      y += r.h;
    });
    var mY = y;
    if (ms.length) y += M_ROW + (mLevels - 1) * M_LEVEL;
    var y0 = y + 14;
    var hasLegend = d.legend !== false;
    var legendY = y0 + 44 + LEGEND_GAP;
    var need = hasLegend ? legendY + LEGEND_PAD : y0 + 54;
    if (need > c.H + 0.5) console.warn("[vis] roadmap: 그림 높이 " + c.H + " 가 모자란다(필요 " + Math.ceil(need) + "). data-h 를 늘린다", c.fig);
    var oy = Math.max(0, Math.floor((c.H - need) / 2));
    rows.forEach(function (r) { r.y += oy; });
    mY += oy; y0 += oy; legendY += oy;

    // 빗금 무늬(그림마다 id 하나)
    var hatchId = c.id + "-hatch";
    var defs = K.mk("defs", {}, svg);
    var pat = K.mk("pattern", { id: hatchId, patternUnits: "userSpaceOnUse", width: HATCH, height: HATCH, patternTransform: "rotate(45)" }, defs);
    K.mk("path", { "class": "v-plan-hatch", d: "M0,0V" + HATCH }, pat);

    var ax = dateAxis(c, svg, S, x0, len, y0);
    var X = ax.X;
    var stag = staggerer(c);
    var all = [];
    rows.forEach(function (r) {
      if (r.kind !== "task") return;
      all.push(r.t);
      r.t.covers.forEach(function (cv) { all.push(cv); });
    });
    all.forEach(function (t) { t.beat = beatOf(c, t.b, BEAT_R[t.state], "task " + t.id); stag.add(t.beat); });
    ms.forEach(function (m) { m.beat = beatOf(c, m.b, BEAT_R.milestone, "milestone " + m.label); stag.add(m.beat); });
    all.forEach(function (t) { t.at = stag.next(t.beat, 0.75); });

    var gBars = K.mk("g", { "class": "v-plan-bars" }, svg);
    var gText = K.mk("g", { "class": "v-texts" }, svg);
    var gNames = K.mk("g", { "class": "v-plan-names" }, gText);
    K.fx(gNames, "fade", c.b0, 0, REVEAL);
    var tx = (tp ? X(tp.start) : null);
    var used = {};
    var leftovers = [];

    // 줄 이름은 그림 첫 비트에(줄 머리), 기간은 막대와 함께. gap 줄에 붙는 cover 는 줄 머리가 아니라 이름도 막대와 함께 들어온다
    function nameLines(t, yN, withBar) {
      var nt = K.mk("text", { x: 0, y: K.r1(yN), "class": "v-plan-name", "data-plan-id": t.id }, withBar ? gText : gNames, t.label);
      if (withBar) K.fx(nt, "fade", t.beat, t.at, t.at + REVEAL);
      var dt = K.mk("text", { x: 0, y: K.r1(yN + 34), "class": "v-plan-date", "data-plan-id": t.id }, gText, dateLine(t));
      K.fx(dt, "fade", t.beat, t.at, t.at + REVEAL);
    }

    function bar(t, by) {
      var xs = X(t.s), xe = X(t.e), w = Math.max(0, xe - xs);
      used[t.state] = true;
      var g = K.mk("g", { "class": "v-plan-task t-" + t.tone, "data-plan-id": t.id, "data-state": t.state }, gBars);
      if (t.claim) g.setAttribute("data-plan-claim", t.claim);
      if (t.state === "done" || t.state === "cover") {
        var gr = K.mk("g", { "class": "vis-growx", style: "--ox:" + K.r1(xs) + "px" }, g);
        // gap 위에 겹친 cover 는 위아래 0.5px 씩 넉넉히 덮는다(인쇄 PDF 에서 같은 변의 빗금이 실금으로 비치지 않게)
        var ov = t.host ? 0.5 : 0;
        K.mk("rect", { "class": "v-plan-bar is-" + t.state, x: K.r1(xs), y: K.r1(by - ov), width: K.r2(w), height: BAR_H + 2 * ov }, gr);
        K.fx(gr, "vis-growx", t.beat, t.at, t.at + 0.75, { ease: "io3" });
      } else if (t.state === "planned") {
        var pr = K.mk("rect", { "class": "v-plan-bar is-planned", x: K.r1(xs + 1.5), y: K.r1(by + 1.5), width: K.r2(Math.max(0, w - 3)), height: BAR_H - 3 }, g);
        K.fx(pr, "fade", t.beat, t.at, t.at + REVEAL);
      } else if (t.state === "gap") {
        var gp = K.mk("g", { "class": "v-plan-gap" }, g);
        K.mk("rect", { "class": "v-plan-bar is-gap", x: K.r1(xs), y: K.r1(by), width: K.r2(w), height: BAR_H, style: "fill:url(#" + hatchId + ")" }, gp);
        // 점선 테두리는 막대 안쪽으로 1.5px 들인다(cover 가 덮을 때 테두리가 cover 변 밖으로 비치지 않게)
        K.mk("rect", { "class": "v-plan-gapline", x: K.r1(xs + 1.5), y: K.r1(by + 1.5), width: K.r2(Math.max(0, w - 3)), height: BAR_H - 3 }, gp);
        K.fx(gp, "fade", t.beat, t.at, t.at + REVEAL);
      } else {
        // active: 전체 기간 외곽선, 시작부터 오늘까지 채움(오늘이 없거나 시작 전이면 채움 없음)
        var ol = K.mk("rect", { "class": "v-plan-outline", x: K.r1(xs + 1.5), y: K.r1(by + 1.5), width: K.r2(Math.max(0, w - 3)), height: BAR_H - 3 }, g);
        K.fx(ol, "fade", t.beat, t.at, t.at + REVEAL);
        if (tx !== null && tx > xs) {
          var fe = Math.min(tx, xe);
          var fg = K.mk("g", { "class": "vis-growx", style: "--ox:" + K.r1(xs) + "px" }, g);
          // 끝을 오늘 선과 같은 반올림(0.1px)으로 맞춘다: 채움 끝 = 오늘 선 x
          K.mk("rect", { "class": "v-plan-fill", x: K.r1(xs), y: K.r1(by), width: K.r2(K.r1(fe) - K.r1(xs)), height: BAR_H, "data-fill-end": K.r1(fe) }, fg);
          K.fx(fg, "vis-growx", t.beat, t.at, t.at + 0.75, { ease: "io3" });
        }
      }
      K.anchorRef(c, "일@" + t.id, xe, by + BAR_H / 2);
      c.desc.push(t.label + " " + dateLine(t) + " " + (L["r_" + t.state] || t.state));
      return { xs: xs, xe: xe };
    }

    rows.forEach(function (r) {
      if (r.kind === "head") {
        var ht = K.label(gNames, 0, r.y + 34, r.label, "v-plan-lane", "start");
        ht.setAttribute("data-plan-lane", r.label);
        return;
      }
      var t = r.t;
      // 막대는 그 일의 이름 두 줄과 같은 높이(cover 가 붙은 gap 줄도 첫 두 줄에 맞춘다. 덮지 못한 공백 글은 막대 아래)
      var by = r.y + ROW / 2 - BAR_H / 2;
      nameLines(t, r.y + 30);
      bar(t, by);
      t.covers.forEach(function (cv, k) {
        var yC = r.y + 30 + (k + 1) * SUB;
        nameLines(cv, yC, true);
        // 왼쪽 이름이 어느 막대인지: 기준선 왼쪽에 매단 같은 색 네모(글 기준선은 그대로 0)
        var swg = K.mk("g", { "class": "t-" + cv.tone }, gText);
        K.mk("rect", { "class": "v-plan-bar is-cover v-plan-swatch", x: -36, y: K.r1(yC - 22), width: 22, height: 22 }, swg);
        K.fx(swg, "fade", cv.beat, cv.at, cv.at + REVEAL);
        bar(cv, by);
      });
      // 덮지 못한 공백: gap 기간에서 cover 들의 합집합을 뺀 구간. 빗금은 그대로 두고 그 아래에 기간과 길이를 적는다
      if (t.state === "gap" && t.covers.length) {
        var segs = [[t.s, t.e]];
        t.covers.forEach(function (cv) {
          var next = [];
          segs.forEach(function (sg) {
            if (cv.e <= sg[0] || cv.s >= sg[1]) { next.push(sg); return; }
            if (cv.s > sg[0]) next.push([sg[0], cv.s]);
            if (cv.e < sg[1]) next.push([cv.e, sg[1]]);
          });
          segs = next;
        });
        var lastB = Math.max.apply(null, t.covers.map(function (cv) { return cv.beat; }));
        var lastA = Math.max.apply(null, t.covers.filter(function (cv) { return cv.beat === lastB; }).map(function (cv) { return cv.at; }));
        segs.filter(function (sg) { return sg[1] - sg[0] > 1e-6; }).forEach(function (sg) {
          var a = { text: format(sg[0]), y: Math.floor(sg[0] / 12), m: Math.floor(sg[0]) % 12 + 1, day: Math.abs(sg[0] - Math.round(sg[0])) > 1e-6 };
          var zi = sg[1] - 1;
          var z = { text: format(zi), y: Math.floor(zi / 12), m: Math.floor(zi + 1e-9) % 12 + 1, day: a.day };
          var txt = "남는 공백 " + rangeText(a, z) + " · " + monthsText(sg[1] - sg[0]);
          var xs = X(sg[0]), xe = X(sg[1]);
          var w = K.textW(txt, DATE_SIZE);
          var anchor = xs + w <= c.W ? "start" : "end";
          var lt = K.mk("text", { x: K.r1(anchor === "start" ? xs : xe), y: K.r1(by + BAR_H + 34), "class": "v-plan-left v-halo", "text-anchor": anchor,
            "data-from": K.r2(sg[0]), "data-to": K.r2(sg[1]) }, gText, txt);
          lt.setAttribute("data-plan-left", t.id);
          K.fx(lt, "fade", lastB, lastA + 0.75, lastA + 0.75 + REVEAL);
          leftovers.push({ gap: t.id, from: sg[0], to: sg[1], xs: xs, xe: xe });
          c.desc.push(txt);
        });
      }
    });

    // 마일스톤 줄
    if (ms.length) {
      K.label(gNames, 0, mY + 40, L.r_milestone, "v-plan-lane", "start");
      var gM = K.mk("g", { "class": "v-plan-ms" }, svg);
      ms.forEach(function (m) {
        var a = stag.next(m.beat, REVEAL + 0.1);
        var cy = mY + 30;
        var ty = mY + 40 + (m.level - 1) * M_LEVEL;
        used["milestone"] = true;
        var dg = K.mk("g", { "class": "v-plan-dia-g t-" + m.tone, "data-state": m.state }, gM);
        K.mk("path", { "class": "v-plan-dia is-" + m.state, d: "M" + K.r1(m.x) + "," + K.r1(cy - 15) + "L" + K.r1(m.x + 15) + "," + K.r1(cy) + "L" + K.r1(m.x) + "," + K.r1(cy + 15) + "L" + K.r1(m.x - 15) + "," + K.r1(cy) + "Z" }, dg);
        dg.classList.add("vis-pop");
        K.fx(dg, "vis-pop", m.beat, a, a + 0.5, { ease: "outBack(1.4)" });
        if (m.level > 1) {
          var st = K.mk("path", { "class": "v-plan-stem", d: "M" + K.r1(m.x) + "," + K.r1(cy + 18) + "V" + K.r1(ty - 22) }, gM);
          K.fx(st, "fade", m.beat, a, a + REVEAL);
        }
        var lg = K.mk("g", { "class": "v-plan-label" }, gText);
        K.mk("text", { x: K.r1(m.bx), y: K.r1(ty), "class": "v-plan-name v-halo", "text-anchor": "start" }, lg, m.label);
        K.mk("text", { x: K.r1(m.bx + m.nameW + 10), y: K.r1(ty), "class": "v-plan-date v-halo", "text-anchor": "start" }, lg, m.p.text);
        K.fx(lg, "fade", m.beat, a + 0.1, a + 0.1 + REVEAL);
        K.anchorRef(c, "마일스톤@" + m.label, m.x, cy);
        c.desc.push(L.r_milestone + " " + m.label + " " + m.p.text);
      });
    }

    // 오늘 선: 막대 위, 글 아래(글은 바탕색 테두리로 선 위에서도 읽힌다). 오늘 글 줄에서 축까지
    if (tp) {
      var todayG = drawToday(c, svg, X, tp, oy + 30, y0 + 10, L.r_today);
      // 글 묶음을 맨 위로
      svg.appendChild(gText);
      void todayG;
    }

    // 범례: 쓴 상태만
    var keys = [];
    var sw = function (cls, extra) {
      return function (row) {
        var g = K.mk("g", { "class": extra || "" }, row);
        if (cls === "active") {
          K.mk("rect", { "class": "v-plan-outline", x: 1.5, y: -12.5, width: 45, height: 25 }, g);
          K.mk("rect", { "class": "v-plan-fill", x: 0, y: -14, width: 24, height: 28 }, g);
        } else if (cls === "planned") {
          K.mk("rect", { "class": "v-plan-bar is-planned", x: 1.5, y: -12.5, width: 45, height: 25 }, g);
        } else if (cls === "gap") {
          K.mk("rect", { "class": "v-plan-bar is-gap", x: 0, y: -14, width: 48, height: 28, style: "fill:url(#" + hatchId + ")" }, g);
          K.mk("rect", { "class": "v-plan-gapline", x: 1, y: -13, width: 46, height: 26 }, g);
        } else if (cls === "milestone") {
          K.mk("path", { "class": "v-plan-dia is-planned", d: "M15,-15L30,0L15,15L0,0Z" }, g);
          return 30;
        } else {
          K.mk("rect", { "class": "v-plan-bar is-" + cls, x: 0, y: -14, width: 48, height: 28 }, g);
        }
        return 48;
      };
    };
    ["done", "active", "planned", "gap", "cover", "milestone"].forEach(function (s) {
      if (used[s]) keys.push({ label: L["r_" + s], draw: sw(s, "t-" + TONE_DEF[s]) });
    });
    if (tp) keys.push({ label: L.r_today, draw: function (row) { K.mk("path", { "class": "v-plan-today", d: "M14,-22V22" }, row); return 28; } });
    legend(c, svg, keys, 0, legendY - 10);
    c.fig.__planLeftovers = leftovers;
    K.note(c);
  });

  window.DeckVisPlan = Object.freeze({ version: "1.0.0", parse: parse, format: format });
})();
