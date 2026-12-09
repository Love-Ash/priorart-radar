/*
  표 칸 상태 (matrix.js, 2026-11-30 PK2-MATRIX). classic script, 의존성 없음. stage.js 뒤라면 어느 순서로 실어도 된다
  (권장 자리: craft.js 뒤. 비트는 engine/beat.js 의 DeckBeat.watch 로만 받는다, 결정 B1). 모양은 matrix.css 가 정한다.

  작가가 쓰는 것
  - table data-cells="1:hit=td[data-best]; 2:out=tbody tr:not([data-keep]); 3:tint=col(3)"
      열쇠 = 비트(0부터, scene.js data-b 와 같은 수):동작=대상. 열쇠는 ; 로 나눈다.
      동작 hit  칸에 강조색 속칠과 굵게(.mx-hit)
           out  칸 글을 var(--vis-dim-text) 로 낮춘다(.mx-out)
           tint 칸에 옅은 강조색(.mx-tint). 열 전체를 칠할 때 쓴다
      대상 표 안 CSS 선택자(맞은 것이 td·th 면 그 칸, tr 이면 그 행의 칸, 칸 안 요소면 그 칸, 그 밖이면 안의 칸 전부)
           또는 col(n)·row(n)(1부터. col 은 머리행·바닥행 칸까지, row 는 tbody 행만 센다. 쉼표로 여럿: col(2), col(4)).
      그 장 비트 b 의 상태 = 비트가 b 이하인 열쇠를 차례로 쌓은 것. 앞뒤로 가도 같은 상태다(비트의 순수 함수).
      한 칸에 hit 과 out 이 겹치면 나중 열쇠가 이긴다(가장 최근 것의 상태). tint 는 따로 쌓인다(hit 칠이 있으면 hit 이 보인다).
  - td data-mark="yes|part|no|na"  칸 표식 ✓ △ ✕ - 와 화면 읽기용 낱말(있음·일부·없음·해당 없음, .mx-sr).
      칸 글이 있으면 표식 뒤에 그대로 둔다. 표식은 칸 내용 안쪽에 넣는다: craft.js 가 이미 .craft-cell 로 감쌌으면 그 안 맨 앞,
      아니면 td 직속 맨 앞(craft.js 가 나중에 감싸면 함께 들어간다, 결정 B6a). 표 아래 caption 에 쓴 표식만 범례 한 줄.
      표식이 있는 열의 칸은 가운데 맞춤(:where 라 작가가 준 text-align 이 이긴다).
  - table data-best="2:min; 3:max"  열 번호(1부터):기준. 그 열 tbody 칸이 숫자만(^-?[\d,]+(\.\d+)?$)일 때 가장 나은 칸에
      data-best="min|max" 를 단다(같은 값이면 모두). 숫자가 든 칸에 다른 글(단위, 억·만)이 하나라도 섞이면 그 열을 읽지 않고
      console.error. 숫자가 하나도 없는 칸('자료 없음', 빈칸)은 건너뛰고, 열 전체에 숫자가 없으면 console.warn.
      작가가 단 td[data-best] 는 건드리지 않는다. data-cells 의 hit=td[data-best] 와 짝으로 쓴다.

  움직임
  - hit·out·tint 의 칠과 낮춤은 CSS 전환(matrix.css --mx-dur)으로 바뀐다. info.still(내보내기, ?still=1, 발표자 창,
    움직임 줄이기, 인쇄)이면 표에 .mx-still 을 달아 전환 없이 끝 모습을 바로 그린다. html.mode-export, 움직임 줄이기, 인쇄는
    CSS 에서도 끈다(즉시 그림이 전환 중간에 찍히지 않게, A5b).
  - beat.js 가 없으면 console.error 한 줄을 내고 모든 열쇠를 쌓은 끝 상태로 그린다(인쇄본이 읽힌다).

  공개 API(시험·진단용): DeckMatrix.version, DeckMatrix.tables() → [{ table, keys, beat }], DeckMatrix.stateOf(table, beat)
  → 칸마다 "hit|out|" + tint 여부, DeckMatrix.refresh() 새로 생긴 표를 붙인다.
*/
(function () {
  "use strict";

  if (window.DeckMatrix) return;

  var TAG = "[matrix] ";
  var ACTIONS = { hit: "mx-hit", out: "mx-out", tint: "mx-tint" };
  var MARKS = {
    yes: { glyph: "✓", word: "있음" },
    part: { glyph: "△", word: "일부" },
    no: { glyph: "✕", word: "없음" },
    na: { glyph: "-", word: "해당 없음" }
  };
  var MARK_ORDER = ["yes", "part", "no", "na"];
  var NUM = /^-?[\d,]+(\.\d+)?$/;
  var BEST_MSG = "단위는 머리행에, 칸은 숫자만, 아니면 td[data-best] 를 직접 단다";

  var items = [];
  var noBeatReported = false;

  function slice(list) { return Array.prototype.slice.call(list); }

  // ── 표 격자: 칸마다 시작 열(1부터). colspan·rowspan 을 센다 ──────────

  function ownCells(table) {
    return slice(table.querySelectorAll("td, th")).filter(function (c) { return c.closest("table") === table; });
  }

  function ownRows(table) {
    return slice(table.rows);
  }

  function grid(table) {
    var occupied = [];
    var colOf = new Map();
    ownRows(table).forEach(function (tr, r) {
      occupied[r] = occupied[r] || [];
      var c = 1;
      slice(tr.cells).forEach(function (cell) {
        while (occupied[r][c]) c++;
        colOf.set(cell, c);
        var cs = Math.max(1, cell.colSpan | 0);
        var rs = Math.max(1, cell.rowSpan | 0);
        for (var dr = 0; dr < rs; dr++) {
          occupied[r + dr] = occupied[r + dr] || [];
          for (var dc = 0; dc < cs; dc++) occupied[r + dr][c + dc] = true;
        }
        c += cs;
      });
    });
    return colOf;
  }

  function bodyRows(table) {
    var out = [];
    slice(table.tBodies).forEach(function (tb) { out = out.concat(slice(tb.rows)); });
    return out;
  }

  // col(n): 그 열에서 시작하는 칸(머리·몸·바닥). 걸친 칸(colspan)도 그 열을 덮으면 넣는다
  function cellsInCol(table, n) {
    var colOf = grid(table);
    return ownCells(table).filter(function (cell) {
      var c = colOf.get(cell);
      return c <= n && n < c + Math.max(1, cell.colSpan | 0);
    });
  }

  function cellsOfEl(table, el) {
    var tag = el.tagName.toLowerCase();
    if (tag === "td" || tag === "th") return [el];
    if (tag === "tr") return slice(el.cells);
    var inCell = el.closest("td, th");
    if (inCell && table.contains(inCell)) return [inCell];
    return slice(el.querySelectorAll("td, th")).filter(function (c) { return c.closest("table") === table; });
  }

  var POS_LIST = /^\s*(col|row)\(\s*(\d+)\s*\)\s*(,\s*(col|row)\(\s*\d+\s*\)\s*)*$/;

  // 대상 글 → 칸 목록. 고칠 수 없는 대상은 null(경고는 부르는 쪽이 낸다)
  function resolve(table, target) {
    var seen = new Set();
    var out = [];
    function add(list) { list.forEach(function (c) { if (!seen.has(c)) { seen.add(c); out.push(c); } }); }
    if (POS_LIST.test(target)) {
      target.split(",").forEach(function (tok) {
        var m = tok.match(/(col|row)\(\s*(\d+)\s*\)/);
        var n = parseInt(m[2], 10);
        if (m[1] === "col") add(cellsInCol(table, n));
        else {
          var tr = bodyRows(table)[n - 1];
          if (tr) add(slice(tr.cells));
        }
      });
      return out;
    }
    var found;
    try { found = table.querySelectorAll(target); } catch (e) { return null; }
    slice(found).forEach(function (el) { add(cellsOfEl(table, el)); });
    return out;
  }

  // ── data-cells 읽기 ─────────────────────────────────────────────────

  function parseKeys(table) {
    var spec = table.getAttribute("data-cells") || "";
    var keys = [];
    spec.split(";").forEach(function (part, order) {
      var raw = part.trim();
      if (!raw) return;
      var m = raw.match(/^(\d+)\s*:\s*([A-Za-z][\w-]*)\s*=\s*(.+)$/);
      if (!m) {
        console.warn(TAG + "data-cells 열쇠를 읽지 못해 무시한다(꼴: 비트:동작=대상): \"" + raw + "\"", table);
        return;
      }
      var action = m[2].toLowerCase();
      if (!ACTIONS[action]) {
        console.warn(TAG + "모르는 동작 '" + m[2] + "' 를 무시한다(hit, out, tint 만 있다): \"" + raw + "\"", table);
        return;
      }
      var target = m[3].trim();
      if (resolve(table, target) === null) {
        console.warn(TAG + "대상 선택자가 잘못돼 무시한다: \"" + target + "\"", table);
        return;
      }
      keys.push({ beat: parseInt(m[1], 10), action: action, target: target, order: order });
    });
    keys.sort(function (a, b) { return a.beat - b.beat || a.order - b.order; });
    return keys;
  }

  // 비트 b 의 칸 상태. Map(칸 → { emph: "hit"|"out"|"", tint: bool })
  function stateAt(item, beat) {
    var st = new Map();
    item.keys.forEach(function (k) {
      if (k.beat > beat) return;
      (resolve(item.table, k.target) || []).forEach(function (cell) {
        var s = st.get(cell);
        if (!s) { s = { emph: "", tint: false }; st.set(cell, s); }
        if (k.action === "tint") s.tint = true;
        else s.emph = k.action;
      });
    });
    return st;
  }

  function apply(item, beat, still) {
    var table = item.table;
    var st = stateAt(item, beat);
    table.classList.toggle("mx-still", !!still);
    ownCells(table).forEach(function (cell) {
      var s = st.get(cell) || { emph: "", tint: false };
      cell.classList.add("mx-cell");
      cell.classList.toggle("mx-hit", s.emph === "hit");
      cell.classList.toggle("mx-out", s.emph === "out");
      cell.classList.toggle("mx-tint", s.tint);
    });
    item.beat = beat;
    table.setAttribute("data-mx-beat", beat === Infinity ? "end" : String(beat));
  }

  // ── td data-mark ───────────────────────────────────────────────────

  function markCell(cell) {
    if (cell.hasAttribute("data-mx-marked")) return null;
    var kind = (cell.getAttribute("data-mark") || "").trim().toLowerCase();
    var mk = MARKS[kind];
    if (!mk) {
      console.warn(TAG + "모르는 표식 data-mark=\"" + cell.getAttribute("data-mark") + "\" 라 칸을 그대로 둔다(yes, part, no, na 만 있다)", cell);
      return null;
    }
    var host = cell;
    var first = cell.firstElementChild;
    if (first && first.classList.contains("craft-cell") && cell.childNodes.length === 1) host = first;
    var hasText = !!host.textContent.trim();
    var glyph = document.createElement("span");
    glyph.className = "mx-mark mx-mark-" + kind;
    glyph.setAttribute("aria-hidden", "true");
    glyph.textContent = mk.glyph;
    var word = document.createElement("span");
    word.className = "mx-sr sr";
    word.textContent = mk.word + (hasText ? " " : "");
    host.insertBefore(word, host.firstChild);
    host.insertBefore(glyph, word);
    cell.classList.toggle("mx-has-text", hasText);
    cell.setAttribute("data-mx-marked", kind);
    return kind;
  }

  function legend(table, used) {
    var kinds = MARK_ORDER.filter(function (k) { return used[k]; });
    if (!kinds.length || table.querySelector(":scope > caption .mx-legend, :scope > caption.mx-legend")) return;
    var cap = table.caption;
    var box;
    if (cap) {
      box = document.createElement("span");
      box.className = "mx-legend";
      cap.appendChild(box);
    } else {
      cap = document.createElement("caption");
      cap.className = "mx-legend";
      table.appendChild(cap);
      box = cap;
    }
    kinds.forEach(function (k) {
      var it = document.createElement("span");
      it.className = "mx-legend-item";
      var g = document.createElement("span");
      g.className = "mx-mark mx-mark-" + k;
      g.setAttribute("aria-hidden", "true");
      g.textContent = MARKS[k].glyph;
      it.appendChild(g);
      it.appendChild(document.createTextNode(MARKS[k].word));
      box.appendChild(it);
    });
  }

  function prepMarks(root) {
    var byTable = new Map();
    slice(root.querySelectorAll("td[data-mark], th[data-mark]")).forEach(function (cell) {
      var kind = markCell(cell);
      if (!kind) return;
      var table = cell.closest("table");
      if (!table) return;
      var e = byTable.get(table);
      if (!e) { e = { used: {}, cols: new Set() }; byTable.set(table, e); }
      e.used[kind] = true;
    });
    byTable.forEach(function (e, table) {
      var colOf = grid(table);
      ownCells(table).forEach(function (c) { if (c.hasAttribute("data-mx-marked")) e.cols.add(colOf.get(c)); });
      ownCells(table).forEach(function (c) { if (e.cols.has(colOf.get(c))) c.classList.add("mx-mark-col"); });
      legend(table, e.used);
    });
  }

  // ── table data-best ────────────────────────────────────────────────

  function cellNumberText(cell) {
    var copy = cell.cloneNode(true);
    slice(copy.querySelectorAll(".mx-mark, .mx-sr")).forEach(function (n) { n.remove(); });
    return copy.textContent.trim();
  }

  function prepBest(table) {
    if (table.hasAttribute("data-mx-best")) return;
    table.setAttribute("data-mx-best", "");
    var spec = table.getAttribute("data-best") || "";
    spec.split(";").forEach(function (part) {
      var raw = part.trim();
      if (!raw) return;
      var m = raw.match(/^(\d+)\s*:\s*([A-Za-z]+)$/);
      if (!m || (m[2].toLowerCase() !== "min" && m[2].toLowerCase() !== "max")) {
        console.warn(TAG + "data-best 열쇠를 읽지 못해 무시한다(꼴: 열:min|max): \"" + raw + "\"", table);
        return;
      }
      var col = parseInt(m[1], 10);
      var how = m[2].toLowerCase();
      var colOf = grid(table);
      var cells = [];
      bodyRows(table).forEach(function (tr) {
        slice(tr.cells).forEach(function (c) { if (colOf.get(c) === col) cells.push(c); });
      });
      if (!cells.length) {
        console.warn(TAG + "data-best 열 " + col + " 에 몸 칸이 없다: \"" + raw + "\"", table);
        return;
      }
      var nums = [];
      var mixed = [];
      cells.forEach(function (c) {
        var t = cellNumberText(c);
        if (!/\d/.test(t)) return;          // '자료 없음', 빈칸, '-' 는 건너뛴다
        if (NUM.test(t)) nums.push({ cell: c, v: parseFloat(t.replace(/,/g, "")) });
        else mixed.push(t);
      });
      if (mixed.length) {
        console.error(TAG + "data-best 열 " + col + " 에 숫자만이 아닌 칸이 있어 읽지 않는다(" + mixed.slice(0, 3).map(function (t) { return "'" + t + "'"; }).join(", ") + "): " + BEST_MSG, table);
        return;
      }
      if (!nums.length) {
        console.warn(TAG + "data-best 열 " + col + " 에 숫자 칸이 없어 표시하지 않는다", table);
        return;
      }
      var best = nums.reduce(function (acc, x) { return how === "min" ? Math.min(acc, x.v) : Math.max(acc, x.v); }, how === "min" ? Infinity : -Infinity);
      nums.forEach(function (x) {
        if (x.v === best && !x.cell.hasAttribute("data-best")) x.cell.setAttribute("data-best", how);
      });
    });
  }

  // ── 붙이기 ──────────────────────────────────────────────────────────

  function beatsOf(slide) {
    var spec = slide ? (slide.getAttribute("data-beats") || "").trim() : "";
    if (!spec) return 1;
    if (/^\d+$/.test(spec)) return Math.max(1, parseInt(spec, 10));
    return spec.split(",").filter(function (p) { return p.trim(); }).length || 1;
  }

  function attachCells(table) {
    if (table.__mx) return;
    var item = { table: table, keys: parseKeys(table), beat: null, warnedN: false };
    table.__mx = item;
    items.push(item);
    var slide = table.closest(".slide");
    var maxKey = item.keys.reduce(function (a, k) { return Math.max(a, k.beat); }, -1);
    if (slide && maxKey > beatsOf(slide) - 1) {
      console.warn(TAG + "data-cells 열쇠 비트 " + maxKey + " 가 그 장의 비트 수 " + beatsOf(slide) + " 를 넘어 그려지지 않는다(비트는 0부터)", table);
    }
    var DB = window.DeckBeat;
    if (!DB || typeof DB.watch !== "function") {
      if (!noBeatReported) {
        noBeatReported = true;
        console.error("[matrix] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다");
      }
      apply(item, Infinity, true);
      return;
    }
    if (!slide) {
      apply(item, Infinity, true);
      return;
    }
    DB.watch(table, function (beat, info) { apply(item, beat, info && info.still); });
  }

  function attach() {
    slice(document.querySelectorAll("table[data-best]")).forEach(prepBest);
    prepMarks(document);
    slice(document.querySelectorAll("table[data-cells]")).forEach(attachCells);
  }

  window.DeckMatrix = {
    version: "1.0.0",
    refresh: attach,
    tables: function () { return items.map(function (it) { return { table: it.table, keys: it.keys.slice(), beat: it.beat }; }); },
    stateOf: function (table, beat) {
      var it = table && table.__mx;
      if (!it) return null;
      var st = stateAt(it, beat == null ? Infinity : beat);
      return ownCells(table).map(function (c) { var s = st.get(c); return s ? s.emph + (s.tint ? "+tint" : "") : ""; });
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach);
  else attach();
})();
