/*
  코드 장 (code.js, 2026-11-30 PK2-CODE). classic script, 의존성 없음. stage.js 뒤라면 어느 순서로 실어도 된다
  (권장: stage.js, scene.js, beat.js 다음). engine/code.css 와 짝이다. 비트는 engine/beat.js 의 DeckBeat.watch 로만 받는다
  (deck:beat 를 직접 듣지 않는다, 결정 B1). 그림은 비트의 순수 함수라 즉시 그림(내보내기)과 움직인 길이 같다.

  1) 줄 집중  <pre class="code" data-lines="0:all; 1:3-5; 2:7; 3:all" data-title="deploy.yaml"><code>…</code></pre>
     - data-lines: "비트:줄" 열쇠를 ; 로 잇는다. 줄은 all, 한 줄(7), 범위(3-5), 쉼표 목록(1,3-5). 줄 번호는 1부터.
       비트 b 의 그림은 b 이하의 마지막 열쇠다(앞에 열쇠가 없으면 all). all 은 낮춤도 막대도 없는 전체 코드.
       고른 줄: --fg, 굵기 700, 왼쪽 강조 막대 6px --accent. 나머지 줄: opacity var(--vis-dim-text)(결정 B3).
     - 끝 화면(장의 마지막 비트)에 걸린 열쇠가 all 이 아니면 console.error(결정 A8).
       범위가 거꾸로면(9-3) console.error 와 그 열쇠를 버린다. 줄 수를 넘는 줄, 장의 비트를 넘는 열쇠는 console.warn.
     - data-title 은 파일 이름(코드 위 라벨). 줄 번호는 기준선 왼쪽 여백에 매단다(글이 아니라 ::before).
     - 글자 22px 하한(scene.js data-fit 의 작은 코드 하한): 계산 크기가 그 아래면 console.warn 과 22px 로 올린다.
  2) 터미널  <div class="terminal" data-title="~/app"><p>$ deploy --canary 5%</p><p>canary 5% 배포됨</p>…</div>
     - 줄(<p>)에 data-b 가 있으면 그 비트, 없으면 '$ ' 로 시작하는 줄마다 다음 비트(1, 2, 3 …), 출력 줄은 앞 명령에 묶인다.
       명령 앞 출력 줄은 비트 0(창과 함께 보인다). 비트 0 은 빈 창과 제목.
     - 명령이 장의 비트보다 많으면 넘친 명령을 마지막 비트에 몰고 console.warn 한 줄.
     - 창 머리(제목 data-title, 점 셋 --muted)를 붙이고 '$ ' 를 .term-prompt 로 감싼다(글은 그대로). 긴 명령은 창 폭에서 접힌다.
       명령의 낱말은 .term-w 로 묶어 빈칸에서만 접고, 창 폭보다 긴 낱말(URL, 경로)만 창 폭에서 글자 단위로 접는다(code.css).
  공통: info.still(내보내기, ?still=1, 발표자 창, 움직임 줄이기, 인쇄)이거나 보이지 않는 장이면 전환 없이 바로 그린다.
     인쇄 동안(info.printing)은 코드 전체, 터미널 모든 명령과 출력.
     beat.js 가 없으면 console.error 한 줄('[code] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다')을 내고
     마지막 열쇠의 끝 상태(터미널은 모든 줄)로 그린다(인쇄본이 읽힌다).
  공개: window.DeckCode = { version, ready, parseLines(spec, nLines) → { keys, problems }, stateOf(el) }
*/
(function () {
  "use strict";

  if (window.DeckCode) return;

  var NO_BEAT = "[code] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다";
  var FLOOR = 22;          // 작은 코드 하한(px), scene.js data-fit 과 같다
  var records = [];
  var ready = false;

  function warn(msg, el) { if (el) console.warn(msg, el); else console.warn(msg); }
  function fail(msg, el) { if (el) console.error(msg, el); else console.error(msg); }

  // scene.js parseBeats 의 칸 수(beat.js 와 같은 문법)
  function beatsOf(slide) {
    var spec = slide ? (slide.getAttribute("data-beats") || "").trim() : "";
    if (!spec) return 1;
    if (/^\d+$/.test(spec)) return Math.max(1, parseInt(spec, 10));
    var n = spec.split(",").filter(function (p) { return p.trim(); }).length;
    return n || 1;
  }

  function slideOf(el) {
    return el.closest("main.deck > section.slide, .slide");
  }

  // ── data-lines 문법 ────────────────────────────────────────────
  // 돌려주는 keys: [{ b, all, lines: [줄 번호…] }] (b 오름차순), problems: [{ level: "error"|"warn", msg }]
  function parseLines(spec, nLines) {
    var keys = {};
    var problems = [];
    String(spec || "").split(";").forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = /^(\d+)\s*:\s*(.+)$/.exec(part);
      if (!m) {
        problems.push({ level: "error", msg: "[code] data-lines 열쇠 '" + part + "' 를 못 읽는다('비트:줄' 꼴, 예 1:3-5)" });
        return;
      }
      var b = parseInt(m[1], 10);
      var val = m[2].trim();
      if (/^all$/i.test(val)) {
        if (keys[b]) problems.push({ level: "warn", msg: "[code] data-lines 비트 " + b + " 열쇠가 두 번이다: 뒤의 것을 쓴다" });
        keys[b] = { b: b, all: true, lines: [] };
        return;
      }
      var set = {};
      var bad = false;
      var over = [];
      val.split(",").forEach(function (item) {
        item = item.trim();
        if (!item) return;
        var r = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(item);
        if (!r) {
          problems.push({ level: "error", msg: "[code] data-lines 비트 " + b + " 의 줄 '" + item + "' 를 못 읽는다(all, 7, 3-5, 1,3-5)" });
          bad = true;
          return;
        }
        var a = parseInt(r[1], 10);
        var z = r[2] === undefined ? a : parseInt(r[2], 10);
        if (a < 1 || z < 1) {
          problems.push({ level: "error", msg: "[code] data-lines 비트 " + b + " 의 줄 '" + item + "': 줄 번호는 1부터다" });
          bad = true;
          return;
        }
        if (a > z) {
          problems.push({ level: "error", msg: "[code] data-lines 비트 " + b + " 의 범위 '" + item + "' 가 거꾸로다(작은 줄 번호를 앞에): 이 열쇠를 버린다" });
          bad = true;
          return;
        }
        for (var k = a; k <= z; k++) {
          if (nLines && k > nLines) over.push(k);
          else set[k] = true;
        }
      });
      if (bad) return;
      if (over.length) {
        problems.push({ level: "warn", msg: "[code] data-lines 비트 " + b + " 의 줄 " + over.join(",") + " 이 코드 줄 수(" + nLines + ")를 넘는다: 그 줄은 버린다" });
      }
      var lines = Object.keys(set).map(Number).sort(function (x, y) { return x - y; });
      if (!lines.length) {
        problems.push({ level: "warn", msg: "[code] data-lines 비트 " + b + " 에 남은 줄이 없다: 이 열쇠를 버린다" });
        return;
      }
      if (keys[b]) problems.push({ level: "warn", msg: "[code] data-lines 비트 " + b + " 열쇠가 두 번이다: 뒤의 것을 쓴다" });
      keys[b] = { b: b, all: false, lines: lines };
    });
    var list = Object.keys(keys).map(function (k) { return keys[k]; }).sort(function (x, y) { return x.b - y.b; });
    return { keys: list, problems: problems };
  }

  // 비트 b 에 걸리는 열쇠(b 이하의 마지막). 없으면 all
  function keyAt(keys, b) {
    var hit = null;
    for (var i = 0; i < keys.length; i++) if (keys[i].b <= b) hit = keys[i];
    return hit || { b: -1, all: true, lines: [] };
  }

  function rangeText(key) {
    if (key.all) return "all";
    var out = [], s = key.lines[0], p = s;
    for (var i = 1; i <= key.lines.length; i++) {
      var v = key.lines[i];
      if (v === p + 1) { p = v; continue; }
      out.push(s === p ? String(s) : s + "-" + p);
      s = p = v;
    }
    return out.join(",");
  }

  // 글자 하한: 계산 크기가 22px 아래면 올리고 알린다
  function floorFont(el, what) {
    var fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs && fs < FLOOR - 0.01) {
      warn("[code] " + what + " 글자 " + (Math.round(fs * 10) / 10) + "px 가 작은 코드 하한 " + FLOOR + "px 아래라 " + FLOOR + "px 로 올린다", el);
      el.style.fontSize = FLOOR + "px";
    }
  }

  // ── 줄 나누기 ─────────────────────────────────────────────────
  function trimEdges(lines) {
    function empty(l) {
      return !l.some(function (nd) { return nd.nodeType !== 3 || nd.nodeValue.length; });
    }
    while (lines.length > 1 && empty(lines[0])) lines.shift();
    while (lines.length > 1 && empty(lines[lines.length - 1])) lines.pop();
    return lines;
  }

  function splitLines(box, el) {
    var lines = [[]];
    var warned = false;
    Array.prototype.slice.call(box.childNodes).forEach(function (nd) {
      if (nd.nodeType === 3) {
        nd.nodeValue.replace(/\r\n?/g, "\n").split("\n").forEach(function (p, k) {
          if (k > 0) lines.push([]);
          if (p) lines[lines.length - 1].push(document.createTextNode(p));
        });
      } else if (nd.nodeType === 1) {
        if (!warned && /\n/.test(nd.textContent || "")) {
          warn("[code] pre.code 안 요소가 여러 줄에 걸친다: 그 요소는 한 줄로 친다(색칠 요소는 줄 안에서 닫는다)", el);
          warned = true;
        }
        lines[lines.length - 1].push(nd);
      }
    });
    return trimEdges(lines);
  }

  // ── 그리기 ────────────────────────────────────────────────────
  // still 이면 전환 없이 그리고 그대로 둔다. instant 이면 전환 없이 그린 뒤 전환을 되살린다(보이지 않는 장, 처음 그림)
  function paint(el, still, instant, fn) {
    if (still) {
      el.classList.add("code-still");
      fn();
      return;
    }
    if (instant) {
      el.classList.add("code-still");
      fn();
      void el.offsetWidth; // 전환 없는 스타일을 먼저 확정한다
      el.classList.remove("code-still");
      return;
    }
    el.classList.remove("code-still");
    fn();
  }

  function drawCode(rec, beat, printing) {
    var key = printing ? { b: -1, all: true, lines: [] } : keyAt(rec.keys, beat);
    var on = {};
    key.lines.forEach(function (n) { on[n] = true; });
    rec.lines.forEach(function (ln, k) {
      var hit = !key.all && on[k + 1] === true;
      ln.classList.toggle("is-on", hit);
      ln.classList.toggle("is-dim", !key.all && !hit);
    });
    rec.el.setAttribute("data-code-beat", String(beat));
    rec.el.setAttribute("data-code-focus", rangeText(key));
  }

  function drawTerm(rec, beat, printing) {
    var shown = 0;
    rec.lines.forEach(function (ln, k) {
      var vis = printing || rec.beats[k] <= beat;
      ln.classList.toggle("is-next", !vis);
      if (vis) shown++;
    });
    rec.el.setAttribute("data-code-beat", String(beat));
    rec.el.setAttribute("data-term-shown", String(shown));
  }

  function draw(rec, beat, info) {
    var still = !!(info && info.still);
    var instant = !info || !info.current || info.reason === "init";
    var printing = !!(info && info.printing);
    rec.beat = beat;
    paint(rec.el, still, instant, function () {
      if (rec.kind === "code") drawCode(rec, beat, printing);
      else drawTerm(rec, beat, printing);
    });
  }

  // ── 준비: 줄 집중 ─────────────────────────────────────────────
  function setupCode(el) {
    if (el.__deckCode) return null;
    var box = el.querySelector(":scope > code") || el;
    var parts = splitLines(box, el);
    while (box.firstChild) box.removeChild(box.firstChild);
    var lines = parts.map(function (nodes, k) {
      var span = document.createElement("span");
      span.className = "code-line";
      span.setAttribute("data-n", String(k + 1));
      nodes.forEach(function (nd) { span.appendChild(nd); });
      box.appendChild(span);
      return span;
    });
    var slide = slideOf(el);
    var n = beatsOf(slide);
    var spec = el.getAttribute("data-lines");
    var parsed = parseLines(spec || "", lines.length);
    parsed.problems.forEach(function (p) { (p.level === "error" ? fail : warn)(p.msg, el); });
    parsed.keys.forEach(function (k) {
      if (k.b > n - 1) warn("[code] data-lines 비트 " + k.b + " 열쇠는 장의 비트 수(" + n + ") 밖이라 보이지 않는다", el);
    });
    if (spec !== null) {
      var end = keyAt(parsed.keys, n - 1);
      if (!end.all) {
        fail("[code] data-lines 끝 화면(비트 " + (n - 1) + ")의 열쇠가 all 이 아니라 '" + rangeText(end) +
          "' 다: 끝 화면은 전체 코드다. 마지막 열쇠를 '" + (n - 1) + ":all' 로 둔다(A8)", el);
      }
    }
    floorFont(el, "pre.code");
    var rec = { kind: "code", el: el, lines: lines, keys: parsed.keys, n: n, beat: null };
    rec.lastBeat = n - 1;
    el.__deckCode = rec;
    return rec;
  }

  // ── 준비: 터미널 ──────────────────────────────────────────────
  function trimP(p) {
    var first = p.firstChild, last = p.lastChild;
    if (first && first.nodeType === 3) first.nodeValue = first.nodeValue.replace(/^\s+/, "");
    if (last && last.nodeType === 3) last.nodeValue = last.nodeValue.replace(/\s+$/, "");
  }

  function wrapPrompt(p) {
    var t = p.firstChild;
    if (!t || t.nodeType !== 3 || t.nodeValue.slice(0, 2) !== "$ ") return false;
    var sp = document.createElement("span");
    sp.className = "term-prompt";
    sp.textContent = "$ ";
    t.nodeValue = t.nodeValue.slice(2);
    p.insertBefore(sp, t);
    return true;
  }

  // 명령의 낱말을 .term-w 로 묶는다(빈칸에서만 접힌다. '--until' 이 하이픈 뒤에서 갈리지 않는다. 창 폭보다 긴 낱말만
  // code.css 가 창 폭에서 글자 단위로 접는다). 글은 그대로
  function wrapWords(p) {
    Array.prototype.slice.call(p.childNodes).forEach(function (t) {
      if (t.nodeType !== 3 || !t.nodeValue) return;
      var frag = document.createDocumentFragment();
      t.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var w = document.createElement("span");
        w.className = "term-w";
        w.textContent = part;
        frag.appendChild(w);
      });
      p.replaceChild(frag, t);
    });
  }

  function setupTerm(el) {
    if (el.__deckCode) return null;
    var title = (el.getAttribute("data-title") || "").trim();
    if (!title) {
      warn("[code] terminal 에 data-title 이 없다: 어느 기계·폴더인지 적는다(지금은 '터미널')", el);
      title = "터미널";
    }
    var bar = document.createElement("div");
    bar.className = "term-bar";
    var tt = document.createElement("span");
    tt.className = "term-title";
    tt.textContent = title;
    var dots = document.createElement("span");
    dots.className = "term-dots";
    dots.setAttribute("aria-hidden", "true");
    for (var d = 0; d < 3; d++) {
      var dot = document.createElement("span");
      dot.className = "term-dot";
      dots.appendChild(dot);
    }
    bar.appendChild(tt);
    bar.appendChild(dots);
    el.insertBefore(bar, el.firstChild);

    var ps = Array.prototype.filter.call(el.children, function (c) { return c.tagName === "P"; });
    var slide = slideOf(el);
    var n = beatsOf(slide);
    var beats = [];
    var cur = 0, cmd = 0, cmds = 0, over = 0;
    ps.forEach(function (p) {
      trimP(p);
      p.classList.add("term-line");
      var isCmd = wrapPrompt(p);
      if (isCmd) { p.classList.add("is-cmd"); wrapWords(p); cmds++; }
      var raw = p.getAttribute("data-b");
      var b = null;
      if (raw !== null) {
        if (/^\s*\d+\s*$/.test(raw)) b = parseInt(raw, 10);
        else warn("[code] terminal 줄의 data-b '" + raw + "' 를 못 읽는다(0 이상 정수): 명령 차례로 센다", p);
      }
      if (b === null) b = isCmd ? cmd + 1 : cur;
      if (isCmd) cmd = b;
      if (b > n - 1) {
        if (isCmd) over++;
        b = n - 1;
      }
      cur = b;
      beats.push(b);
    });
    if (over) {
      warn("[code] terminal: 명령 " + cmds + "개인데 장의 비트는 " + n + "개(0~" + (n - 1) + ")다: 넘친 명령 " + over +
        "개를 마지막 비트 " + (n - 1) + " 에 몰았다. data-beats 를 늘리거나 명령을 줄인다", el);
    }
    floorFont(el, "terminal");
    var rec = { kind: "term", el: el, lines: ps, beats: beats, n: n, beat: null };
    rec.lastBeat = n - 1;
    el.__deckCode = rec;
    return rec;
  }

  // ── 붙이기 ────────────────────────────────────────────────────
  function setup() {
    if (ready) return;
    ready = true;
    var found = [];
    Array.prototype.forEach.call(document.querySelectorAll(".slide pre.code"), function (el) {
      var r = setupCode(el);
      if (r) found.push(r);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".slide .terminal"), function (el) {
      var r = setupTerm(el);
      if (r) found.push(r);
    });
    records = records.concat(found);
    var B = window.DeckBeat;
    var hasBeat = !!(B && typeof B.watch === "function");
    if (found.length && !hasBeat) fail(NO_BEAT);
    found.forEach(function (rec) {
      // 처음 그림: 끝 상태(init 이 오면 그 비트로 바꾼다). beat.js 가 없으면 이것이 마지막 그림이다
      draw(rec, rec.lastBeat, { still: true, current: false, reason: "init", printing: false });
      if (hasBeat) B.watch(rec.el, function (beat, info) { draw(rec, beat, info); });
    });
    window.DeckCode.ready = true;
  }

  window.DeckCode = {
    version: "1.0.0",
    ready: false,
    parseLines: parseLines,
    // 시험·진단용: 지금 그린 비트와 고른 줄(터미널은 보이는 줄 수)
    stateOf: function (el) {
      var rec = el && el.__deckCode;
      if (!rec) return null;
      return rec.kind === "code"
        ? { kind: "code", beat: rec.beat, focus: rec.el.getAttribute("data-code-focus"), lines: rec.lines.length }
        : { kind: "terminal", beat: rec.beat, shown: rec.lines.filter(function (l) { return !l.classList.contains("is-next"); }).length,
            lines: rec.lines.length, beats: rec.beats.slice() };
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
