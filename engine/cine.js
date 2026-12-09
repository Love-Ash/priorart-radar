/*
  연출 층 (cine.js, 2026-12-04). classic script. scene.js 뒤에 싣는다. 의존: DeckScene, (있으면) DeckTransitions.

  왜 있나
  - data-fx 는 요소 하나가 한 번 들어오고 나가는 효과다. 영화 같은 장면은 하늘, 글자, 건물처럼 층이 여럿이고 층마다 다른 속도로
    같은 시간표 위를 움직인다(사용자 2026-12-02 "애프터이펙트를 생각해 봐라", 12-04 "연출, 모션, 이런 게 중요한 거라").
    그 시간표를 덱 안 스크립트 없이 속성 하나로 적는다. 값은 비트 진행도의 순수 함수라 되감기, 건너뛰기, 내보내기가 같은 그림이다.

  쓰는 법
    <section class="slide" data-scene="cine" data-beats="2.6/3, 1.4/3">
      <div data-c="0:0-2.4:io4 y=900>0 s=1.1>1; 1:0-1:out4 y=>-200">…</div>
    data-c = 구간들(; 로 나눈다). 구간 = 비트:시작-끝[:이징] 값 값 …
      비트는 0부터, 시작·끝은 그 비트 안 초, 이징은 DeckScene.ease 이름(기본 io3)이나 실측 곡선
      cubic-bezier(…)·linear(…)·spring(k, c, m)(scene.js easeOf 와 같다, 12/10 E0).
      값 = 이름=처음>끝. 처음을 비우면(y=>-200) 앞 구간 끝 값을 잇는다.
      이름: x y z(px) s sx sy(배율) r rx ry(도) o(불투명도) bl(흐림 px) br(밝기) sa(채도) n(숫자 글, data-fmt="{}m")
            vz(svg viewBox 확대 배율, data-vb="중심x,중심y") 그 밖의 이름은 CSS 변수 --이름 으로 쓴다(가림막 위치 등).
    처음 보이는 값은 그 이름이 처음 나온 구간의 '처음'이다.
  도우미: .cine-persp(원근 상자), data-enter="cut"(바로 잇는 전환: 앞 장 끝과 뒤 장 처음을 같은 그림으로 맞출 때)
  속도 번짐: data-mb(배수, 기본 1)를 단 층은 x·y 속도만큼 그 방향으로 번진다(셔터 180도, 1/60초 앞 시각으로 속도를 계산).
  펜 속도: data-pen(진행도 변수 이름, 기본 d)을 단 svg path 는 굽은 곳에서 느려지는 펜 속도로 그려진다.
  알갱이: 장 안의 canvas[data-grains] 는 grains.js(이 파일 앞에 싣는다)가 같은 s 로 그린다. 문법은 grains.js 머리말.
  마감·빛: .gblur·[data-reel]·[data-mh] 는 lift.js(+lift.css), canvas[data-glfx] 는 glfx.js 가 같은 s 로 그린다(둘 다 이 파일 앞에).
*/
(function () {
  "use strict";
  if (window.DeckCine || !window.DeckScene) return;
  var TF = { x: 1, y: 1, z: 1, s: 1, sx: 1, sy: 1, r: 1, rx: 1, ry: 1 };
  var FL = { bl: 1, br: 1, sa: 1 };

  function parse(el) {
    var segs = [], bad = [];
    (el.getAttribute("data-c") || "").split(";").forEach(function (part) {
      part = part.trim();
      if (!part) return;
      // 12/10 E0: 이징 자리에 실측 곡선(괄호 안 빈칸 허용, 예 2:0-0.47:cubic-bezier(0.474, 0.249, 0.032, 0.928) y=10>0)
      var m = part.match(/^(\d+):([\d.]+)-([\d.]+)(?::([\w-]+\([^()]*\)|[\w().]+))?\s+(.+)$/);
      if (!m) { bad.push(part); return; }
      m[5].split(/\s+/).forEach(function (kv) {
        var q = kv.match(/^([\w-]+)=(-?[\d.]*)>(-?[\d.]+)$/);
        if (!q) { bad.push(kv); return; }
        segs.push({ b: +m[1], a: +m[2], z: +m[3], e: m[4] || "io3", p: q[1], from: q[2] === "" ? null : +q[2], to: +q[3] });
      });
    });
    if (bad.length) console.warn("[cine] 못 읽은 구간", bad, el);
    var props = {};
    segs.forEach(function (g) {
      var list = props[g.p] = props[g.p] || [];
      if (g.from === null) g.from = list.length ? list[list.length - 1].to : 0;
      list.push(g);
    });
    return props;
  }

  function value(list, s) {
    var v = list[0].from;
    for (var i = 0; i < list.length; i++) {
      var g = list[i], k = s.k(g.b, g.a, g.z, g.e);
      if (s.at(g.b) > g.a) v = g.from + (g.to - g.from) * k;
    }
    return v;
  }

  function f(n) { return String(+n.toFixed(3)); }

  // ── 속도 번짐(data-mb, 2026-12-05 기법 사냥: codrops MotionBlurEffect·hyperframes 셔터 번짐) ──────────
  // 같은 시간표를 1/60초 앞 시각으로 다시 계산해 속도를 얻는다. 이전 프레임을 기억하지 않으니 되감기·내보내기가 같은 그림이다.
  // 번짐 = 셔터 180도(노출 1/120초) 동안 움직인 거리의 절반을 가우스 표준편차로, data-mb 배수, 40px 상한. 비트가 멈추면 0.
  var DT = 1 / 60;
  function shifted(s) {
    var SC = window.DeckScene;
    return {
      beat: s.beat,
      at: function (b) { return Math.max(0, s.at(b) - DT); },
      k: function (b, a, z, e) {
        var fn = SC.easeOf ? SC.easeOf(e, SC.ease.io3) : function (u) { return u; };
        var u = (Math.max(0, s.at(b) - DT) - a) / Math.max(0.001, z - a);
        return fn(u < 0 ? 0 : u > 1 ? 1 : u);
      }
    };
  }
  var svgNS = "http://www.w3.org/2000/svg", mbId = 0;
  function mbFilter(slide) {
    var box = slide.querySelector("svg.cine-mb-defs");
    if (!box) {
      box = document.createElementNS(svgNS, "svg");
      box.setAttribute("class", "cine-mb-defs"); box.setAttribute("aria-hidden", "true");
      box.setAttribute("width", "0"); box.setAttribute("height", "0");
      box.style.position = "absolute"; box.style.width = "0"; box.style.height = "0"; box.style.overflow = "hidden";
      slide.appendChild(box);
    }
    var fe = document.createElementNS(svgNS, "filter"), id = "cmb" + (++mbId);
    fe.setAttribute("id", id); fe.setAttribute("x", "-25%"); fe.setAttribute("y", "-25%"); fe.setAttribute("width", "150%"); fe.setAttribute("height", "150%");
    fe.setAttribute("color-interpolation-filters", "sRGB");
    var g = document.createElementNS(svgNS, "feGaussianBlur"); g.setAttribute("stdDeviation", "0 0"); fe.appendChild(g); box.appendChild(fe);
    return { id: id, g: g };
  }

  // ── 펜 속도(data-pen, hyperframes hwPenEase) ─────────────────────────────────────────────
  // 경로의 굽은 정도로 속도를 정한다(굽은 곳에서 느려지고 0.22 아래로는 안 멈춘다). 길이를 시간으로 뒤집은 표로 진행도를 바꾼다.
  // 기하만의 함수라 상태가 없다. data-pen="d"(진행도를 쓰는 CSS 변수 이름, 기본 d) 를 단 path 에 건다.
  function penEase(path) {
    var L = path.getTotalLength ? path.getTotalLength() : 0;
    if (!(L > 0)) return null;
    var PRE = 48, pts = [], i;
    for (i = 0; i <= PRE; i++) pts.push(path.getPointAtLength(L * i / PRE));
    var curv = [0];
    for (i = 1; i < PRE; i++) {
      var ax = pts[i].x - pts[i - 1].x, ay = pts[i].y - pts[i - 1].y, bx = pts[i + 1].x - pts[i].x, by = pts[i + 1].y - pts[i].y;
      var la = Math.hypot(ax, ay) || 1e-6, lb = Math.hypot(bx, by) || 1e-6;
      curv.push(Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)))) / ((la + lb) / 2));
    }
    curv.push(0);
    var mass = 0;
    for (i = 0; i < curv.length; i++) mass += curv[i];
    var N = Math.max(25, Math.min(75, Math.round(25 + mass * 18))), seg = L / N, times = [0], t = 0;
    for (i = 1; i <= N; i++) {
      var u = ((i - 0.5) / N) * PRE, i0 = Math.floor(u), fr = u - i0;
      var c = curv[Math.min(i0, PRE)] * (1 - fr) + curv[Math.min(i0 + 1, PRE)] * fr;
      t += seg / Math.max(1 / (1 + 10 * c * 14), 0.22);
      times.push(t);
    }
    for (i = 0; i <= N; i++) times[i] /= t;
    // 진행도 p(시간) -> 그린 길이 비율
    return function (p) {
      if (p <= 0) return 0;
      if (p >= 1) return 1;
      var lo = 0, hi = N;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (times[mid] <= p) lo = mid; else hi = mid; }
      return (lo + (p - times[lo]) / (times[hi] - times[lo] || 1e-9)) / N;
    };
  }

  function draw(it, s) {
    var v = {}, p;
    for (p in it.props) v[p] = value(it.props[p], s);
    if (it.pen && v[it.penVar] !== undefined) v[it.penVar] = it.pen(v[it.penVar]);
    var st = it.el.style, tf = "", fl = "", mb = "";
    if (it.mb) {
      var ss = shifted(s), px = it.props.x ? value(it.props.x, ss) : 0, py = it.props.y ? value(it.props.y, ss) : 0;
      var vx = ((v.x || 0) - px) / DT, vy = ((v.y || 0) - py) / DT;
      var bx = Math.min(40, Math.abs(vx) * it.mb / 240), by = Math.min(40, Math.abs(vy) * it.mb / 240);
      if (bx > 0.3 || by > 0.3) {
        var sd = f(bx) + " " + f(by);
        if (sd !== it.mbs) { it.mbf.g.setAttribute("stdDeviation", sd); it.mbs = sd; }
        mb = "url(#" + it.mbf.id + ")";
      }
    }
    if (it.hasT) {
      tf = "translate3d(" + f(v.x || 0) + "px," + f(v.y || 0) + "px," + f(v.z || 0) + "px)";
      if (v.rx !== undefined) tf += " rotateX(" + f(v.rx) + "deg)";
      if (v.ry !== undefined) tf += " rotateY(" + f(v.ry) + "deg)";
      if (v.r !== undefined) tf += " rotate(" + f(v.r) + "deg)";
      var sx = (v.s === undefined ? 1 : v.s) * (v.sx === undefined ? 1 : v.sx);
      var sy = (v.s === undefined ? 1 : v.s) * (v.sy === undefined ? 1 : v.sy);
      if (sx !== 1 || sy !== 1) tf += " scale(" + f(sx) + "," + f(sy) + ")";
      if (tf !== it.tf) { st.transform = tf; it.tf = tf; }
    }
    if (it.hasF || it.mb) {
      if (v.bl > 0.05) fl += "blur(" + f(v.bl) + "px) ";
      if (v.br !== undefined && Math.abs(v.br - 1) > 0.002) fl += "brightness(" + f(v.br) + ") ";
      if (v.sa !== undefined && Math.abs(v.sa - 1) > 0.002) fl += "saturate(" + f(v.sa) + ")";
      fl = ((mb ? mb + " " : "") + fl).trim() || "none";
      if (fl !== it.fl) { st.filter = fl; it.fl = fl; }
    }
    if (v.o !== undefined) {
      var o = f(Math.max(0, Math.min(1, v.o)));
      if (o !== it.o) { st.opacity = o; st.visibility = +o <= 0.001 ? "hidden" : ""; it.o = o; }
    }
    if (v.n !== undefined) {
      var t = (it.fmt || "{}").replace("{}", String(Math.round(v.n)).replace("-", "−"));
      if (t !== it.t) { it.el.textContent = t; it.t = t; }
    }
    if (v.vz !== undefined) {
      var w = 1920 / v.vz, h = 1080 / v.vz, c = it.vb, q = Math.min(1, (v.vz - 1) / 1.2);
      var cx = 960 + (c[0] - 960) * q, cy = 540 + (c[1] - 540) * q;
      st = f(cx - w / 2) + " " + f(cy - h / 2) + " " + f(w) + " " + f(h);
      if (st !== it.vbs) { it.el.setAttribute("viewBox", st); it.vbs = st; }
      st = it.el.style;
    }
    for (p in v) if (!TF[p] && !FL[p] && p !== "o" && p !== "n" && p !== "vz") {
      var val = f(v[p]);
      if (it.vars[p] !== val) { st.setProperty("--" + p, val); it.vars[p] = val; }
    }
  }

  window.DeckScene.define("cine", {
    setup: function (ctx) {
      var items = [].map.call(ctx.el.querySelectorAll("[data-c]"), function (el) {
        var props = parse(el), names = Object.keys(props);
        var it = {
          el: el, props: props, vars: {}, fmt: el.getAttribute("data-fmt"),
          vb: (el.getAttribute("data-vb") || "960,540").split(",").map(Number),
          hasT: names.some(function (n) { return TF[n]; }), hasF: names.some(function (n) { return FL[n]; })
        };
        if (el.hasAttribute("data-mb") && (props.x || props.y)) { it.mb = +(el.getAttribute("data-mb") || 1) || 1; it.mbf = mbFilter(ctx.el); }
        if (el.hasAttribute("data-pen")) { it.penVar = el.getAttribute("data-pen") || "d"; try { it.pen = penEase(el); } catch (e) { it.pen = null; } }
        return it;
      });
      // 알갱이 층(grains.js): 장 안의 canvas[data-grains] 를 같은 시간표로 그린다
      var grains = window.DeckGrains ? window.DeckGrains.mount(ctx.el) : null;
      // 마감 층(lift.js: 점진 흐림, 자리별 굴림, 글자 안 사진)과 빛·공기 층(glfx.js: 빛줄기, 깊이 먼지)도 같은 s 로
      var lift = window.DeckLift ? window.DeckLift.mount(ctx.el) : null;
      var glfx = window.DeckGL ? window.DeckGL.mount(ctx.el) : null;
      return { update: function (s) {
        for (var i = 0; i < items.length; i++) draw(items[i], s);
        if (grains) grains.update(s);
        if (lift) lift.update(s);
        if (glfx) glfx.update(s);
      } };
    }
  });

  if (window.DeckTransitions && window.DeckTransitions.define) {
    window.DeckTransitions.define("cut", {
      dur: 0.06, order: "B", holdsEntering: true,
      setup: function (r) { r.style(r.B.el, "opacity", "1"); return { frame: function () {} }; }
    });
  }
  window.DeckCine = { version: "1.0.0", parse: parse };
})();
