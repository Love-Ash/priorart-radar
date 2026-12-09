/*
  비트 상태 통로 (beat.js, 2026-11-30 PK2-BEAT). classic script, 의존성 없음. stage.js 뒤라면 어느 순서로 실어도 된다.

  왜 있나
  - scene.js 는 정지·내보내기·움직임 줄이기에서 deck:beat 를 보내지 않고(onSlideChange 의 `if (!still && …)`),
    미리 그려 두는 이웃 장(지금 장 ±1)도 이벤트 없이 그린다. 그래서 표 칸·접힘·지난 항목·코드 줄·가정 경우를
    "비트의 함수"로 그리는 모듈이 deck:beat 만 들으면 ?mode=export + goTo, ?still=1, 움직임 줄이기, 인쇄에서 빈다.
  - 그 모듈들(matrix, fold, mark.past, code.lines, calc.whatif)이 각자 이 문제를 풀지 않게 통로를 하나 둔다.
    그 모듈들은 deck:beat 를 직접 듣지 않고 DeckBeat.watch 만 쓴다(결정 B1).

  공개 API
  - DeckBeat.watch(el, cb) → 해제 함수. el 은 슬라이드 요소나 그 안의 아무 요소(가장 가까운 무대 슬라이드로 푼다).
    cb(beat, info). info = { slide: 장 번호(0부터), step: 단계, n: 비트 수, dir: -1|0|1, reason, still, current, printing, mode }
      reason: "init"     처음 한 번(붙은 뒤, 또는 붙은 뒤에 watch 했으면 그 다음 마이크로태스크)
              "beat"     화면 모드 deck:beat 로 지금 장의 비트가 바뀜
              "slide"    slidechange 로 지금 장의 비트가 바뀜(정지·내보내기·움직임 줄이기에서는 이 길뿐이다)
              "neighbor" slidechange 로 지금 장이 아닌 장의 값이 바뀜(미리 그려 둔 이웃 ±1, 멀어진 장의 기본값)
              "reduce"   prefers-reduced-motion 이 바뀌어 still 이 바뀜
              "print"    인쇄에 들어가거나 나옴(인쇄 동안 모든 장은 마지막 비트)
      still: 움직이지 않고 끝 상태만 그리는 때(내보내기, ?still=1, 발표자 창, 움직임 줄이기, 인쇄).
             참이면 모듈은 전환 없이 그 비트의 끝 모습을 바로 그린다.
    같은 감시자에게 같은 (beat, still, printing) 을 두 번 보내지 않는다(init 은 예외로 늘 한 번).
    cb 는 해제한 뒤에는 다시 불리지 않는다. cb 안의 오류는 console.error 한 줄로 남기고 다른 감시자는 계속 부른다.
  - DeckBeat.beatOf(el) → 지금 값(숫자). 무대가 아직 없거나 el 이 슬라이드 밖이면 null.
  - DeckBeat.ready (붙었으면 true), DeckBeat.source() → "scene"(DeckScene.state 를 읽는다) | "stage"(scene.js 없음) | null.

  값을 정하는 규칙(scene.js 의 그림과 같게)
  - 지금 장과 이웃 ±1 장: DeckScene.state(i) 가 있고 mode 가 idle 이 아니면 그 beat(그려진 비트).
  - 그 밖의 장(상태 없음, 또는 멀어져 idle 이 된 장): 지금 장보다 앞이면 min(stage.stepsOf(i), n−1), 뒤면 0,
    지금 장이면 min(stage.step, n−1). scene.js 가 그 장을 다시 이웃으로 들일 때 쓰는 값(enter(nst, stepsOf(j)) 의 min)과 같다.
  - n 은 data-beats 를 scene.js 와 같은 문법으로 센다(빈칸 1, "4" 는 4, 쉼표 목록은 칸 수).
  - 인쇄 동안: 모든 장이 n−1(인쇄는 모든 장을 끝 상태로 한꺼번에 찍는다. scene.css 의 @media print 와 같다).

  읽는 때
  - slidechange: 붙을 때 scene.js 가 이미 붙어 있으면(DeckScene.state(지금 장) 이 null 이 아니면) document 듣개를 그 뒤에 단다.
    같은 대상의 듣개는 단 순서로 불리므로 scene.js 가 그 장과 이웃을 다 그린 뒤에 읽는다. 그래서 한 작업 안에서 goTo 를
    여러 번 불러도 단계마다 맞는 값을 읽는다. 같은 이벤트 끝에 queueMicrotask 로 한 번 더 읽는다(대비 길).
  - deck:beat: 화면 모드에서 scene.js 가 slidechange 처리 끝에 보낸다. 그 장을 reason "beat" 로 알리고, 이어지는
    slidechange 읽기는 같은 값이라 다시 부르지 않는다.
  - prefers-reduced-motion change, print(matchMedia 와 beforeprint·afterprint 둘 다).
  scene.js 는 고치지 않았다. 위 길로 양성 시험이 다 채워져 deck:beatstate 를 덧붙일 까닭이 없었다(tools/test_beat.py 머리말).
*/
(function () {
  "use strict";

  if (window.DeckBeat) return;

  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var mqPrint = window.matchMedia ? window.matchMedia("print") : null;

  var stage = null;
  var attached = false;
  var source = null;
  var printing = false;
  var watchers = [];
  var microQueued = false;

  function sceneApi() {
    var d = window.DeckScene;
    return d && typeof d.state === "function" ? d : null;
  }

  function isReduced() {
    return !!(mqReduce && mqReduce.matches);
  }

  // scene.js isStill() 과 같은 조건에 움직임 줄이기와 인쇄를 더한다
  function isStill() {
    return MODE === "export" || MODE === "presenter" || params.get("still") === "1" ||
      document.documentElement.classList.contains("mode-export") || isReduced() || printing;
  }

  // scene.js parseBeats 의 칸 수
  function beatsOf(el) {
    var spec = (el.getAttribute("data-beats") || "").trim();
    if (!spec) return 1;
    if (/^\d+$/.test(spec)) return Math.max(1, parseInt(spec, 10));
    var n = spec.split(",").filter(function (p) { return p.trim(); }).length;
    return n || 1;
  }

  function indexOf(el) {
    if (!stage || !el) return -1;
    var list = stage.slides;
    for (var i = 0; i < list.length; i++) if (list[i] === el || list[i].contains(el)) return i;
    return -1;
  }

  function stepsOf(i) {
    return typeof stage.stepsOf === "function" ? stage.stepsOf(i) : 0;
  }

  // 장 i 의 지금 값
  function read(i) {
    var cur = stage.currentSlide;
    var el = stage.slides[i];
    var n = beatsOf(el);
    var out = { beat: 0, n: n, step: 0, dir: 0, current: i === cur };
    if (printing) {
      out.beat = n - 1;
      out.step = stepsOf(i);
      return out;
    }
    var d = sceneApi();
    var st = d && Math.abs(i - cur) <= 1 ? d.state(i) : null;
    if (st && st.mode !== "idle") {
      out.beat = st.beat;
      out.n = st.n;
      out.step = st.step;
      out.dir = st.dir;
      return out;
    }
    if (i === cur) out.step = stage.step | 0;
    else if (i < cur) out.step = stepsOf(i);
    else out.step = 0;
    out.beat = Math.max(0, Math.min(out.step, n - 1));
    return out;
  }

  function emit(w, reason) {
    if (!w.active || w.i < 0) return;
    var r = read(w.i);
    var still = isStill();
    var key = r.beat + "|" + (still ? 1 : 0) + "|" + (printing ? 1 : 0);
    if (reason !== "init" && key === w.last) return;
    if (reason === "init" && w.inited) return;
    w.inited = true;
    w.last = key;
    var info = {
      slide: w.i, step: r.step, n: r.n, dir: r.dir, reason: reason,
      still: still, current: r.current, printing: printing, mode: MODE
    };
    try { w.cb(r.beat, info); } catch (err) { console.error("[beat] watch 콜백", err); }
  }

  // 모든 감시자를 다시 읽는다. reason 을 주지 않으면 지금 장은 slide, 나머지는 neighbor
  function flush(reason) {
    if (!attached) return;
    var cur = stage.currentSlide;
    watchers.slice().forEach(function (w) {
      emit(w, reason || (w.i === cur ? "slide" : "neighbor"));
    });
  }

  function queueFlush() {
    if (microQueued) return;
    microQueued = true;
    queueMicrotask(function () { microQueued = false; flush(); });
  }

  function onSlideChange() {
    flush();
    queueFlush();
  }

  function onBeat(e) {
    var d = e && e.detail;
    if (!d || typeof d.slide !== "number") return;
    watchers.slice().forEach(function (w) { if (w.i === d.slide) emit(w, "beat"); });
  }

  function setPrinting(on) {
    on = !!on;
    if (on === printing) return;
    printing = on;
    flush("print");
  }

  function resolve(w) {
    w.i = indexOf(w.el);
    if (w.i < 0) console.warn("[beat] watch: 무대 슬라이드 안의 요소가 아니라 알리지 않는다", w.el);
  }

  function listen(mq, fn) {
    if (!mq) return;
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }

  function attach() {
    attached = true;
    source = sceneApi() ? "scene" : "stage";
    window.DeckBeat.ready = true;
    document.addEventListener("slidechange", onSlideChange);
    document.addEventListener("deck:beat", onBeat);
    listen(mqReduce, function () { flush("reduce"); });
    listen(mqPrint, function (e) { setPrinting(e.matches); });
    window.addEventListener("beforeprint", function () { setPrinting(true); });
    window.addEventListener("afterprint", function () { setPrinting(!!(mqPrint && mqPrint.matches)); });
    if (mqPrint && mqPrint.matches) printing = true;
    watchers.forEach(resolve);
    queueMicrotask(function () {
      watchers.slice().forEach(function (w) { emit(w, "init"); });
    });
  }

  // scene.js 가 있으면 그것이 붙은 뒤에 붙는다(듣개 순서가 읽는 때를 정한다). 오래 안 붙으면 무대 값만으로 붙는다
  function tryAttach(tries) {
    if (attached) return;
    stage = window.stage && window.stage.slides ? window.stage : null;
    var d = sceneApi();
    var sceneUp = !!(d && stage && d.state(stage.currentSlide));
    if (stage && (sceneUp || !d || tries > 640)) {
      if (d && !sceneUp) console.warn("[beat] scene.js 가 붙지 않아 무대 단계로 비트를 센다");
      attach();
      return;
    }
    if (tries > 900) return;
    setTimeout(function () { tryAttach(tries + 1); }, tries < 20 ? 0 : 16);
  }

  window.DeckBeat = {
    version: "1.0.0",
    ready: false,
    watch: function (el, cb) {
      if (typeof cb !== "function") {
        console.error("[beat] watch(el, cb): cb 가 함수가 아니다");
        return function () {};
      }
      var w = { el: el, cb: cb, i: -1, last: null, active: true, inited: false };
      watchers.push(w);
      if (attached) {
        resolve(w);
        queueMicrotask(function () { emit(w, "init"); });
      }
      return function unwatch() {
        w.active = false;
        var k = watchers.indexOf(w);
        if (k >= 0) watchers.splice(k, 1);
      };
    },
    beatOf: function (el) {
      var s = stage || (window.stage && window.stage.slides ? window.stage : null);
      if (!s) return null;
      if (!stage) stage = s;
      var i = indexOf(el);
      return i < 0 ? null : read(i).beat;
    },
    source: function () { return source; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { tryAttach(0); });
  else tryAttach(0);
})();
