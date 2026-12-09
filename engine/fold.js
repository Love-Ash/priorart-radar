/*
  펼치고 접는 목록 (fold.js, 2026-11-30 PK2-FOLD). classic script, 의존성 없음. engine/beat.js 의 DeckBeat.watch 로 비트를 받는다.
  모양은 engine/fold.css. 싣는 순서: stage.js, scene.js, beat.js 뒤(DOMContentLoaded 에 DeckBeat 를 찾으므로 beat.js 보다 앞이어도 된다).

  덱 계약
  - 목록(ol·ul)에 data-fold="1:open=1; 2:open=2; 3:open=all". 열쇠는 "비트:open=값" 을 쌍반점으로 잇는다.
      값: all | none | 항목 번호(1부터) | 쉼표 목록 "1,3" | 구간 "2-4".
      열쇠가 없는 비트는 그 앞 가장 가까운 열쇠를 따른다. 첫 열쇠 앞 비트(보통 비트 0)는 전부 접힘.
  - data-fold-mode="accordion"(기본): 그 비트의 열쇠에 적힌 항목만 펼친다(앞 항목은 접힌다).
    data-fold-mode="accumulate": 펼친 항목이 남는다(열쇠까지의 합집합. none 열쇠가 다시 비운다).
  - 항목은 목록의 자식 [data-fold-item]. 그 안에 [data-fold-head](늘 보이는 줄)와 [data-fold-body](접히는 칸).
    몸 칸에는 처음 펼쳐지는 비트를 data-b 로 적는다(scene_check S4 가 그 비트에 글을 센다. 실행기는 data-fx 가 없으면 읽지 않는다).
  - 그림은 비트의 순수 함수다. 높이를 재지 않는다(fold.css 의 grid-template-rows 0fr→1fr).

  알리는 것(콘솔 한 줄씩)
  - console.error: 마지막 열쇠가 all 이 아니다, 또는 all 열쇠가 이 장의 비트 수 밖이다(끝 화면 규칙 A8. scene_check S10(d) 은 FAIL).
                   열쇠를 하나도 못 읽었다(전부 펼친 채로 둔다).
                   beat.js 가 없다: '[fold] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다' 한 줄, 그리고 마지막 열쇠의 끝 상태로 그린다.
  - console.warn:  몸 칸 data-b 가 그 항목이 처음 펼쳐지는 비트와 다르다(없으면 0 으로 본다).
                   data-fold-body 가 없는 항목(머리만 보인다). 못 읽은 열쇠 조각, 없는 항목 번호, 비트 수 밖의 열쇠, 모르는 data-fold-mode.

  DOM 에 남기는 것: 목록 .fold-on, data-fold-beat="지금 그린 비트", 정지 모드면 .fold-still.
                    항목 data-fold-state="open|closed|head", 펼친 항목 .fold-open, 그 비트의 열쇠가 적은 펼친 항목 .fold-now
                    (번호만 강조색. all 열쇠의 끝 화면에는 없다), 몸 칸 .is-open, 몸 칸 안쪽 감싸개 div.fold-in.
  공개 API: DeckFold.version, DeckFold.parse(값) → 열쇠 목록, DeckFold.openAt(목록, 비트) → 항목마다 참·거짓, DeckFold.lists().
*/
(function () {
  "use strict";

  if (window.DeckFold) return;

  var TAG = "[fold]";
  var MISSING_BEAT = "[fold] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다";
  var MODES = { accordion: 1, accumulate: 1 };
  var records = [];

  // scene.js parseBeats(beat.js beatsOf)와 같은 칸 수
  function beatsOf(slide) {
    var spec = slide ? (slide.getAttribute("data-beats") || "").trim() : "";
    if (!spec) return 1;
    if (/^\d+$/.test(spec)) return Math.max(1, parseInt(spec, 10));
    var n = spec.split(",").filter(function (p) { return p.trim(); }).length;
    return n || 1;
  }

  // "1:open=1; 2:open=2,3; 4:open=all" → [{ b, kind: "all"|"none"|"set", set: [0부터 번호], raw }]
  function parse(spec, warn) {
    var keys = {};
    String(spec || "").split(";").forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.match(/^(\d+)\s*:\s*open\s*=\s*(.+)$/i);
      if (!m) { if (warn) warn("열쇠 조각을 못 읽었다(비트:open=값 꼴): \"" + part + "\""); return; }
      var b = parseInt(m[1], 10);
      var v = m[2].trim().toLowerCase();
      var key = { b: b, kind: "set", set: [], raw: part };
      if (v === "all" || v === "none") {
        key.kind = v;
      } else {
        var ok = true;
        v.split(",").forEach(function (tok) {
          tok = tok.trim();
          var r = tok.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
          if (!r) { ok = false; return; }
          var a = parseInt(r[1], 10), z = r[2] ? parseInt(r[2], 10) : a;
          if (a < 1 || z < a) { ok = false; return; }
          for (var k = a; k <= z; k++) if (key.set.indexOf(k - 1) < 0) key.set.push(k - 1);
        });
        if (!ok || !key.set.length) { if (warn) warn("열쇠 값을 못 읽었다(all, none, 1, 1,3, 2-4): \"" + part + "\""); return; }
      }
      if (keys[b] && warn) warn("비트 " + b + " 열쇠가 둘이다. 뒤의 것(\"" + part + "\")을 쓴다");
      keys[b] = key;
    });
    return Object.keys(keys).map(function (k) { return keys[k]; }).sort(function (x, y) { return x.b - y.b; });
  }

  // 비트 beat 에서 그 비트의 열쇠가 적은 항목(지금 펼치는 항목). all·none 열쇠나 첫 열쇠 앞이면 빈 목록
  function nowSet(keys, beat) {
    var cur = null;
    for (var k = 0; k < keys.length && keys[k].b <= beat; k++) cur = keys[k];
    return cur && cur.kind === "set" ? cur.set : [];
  }

  // 비트 beat 에서 항목마다 펼침 여부
  function openState(keys, mode, count, beat) {
    var open = [], k, j;
    for (j = 0; j < count; j++) open.push(false);
    for (k = 0; k < keys.length && keys[k].b <= beat; k++) {
      var key = keys[k];
      if (mode !== "accumulate" || key.kind === "none") for (j = 0; j < count; j++) open[j] = false;
      if (key.kind === "all") for (j = 0; j < count; j++) open[j] = true;
      else if (key.kind === "set") key.set.forEach(function (x) { if (x < count) open[x] = true; });
    }
    return open;
  }

  function describe(list) {
    var slide = list.closest ? list.closest(".slide") : null;
    var id = slide && slide.getAttribute("data-id");
    return id ? "장 " + id : "장 ?";
  }

  // 몸 칸 안을 감싸개 하나로 모은다(0fr 로 접히려면 min-height: 0 인 진짜 요소가 하나 있어야 한다)
  function wrapBody(body) {
    var first = body.firstElementChild;
    if (first && first.classList.contains("fold-in") && body.children.length === 1) return first;
    var inner = document.createElement("div");
    inner.className = "fold-in";
    while (body.firstChild) inner.appendChild(body.firstChild);
    body.appendChild(inner);
    return inner;
  }

  function setup(list) {
    if (list.__fold) return list.__fold;
    var where = describe(list);
    var warn = function (msg) { console.warn(TAG + " " + where + ": " + msg); };
    var slide = list.closest ? list.closest(".slide") : null;
    var n = beatsOf(slide);
    var mode = (list.getAttribute("data-fold-mode") || "accordion").trim().toLowerCase();
    if (!MODES[mode]) { warn("모르는 data-fold-mode=\"" + mode + "\". accordion 으로 그린다"); mode = "accordion"; }

    var itemEls = Array.prototype.filter.call(list.children, function (c) { return c.hasAttribute("data-fold-item"); });
    if (!itemEls.length) {
      itemEls = Array.prototype.filter.call(list.children, function (c) { return c.tagName === "LI"; });
      if (itemEls.length) warn("[data-fold-item] 이 없어 li 자식을 항목으로 쓴다");
    }
    var items = itemEls.map(function (el, k) {
      var body = el.querySelector("[data-fold-body]");
      if (!body) warn((k + 1) + "번째 항목에 [data-fold-body] 가 없다. 머리만 보인다");
      return { el: el, body: body, inner: body ? wrapBody(body) : null };
    });

    var keys = parse(list.getAttribute("data-fold"), warn);
    var rec = { list: list, slide: slide, n: n, mode: mode, keys: keys, items: items, beat: null, bad: false, finalBeat: n - 1 };

    if (!keys.length) {
      console.error(TAG + " " + where + ": data-fold 열쇠를 하나도 못 읽었다. 전부 펼친 채로 둔다");
      rec.bad = true;
    } else {
      keys.forEach(function (key) {
        if (key.b > n - 1) warn("열쇠 \"" + key.raw + "\" 의 비트 " + key.b + " 는 이 장의 비트 수(" + n + ") 밖이라 오지 않는다");
        if (key.kind === "set") key.set.forEach(function (x) {
          if (x >= items.length) warn("열쇠 \"" + key.raw + "\" 의 " + (x + 1) + "번째 항목이 없다(항목 " + items.length + "개)");
        });
      });
      var last = keys[keys.length - 1];
      if (last.kind !== "all") {
        console.error(TAG + " " + where + ": 마지막 열쇠 \"" + last.raw + "\" 가 all 이 아니다. 끝 화면(마지막 비트)은 전부 펼친다(A8, scene_check S10)");
      } else if (last.b > n - 1) {
        console.error(TAG + " " + where + ": all 열쇠 \"" + last.raw + "\" 가 비트 수(" + n + ") 밖이라 끝 화면이 전부 펼쳐지지 않는다(A8)");
      }
      // 몸 칸 data-b 와 처음 펼쳐지는 비트 대조
      items.forEach(function (it, k) {
        if (!it.body) return;
        var first = -1;
        for (var b = 0; b < Math.max(n, 1) && first < 0; b++) if (openState(keys, mode, items.length, b)[k]) first = b;
        if (first < 0) return;
        var raw = it.body.getAttribute("data-b");
        var got = raw === null ? 0 : parseInt(raw, 10);
        if (got !== first) {
          warn((k + 1) + "번째 몸 칸 data-b=" + (raw === null ? "(없음, 0)" : "\"" + raw + "\"") +
            " 가 처음 펼쳐지는 비트 " + first + " 와 다르다. S4 가 그 글을 다른 비트에 센다");
        }
      });
    }
    list.classList.add("fold-on");
    list.__fold = rec;
    records.push(rec);
    return rec;
  }

  function render(rec, beat, still, instant) {
    var list = rec.list;
    var open = rec.bad ? rec.items.map(function () { return true; }) : openState(rec.keys, rec.mode, rec.items.length, beat);
    var now = rec.bad ? [] : nowSet(rec.keys, beat);
    if (instant) list.classList.add("fold-instant");
    list.classList.toggle("fold-still", !!still);
    list.setAttribute("data-fold-beat", String(beat));
    rec.items.forEach(function (it, k) {
      var on = !!open[k];
      if (!it.body) {
        it.el.setAttribute("data-fold-state", "head");
        it.el.classList.remove("fold-open", "fold-now");
        return;
      }
      it.el.classList.toggle("fold-open", on);
      it.el.classList.toggle("fold-now", on && now.indexOf(k) >= 0);
      it.el.setAttribute("data-fold-state", on ? "open" : "closed");
      it.body.classList.toggle("is-open", on);
    });
    rec.beat = beat;
    if (instant) {
      void list.offsetHeight;  // 전환 없이 바뀐 값을 먼저 확정하고 전환을 되살린다
      list.classList.remove("fold-instant");
    }
  }

  function lastKeyBeat(rec) {
    return rec.keys.length ? rec.keys[rec.keys.length - 1].b : 0;
  }

  function start() {
    var lists = document.querySelectorAll("[data-fold]");
    if (!lists.length) return;
    var recs = Array.prototype.map.call(lists, setup);
    var beat = window.DeckBeat;
    if (!beat || typeof beat.watch !== "function") {
      console.error(MISSING_BEAT);
      recs.forEach(function (rec) { render(rec, lastKeyBeat(rec), true, true); });
      return;
    }
    recs.forEach(function (rec) {
      // 처음 그림이 오기 전에도 비트 0 모습(접힘)으로 둔다. 처음 그림(init)과 정지 모드는 전환 없이 바로 그린다
      render(rec, 0, false, true);
      beat.watch(rec.list, function (b, info) {
        render(rec, b, info.still, info.reason === "init" || info.still);
      });
    });
  }

  window.DeckFold = {
    version: "1.0.0",
    parse: function (spec) { return parse(spec, null); },
    openAt: function (list, beat) {
      var rec = list && list.__fold;
      if (!rec) return null;
      return rec.bad ? rec.items.map(function () { return true; }) : openState(rec.keys, rec.mode, rec.items.length, beat);
    },
    lists: function () { return records.map(function (r) { return r.list; }); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
