/*
  웹 라이브 덱 엔진 (classic script. 모듈이 아니라서 file:// 로 열어도 덱은 넘어간다)

  덱 계약
  - <main class="deck"> 바로 아래 <section class="slide" data-id="..." data-title="..."> 를 둔다.
  - 단계 공개는 .fragment (.out 사라짐, .dim 흐려짐), 같은 단계로 묶으려면 data-step="n".
  - 전역 SlidePresentation 클래스와 slides·currentSlide·goTo(i)·next()·prev(), document 의 "slidechange"
    이벤트를 그대로 둔다. 같은 계약을 쓰는 호스트(SpeakCue 의 deck-host 등)에 덱을 그대로 올릴 수 있다.

  모드 (?mode=)
  - screen(기본) 무대 표시와 조작. STAGE_CONFIG.live 가 있고 방송 키가 있으면 원격 청중에게 방송한다.
    방송 키는 ?host 로 열어 무대 창의 입력 칸에 넣는다(주소에 싣지 않는다). ?key= 도 받지만 그 주소는 방문 기록에 남는다.
  - presenter 발표자 창(presenter.js). 같은 PC 의 screen 창을 BroadcastChannel 로 조종한다.
  - embed 발표자 창 안의 미리보기. follow=local 이면 screen 을 따라간다.
  - audience 청중 링크. 원격 방송을 따라가고, 직접 넘기면 일시정지된다(audience.js, live.js).
  - export 내보내기용. 전환 없이 그린다(tools/export.py).
*/
(function () {
  "use strict";

  var STAGE_W = 1920;
  var STAGE_H = 1080;
  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();
  var CONFIG = window.STAGE_CONFIG || {};

  // 방송 키(?key=)는 읽자마자 주소창에서 지운다(무대 창은 프로젝터와 화면 공유에 비친다). 다만 브라우저는 지우기 전에
  // 처음 연 주소를 방문 기록에 남긴다(직접 입력한 주소로, 자동 완성 후보가 된다). 진짜 키는 ?host 로 열어 입력 칸으로 받는다.
  // 받은 키는 새로 고침해도 무대 창 노릇을 이어 가게 이 탭의 sessionStorage 에 둔다. 브라우저는 세션 복원을 위해 이것을
  // 프로필 폴더에도 적는다(10/15 실측: 브라우저를 닫은 뒤에도 프로필의 Session Storage 파일에 평문으로 남았다).
  // 그래서 남의 PC 에서 넣은 키는 발표 뒤 폐기한다(SETUP.md). 키가 거절되면 forgetHostKey 가 지운다.
  var HOST_KEY = (function () {
    var store = "stage-key:" + location.pathname;
    var k = MODE === "screen" ? params.get("key") || "" : "";
    if (params.has("key")) {
      try {
        var u = new URL(location.href);
        u.searchParams.delete("key");
        history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      } catch (err) {}
    }
    try {
      if (k) sessionStorage.setItem(store, k);
      else if (MODE === "screen") k = sessionStorage.getItem(store) || "";
    } catch (err) {}
    return k;
  })();
  var SCRIPT_BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.slice(0, s.lastIndexOf("/") + 1) : "";
  })();

  function deckId() {
    if (CONFIG.deckId) return String(CONFIG.deckId);
    var meta = document.querySelector('meta[name="deck-id"]');
    if (meta && meta.content) return meta.content;
    return location.pathname.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "deck";
  }

  function clientId() {
    return Math.random().toString(36).slice(2, 10);
  }

  // integrity 를 주면 그 해시와 맞을 때만 실행한다(외부 SDK). 실패한 script 요소는 떼어 내어 다시 부를 수 있게 한다.
  // 예전에는 실패한 요소가 남아 있어 두 번째 호출이 불러오지도 않고 성공으로 돌아갔다
  function loadScript(name, integrity) {
    return new Promise(function (resolve, reject) {
      var src = /^(https?:)?\/\//.test(name) ? name : SCRIPT_BASE + name;
      var old = document.querySelector('script[data-stage-src="' + src + '"]');
      if (old) {
        if (old.dataset.stageLoaded === "1") return resolve();
        old.addEventListener("load", function () { resolve(); });
        old.addEventListener("error", function () { reject(new Error("load failed: " + src)); });
        return;
      }
      var el = document.createElement("script");
      el.src = src;
      el.async = false;
      el.dataset.stageSrc = src;
      if (integrity) {
        el.integrity = integrity;
        el.crossOrigin = "anonymous";
      }
      el.onload = function () { el.dataset.stageLoaded = "1"; resolve(); };
      el.onerror = function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        reject(new Error("load failed: " + src));
      };
      document.head.appendChild(el);
    });
  }

  function isTyping(e) {
    var t = e.target;
    if (!t) return false;
    var tag = (t.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
  }

  // 버튼·링크에 포커스가 있을 때 Enter·Space 는 그 버튼의 몫이다(넘김으로 가로채면 키보드 사용자가 버튼을 못 누른다)
  function onControl(e) {
    var t = e.target;
    return !!(t && t.closest && t.closest("button, a[href], summary, [role=button], [role=dialog]"));
  }

  // ── 덱 컨트롤러 ────────────────────────────────────────────────────

  function SlidePresentation(opts) {
    opts = opts || {};
    this.mode = MODE;
    this.id = deckId();
    this.client = clientId();
    this.slides = Array.prototype.slice.call(document.querySelectorAll("main.deck > .slide, main > section.slide"));
    this.currentSlide = 0;
    this.step = 0;
    this._listeners = [];
    this._seq = 0;
    this._applying = false;
    this._timers = new WeakMap();
    this._setupDom();
    this._decorate();
    this._indexSteps();
    this._fit();
    window.addEventListener("resize", this._fit.bind(this));
    if (MODE !== "presenter") this._bindInput();
    this._bindHash();
    this._setupLocalSync();
    var start = this._readHash();
    if (MODE === "export") {
      var n = parseInt(params.get("slide") || "1", 10) - 1;
      var st = params.get("step") || "all";
      start = { index: isNaN(n) ? 0 : n, step: st === "all" ? Infinity : parseInt(st, 10) || 0 };
    }
    this.goTo(start ? start.index : 0, start ? start.step : 0, { source: "init" });
    this._loadModules();
  }

  SlidePresentation.prototype._setupDom = function () {
    var root = document.documentElement;
    root.classList.add("mode-" + MODE);
    // 발표자 창의 다음 화면 미리보기처럼 전환·등장 없이 그 상태만 보여 줄 때
    if (params.get("still") === "1") root.classList.add("mode-export");
    var main = document.querySelector("main.deck") || document.querySelector("main");
    if (!main) throw new Error("덱에 <main class=\"deck\"> 가 없다");
    main.classList.add("deck");
    var stage = document.querySelector(".stage");
    if (!stage) {
      var viewport = document.createElement("div");
      viewport.className = "stage-viewport";
      stage = document.createElement("div");
      stage.className = "stage";
      main.parentNode.insertBefore(viewport, main);
      viewport.appendChild(stage);
      stage.appendChild(main);
    }
    this.stageEl = stage;
    this.main = main;
    var bar = document.createElement("div");
    bar.className = "stage-progress";
    bar.setAttribute("aria-hidden", "true");
    stage.appendChild(bar);
    this.progressEl = bar;

    var ov = document.createElement("nav");
    ov.className = "stage-overview";
    ov.setAttribute("aria-label", "슬라이드 목록");
    var ol = document.createElement("ol");
    var self = this;
    this.slides.forEach(function (s, i) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      var num = document.createElement("span");
      num.textContent = String(i + 1);
      btn.appendChild(num);
      btn.appendChild(document.createTextNode(s.dataset.title || s.dataset.id || "슬라이드 " + (i + 1)));
      btn.addEventListener("click", function () {
        self.goTo(i, 0, { source: "local" });
        self.toggleOverview(false);
      });
      li.appendChild(btn);
      ol.appendChild(li);
    });
    ov.appendChild(ol);
    document.body.appendChild(ov);
    this.overviewEl = ov;

    var black = document.createElement("div");
    black.className = "stage-blackout";
    document.body.appendChild(black);
    this.blackoutEl = black;
  };

  SlidePresentation.prototype._decorate = function () {
    var total = this.slides.length;
    var chapter = "";
    this.slides.forEach(function (s, i) {
      if (!s.dataset.id) s.dataset.id = "s" + (i + 1);
      s.dataset.sectionId = s.dataset.id;
      if (s.dataset.chapter !== undefined) chapter = s.dataset.chapter;
      if (s.dataset.chrome === "none") return;
      var left = s.dataset.hl !== undefined ? s.dataset.hl : chapter;
      var right = s.dataset.hr || "";
      if ((left || right) && !s.querySelector(":scope > .slide-chrome")) {
        var h = document.createElement("div");
        h.className = "slide-chrome";
        var l = document.createElement("span");
        l.className = "chrome-left";
        l.textContent = left || "";
        var r = document.createElement("span");
        r.className = "chrome-right";
        r.textContent = right;
        h.appendChild(l);
        h.appendChild(r);
        s.insertBefore(h, s.firstChild);
      }
      if (s.dataset.page !== "none" && !s.querySelector(":scope > .slide-num")) {
        var f = document.createElement("div");
        f.className = "slide-num";
        f.textContent = (i + 1) + " / " + total;
        s.appendChild(f);
      }
    });
  };

  // 단계 묶음: data-step 이 있으면 그 값으로, 없으면 문서 순서대로 하나씩.
  // 장면 비트(data-beats, scene.js)가 있으면 단계 수 = max(조각 묶음 수, 비트 수 - 1). 비트 0 은 들어올 때 재생되고
  // 단계 1..N-1 이 비트 1..N-1 이다. 모자란 단계는 빈 묶음으로 채운다(조각 없이 비트만 넘어가는 단계).
  // data-beats 문법: "4"(비트 4개) 또는 "0.8/3/0.4, 1.2/3, 2/4"(비트마다 dur/hold/delay 를 쉼표로). 세부 값은 scene.js 가 읽는다
  SlidePresentation.prototype._indexSteps = function () {
    this._steps = this.slides.map(function (s) {
      var frags = Array.prototype.slice.call(s.querySelectorAll(".fragment"));
      var explicit = frags.filter(function (f) { return f.dataset.step !== undefined; });
      var max = explicit.reduce(function (m, f) { return Math.max(m, parseInt(f.dataset.step, 10) || 0); }, 0);
      var auto = max;
      var groups = {};
      frags.forEach(function (f) {
        var key = f.dataset.step !== undefined ? parseInt(f.dataset.step, 10) || 0 : ++auto;
        (groups[key] = groups[key] || []).push(f);
      });
      var list = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return groups[k]; });
      var spec = (s.getAttribute("data-beats") || "").trim();
      if (spec) {
        var beats = /^\d+$/.test(spec) ? parseInt(spec, 10) : spec.split(",").filter(function (b) { return b.trim(); }).length;
        while (list.length < beats - 1) list.push([]);
      }
      return list;
    });
  };

  SlidePresentation.prototype.stepsOf = function (i) {
    return (this._steps[i] || []).length;
  };

  SlidePresentation.prototype._fit = function () {
    // captions.band: 자막 띠가 열린 무대 창은 띠를 뺀 높이에 맞춘다(audience.js openBand)
    var root = document.documentElement;
    var band = root.classList.contains("cc-band") ? parseFloat(root.style.getPropertyValue("--cc-band")) || 0 : 0;
    var scale = MODE === "export" ? 1 : Math.min(window.innerWidth / STAGE_W, (window.innerHeight - band) / STAGE_H);
    this.stageEl.style.setProperty("--stage-scale", String(scale));
    this.scale = scale;
  };

  SlidePresentation.prototype.goTo = function (index, step, opts) {
    opts = opts || {};
    var n = this.slides.length;
    if (!n) return;
    index = Math.max(0, Math.min(n - 1, index | 0));
    var maxStep = this.stepsOf(index);
    if (step === Infinity || step === "all") step = maxStep;
    step = Math.max(0, Math.min(maxStep, step | 0));
    var changed = index !== this.currentSlide || step !== this.step || opts.source === "init";
    var prevIndex = this.currentSlide;
    this.currentSlide = index;
    this.step = step;
    this._render(prevIndex);
    if (changed) this._emit(opts.source || "api");
  };

  SlidePresentation.prototype.next = function () {
    if (this.step < this.stepsOf(this.currentSlide)) {
      this.goTo(this.currentSlide, this.step + 1, { source: "local" });
    } else if (this.currentSlide < this.slides.length - 1) {
      this.goTo(this.currentSlide + 1, 0, { source: "local" });
    }
  };

  SlidePresentation.prototype.prev = function () {
    if (this.step > 0) {
      this.goTo(this.currentSlide, this.step - 1, { source: "local" });
    } else if (this.currentSlide > 0) {
      this.goTo(this.currentSlide - 1, Infinity, { source: "local" });
    }
  };

  SlidePresentation.prototype.state = function () {
    var s = this.slides[this.currentSlide];
    return {
      index: this.currentSlide,
      id: s ? s.dataset.id : null,
      step: this.step,
      steps: this.stepsOf(this.currentSlide),
      total: this.slides.length,
      sig: this.sig()
    };
  };

  // 덱 짜임의 표지(장 id 와 단계 수, FNV-1a 32비트). 청중 폰이 받은 덱이 무대 창의 덱과 다른지 가린다.
  // 원본을 고친 뒤 공개 사본을 다시 올리지 않으면 id 로 장을 못 찾아 번호로 대신 가서 엉뚱한 장이 된다.
  // 글자만 고친 것은 장이 어긋나지 않으니 세지 않는다
  SlidePresentation.prototype.sig = function () {
    if (this._sig) return this._sig;
    var text = "";
    for (var i = 0; i < this.slides.length; i++) text += (this.slides[i].dataset.id || "") + ":" + this.stepsOf(i) + "|";
    var h = 0x811c9dc5;
    for (var j = 0; j < text.length; j++) {
      h ^= text.charCodeAt(j);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    this._sig = ("0000000" + h.toString(16)).slice(-8);
    return this._sig;
  };

  // 다른 창·원격에서 온 상태를 적용한다. id 가 우선이고 index 는 예비다(슬라이드 순서가 바뀌어도 맞게)
  SlidePresentation.prototype.apply = function (st, opts) {
    if (!st) return;
    var i = -1;
    if (st.id) {
      for (var k = 0; k < this.slides.length; k++) {
        if (this.slides[k].dataset.id === st.id) { i = k; break; }
      }
    }
    if (i < 0 && typeof st.index === "number") i = st.index;
    if (i < 0) return;
    this._applying = true;
    try {
      this.goTo(i, typeof st.step === "number" ? st.step : 0, { source: (opts && opts.source) || "remote" });
    } finally {
      this._applying = false;
    }
  };

  SlidePresentation.prototype._render = function (prevIndex) {
    var cur = this.currentSlide;
    var step = this.step;
    var self = this;
    this.slides.forEach(function (s, i) {
      var on = i === cur;
      s.classList.toggle("is-current", on);
      s.classList.toggle("visible", on);
      s.classList.toggle("is-past", i < cur);
      s.setAttribute("aria-hidden", on ? "false" : "true");
      s.toggleAttribute("data-near", Math.abs(i - cur) <= 1);
    });
    (this._steps[cur] || []).forEach(function (group, gi) {
      group.forEach(function (f) {
        f.classList.toggle("show", gi < step);
        f.classList.toggle("now", gi === step - 1);
      });
    });
    // 다른 슬라이드의 단계 상태는 앞 슬라이드는 다 연 채로, 뒤 슬라이드는 닫은 채로 둔다
    this.slides.forEach(function (s, i) {
      if (i === cur) return;
      (self._steps[i] || []).forEach(function (group) {
        group.forEach(function (f) {
          f.classList.toggle("show", i < cur);
          f.classList.remove("now");
        });
      });
    });
    var total = this.slides.length;
    this.stageEl.style.setProperty("--progress", String(total > 1 ? cur / (total - 1) : 1));
    // 진행 막대는 슬라이드 밖에 있어 슬라이드 톤 토큰을 못 받는다. 지금 장의 톤을 무대에 옮겨 단다(테마가 막대 색을 고른다)
    this.stageEl.setAttribute("data-tone", (this.slides[cur] && this.slides[cur].dataset.tone) || "");
    this._syncFloor(this._firstRender !== true);
    if (prevIndex !== cur || this._firstRender !== true) {
      this._firstRender = true;
      this._onEnter(this.slides[cur]);
    }
    var btns = this.overviewEl.querySelectorAll("button");
    for (var j = 0; j < btns.length; j++) {
      if (j === cur) btns[j].setAttribute("aria-current", "true");
      else btns[j].removeAttribute("aria-current");
    }
    document.title = (this.slides[cur] && this.slides[cur].dataset.title ? this.slides[cur].dataset.title + ", " : "") + (this._baseTitle || (this._baseTitle = document.title));
  };

  // 무대 바닥을 지금 장의 바탕색으로 맞춘다. 기본 넘김의 빈 판에는 두 장이 다 투명해 무대 바탕이 보이는데, 그 바탕이 :root 의 --bg 로
  // 고정이면 밝은 테마의 검은 장 → 검은 장 넘김에서 흰 판이 번쩍였다(2026-12-04 econ-sugar-1204 12→13→14장, 덱 CSS 로 땜질했다).
  // 들어오는 장의 바탕을 바로 바닥으로 깔므로 빈 판은 늘 들어오는 장의 색이다(밝은 장 → 검은 장은 검게, 검은 장 → 밝은 장은 희게 지난다).
  // 무대 밖(--letterbox)은 테마가 그 색을 :root 의 --bg 와 같게 둔 경우(무대 밖도 장과 한 몸)에만 따라간다. 영화관식 검은 테두리를
  // 일부러 둔 테마(cinema 등)는 그대로 둔다
  var floorCtx = null;
  function normColor(v) {
    v = (v || "").trim();
    if (!v) return "";
    try {
      if (!floorCtx) floorCtx = document.createElement("canvas").getContext("2d");
      floorCtx.fillStyle = "#010203";
      floorCtx.fillStyle = v;
      var a = floorCtx.fillStyle;
      floorCtx.fillStyle = "#030201";
      floorCtx.fillStyle = v;
      if (a === floorCtx.fillStyle) return a; // 두 번 다 바뀌었으면 읽은 색이다(못 읽는 값은 앞 값이 남는다)
    } catch (err) {}
    return v.toLowerCase().replace(/\s+/g, "");
  }
  function isClear(c) {
    // color(srgb 0 0 0 / 0) 같은 color-mix() 계산값의 투명도 0 도 투명으로 본다(12/10)
    return !c || c === "transparent" || /^rgba\(.*,\s*0(\.0*)?\)$/.test(c) || /\/\s*0(\.0*)?\)$/.test(c);
  }
  // 첫 그림만 바로 잰다. 넘길 때는 이 작업이 끝난 뒤(setTimeout 0)에 잰다. _render 안에서 getComputedStyle 로 스타일을 계산시키면
  // 전환이 도는 중에 새 넘김으로 자를 때 떠나는 장이 아직 tr-instant(transition: none)를 단 채 계산돼 같은 작업 안에서 끝 상태(숨김)로
  // 꺼졌다(test_transitions 잘린 band 시험, transitions.js cleanup 주석의 그 결함). 떠나는 장이 불투명한 동안이라 늦어도 보이지 않는다
  SlidePresentation.prototype._syncFloor = function (now) {
    var self = this;
    if (!now) {
      if (this._floorTimer) clearTimeout(this._floorTimer);
      this._floorTimer = setTimeout(function () { self._floorTimer = 0; self._syncFloor(true); }, 0);
      return;
    }
    var slide = this.slides[this.currentSlide];
    var root = document.documentElement;
    var floor = "";
    if (slide) {
      var cs = getComputedStyle(slide);
      floor = cs.backgroundColor;
      if (isClear(floor)) floor = cs.getPropertyValue("--bg").trim();
    }
    if (floor) root.style.setProperty("--stage-floor", floor);
    else root.style.removeProperty("--stage-floor");
    var rs = getComputedStyle(root);
    var lb = normColor(rs.getPropertyValue("--letterbox"));
    var follow = floor && lb && lb === normColor(rs.getPropertyValue("--bg"));
    if (follow) root.style.setProperty("--stage-letterbox", floor);
    else root.style.removeProperty("--stage-letterbox");
  };

  // 슬라이드에 들어올 때: 숫자 세기, 임베드 지연 로드, QR 채우기
  SlidePresentation.prototype._onEnter = function (slide) {
    if (!slide) return;
    var reduce = MODE === "export" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var timers = this._timers;
    Array.prototype.forEach.call(slide.querySelectorAll("[data-count-to]"), function (el) {
      var to = parseFloat(el.dataset.countTo);
      var from = parseFloat(el.dataset.countFrom || "0");
      var dec = (el.dataset.countTo.split(".")[1] || "").length;
      var fmt = function (v) { return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
      if (reduce || isNaN(to)) { el.textContent = fmt(to); return; }
      cancelAnimationFrame(timers.get(el));
      var dur = parseInt(el.dataset.countMs || "1400", 10);
      var t0 = performance.now();
      var tick = function (t) {
        var p = Math.min(1, (t - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(from + (to - from) * e);
        if (p < 1) timers.set(el, requestAnimationFrame(tick));
      };
      timers.set(el, requestAnimationFrame(tick));
    });
    var neighbors = [slide, slide.previousElementSibling, slide.nextElementSibling];
    neighbors.forEach(function (s) {
      if (!s) return;
      Array.prototype.forEach.call(s.querySelectorAll(".embed[data-src]"), function (box) {
        if (box.dataset.loaded) return;
        box.dataset.loaded = "1";
        if (location.protocol === "file:" || MODE === "export") {
          if (box.dataset.poster) {
            var img = document.createElement("img");
            img.src = box.dataset.poster;
            img.alt = box.dataset.title || "";
            box.appendChild(img);
          }
          return;
        }
        var fr = document.createElement("iframe");
        fr.src = box.dataset.src;
        fr.title = box.dataset.title || "embedded";
        fr.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        fr.loading = "lazy";
        box.appendChild(fr);
      });
    });
  };

  SlidePresentation.prototype._emit = function (source) {
    var st = this.state();
    // 이벤트에만 직전 자리와 방향을 더한다(장면·전환 모듈이 앞으로 가는지 되감는지 가른다). 처음 알림은 제자리(dir 0).
    // state() 와 방송·리스너가 받는 값은 그대로 둔다
    var before = this._emitted || { index: st.index, step: st.step };
    this._emitted = { index: st.index, step: st.step };
    var dir = st.index !== before.index ? (st.index > before.index ? 1 : -1) : st.step !== before.step ? (st.step > before.step ? 1 : -1) : 0;
    var detail = {};
    for (var key in st) detail[key] = st[key];
    detail.prevIndex = before.index;
    detail.prevStep = before.step;
    detail.dir = dir;
    document.dispatchEvent(new CustomEvent("slidechange", { detail: detail }));
    if (MODE !== "export" && MODE !== "embed" && source !== "init") {
      var hash = "#/" + (st.index + 1) + (st.step ? "." + st.step : "");
      if (location.hash !== hash) history.replaceState(null, "", hash);
    }
    if (this._bc && (source === "local" || source === "api") && !this._applying) {
      this._bc.postMessage({ t: "state", s: st, from: this.client, mode: MODE, seq: ++this._seq });
    }
    var list = this._listeners.slice();
    for (var i = 0; i < list.length; i++) {
      try { list[i](st, source); } catch (err) { console.error("[stage] listener", err); }
    }
  };

  SlidePresentation.prototype.onChange = function (cb) {
    this._listeners.push(cb);
    return function () {};
  };

  // 목록을 열면 지금 장 항목에 포커스, 닫으면 열기 전 포커스로 돌려준다
  SlidePresentation.prototype.toggleOverview = function (force) {
    var was = this.overviewEl.classList.contains("open");
    var open = typeof force === "boolean" ? force : !was;
    this.overviewEl.classList.toggle("open", open);
    if (open && !was) {
      this._ovReturn = document.activeElement;
      var cur = this.overviewEl.querySelector('button[aria-current="true"]') || this.overviewEl.querySelector("button");
      if (cur) cur.focus();
    } else if (!open && was) {
      var back = this._ovReturn;
      this._ovReturn = null;
      if (back && back !== document.body && document.contains(back) && typeof back.focus === "function") back.focus();
      else if (document.activeElement && this.overviewEl.contains(document.activeElement)) document.activeElement.blur();
    }
  };

  // 목록이 열려 있을 때의 키. 뒤의 슬라이드를 넘기지 않고 목록 안에서 포커스만 옮긴다.
  // 처리했으면 true(2026-10-14 심사: 목록을 연 채 ↓ 가 뒤 슬라이드를 넘기고, Space 가 낡은 항목을 눌렀다)
  SlidePresentation.prototype._overviewKey = function (e) {
    var items = Array.prototype.slice.call(this.overviewEl.querySelectorAll("button"));
    var at = items.indexOf(document.activeElement);
    var cur = 0;
    for (var i = 0; i < items.length; i++) if (items[i].getAttribute("aria-current") === "true") cur = i;
    var to = -1;
    switch (e.key) {
      case "ArrowDown": case "ArrowRight": to = at < 0 ? cur : Math.min(items.length - 1, at + 1); break;
      case "ArrowUp": case "ArrowLeft": to = at < 0 ? cur : Math.max(0, at - 1); break;
      case "Home": to = 0; break;
      case "End": to = items.length - 1; break;
      case "Escape": case "o": case "O":
        e.preventDefault();
        this.toggleOverview(false);
        return true;
      case "Enter": case " ":
        if (at >= 0) return true; // 포커스된 버튼이 스스로 눌린다
        to = cur;
        break;
      default:
        return true; // 그 밖의 키(숫자, 넘김, B, F 등)는 목록이 열린 동안 쓰지 않는다
    }
    e.preventDefault();
    if (items[to]) items[to].focus();
    return true;
  };

  SlidePresentation.prototype.toggleBlackout = function () {
    this.blackoutEl.classList.toggle("on");
  };

  SlidePresentation.prototype.openPresenter = function () {
    var url = new URL(location.href);
    url.searchParams.set("mode", "presenter");
    url.searchParams.delete("key");
    url.hash = "#/" + (this.currentSlide + 1) + (this.step ? "." + this.step : "");
    window.open(url.toString(), "stage-presenter-" + this.id, "width=1440,height=900");
  };

  // ── 입력 ───────────────────────────────────────────────────────────

  SlidePresentation.prototype._bindInput = function () {
    var self = this;
    if (MODE === "embed" && params.get("nav") !== "1") return;
    if (MODE === "export") return;
    var typed = "";
    document.addEventListener("keydown", function (e) {
      // 방송 키 칸이 떠 있는 동안 덱 단축키는 칸 뒤로 새지 않는다. Esc 는 포커스가 어디 있든 칸을 닫는다
      if (self._keyAsk) {
        if (e.key === "Escape") {
          e.preventDefault();
          self._closeKeyAsk("방송 없이 연다");
        }
        return;
      }
      if (isTyping(e) || e.altKey || e.ctrlKey || e.metaKey) return;
      var k = e.key;
      if (self.overviewEl.classList.contains("open") && self._overviewKey(e)) return;
      if ((k === "Enter" || k === " ") && onControl(e)) return;
      if (/^[0-9]$/.test(k)) { typed += k; return; }
      if (k === "Enter" && typed) {
        e.preventDefault();
        self.goTo(parseInt(typed, 10) - 1, 0, { source: "local" });
        typed = "";
        return;
      }
      typed = "";
      switch (k) {
        case "ArrowRight": case "ArrowDown": case "PageDown": case " ": case "Enter":
          e.preventDefault(); self._userNav(); self.next(); break;
        case "ArrowLeft": case "ArrowUp": case "PageUp": case "Backspace":
          e.preventDefault(); self._userNav(); self.prev(); break;
        case "Home":
          e.preventDefault(); self._userNav(); self.goTo(0, 0, { source: "local" }); break;
        case "End":
          e.preventDefault(); self._userNav(); self.goTo(self.slides.length - 1, Infinity, { source: "local" }); break;
        case "o": case "O":
          self.toggleOverview(); break;
        case "Escape":
          self.toggleOverview(false); break;
        case "b": case "B": case ".":
          self.toggleBlackout(); break;
        case "f": case "F":
          if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
          else document.exitFullscreen();
          break;
        case "p": case "P":
          if (MODE === "screen") self.openPresenter(); break;
        case "c": case "C":
          if (MODE === "screen" && self.captionsToggle) self.captionsToggle(); break;
      }
    });
    var lock = false;
    var acc = 0;
    window.addEventListener("wheel", function (e) {
      if (self._keyAsk || self.overviewEl.classList.contains("open")) return;
      acc += e.deltaY;
      if (lock || Math.abs(acc) < 60) return;
      lock = true;
      self._userNav();
      if (acc > 0) self.next(); else self.prev();
      acc = 0;
      setTimeout(function () { lock = false; }, 650);
    }, { passive: true });
    // 두 손가락 확대 뒤 한 손가락을 떼는 움직임을 넘김으로 읽지 않게, 손가락이 둘 이상 닿은 제스처는 끝까지 무시한다
    var x0 = null, y0 = null, multi = false;
    window.addEventListener("touchstart", function (e) {
      if (e.touches.length > 1) { multi = true; x0 = y0 = null; return; }
      if (multi) return;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    }, { passive: true });
    window.addEventListener("touchend", function (e) {
      if (multi) {
        if (e.touches.length === 0) multi = false;
        x0 = y0 = null;
        return;
      }
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      var dy = e.changedTouches[0].clientY - y0;
      x0 = y0 = null;
      if (self._keyAsk) return;
      if (self.overviewEl.classList.contains("open")) return; // 목록을 훑는 손가락은 넘김이 아니다
      if (window.visualViewport && window.visualViewport.scale > 1.05) return;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return;
      self._userNav();
      if (Math.abs(dx) > Math.abs(dy)) { if (dx < 0) self.next(); else self.prev(); }
      else { if (dy < 0) self.next(); else self.prev(); }
    }, { passive: true });
  };

  // 청중 화면에서 직접 넘기면 따라가기를 멈춘다(audience.js 가 연결)
  SlidePresentation.prototype._userNav = function () {
    if (this.onUserNav) this.onUserNav();
  };

  SlidePresentation.prototype._readHash = function () {
    var m = location.hash.match(/^#\/(\d+)(?:\.(\d+))?$/);
    if (m) return { index: parseInt(m[1], 10) - 1, step: m[2] ? parseInt(m[2], 10) : 0 };
    var id = location.hash.match(/^#\/([a-z][\w-]*)$/i);
    if (id) {
      for (var i = 0; i < this.slides.length; i++) {
        if (this.slides[i].dataset.id === id[1]) return { index: i, step: 0 };
      }
    }
    return null;
  };

  SlidePresentation.prototype._bindHash = function () {
    var self = this;
    window.addEventListener("hashchange", function () {
      var h = self._readHash();
      if (h && (h.index !== self.currentSlide || h.step !== self.step)) self.goTo(h.index, h.step, { source: "local" });
    });
  };

  // ── 같은 PC 창끼리 동기화 (발표자 창 ↔ 무대 창) ─────────────────────

  SlidePresentation.prototype._setupLocalSync = function () {
    if (!("BroadcastChannel" in window) || location.protocol === "file:") return;
    if (MODE === "audience" || MODE === "export") return;
    if (MODE === "embed" && params.get("follow") !== "local") return;
    var self = this;
    var bc = new BroadcastChannel("stage:" + this.id);
    this._bc = bc;
    bc.onmessage = function (ev) {
      var m = ev.data || {};
      if (m.from === self.client) return;
      // 같은 브라우저의 무대 창 소식을 한 번이라도 받았는지(발표자 창이 '무대 창과 닿지 않는다' 와 '방송 키가 없다' 를 가른다)
      if (m.mode === "screen") self.sawScreen = true;
      if (m.t === "state") {
        self.apply(m.s, { source: "sync" });
      } else if (m.t === "hello" && MODE !== "embed") {
        bc.postMessage({ t: "state", s: self.state(), from: self.client, mode: MODE, seq: ++self._seq });
        // 새로 열린 발표자 창에 지금 방송 상태와 청중 수를 알려 준다(무대 창이 방송 중일 때)
        if (self.onPresenceRequest) self.onPresenceRequest();
      } else if (m.t === "caption") {
        if (self.onCaptionLocal) self.onCaptionLocal(m.c);
        // 발표자 창이 만든 자막을 무대 창 자막 상자(?cc=1)에도 띄운다. 전에는 청중 폰으로만 나가서, 발표자 창에서 마이크를 켜거나
        // 대본 줄을 눌러도 프로젝터 화면에는 자막이 안 떴다(2026-11-22 USB 리허설 준비 실측)
        if (MODE === "screen" && window.StageAudience && window.StageAudience.showCaption) window.StageAudience.showCaption(m.c);
      } else if (m.t === "presence?" && self.onPresenceRequest) {
        // 발표자 창은 hello 를 모듈보다 먼저 보낸다. 그 답이 받을 준비 전에 와서 버려질 수 있어,
        // 받을 준비가 되면 이것으로 다시 묻는다
        self.onPresenceRequest();
      } else if (m.t === "presence" && self.onPresence) {
        self.onPresence(m);
      }
    };
    bc.postMessage({ t: "hello", from: this.client, mode: MODE });
  };

  SlidePresentation.prototype.postLocal = function (msg) {
    if (!this._bc) return;
    msg.from = this.client;
    msg.mode = MODE;
    this._bc.postMessage(msg);
  };

  // ── 선택 모듈 ──────────────────────────────────────────────────────

  // 장 구분 번호 열 폭: 덱 안에서 가장 넓은 번호를 재서 덱 전체에 한 값(--divider-col)으로 단다(kit.css .a-divider).
  // 슬라이드 밖 숨은 측정 상자로 잰다. 폰에서 먼 슬라이드는 content-visibility 로 배치가 빠져 있어 그 안에서는 못 잰다.
  // 덱이 --divider-col 을 직접 정했으면 그 값을 따른다
  SlidePresentation.prototype._fitDividers = function () {
    var main = document.querySelector("main.deck") || document.querySelector("main");
    if (!main) return;
    var given = getComputedStyle(main).getPropertyValue("--divider-col").trim();
    if (given && !main.hasAttribute("data-divider-auto")) return;
    var bigs = main.querySelectorAll(".a-divider .big");
    if (!bigs.length) return;
    var probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;white-space:nowrap";
    document.body.appendChild(probe);
    var maxEm = 0;
    for (var i = 0; i < bigs.length; i++) {
      var cs = getComputedStyle(bigs[i]);
      probe.style.fontFamily = cs.fontFamily;
      probe.style.fontSize = cs.fontSize;
      probe.style.fontWeight = cs.fontWeight;
      probe.style.fontVariantNumeric = cs.fontVariantNumeric;
      probe.textContent = bigs[i].textContent.trim();
      // --divider-col 의 em 은 .a-divider 글자 크기 기준이다. 번호(.big) 글자를 덱이 키우거나 줄여도 같은 기준으로 나눈다
      var host = bigs[i].closest(".a-divider") || bigs[i];
      maxEm = Math.max(maxEm, probe.getBoundingClientRect().width / (parseFloat(getComputedStyle(host).fontSize) || 1));
    }
    probe.parentNode.removeChild(probe);
    main.setAttribute("data-divider-auto", "");
    main.style.setProperty("--divider-col", Math.max(0.72, Math.ceil((maxEm + 0.04) * 100) / 100) + "em");
  };

  SlidePresentation.prototype._loadModules = function () {
    var self = this;
    // 글꼴이 바뀌면 번호 폭도 바뀐다. 지금 한 번, 글꼴을 다 읽은 뒤 한 번 더 잰다
    this._fitDividers();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { self._fitDividers(); });
    var needQr = document.querySelector(".qr[data-qr]") || MODE === "presenter";
    var chain = Promise.resolve();
    if (needQr) chain = chain.then(function () { return loadScript("vendor/qrcode.js"); }).then(function () { self.renderQrs(); });
    var live = CONFIG.live && CONFIG.live.transport;
    var host = MODE === "screen" && HOST_KEY;
    var askKey = MODE === "screen" && live && !HOST_KEY && params.has("host");
    if (live && (MODE === "audience" || host)) chain = chain.then(function () { return loadScript("live.js"); });
    if (MODE === "audience" || (MODE === "screen" && params.get("cc") === "1")) chain = chain.then(function () { return loadScript("audience.js"); });
    if (MODE === "presenter") chain = chain.then(function () { return loadScript("presenter.js"); });
    if ((MODE === "presenter" || MODE === "screen") && CONFIG.script) {
      chain = chain.then(function () { return loadScript("script.js"); }).then(function () { return loadScript("captions.js"); });
    }
    chain.then(function () {
      if (window.StageLive && live && (MODE === "audience" || host)) window.StageLive.attach(self, CONFIG.live, { role: MODE === "audience" ? "audience" : "host", key: HOST_KEY });
      if (window.StageAudience) window.StageAudience.attach(self, CONFIG);
      if (window.StagePresenter && MODE === "presenter") window.StagePresenter.attach(self, CONFIG);
      if (window.StageCaptions && MODE === "screen") window.StageCaptions.attachScreen(self, CONFIG);
      document.dispatchEvent(new CustomEvent("stage:ready", { detail: { mode: MODE } }));
      self.ready = true;
      if (askKey) self._askHostKey();
    }).catch(function (err) {
      console.error("[stage] module", err);
      self.ready = true;
      document.dispatchEvent(new CustomEvent("stage:ready", { detail: { mode: MODE, error: String(err) } }));
    });
  };

  // ?host 로 연 무대 창이 방송 키를 받는다. 주소에 싣지 않으니 방문 기록과 자동 완성에 남지 않는다.
  // 페이지를 다시 열지 않고 그 자리에서 방송을 붙인다(다시 열면 브라우저가 비밀번호 저장을 물을 수 있다).
  // 프로젝터에 연결하기 전에, 노트북 화면에서 넣는다
  SlidePresentation.prototype._askHostKey = function () {
    var self = this;
    if (this._keyAsk) return;
    var form = document.createElement("form");
    form.className = "stage-keyask";
    // 화면을 덮는 칸이라 대화상자로 드러낸다. 안내문은 입력 칸의 설명으로 읽힌다
    form.setAttribute("role", "dialog");
    form.setAttribute("aria-modal", "true");
    form.setAttribute("aria-labelledby", "stage-keyask-label");
    var label = document.createElement("label");
    label.id = "stage-keyask-label";
    label.htmlFor = "stage-keyask-in";
    label.textContent = "방송 키";
    var input = document.createElement("input");
    input.id = "stage-keyask-in";
    input.type = "password";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-describedby", "stage-keyask-err stage-keyask-note");
    var go = document.createElement("button");
    go.type = "submit";
    go.textContent = "방송 시작";
    var err = document.createElement("p");
    err.id = "stage-keyask-err";
    err.className = "stage-keyask-err";
    err.setAttribute("role", "alert");
    var note = document.createElement("p");
    note.id = "stage-keyask-note";
    note.textContent = "키는 이 탭에 두고 주소와 방문 기록에는 남기지 않는다. 브라우저 프로필 폴더에는 남을 수 있으니 " +
      "남의 PC 에서 넣었으면 발표 뒤 키를 폐기한다. Esc 를 누르면 방송 없이 연다.";
    form.appendChild(label);
    form.appendChild(input);
    form.appendChild(go);
    form.appendChild(err);
    form.appendChild(note);
    // 칸이 떠 있는 동안 뒤의 무대는 포커스, 클릭, 화면 읽기 프로그램에서 빠진다
    var others = Array.prototype.filter.call(document.body.children, function (el) { return !el.inert; });
    others.forEach(function (el) { el.inert = true; });
    document.body.appendChild(form);
    this._keyAsk = { form: form, others: others };
    form.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        e.preventDefault();
        self._closeKeyAsk("방송 없이 연다");
      }
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var k = input.value.trim();
      if (!k) {
        err.textContent = "방송 키를 넣는다";
        return input.focus();
      }
      input.value = "";
      self._closeKeyAsk("방송 키를 넣었다. 방송을 붙인다");
      HOST_KEY = k;
      try { sessionStorage.setItem("stage-key:" + location.pathname, k); } catch (err) {}
      loadScript("live.js").then(function () {
        if (!window.StageLive || self.live) return;
        window.StageLive.attach(self, CONFIG.live, { role: "host", key: HOST_KEY });
        if (self.onPresenceRequest) self.onPresenceRequest();
      }).catch(function (err2) { console.error("[stage] live", err2); });
    });
    input.focus();
  };

  SlidePresentation.prototype._closeKeyAsk = function (said) {
    var ask = this._keyAsk;
    if (!ask) return;
    this._keyAsk = null;
    ask.others.forEach(function (el) { el.inert = false; });
    ask.form.remove();
    this._say(said);
  };

  // 화면 읽기 프로그램에만 들리는 한 줄(무대 창은 프로젝터에 비치니 화면에는 띄우지 않는다)
  SlidePresentation.prototype._say = function (text) {
    if (!text) return;
    var box = document.getElementById("stage-sr");
    if (!box) {
      box = document.createElement("div");
      box.id = "stage-sr";
      box.className = "stage-sr";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    box.textContent = text;
  };

  // 방송 키가 거절되면(틀린 키, 방 패턴, 만료) 저장된 키를 버린다. 새로 고치면 입력 칸이 뜨게 주소에 host 를 남긴다(키는 싣지 않는다).
  // 예전에는 거절된 키가 탭에 남아 새로 고쳐도, ?host 로 다시 열어도 같은 키로 붙었다
  SlidePresentation.prototype.forgetHostKey = function () {
    try { sessionStorage.removeItem("stage-key:" + location.pathname); } catch (err) {}
    try {
      var u = new URL(location.href);
      if (!u.searchParams.has("host")) {
        u.searchParams.set("host", "");
        history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      }
    } catch (err) {}
  };

  // 청중 링크: STAGE_CONFIG.publicUrl 이 있으면 그 주소, 없으면 지금 주소에서 mode=audience
  SlidePresentation.prototype.audienceUrl = function () {
    var base = CONFIG.publicUrl ? new URL(CONFIG.publicUrl, location.href) : new URL(location.href);
    base.searchParams.set("mode", "audience");
    base.searchParams.delete("key");
    base.hash = "";
    return base.toString();
  };

  SlidePresentation.prototype.renderQrs = function () {
    if (typeof window.qrcode !== "function") return;
    var self = this;
    Array.prototype.forEach.call(document.querySelectorAll(".qr[data-qr]"), function (box) {
      var text = box.dataset.qr === "audience" ? self.audienceUrl() : box.dataset.qr;
      box.innerHTML = self.qrSvg(text, box.dataset.fg, box.dataset.bg);
      box.setAttribute("title", text);
    });
  };

  var SAFE_COLOR = /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i;

  SlidePresentation.prototype.qrSvg = function (text, fg, bg) {
    fg = SAFE_COLOR.test(fg || "") ? fg : "#111111";
    bg = SAFE_COLOR.test(bg || "") ? bg : "#ffffff";
    text = String(text || "");
    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
    var qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount();
    var q = 4;
    var size = n + q * 2;
    var path = "";
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) path += "M" + (c + q) + " " + (r + q) + "h1v1h-1z";
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + " " + size + '" shape-rendering="crispEdges" role="img" aria-label="QR: ' +
      text.replace(/[<>&"']/g, "") + '"><rect width="100%" height="100%" fill="' + bg + '"/><path d="' + path + '" fill="' + fg + '"/></svg>';
  };

  window.SlidePresentation = SlidePresentation;
  window.STAGE_MODE = MODE;
  window.STAGE_BASE = SCRIPT_BASE;
  window.StageLoad = loadScript;

  function boot() {
    // 호스트가 전역 SlidePresentation 을 감쌌을 수 있으니 부르는 시점의 전역을 쓴다
    window.stage = new window.SlidePresentation();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
