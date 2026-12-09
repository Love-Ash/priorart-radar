/*
  마감 층 (lift.js, 2026-12-05). classic script. cine.js 앞에 싣는다(lift.css 와 짝). cine 장면이 장 안의 표시를 같은 s 로 그린다.

  왜 있나
  - 2026-12-05 사용자 "react-bits 활용하면 퀄 더 높일 수 있는 거 아니야?" → "기법 이식해". 223개 가운데 우리 덱을 비싸게 만드는
    기법만 골라 엔진 문법으로 옮겼다(원본은 React·gsap·motion, 시계와 마우스로 돈다. 여기서는 전부 비트 시간 s.at 의 순수 함수).
    분류와 반증: 워크플로 wf_9db2137c-ab0, 이식 사양: A:/ClaudeScratch/adopt_reactbits/spec/*.md.
  - 같은 것을 더 비싸게(사용자 12/2 "세련되게는 같은 것을 비싸게"): 사진 위 검은 그늘판 → 점점 깊어지는 흐림(gblur),
    한 줄로 굴러가는 숫자 → 자리마다 따로 도는 바퀴(reel), 글 → 사진이 비치는 글자(mhead).

  쓰는 법(cine 장 안)
  - 점진 흐림:  <div class="gblur" data-gblur="bottom 520 2"></div>   가장자리 깊이(px) 세기(최대 흐림 = 세기 x 12px)
      층 8개의 흐림 반지름은 sqrt(L(i+1)^2 - L(i)^2), L(u) = max x (2^(4u) - 1)/15(가우스 분산이 더해져 경계가 안 보인다).
      나타나기는 cine data-c 의 CSS 변수 gr(0~1)로: data-c="0:0-1.2:out3 gr=0>1". 사진보다 뒤, 글보다 앞에 둔다.
  - 자리별 굴림: <span class="reel" data-reel="774; 390@1:0.1; 19.5@2:0.1; 15.6@3:0.1">15.6</span>
      값@비트:초. 첫 값은 처음부터 보인다. 비트 시계가 비트 끝에서 멈추므로 각 자리는 출발 뒤 dur 안에 정확히 앉는다
      (용수철 잔여를 dur 의 절반부터 접는다). 자리 출발 시각 + dur 이 그 비트 길이 안에 들어오게 비트를 잡는다. 바뀌면 오른쪽 자리부터 stagger 간격으로 각 자리가 짧은 쪽으로 돈다
      (값이 커지면 위로, 작아지면 아래로). 감쇠 용수철(bounce 0.2)이라 살짝 넘쳤다 앉고, 도는 동안 속도만큼 세로로 번진다.
      자리 수가 바뀌면 빈 자리는 폭과 불투명도가 임계 감쇠로 줄어든다. 글 안 내용은 마지막 값으로 둔다(aria-label 이 지금 값을 따른다).
      창 밖 숫자와 빈 자리는 visibility hidden 이다. 요소는 role="img" + aria-label 로 지금 값이 읽히고 자리 띠는 aria-hidden.
      손잡이: data-reel-dur(0.7) data-reel-bounce(0.2) data-reel-stagger(0.045) data-reel-fade(0.25, em, 창 높이 1.5em: 세리프 숫자의 글자 영역이 1.4em 을 넘는다).
  - 글자 안 사진: <h2 class="say mhead" data-mh="img/crystal.jpg" data-mh-at="0:0.2">SUGAR</h2>
      글자 자체가 사진의 창이다(background-clip: text). 단어마다 1.15em 아래에서 올라온다(power4.out,
      data-mh-dur 1.1, data-mh-stagger 0.09). 사진은 fill 배율(data-mh-scale 1.25) 안에서 비트 시간 동안 천천히 밀리고 멈춘다
      (data-mh-drift 18px). data-mh-pos 로 사진 자리(object-position, 기본 50% 50%), data-mh-bright 로 사진 밝기.
      data-mh-reveal="none" 이면 올라오지 않는다(나타나기는 cine data-c 의 o 로, 예: 알갱이가 앉은 뒤 켤 때).
      진짜 글은 투명하게 남아 읽기·검사가 본다.
*/
(function () {
  "use strict";
  if (window.DeckLift) return;
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return clamp(v, 0, 1); }
  function mod(v, n) { return ((v % n) + n) % n; }
  function wrap(o) { return mod(o + 5, 10) - 5; }
  function power4Out(u) { return 1 - Math.pow(1 - u, 5); }
  function out3(u) { return 1 - Math.pow(1 - u, 3); }
  function smooth01(u) { u = clamp01(u); return u * u * (3 - 2 * u); }
  var uid = 0;

  // 비트:초 를 지난 시간(초). 지난 비트면 Infinity, 아직이면 음수
  function since(s, b, t) {
    if (s.beat > b) return Infinity;
    if (s.beat < b) return -1;
    return s.at(b) - t;
  }
  function parseAt(str) {
    var m = String(str || "0:0").match(/^(\d+):([\d.]+)$/);
    return m ? { b: +m[1], t: +m[2] } : { b: 0, t: 0 };
  }

  // ── 점진 흐림 ───────────────────────────────────────────────────────
  function gblur(el) {
    var a = (el.getAttribute("data-gblur") || "bottom 400 2").split(/\s+/);
    var edge = a[0] || "bottom", depth = +a[1] || 400, strength = +a[2] || 2, n = 8;
    var dir = { top: "to top", bottom: "to bottom", left: "to left", right: "to right" }[edge] || "to bottom";
    var vert = edge === "top" || edge === "bottom", st = el.style;
    st.position = "absolute"; st.pointerEvents = "none";
    st.left = edge === "right" ? "auto" : "0"; st.right = edge === "left" ? "auto" : "0";
    st.top = edge === "bottom" ? "auto" : "0"; st.bottom = edge === "top" ? "auto" : "0";
    if (vert) st.height = depth + "px"; else st.width = depth + "px";
    el.setAttribute("aria-hidden", "true");
    var max = strength * 12;
    function level(u) { return max * (Math.pow(2, 4 * clamp01(u)) - 1) / 15; }
    for (var i = 0; i < n; i++) {
      var lo = level(i / n), hi = level((i + 1) / n), r = Math.sqrt(Math.max(0, hi * hi - lo * lo));
      var d = document.createElement("i"), ds = d.style;
      ds.position = "absolute"; ds.inset = "0"; ds.display = "block";
      var f = "blur(calc(" + r.toFixed(3) + "px * var(--gr, 1)))";
      ds.backdropFilter = f; ds.webkitBackdropFilter = f;
      var mk = "linear-gradient(" + dir + ", transparent " + (i / n * 100).toFixed(2) + "%, #000 " + ((i + 1) / n * 100).toFixed(2) + "%)";
      ds.maskImage = mk; ds.webkitMaskImage = mk;
      el.appendChild(d);
    }
    return null;   // 움직임은 cine 의 --gr 가 맡는다
  }

  // ── 자리별 굴림 ─────────────────────────────────────────────────────
  // 감쇠 용수철의 닫힌 해: x0 에서 정지 상태로 출발해 target 으로, dt 초 뒤 [위치, 속도]
  function springAt(x0, v0, target, zeta, om, dt) {
    var A = x0 - target;
    if (zeta >= 0.9999) {
      var e1 = Math.exp(-om * dt), B1 = v0 + om * A;
      return [target + e1 * (A + B1 * dt), e1 * (B1 - om * (A + B1 * dt))];
    }
    var wd = om * Math.sqrt(1 - zeta * zeta), e = Math.exp(-zeta * om * dt);
    var B = (v0 + zeta * om * A) / wd, c = Math.cos(wd * dt), sn = Math.sin(wd * dt);
    return [target + e * (A * c + B * sn), e * ((B * wd - zeta * om * A) * c - (A * wd + zeta * om * B) * sn)];
  }
  var SM = [0, 0.0355, 0.2099, 0.5, 0.7901, 0.9645, 1];
  function reelMask() {
    var top = SM.map(function (a, i) { return i === 6 ? "#000 var(--rl-fade)" : "rgba(0,0,0," + a + ") calc(var(--rl-fade) * " + (i / 6).toFixed(4) + ")"; });
    var bot = [6, 5, 4, 3, 2, 1, 0].map(function (i) { return i === 6 ? "#000 calc(100% - var(--rl-fade))" : "rgba(0,0,0," + SM[i] + ") calc(100% - var(--rl-fade) * " + (i / 6).toFixed(4) + ")"; });
    return "linear-gradient(to bottom, " + top.concat(bot).join(", ") + ")";
  }

  function reel(el) {
    var spec = (el.getAttribute("data-reel") || "").split(";").map(function (p) { return p.trim(); }).filter(Boolean);
    var ev = spec.map(function (p, k) {
      var m = p.match(/^([-\d.,]+)(?:@(\d+):([\d.]+))?$/);
      var v = m ? m[1].replace(/,/g, "") : "0";
      return { text: v, num: parseFloat(v), b: m && m[2] ? +m[2] : 0, t: m && m[3] ? +m[3] : 0, k: k };
    });
    if (!ev.length) return null;
    var dur = +el.getAttribute("data-reel-dur") || 0.7, bounce = clamp(+(el.getAttribute("data-reel-bounce") || 0.2), 0, 0.9);
    var stagger = +(el.getAttribute("data-reel-stagger") || 0.045), fade = +(el.getAttribute("data-reel-fade") || 0.25);
    var om = TAU / dur, zeta = 1 - bounce, omp = TAU / (dur * 0.85);
    var maxI = 0, maxF = 0;
    ev.forEach(function (e) {
      var p = e.text.replace("-", "").split(".");
      e.int = p[0].replace(/^0+(?=\d)/, ""); e.frac = p[1] || "";
      maxI = Math.max(maxI, e.int.length); maxF = Math.max(maxF, e.frac.length);
    });
    // 자리: 정수 자리(높은 자리부터), 소수점, 소수 자리
    var slots = [];
    for (var pl = maxI - 1; pl >= 0; pl--) slots.push({ kind: "d", rank: -2 * pl, get: (function (pl) { return function (e) { var s = e.int; return pl < s.length ? +s.charAt(s.length - 1 - pl) : null; }; })(pl) });
    if (maxF) slots.push({ kind: "p", rank: 0.5, get: function (e) { return e.frac ? "." : null; } });
    for (var fi = 0; fi < maxF; fi++) slots.push({ kind: "d", rank: 1 + fi, get: (function (fi) { return function (e) { return fi < e.frac.length ? +e.frac.charAt(fi) : null; }; })(fi) });
    // 값마다 자리의 목표(풀린 누적값), 출발 대기
    slots.forEach(function (sl) {
      sl.tg = []; sl.on = []; var cur = null;
      ev.forEach(function (e, k) {
        var d = sl.get(e);
        sl.on.push(d !== null);
        if (sl.kind !== "d") { sl.tg.push(0); return; }
        if (k === 0) { cur = d === null ? 0 : d; sl.tg.push(cur); return; }
        var to = d === null ? 0 : d, from = mod(Math.round(cur), 10), up = mod(to - from, 10);
        var trend = Math.abs(e.num) > Math.abs(ev[k - 1].num) ? "up" : Math.abs(e.num) < Math.abs(ev[k - 1].num) ? "down" : "short";
        var step = trend === "up" ? up : trend === "down" ? (up === 0 ? 0 : up - 10) : (up > 5 ? up - 10 : up);
        cur = cur + step; sl.tg.push(cur);
      });
    });
    ev.forEach(function (e, k) {
      if (!k) return;
      var moving = slots.filter(function (sl) { return sl.kind === "d" ? (sl.tg[k] !== sl.tg[k - 1] || sl.on[k] !== sl.on[k - 1]) : sl.on[k] !== sl.on[k - 1]; });
      moving.sort(function (a, b) { return b.rank - a.rank; });
      slots.forEach(function (sl) { (sl.wait = sl.wait || [])[k] = 0; });
      moving.forEach(function (sl, o) { sl.wait[k] = o * stagger; });
    });
    // DOM
    var label = el.textContent.trim();
    el.textContent = "";
    el.classList.add("reel-on");
    el.style.setProperty("--rl-fade", fade + "em");
    el.setAttribute("role", "img");   // 이름(aria-label)이 낭독되게. 자리 띠는 화면용
    el.setAttribute("aria-label", label || ev[ev.length - 1].text);
    var row = document.createElement("span"); row.className = "rl-row"; row.setAttribute("aria-hidden", "true"); el.appendChild(row);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "rl-defs"); svg.setAttribute("aria-hidden", "true");
    row.appendChild(svg);
    var mask = reelMask(), id = "rl" + (++uid);
    slots.forEach(function (sl, j) {
      var box = document.createElement("span"); box.className = sl.kind === "d" ? "rl-d" : "rl-p";
      if (sl.kind === "p") { box.textContent = "."; row.appendChild(box); sl.el = box; return; }
      var sizer = document.createElement("span"); sizer.className = "rl-sz"; sizer.textContent = "0"; box.appendChild(sizer);
      var win = document.createElement("span"); win.className = "rl-w"; win.style.maskImage = mask; win.style.webkitMaskImage = mask;
      var strip = document.createElement("span"); strip.className = "rl-s";
      sl.nums = [];
      for (var n = 0; n < 10; n++) { var nm = document.createElement("span"); nm.className = "rl-n"; nm.textContent = String(n); strip.appendChild(nm); sl.nums.push(nm); }
      win.appendChild(strip); box.appendChild(win); row.appendChild(box);
      var f = document.createElementNS("http://www.w3.org/2000/svg", "filter");
      f.setAttribute("id", id + "-" + j); f.setAttribute("x", "-10%"); f.setAttribute("y", "-50%"); f.setAttribute("width", "120%"); f.setAttribute("height", "200%");
      f.setAttribute("color-interpolation-filters", "sRGB");
      var g = document.createElementNS("http://www.w3.org/2000/svg", "feGaussianBlur"); g.setAttribute("stdDeviation", "0 0"); f.appendChild(g); svg.appendChild(f);
      sl.el = box; sl.strip = strip; sl.blur = g; sl.fid = id + "-" + j;
    });
    var em = 0, dw = 0, lastK = -1;
    function measure() {
      em = parseFloat(getComputedStyle(el).fontSize) || 100;
      var s0 = slots.filter(function (sl) { return sl.kind === "d"; })[0];
      dw = s0 ? s0.el.querySelector(".rl-sz").offsetWidth : em * 0.6;
    }
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    return {
      update: function (s) {
        if (!dw) measure();
        var K = 0;
        for (var k = 1; k < ev.length; k++) if (since(s, ev[k].b, ev[k].t) > 0) K = k;
        if (K !== lastK) { el.setAttribute("aria-label", ev[K].text); lastK = K; }
        slots.forEach(function (sl) {
          var x, v = 0, sh;
          var on = sl.on[K], prevOn = K ? sl.on[K - 1] : on;
          var dt = K ? since(s, ev[K].b, ev[K].t) - (sl.wait ? sl.wait[K] : 0) : Infinity;
          var d = Math.max(0, dt);
          // 비트 시계는 비트 길이에서 멈춘다. 용수철이 그 전에 반드시 앉도록 남은 흔들림을 dur 의 절반부터 dur 까지 0 으로 접는다
          var env = isFinite(d) ? 1 - smooth01((d - 0.5 * dur) / (0.5 * dur)) : 0;
          if (sl.kind === "d") {
            if (!K || !isFinite(d)) x = sl.tg[K];
            else { var r = springAt(sl.tg[K - 1], 0, sl.tg[K], zeta, om, d); x = sl.tg[K] + (r[0] - sl.tg[K]) * env; v = r[1] * env; }
          }
          var sT = on ? 1 : 0;
          if (on === prevOn || !isFinite(d)) sh = sT;
          else sh = sT + (springAt(prevOn ? 1 : 0, 0, sT, 1, omp, d)[0] - sT) * env;
          sh = clamp01(sh);
          var st = sl.el.style;
          st.opacity = sh >= 0.999 ? "" : sh.toFixed(3);
          st.visibility = sh <= 0.001 ? "hidden" : "";   // 빈 자리는 트리와 innerText 에서 뺀다
          st.width = sh >= 0.999 ? "" : ((sl.kind === "d" ? dw : sl.el.scrollWidth || em * 0.25) * sh).toFixed(2) + "px";
          if (sl.kind !== "d") return;
          for (var n = 0; n < 10; n++) {
            var o = wrap(n - x), ns = sl.nums[n].style;
            ns.transform = "translateY(" + (o * 100).toFixed(3) + "%)";
            ns.visibility = Math.abs(o) < 1 ? "" : "hidden";
          }
          var rad = clamp((Math.abs(v) - 3) * 0.006, 0, 0.09) * em;
          if (rad > 0.25) { sl.blur.setAttribute("stdDeviation", "0 " + rad.toFixed(2)); sl.strip.style.filter = "url(#" + sl.fid + ")"; }
          else if (sl.strip.style.filter) sl.strip.style.filter = "";
        });
      }
    };
  }

  // ── 글자 안 사진 ────────────────────────────────────────────────────
  // 글자 자체를 사진의 창으로 쓴다(background-clip: text). 진짜 글이 곧 화면이라 읽기·검사(V6 묻힌 글자)가 보는 것과 같다.
  // 올라오기(rise)는 단어를 span 으로 나눠 단어마다 옮기고, 사진은 요소 좌표에 고정해 단어 span 마다 배경 자리를 맞춘다.
  function mhead(el) {
    var src = el.getAttribute("data-mh");
    if (!src) return null;
    var at = parseAt(el.getAttribute("data-mh-at")), dur = +(el.getAttribute("data-mh-dur") || 1.1);
    var stagger = +(el.getAttribute("data-mh-stagger") || 0.09), scale = +(el.getAttribute("data-mh-scale") || 1.25);
    var drift = +(el.getAttribute("data-mh-drift") || 18), hold = +(el.getAttribute("data-mh-hold") || 5);
    var rise = el.getAttribute("data-mh-reveal") !== "none", bright = el.getAttribute("data-mh-bright");
    var pos = (el.getAttribute("data-mh-pos") || "50% 50%").split(/\s+/).map(function (v) { return parseFloat(v) / 100; });
    el.classList.add("mh-on");
    if (bright) el.style.setProperty("--mh-bright", bright);
    // 단어 span(올라오기용). 글은 그대로 두고 감싸기만 한다
    var words = [];
    if (rise) {
      [].slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType !== 3) return;
        var parts = n.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
        parts.forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          var w = document.createElement("span"); w.className = "mh-w"; w.textContent = p; frag.appendChild(w); words.push(w);
        });
        el.replaceChild(frag, n);
      });
    }
    var targets = rise ? words : [el];
    targets.forEach(function (t) { t.style.backgroundImage = "url(\"" + src + "\")"; });
    var size = 100, nat = null, boxW = 0, boxH = 0;
    var probe = new Image();
    probe.onload = function () { nat = [probe.naturalWidth, probe.naturalHeight]; if (lastS) draw(lastS); };
    probe.src = src;
    function geom() {
      size = parseFloat(getComputedStyle(el).fontSize) || 100;
      boxW = el.offsetWidth; boxH = el.offsetHeight;
    }
    geom();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { geom(); if (lastS) draw(lastS); });
    var lastS = null;
    function draw(s) {
      lastS = s;
      if (!boxW) geom();
      var tl = since(s, at.b, at.t);
      // 사진: 요소 상자를 cover 로 덮고 scale 만큼 키운 뒤, 들어오는 동안과 그 뒤 hold 초 동안 한쪽으로 밀리다 멈춘다
      var ar = nat ? nat[0] / nat[1] : 16 / 9, cw = boxW * scale, ch = cw / ar;
      if (ch < boxH * scale) { ch = boxH * scale; cw = ch * ar; }
      var p = out3(clamp01(Math.max(0, tl) / (dur + hold)));
      var dx = drift * (1 - 2 * p), dy = drift * 0.6 * (p - 0.5);
      var bx = (boxW - cw) * pos[0] + dx, by = (boxH - ch) * pos[1] + dy;
      targets.forEach(function (t, i) {
        var ox = t === el ? 0 : t.offsetLeft, oy = t === el ? 0 : t.offsetTop;
        t.style.backgroundSize = cw.toFixed(1) + "px " + ch.toFixed(1) + "px";
        t.style.backgroundPosition = (bx - ox).toFixed(1) + "px " + (by - oy).toFixed(1) + "px";
        if (t === el) return;
        var u = clamp01((tl - i * stagger) / dur), y = size * 1.15 * (1 - power4Out(u));
        t.style.transform = y < 0.01 ? "" : "translateY(" + y.toFixed(2) + "px)";
      });
    }
    return { update: draw };
  }

  function mount(slide) {
    var parts = [];
    [].forEach.call(slide.querySelectorAll(".gblur[data-gblur]"), function (el) { gblur(el); });
    [].forEach.call(slide.querySelectorAll("[data-reel]"), function (el) { var r = reel(el); if (r) parts.push(r); });
    [].forEach.call(slide.querySelectorAll("[data-mh]"), function (el) { var r = mhead(el); if (r) parts.push(r); });
    if (!parts.length) return null;
    return { update: function (s) { for (var i = 0; i < parts.length; i++) parts[i].update(s); } };
  }

  window.DeckLift = { version: "1.0.0", mount: mount, springAt: springAt };
})();
