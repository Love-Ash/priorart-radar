/*
  공유 요소 모핑 (morph, classic script, 의존성 없음, ES2018)

  덱 계약
  - 슬라이드에 data-enter="morph" 를 달면 앞 장에서 그 장으로 들어올 때 두 장에 함께 있는 요소가 제자리를 이어받아 옮겨 간다.
    뒤로 갈 때는 떠나는 장(data-enter="morph" 를 단 뒤 장)이 기준이고, 같은 짝이 거꾸로(뒤 장 자리에서 앞 장 자리로) 간다.
    선택: 두 장에 data-morph-id="이름" 을 달면 이름이 같은 장끼리만 모핑한다(둘 다 없어도 같은 것으로 본다).
  - 짝 찾기 순서(앞 단계가 먼저 가져간다)
    1) data-id="이름" 이 같은 요소(태그가 달라도 된다)
    2) 같은 태그, 같은 글(앞뒤 공백을 덜고 공백을 하나로)인 h1·h2·h3·p·li·.say
    3) src 가 같은 img·video
    같은 열쇠가 여럿이면 들어오는 장의 N번째가 떠나는 장의 N번째와 짝이 된다(그 자리가 비면 마지막 것).
    떠나는 쪽 한 요소는 한 번만 쓰이고, 들어오는 쪽 한 요소도 짝이 하나뿐이다(먼저 맺은 짝이 이긴다).
    짝이 된 요소 안에 또 짝이 있으면 바깥 것만 남긴다(안쪽 변형이 겹쳐 두 번 움직이지 않게).
    빼는 것: data-morph="off", 발표자 노트, data-b 가 1 이상인 요소(들어올 때 아직 안 보인다), data-fx 가 move·count 인 요소.
  - 움직임(FLIP): 들어오는 요소를 제자리에 둔 채 두 쪽을 먼저 다 잰 뒤, 들어오는 요소에 거꾸로 변형을 걸어 떠나는 자리에서 출발시킨다.
    잰 값은 무대 배율로 나눈 디자인 px 이고 소수 셋째 자리에서 반올림한다(scaleY 도 따로 반올림한다). 변형 기준점은 왼쪽 위다.
    글 요소(h1~h3, p, li, .say)는 옮기기만 한다(배율 금지). 글자 크기·색·자간·행간은 속성 값으로 이어 바꾼다(글자가 늘어지지 않는다).
    그 밖의 요소는 옮기기와 배율. data-morph-scale="off" 면 옮기기만.
  - 짝이 없는 들어오는 요소는 나중에 옅게 나타난다(길이 0.8배, 0.2배 지연). data-fx·data-b·.rv·.fragment 를 품은 요소는
    장면 층(scene.js)과 무대(stage.js)가 맡으므로 건드리지 않는다. 장 전체를 끄려면 data-morph-unmatched="off".
  - 시간: 요소의 data-morph-dur / data-morph-ease / data-morph-delay(초, "1200ms" 도 받는다), 없으면 조상, 그 장, 덱(main.deck),
    엔진 기본(1.0초, io3, 0초) 순으로 물려받는다. 앞으로 갈 때는 들어오는 장의 요소, 뒤로 갈 때는 떠나는 장(뒤 장)의 요소 값을 읽는다
    (그래서 뒤로 가기가 같은 시간표의 거울상이다). 청중 폰(mode-audience)은 0.6배.
    이징 이름: lin, in2, in3, out2, out3, out4, io2, io3, io5, outBack, inExpo, outExpo. CSS 이징 문자열도 그대로 받는다.
  - 이웃한 장 사이(한 칸 넘김)에서만 돈다. 내보내기(mode-export, ?still=1), 발표자 창 본문(mode-presenter), 움직임 줄이기,
    숨은 탭에서는 움직이지 않고 그 장의 끝 모습을 바로 그린다(엔진 기본 넘김도 그 모드에서는 이미 꺼져 있다).

  방식
  - slidechange 를 window 캡처 단계에서 받는다. 이 순간 stage.js 는 이미 두 장의 클래스를 바꿨지만 CSS 전환은 첫 프레임 전이라
    두 장 모두 화면 모습 그대로 잴 수 있다. 쟨 값은 각 장 왼쪽 위 기준이라 장 자체의 오르내림(translateY 28px)과 무관하다.
  - 짝·짝없음을 고른 뒤 들어오는 장의 짝 요소에 morph-own 을 단다(장면 효과의 시작 모습을 끝 모습으로 고정, CSS 전환 끔). 그다음 한꺼번에 잰다.
  - 두 장에 morph-instant 를 달아 엔진 기본 넘김(옅어지며 오르기)을 끈다. 떠나는 장은 바로 숨고, 들어오는 장 위에서 요소만 움직인다.
    transitions.js 는 data-enter="morph" 를 제 이름으로 보지 않고 덮개 전환을 하지 않는다.
  - 움직임은 Web Animations(el.animate, fill backwards)라 끝나면 스타일이 남지 않고, 끊으면 finish() 한 번으로 끝 모습이 된다.
  - 모핑 중 새 slidechange 가 오면(넘김, 단계, 뒤로 가기) 앞 모핑을 바로 끝 모습으로 정리한 뒤 새 넘김을 본다.
    탭이 숨거나 창 크기가 바뀌거나 움직임 줄이기로 바뀌어도 바로 끝 모습으로 정리한다.
  - 시작할 때 document 에 "deck:transition" {name:"morph", dur, dir, wait} 와 "deck:morph" {dir, pairs, unmatched, dur} 를 보내고,
    끝날 때 "deck:transition-end" {name:"morph", dir, cut} 와 "deck:morph-end" {dir, cut} 를 보낸다.
    scene.js 는 wait 를 읽어 들어온 장의 비트 0 을 모핑이 끝난 뒤에 시작한다. sfx.js 는 전환 소리 하나를 낸다.
  - morph.css 가 없으면(:root 의 --morph-css 표식이 없으면) 모핑하지 않고 엔진 기본으로 넘기며 한 번 알린다.

  참고: reveal.js auto-animate, argyleink/morphull, Claude Slides magic move 의 동작 의미만 옮겼다(코드는 옮기지 않았다).
*/
(function () {
  "use strict";

  if (window.DeckMorph) return;

  var W = 1920;
  var root = document.documentElement;
  var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var TEXT_SEL = "h1, h2, h3, p, li, .say";
  var MEDIA_SEL = "img, video";
  var CONFIG = { dur: 1.0, ease: "io3", delay: 0, unmatchedDur: 0.8, unmatchedDelay: 0.2 };
  // 엔진 이징 이름을 같은 모양의 CSS 3차 베지어로 옮긴다(Web Animations 는 CSS 이징만 받는다)
  var EASE = {
    lin: "linear",
    in2: "cubic-bezier(0.11, 0, 0.5, 0)",
    in3: "cubic-bezier(0.32, 0, 0.67, 0)",
    out2: "cubic-bezier(0.5, 1, 0.89, 1)",
    out3: "cubic-bezier(0.33, 1, 0.68, 1)",
    out4: "cubic-bezier(0.25, 1, 0.5, 1)",
    io2: "cubic-bezier(0.45, 0, 0.55, 1)",
    io3: "cubic-bezier(0.65, 0, 0.35, 1)",
    io5: "cubic-bezier(0.83, 0, 0.17, 1)",
    outBack: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    inExpo: "cubic-bezier(0.7, 0, 0.84, 0)",
    outExpo: "cubic-bezier(0.16, 1, 0.3, 1)"
  };

  // ── 작은 도구 ─────────────────────────────────────────────────────

  function r3(v) { return Math.round(v * 1000) / 1000; }
  function toArr(list) { return Array.prototype.slice.call(list || []); }
  function norm(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function parseDur(v) {
    if (v === null || v === undefined || v === "") return null;
    var m = String(v).trim().match(/^([0-9]*\.?[0-9]+)\s*(ms|s)?$/i);
    if (!m) return null;
    var n = parseFloat(m[1]);
    if (m[2] && m[2].toLowerCase() === "ms") n /= 1000;
    return n >= 0 && n < 20 ? n : null;
  }
  function easeCss(name) {
    var n = String(name || "").trim();
    if (!n) return EASE[CONFIG.ease] || "ease";
    if (EASE[n]) return EASE[n];
    if (/^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end)$/.test(n)) return n;
    if (/^(cubic-bezier|steps|linear)\(/.test(n)) return n;
    warnOnce("ease:" + n, "모르는 이징이라 기본(io3)으로 돈다: " + n);
    return EASE[CONFIG.ease];
  }
  function toast(msg) {
    if (window.DeckScene && typeof window.DeckScene.toast === "function") {
      try { window.DeckScene.toast(msg); } catch (err) {}
    }
  }
  var warned = {};
  function warnOnce(key, msg) {
    if (warned[key]) return;
    warned[key] = true;
    console.warn("[morph] " + msg);
    toast(msg);
  }
  function fire(name, detail) {
    try { document.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (err) {}
  }

  // ── 덱 쪽 사실 ────────────────────────────────────────────────────

  function stageEl() { return document.querySelector(".stage"); }
  function deckMain() { return document.querySelector("main.deck") || document.querySelector("main"); }
  function slideList() {
    if (window.stage && window.stage.slides) return window.stage.slides;
    return toArr(document.querySelectorAll("main.deck > .slide, main > section.slide"));
  }
  function stageScale() {
    var st = stageEl();
    if (!st) return 1;
    var r = st.getBoundingClientRect();
    return r.width > 0 ? r.width / W : 1;
  }
  function animSupported() { return typeof Element !== "undefined" && typeof Element.prototype.animate === "function"; }
  // 움직이지 않는 자리: 내보내기·정지 화면, 발표자 창 본문, 움직임 줄이기, 숨은 탭
  function enabled() {
    if (root.classList.contains("mode-export") || root.classList.contains("mode-presenter")) return false;
    if (reduceMQ && reduceMQ.matches) return false;
    if (document.hidden) return false;
    return animSupported();
  }
  var cssSeen = false;
  function cssLoaded() {
    if (cssSeen) return true;
    var v = "";
    try { v = getComputedStyle(root).getPropertyValue("--morph-css").trim(); } catch (err) {}
    cssSeen = v === "1";
    return cssSeen;
  }
  function isMorphSlide(s) { return !!s && (s.getAttribute("data-enter") || "").trim() === "morph"; }
  function morphId(s) { return (s.getAttribute("data-morph-id") || "").trim(); }

  // ── 짝 찾기 ───────────────────────────────────────────────────────

  function beatOf(el, slide) {
    // 가장 가까운 data-b(그 장 안). 비트 1 이상이면 들어올 때 아직 보이지 않는다
    var n = el;
    while (n && n !== slide) {
      if (n.hasAttribute && n.hasAttribute("data-b")) return parseInt(n.getAttribute("data-b"), 10) || 0;
      n = n.parentElement;
    }
    return 0;
  }
  function candidate(el, slide) {
    if (!el || el === slide) return false;
    if (el.closest("[data-morph='off'], aside.notes, .notes, .tr-layer, template")) return false;
    if (beatOf(el, slide) > 0) return false;
    var fx = " " + (el.getAttribute("data-fx") || "") + " ";
    if (/ (move|count) /.test(fx)) return false;
    var fr = el.closest(".fragment");
    if (fr && slide.contains(fr) && !fr.classList.contains("show") && !fr.classList.contains("out")) return false;
    return true;
  }
  function idKey(el) {
    var v = (el.getAttribute("data-id") || "").trim();
    return v ? "id:::" + v : "";
  }
  function textKey(el) {
    var t = norm(el.textContent);
    return t ? el.nodeName + ":::" + t : "";
  }
  function mediaKey(el) {
    var s = el.getAttribute("src") || el.getAttribute("data-src") || "";
    if (!s && el.nodeName === "VIDEO") {
      var so = el.querySelector("source[src]");
      if (so) s = so.getAttribute("src");
    }
    if (!s) return "";
    try { s = new URL(s, document.baseURI).href; } catch (err) {}
    return el.nodeName + ":::" + s;
  }
  function pass(fromEls, toEls, keyFn, kind, out, usedFrom, usedTo) {
    var buckets = {};
    fromEls.forEach(function (f) {
      if (usedFrom.has(f)) return;
      var k = keyFn(f);
      if (!k) return;
      (buckets[k] = buckets[k] || []).push(f);
    });
    var seen = {};
    toEls.forEach(function (t) {
      if (usedTo.has(t)) return;
      var k = keyFn(t);
      var b = k ? buckets[k] : null;
      if (!b) return;
      var i = seen[k] || 0;
      seen[k] = i + 1;
      // N번째 같은 열쇠는 N번째와, 그 자리가 없으면 마지막 것과(이미 쓰였으면 짝 없음)
      var pick = i < b.length && b[i] ? i : (b[b.length - 1] ? b.length - 1 : -1);
      if (pick < 0) return;
      var f = b[pick];
      b[pick] = null;
      usedFrom.add(f);
      usedTo.add(t);
      out.push({ from: f, to: t, kind: kind, key: k });
    });
  }
  function match(fromSlide, toSlide) {
    var pairs = [];
    var usedFrom = new Set(), usedTo = new Set();
    function q(slide, sel) {
      return toArr(slide.querySelectorAll(sel)).filter(function (el) { return candidate(el, slide); });
    }
    pass(q(fromSlide, "[data-id]"), q(toSlide, "[data-id]"), idKey, "id", pairs, usedFrom, usedTo);
    pass(q(fromSlide, TEXT_SEL), q(toSlide, TEXT_SEL), textKey, "text", pairs, usedFrom, usedTo);
    pass(q(fromSlide, MEDIA_SEL), q(toSlide, MEDIA_SEL), mediaKey, "media", pairs, usedFrom, usedTo);
    // 짝 안의 짝은 바깥 것만 남긴다(안쪽이 바깥 변형 위에 제 변형을 또 얹어 두 번 움직이지 않게)
    return pairs.filter(function (p) {
      return !pairs.some(function (o) { return o !== p && (o.to.contains(p.to) || o.from.contains(p.from)); });
    });
  }
  function isText(el) { return el.matches(TEXT_SEL); }

  // 짝 없는 들어오는 요소: 짝도 아니고 짝을 품지도 않은 가장 바깥 요소. 짝을 품었으면 그 안으로 내려간다
  var SKIP_SEL = "aside.notes, .notes, .slide-chrome, .slide-num, .sel, script, style, template, .fragment, .rv, .rv-blur, .rv-scale, .rv-left, [data-fx], [data-b], [data-morph='off'], .tr-layer";
  function unmatchedOf(slide, targets) {
    var out = [];
    function walk(parent) {
      toArr(parent.children).forEach(function (c) {
        if (c.matches(SKIP_SEL)) return;
        if (targets.indexOf(c) >= 0) return;
        var holds = targets.some(function (t) { return c.contains(t); }) || !!c.querySelector("[data-fx], [data-b], .fragment, .rv, .rv-blur, .rv-scale, .rv-left");
        if (holds) { walk(c); return; }
        out.push(c);
      });
    }
    walk(slide);
    return out;
  }

  // ── 시간표 ───────────────────────────────────────────────────────

  // 요소(그 장 안의 조상까지) → 기준 장 → 덱 → 엔진 기본
  function attrUp(el, slide, name) {
    var n = el;
    while (n && n !== slide) {
      if (n.hasAttribute && n.hasAttribute(name)) return n.getAttribute(name);
      n = n.parentElement;
    }
    return null;
  }
  function timing(el, elSlide, holder) {
    var main = deckMain();
    function get(name) {
      var v = el ? attrUp(el, elSlide, name) : null;
      if (v === null && holder && holder.hasAttribute(name)) v = holder.getAttribute(name);
      if (v === null && main && main.hasAttribute(name)) v = main.getAttribute(name);
      return v;
    }
    var dur = parseDur(get("data-morph-dur"));
    var delay = parseDur(get("data-morph-delay"));
    var k = root.classList.contains("mode-audience") ? 0.6 : 1;
    return {
      dur: (dur === null ? CONFIG.dur : dur) * k,
      delay: (delay === null ? CONFIG.delay : delay) * k,
      ease: easeCss(get("data-morph-ease") || CONFIG.ease)
    };
  }

  // ── 재기 ─────────────────────────────────────────────────────────

  function box(el, base, k) {
    var r = el.getBoundingClientRect();
    return { x: (r.left - base.left) / k, y: (r.top - base.top) / k, w: r.width / k, h: r.height / k };
  }
  function styleOf(el) {
    var cs = getComputedStyle(el);
    var fs = parseFloat(cs.fontSize) || 0;
    var lh = parseFloat(cs.lineHeight);
    return {
      fontSize: cs.fontSize,
      fs: fs,
      letterSpacing: cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing,
      lineHeight: isNaN(lh) || !fs ? null : String(Math.round(lh / fs * 10000) / 10000),
      color: cs.color,
      backgroundColor: cs.backgroundColor,
      opacity: cs.opacity,
      transform: cs.transform
    };
  }

  // ── 한 번의 모핑 ─────────────────────────────────────────────────

  var state = { prev: null, prevStep: 0, run: null, last: null, owned: [] };

  function Run(from, to, dir, holder) {
    this.from = from;
    this.to = to;
    this.dir = dir;
    this.holder = holder;
    this.anims = [];
    this.items = [];
    this.unmatched = [];
    this.total = 0;
    this.done = false;
    this.timer = 0;
  }

  Run.prototype.start = function () {
    var self = this, from = this.from, to = this.to, holder = this.holder;
    var pairs = match(from, to);
    var targets = pairs.map(function (p) { return p.to; });
    var um = to.getAttribute("data-morph-unmatched") === "off" || holder.getAttribute("data-morph-unmatched") === "off"
      ? [] : unmatchedOf(to, targets);

    // 쓰기 1: 짝 요소를 끝 모습으로 고정(장면 효과의 시작 모습, CSS 전환을 끈다)
    targets.forEach(function (t) {
      if (!t.classList.contains("morph-own")) { t.classList.add("morph-own"); state.owned.push(t); }
    });

    // 읽기: 모든 짝과 짝없음을 한꺼번에 잰다(쓰기를 섞지 않아 배치를 한 번만 다시 한다)
    var k = stageScale();
    var fb = from.getBoundingClientRect(), tb = to.getBoundingClientRect();
    var fromBg = getComputedStyle(from), toBg = getComputedStyle(to);
    var slideBg = { a: fromBg.backgroundColor, b: toBg.backgroundColor, img: fromBg.backgroundImage !== "none" || toBg.backgroundImage !== "none" };
    var measured = pairs.map(function (p) {
      var fBox = box(p.from, fb, k), tBox = box(p.to, tb, k);
      return { p: p, f: fBox, t: tBox, fs: styleOf(p.from), ts: styleOf(p.to) };
    }).filter(function (m) {
      // 화면에 없는(크기 0) 짝은 버린다. 들어오는 쪽은 morph-own 을 단 채로 두어도 끝 모습이라 그대로다
      return (m.f.w > 0 || m.f.h > 0) && (m.t.w > 0 || m.t.h > 0);
    });
    var umStyle = um.map(function (el) { return { el: el, op: getComputedStyle(el).opacity }; });

    // 쓰기 2: 두 장의 기본 넘김을 끄고 움직임을 건다
    from.classList.add("morph-instant");
    to.classList.add("morph-instant");

    measured.forEach(function (m) {
      var p = m.p;
      var tEl = self.dir > 0 ? p.to : p.from;
      var tm = timing(tEl, self.dir > 0 ? to : from, holder);
      var textual = isText(p.from) || isText(p.to) || p.to.getAttribute("data-morph-scale") === "off" || p.from.getAttribute("data-morph-scale") === "off";
      var dx = r3(m.f.x - m.t.x), dy = r3(m.f.y - m.t.y);
      var sx = textual || !m.t.w ? 1 : r3(m.f.w / m.t.w);
      var sy = textual || !m.t.h ? 1 : r3(m.f.h / m.t.h);
      var k0 = {}, k1 = {};
      var moved = dx !== 0 || dy !== 0 || sx !== 1 || sy !== 1;
      if (moved) {
        k0.transform = "translate(" + dx + "px, " + dy + "px)" + (textual ? "" : " scale(" + sx + ", " + sy + ")");
        k1.transform = "none";
        k0.transformOrigin = k1.transformOrigin = "0px 0px";
      }
      var props = ["color", "opacity"];
      if (textual) props = props.concat(["fontSize", "letterSpacing", "lineHeight"]);
      else props.push("backgroundColor");
      props.forEach(function (name) {
        var a = name === "fontSize" ? m.fs.fontSize : m.fs[name];
        var b = name === "fontSize" ? m.ts.fontSize : m.ts[name];
        if (a === null || b === null || a === undefined || b === undefined || a === b) return;
        k0[name] = a;
        k1[name] = b;
      });
      var item = {
        pair: p, kind: p.kind, key: p.key, textual: textual, from: m.f, to: m.t,
        delta: { dx: dx, dy: dy, sx: sx, sy: sy }, timing: tm, keyframes: [k0, k1], anim: null
      };
      if (Object.keys(k0).length) {
        item.anim = p.to.animate([k0, k1], { duration: tm.dur * 1000, delay: tm.delay * 1000, easing: tm.ease, fill: "backwards" });
        self.anims.push(item.anim);
        self.total = Math.max(self.total, tm.dur + tm.delay);
      }
      self.items.push(item);
    });

    umStyle.forEach(function (u) {
      if (!(parseFloat(u.op) > 0)) return;
      var tm = timing(u.el, to, holder);
      var d = tm.dur * CONFIG.unmatchedDur, dl = tm.delay + tm.dur * CONFIG.unmatchedDelay;
      var a = u.el.animate([{ opacity: 0 }, { opacity: u.op }], { duration: d * 1000, delay: dl * 1000, easing: tm.ease, fill: "backwards" });
      self.anims.push(a);
      self.unmatched.push({ el: u.el, dur: d, delay: dl, anim: a });
      self.total = Math.max(self.total, d + dl);
    });

    // 바탕색이 다른 두 장이면 바탕도 이어 바꾼다(그림 바탕은 건드리지 않는다)
    if (!slideBg.img && slideBg.a !== slideBg.b && this.anims.length) {
      var bt = timing(null, null, holder);
      var ba = to.animate([{ backgroundColor: slideBg.a }, { backgroundColor: slideBg.b }],
        { duration: bt.dur * 1000, delay: bt.delay * 1000, easing: bt.ease, fill: "backwards" });
      this.anims.push(ba);
      this.total = Math.max(this.total, bt.dur + bt.delay);
    }

    if (!this.anims.length) {
      // 움직일 것이 없으면 기본 넘김만 끄고 바로 끝낸다(같은 모습의 두 장)
      void to.offsetWidth;
      this.cleanup();
      this.done = true;
      return false;
    }
    var token = this;
    Promise.all(this.anims.map(function (a) { return a.finished; })).then(function () {
      if (state.run === token && !token.done) token.finish(false);
    }, function () {});
    // 시계가 멈춘 경우의 보험(움직임 총 길이 + 0.5초)
    this.timer = setTimeout(function () { if (state.run === token && !token.done) token.finish(false); }, this.total * 1000 + 500);
    return true;
  };

  Run.prototype.cleanup = function () {
    this.from.classList.remove("morph-instant");
    this.to.classList.remove("morph-instant");
  };

  // cut: 넘김·탭 숨김·크기 바뀜으로 끊었는지(소리 쪽이 꼬리를 접을지 정한다)
  Run.prototype.finish = function (cut) {
    if (this.done) return;
    this.done = true;
    clearTimeout(this.timer);
    this.anims.forEach(function (a) {
      try { a.finish(); } catch (err) { try { a.cancel(); } catch (e2) {} }
    });
    this.cleanup();
    if (state.run === this) state.run = null;
    fire("deck:transition-end", { name: "morph", dir: this.dir, cut: !!cut });
    fire("deck:morph-end", { dir: this.dir, cut: !!cut });
  };

  // 지난 장에 남은 morph-own 을 다음 프레임에 걷는다(같은 넘김에서 transitions.js 가 그 장을 복제한 뒤)
  function releaseOwned(keepSlide) {
    var keep = [];
    state.owned.forEach(function (el) {
      if (keepSlide && keepSlide.contains(el)) keep.push(el);
      else el.classList.remove("morph-own");
    });
    state.owned = keep;
  }

  // ── 넘김 연결 ─────────────────────────────────────────────────────

  function onSlideChange(e) {
    var d = e.detail || {};
    if (typeof d.index !== "number") return;
    var prev = state.prev, prevStep = state.prevStep;
    if (typeof d.prevIndex === "number") {
      prev = d.prevIndex;
      if (typeof d.prevStep === "number") prevStep = d.prevStep;
    }
    state.prev = d.index;
    state.prevStep = d.step || 0;
    // 새 넘김(장이든 단계든)이 오면 앞 모핑은 바로 끝 모습으로
    if (state.run) state.run.finish(true);
    var slides = slideList();
    var cur = slides[d.index];
    // 같은 장 안의 단계 넘김이면 지금 장의 morph-own 도 걷는다. 남겨 두면 짝 요소 안의 뒤 비트 효과(data-b 가 1 이상인
    // grow-x 막대 등)가 --k:1 로 묶여, 뒤로 가 단계 0 으로 돌아와도 끝 모습으로 남았다(2026-11-29 before-after 레시피, R1 뒤로 길)
    var sameSlide = prev === d.index;
    requestAnimationFrame(function () {
      var now = slideList()[window.stage && typeof window.stage.currentSlide === "number" ? window.stage.currentSlide : d.index];
      releaseOwned(sameSlide ? null : now);
    });
    if (prev === null || prev === undefined || prev === d.index) return;
    if (Math.abs(d.index - prev) !== 1) return;
    var dir = typeof d.dir === "number" && d.dir !== 0 ? (d.dir > 0 ? 1 : -1) : (d.index > prev ? 1 : -1);
    var from = slides[prev], to = cur;
    if (!from || !to) return;
    var holder = dir > 0 ? to : from;
    if (!isMorphSlide(holder)) return;
    if (morphId(from) !== morphId(to)) return;
    if (!enabled()) return;
    if (!cssLoaded()) {
      warnOnce("css", "morph.css 가 없어 모핑 없이 기본 넘김으로 간다");
      return;
    }
    // 장면 전환이 아직 돌면 먼저 끝 모습으로(덮개가 떠나는 장을 가린 채로 재지 않게)
    if (window.DeckTransitions && typeof window.DeckTransitions.finish === "function") {
      try { window.DeckTransitions.finish(); } catch (err) {}
    }
    var run = new Run(from, to, dir, holder);
    state.run = run;
    var started = false;
    try { started = run.start(); } catch (err) {
      console.error("[morph] 시작 실패: " + (err && err.message));
      try { run.anims.forEach(function (a) { a.cancel(); }); run.cleanup(); } catch (e2) {}
      started = false;
    }
    state.last = run;
    if (!started) {
      if (state.run === run) state.run = null;
      run.done = true;
      return;
    }
    fire("deck:transition", { name: "morph", dur: run.total, dir: dir, wait: run.total });
    fire("deck:morph", { dir: dir, pairs: run.items.length, unmatched: run.unmatched.length, dur: run.total });
  }

  function cut() { if (state.run) state.run.finish(true); }
  function onVisibility() { if (document.hidden) cut(); }

  window.addEventListener("slidechange", onSlideChange, true);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("resize", cut);
  if (reduceMQ) {
    if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function () { if (reduceMQ.matches) cut(); });
    else if (reduceMQ.addListener) reduceMQ.addListener(function () { if (reduceMQ.matches) cut(); });
  }
  function seed() {
    if (state.prev === null && window.stage && typeof window.stage.currentSlide === "number") {
      state.prev = window.stage.currentSlide;
      state.prevStep = window.stage.step || 0;
    }
  }
  seed();
  document.addEventListener("DOMContentLoaded", seed);

  function brief(run) {
    if (!run) return null;
    return {
      dir: run.dir,
      total: run.total,
      done: run.done,
      pairs: run.items.map(function (it) {
        return { kind: it.kind, key: it.key, textual: it.textual, from: it.from, to: it.to, delta: it.delta, timing: it.timing, keyframes: it.keyframes, animated: !!it.anim };
      }),
      unmatched: run.unmatched.map(function (u) { return { dur: u.dur, delay: u.delay }; })
    };
  }

  window.DeckMorph = {
    version: "1.0.0",
    config: CONFIG,
    ease: EASE,
    // 두 장의 짝을 고른다(DOM 을 바꾸지 않는다). 덱 작성 점검과 시험에 쓴다
    match: match,
    unmatched: function (fromSlide, toSlide) {
      return unmatchedOf(toSlide, match(fromSlide, toSlide).map(function (p) { return p.to; }));
    },
    state: function () {
      var r = state.run;
      return r ? { running: true, dir: r.dir, total: r.total, pairs: r.items.length, unmatched: r.unmatched.length } : { running: false };
    },
    // 마지막 모핑의 잰 값(시험·디버그용 사본). elements: true 면 요소도 돌려준다
    last: function (elements) {
      var b = brief(state.last);
      if (b && elements) {
        b.elements = state.last.items.map(function (it) { return { from: it.pair.from, to: it.pair.to }; });
        b.unmatchedElements = state.last.unmatched.map(function (u) { return u.el; });
      }
      return b;
    },
    finish: cut,
    // 시험용: 모든 움직임을 sec 초 자리에 세운다. null 이면 다시 흐른다
    _seek: function (sec) {
      var r = state.run;
      if (!r) return false;
      r.anims.forEach(function (a) {
        if (sec === null || sec === undefined) a.play();
        else { a.pause(); a.currentTime = sec * 1000; }
      });
      return true;
    }
  };
})();
