/*
  장면 층 실행기 (scene layer v1, 2026-11-29). classic script, 의존성 없음.

  왜 있나
  - 한 장을 비트(beat)로 나눠, 화면 상태를 "각 비트의 진행도 p[b](0~1)와 시계 t" 의 순수 함수로 그린다.
    그래서 뒤로 가면 되감기고(p 가 dur 대비 2.4배로 줄어든다), 지난 비트는 3배로 끝까지 간다. 프레임 dt 는 0.05초로 자른다.
  - 원리는 레퍼런스("The Last Boring Slide")의 비트 모형에서 옮겼다. 코드는 옮기지 않았다.

  덱 계약 (자세한 것은 _scene_build_20261129/SPEC.md 의 A 절)
  - 슬라이드 data-beats="4" 또는 "0.8/3/0.4, 1.2/3, 2/4"(비트마다 dur/hold/delay, 기본 dur 0.8). 단계 수는 stage.js 가 정한다.
  - 요소 data-fx="rise|blur|focus|focus-slow|fade|scale|drop|track|type|draw|grow-x|grow-y|count|move|light|zoom-num|num|count-base|num-label|mask-up|mask-right|spot|floor|co-text|pop|swap"(빈칸으로 여럿),
    data-b(비트, 기본 0), data-at="0.2-0.9"(그 비트 안 초 구간), data-ease(이름, outBack(s), 실측 곡선 cubic-bezier(…)·linear(…)·spring(k, c, m),
    12/10 E0. 아래 '실측 곡선 입력' 절), data-out(퇴장 비트), data-out-at,
    data-by="word|glyph|line|none"(rise·blur·focus 기본 none, drop word, track·type glyph), data-stagger(비율, 기본 0.5),
    data-stagger-s(절대 시차 초, 끝 없는 단어 공개 기본 0.22, 줄 0.10), data-sfx(효과가 시작될 때 deck:cue 로 알린다),
    data-out-fx="linger"(느린 주석 퇴장), data-out-ease, data-out-stagger(퇴장 조각 시차 비율, 기본 0 묶음 동시), data-draw="callout".
    구간은 그 비트의 dur 안에서 끝난다. data-at 끝이 없으면(없거나 "0.2" 꼴) 효과 기본 길이(FX_LEN: 글줄 0.30, 캡션 0.40, 초점 0.45,
    물체 0.75, 선 0.58, 숫자 1.07초)에서 끝난다(12/3 M3). 지연은 0.13~0.27초, 장 마디만 0.4초를 권한다.
    data-at 끝이나 타자 기본 길이(글자 수 / data-cps, 기본 16)가 dur 를 넘으면 dur 에 맞춰 빨라진다.
    천천히 찍히게 하려면 그 비트의 dur 를 늘린다. 퇴장은 기본 0.30초 대칭 곡선, 옅어지기만 한다(12/3 M7).
    count 는 글 속 첫 숫자만 바꾸고 단위와 안쪽 요소(예: "72%", "1,250.5<small>억</small>")는 남긴다. data-to 가 없으면 그 숫자가 끝 값이다.
    count 는 자기 비트(data-b)가 시작되기 전에는 숨는다(fx-count-wait, 시작값이 실제 값처럼 읽히지 않게). 비트 0 count 는 처음부터 보인다.
    시작값을 일부러 먼저 보이려면 data-count-show 를 단다.
  - 실행기는 매 프레임 --k(이징 뒤 0~1, 퇴장 곱함), --kr(이징 전), --q(퇴장 진행), --kt(들어오기 이징 뒤), --ki(들어오기 이징 전),
    --ko(퇴장 남은 불투명도)를 쓰고 보이는 동안 is-on, 다 들어오면 is-full 을 단다.
    모양은 scene.css 가 정한다.
  - <div class="sel" data-rects="0:x,y,w,h; 2:#id; 3:none"> 선택 표시, data-sel-target="#id" 는 "0:#id" 의 줄임.
    기본은 손잡이 없는 강조 표시(테마 강조색). 편집기 모양(손잡이 8개)은 .sel data-sel="editor" 또는 main·슬라이드 data-sel-style="editor".
  - <main class="deck" data-hud="on"> 오른쪽 아래 쪽번호, 슬라이드 data-page="1|2|3"(비트마다, 마지막 값 유지, none 이면 숨김).
  - DeckScene.define(name, { setup(ctx) { return { update(s), dispose() } } }), 슬라이드 data-scene="name".
  - A 키 자동 재생, M 키 배경 움직임(카메라·사진 효과) 멈춤과 다시. DeckScene.toast(msg) 한 줄 알림. DeckScene.ease 이징 표.
  - 장 넘김(12/3 M2): 이름 있는 전환이 없는 장은 stage.css 의 '나감 → 빈 판 → 들어옴'으로 넘어가고, 비트 0 은 나감 + 빈 판 뒤에 시작한다.

  - 단계 창(r3): 요소 data-phase="exit|move|enter" 는 그 비트 안 구간의 줄임이다. exit [0,.45], move [.2,.8], enter [.55,1] x dur.
    exit 는 퇴장 구간(data-out-at)을 정하고, data-out 이 없으면 data-b 가 나가는 비트다(들어오기는 비트 0).
    슬라이드(또는 main) data-phase-windows="exit:0-.4; move:.2-.8; enter:.6-1" 로 비율을 바꾼다. data-at, data-out-at 을 적으면 그것이 이긴다.
  - 글 피하기(r3): ctx.avoid() 는 지금 비트에 보이는 글 덩어리(.say .say-cap .say-num h1~h6 [data-avoid])의 디자인 좌표 사각형,
    ctx.free() 는 그 글(48px 여백)과 안전 구역(위 96, 옆 120, 아래 120) 밖을 뺀 가장 큰 빈 사각형이다. 창 크기, 글꼴, 비트가 바뀌면 다시 잰다.
    s.free() 는 비트 사이를 move 창으로 이어 준 값이다. 요소나 장면 층에 data-fit="free" 를 달면 그 빈 사각형 가운데로 줄여 옮긴다
    (최대 data-fit-max 기본 1, 최소 data-fit-min 기본 0.5, 안의 글이 28px(작은 코드 22px) 아래로 내려가지 않는 배율. 최소보다 작게
    줄여야 하면 줄이지 않고 글 밑에 0.42 불투명으로 깔린다). 슬라이드 data-fit="free" 는 그 장 JS 장면의 층 전부에 건다.

  - 카메라(2026-12-02 F2, 12/3 G0+M1 로 기본 끔): data-camera 를 단 요소만 비트가 멈춘 뒤에도 아주 느리게 밀리고 흐른다
    (scene.css @keyframes scene-cam, 배율 초당 0.3% 아래). 글에는 걸지 않는다. data-camera="off" 로 끈다(요소, 장, main).
    글이 겹치지 않는 svg.field 는 카메라에 자동으로 타지 않고 그림 바탕(scene-pic, 정지)만 받는다. craft.css 가 그 위에
    빛·바닥면·지평선 안개를 깐다(data-world="off|top|grain").
  - 머무는 동안의 사진 효과 고리(photo.css, 12/3 G0+M1)는 장이나 main 에 data-ambient 를 단 지금 장에서만 돈다.
    핵심 숫자(.say-num, data-hero)가 보이는 동안은 고리와 카메라가 선다(amb-hold, 원리 A07).

  - 프리셋(12/3 P1~P4, 레퍼런스 8편 실측. 값과 근거 원리 id 는 아래 PRESET 표와 각 함수 주석)
    숫자(P1): data-fx="num"(최종값을 제자리 초점으로, 0.45초) · "zoom-num"(줌스루, 빈 0.233초 → 4.2배에서 1배 0.70초, 덱당 1~2회)
      · "count-base"(data-from 기준값을 0.70초 세운 뒤 감속으로 굴린다, 롤 명목 1.90초·보이는 착지 약 1.07초) · "num-label"(숫자 라벨, 숫자 시작 +0.2초에 0.4초 옅게만).
      0 부터 세는 count 는 막대에 묶인 값에만 쓴다(원리 D01·D02·E3).
    지시선(P2): 선 그리기(draw) 기본 곡선은 지시선 감속 cubic-bezier(0,0,.3,1), 데이터 선은 data-draw="data"(등속 0.58초).
      묶음 지시선은 mark.js 의 data-fx="callout" 이 선과 글(co-text)을 나눠 단다(원리 E9·D11·A11).
    마스크(P3): data-fx="mask-up|mask-right" 잘린 가장자리에서 드러난다(불투명도 처음부터 1). 막대 0.58초, data-mask="panel" 판 0.68초,
      data-by="child" 면 자식마다 0.07초 간격. 글줄과 숫자에는 쓰지 않는다. 높이가 메시지인 묶음 막대는 grow-y data-grow="bar"(1.6초)(원리 E8·D07).
    스포트라이트(P4): 묶음에 data-fx="spot" data-spot="2:#a,#b; 3:all" 이면 그 비트에서 고른 항목 말고는 불투명도 .25 로 0.25초에 내린다
      (이동·흐림 0). 바닥 낮추기 data-fx="floor": 숫자 자리 뒤 방사형 밝기 ×0.5 를 0.5초, 같은 비트의 숫자는 0.4초 뒤에 들어온다(원리 A03·A05·C14).
  내보내기(html.mode-export, ?still=1)와 움직임 줄이기에서는 움직이지 않고 그 단계의 끝 상태를 한 번 그린다(카메라도 쉬는 자리).
  이벤트: deck:beat {slide, beat, dir}(비트가 바뀔 때), deck:cue {name, el}(data-sfx 요소 효과가 앞으로 시작될 때).
*/
(function () {
  "use strict";

  var W = 1920;
  var H = 1080;
  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var SPLIT_FX = { rise: 1, blur: 1, focus: 1, drop: 1, track: 1, type: 1 };
  var GLYPH_FX = { track: 1, type: 1 };

  // ── 이징 표 ─────────────────────────────────────────────────────────
  // 레퍼런스가 쓰는 이름을 그대로 쓴다. outBack(s) 는 넘침 정도를 받는다(드롭 1.9, 선택 상자 등장 2.2)

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function back(s) { return function (x) { var y = x - 1; return 1 + y * y * ((s + 1) * y + s); }; }
  function inBack(s) { return function (x) { return x * x * ((s + 1) * x - s); }; }

  var ease = {
    lin: function (x) { return x; },
    in2: function (x) { return x * x; },
    in3: function (x) { return x * x * x; },
    in4: function (x) { return x * x * x * x; },
    out2: function (x) { return 1 - (1 - x) * (1 - x); },
    out3: function (x) { var y = 1 - x; return 1 - y * y * y; },
    out4: function (x) { var y = 1 - x; return 1 - y * y * y * y; },
    out5: function (x) { var y = 1 - x; return 1 - y * y * y * y * y; },
    io3: function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    io4: function (x) { return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2; },
    inExpo: function (x) { return x <= 0 ? 0 : Math.pow(2, 10 * x - 10); },
    outExpo: function (x) { return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); },
    ioExpo: function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      return x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
    },
    outBack: back(1.70158),
    inBack: inBack(1.70158),
    back: back,
    backIn: inBack,
    // 12/3: 대칭 곡선 cubic-bezier(.37,0,.63,1) 과 같은 모양(sine in-out). 퇴장 기본(M7, 원리 T8·T9)
    ioSine: function (x) { return -(Math.cos(Math.PI * x) - 1) / 2; },
    // 12/3: 레퍼런스 등장 곡선 cubic-bezier(.2,.8,.2,1)(M4, 원리 E1·E5). 고를 때만 쓴다(data-ease="refOut")
    refOut: bezier(0.2, 0.8, 0.2, 1),
    // 12/3 프리셋 곡선(레퍼런스 실측). leader 지시선 감속(E9·D11 nvidia), zoomNum 줌스루 배율(E3·D01 apple),
    // expoRoll 기준값 굴리기(D02 easeOutExpo), maskBar 누적 막대 마스크(E8·D07 stripe), maskPanel 판 마스크(E8 toss),
    // barGrow 묶음 막대 성장(D07 io), floorIn 바닥 낮추기(A05), spot 초점 교대(A03)
    leader: bezier(0, 0, 0.3, 1),
    zoomNum: bezier(0.3, 0.8, 0, 1),
    expoRoll: bezier(0.16, 1, 0.3, 1),
    maskBar: bezier(0.76, 0, 0.24, 1),
    maskPanel: bezier(0.33, 1, 0.68, 1),
    barGrow: bezier(0.15, 0.15, 0, 1),
    floorIn: bezier(0.45, 0, 0.3, 1),
    spot: bezier(0.4, 0, 0.2, 1)
  };

  // CSS cubic-bezier 와 같은 곡선(x 를 뉴턴법으로 풀고 y 를 돌려준다)
  function bezier(x1, y1, x2, y2) {
    function cx(t) { return ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t; }
    function cy(t) { return ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t; }
    function dx(t) { return 3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x;
      for (var i = 0; i < 8; i++) {
        var e = cx(t) - x;
        if (Math.abs(e) < 1e-6) break;
        var d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      // 12/10 E0: 끝에서 기울기가 0 에 가까운 실측 곡선(x1=0 이나 x2=1)은 뉴턴이 멈출 수 있다. 그때는 이분법으로 마저 푼다
      // (x1·x2 가 0~1 이면 cx 는 단조라 이분법이 늘 맞는다)
      if (!(t >= 0 && t <= 1) || Math.abs(cx(t) - x) > 1e-5) {
        var lo = 0, hi = 1;
        for (var j = 0; j < 40; j++) {
          t = (lo + hi) / 2;
          if (cx(t) < x) lo = t; else hi = t;
        }
      }
      return cy(clamp01(t));
    };
  }

  // ── 실측 곡선 입력(12/10 E0) ─────────────────────────────────────────
  // tools/frame_capture.py 가 curves.json 에 내는 세 꼴을 data-ease 에 그대로 적는다.
  //   cubic-bezier(x1, y1, x2, y2)  CSS 와 같다. x1·x2 는 0~1, y 는 1 을 넘어도 된다(넘침)
  //   linear(0, 0.13 8.3%, …, 1)    CSS linear() 와 같다. 점마다 값과 위치(0~2개). 위치를 빼면 앞뒤 점 사이를 고르게 나눈다
  //   spring(k, c[, m])              stiffness·damping·mass(기본 1), 0 에서 정지 상태로 출발해 1 로. framer_motion 값 그대로.
  //                                  구간 0~1 이 용수철이 |x-1| ≤ 0.001 로 가라앉는 시간 T 에 맞춰진다. 실측 시간 그대로 재생하려면
  //                                  data-at 구간 길이를 DeckScene.springDur(k, c, m) 초로 적는다(scene_check S20 이 어긋남을 알린다)
  // 셋 다 진행도의 순수 함수라 되감기·내보내기가 같은 그림이다. 못 읽은 값은 예전처럼 기본값으로 떨어지되 콘솔에 한 번 알린다.
  // CSS <number> 와 같은 꼴만 숫자로 본다(부호, 정수·소수, .5, 지수). 0x1, 1., 1_0, Infinity 는 CSS 처럼 받지 않는다(12/10 반증 검토)
  var NUM_RX = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  function cssNum(s) { return NUM_RX.test(s) ? Number(s) : NaN; }
  // 함수 이름은 CSS 처럼 대소문자를 가리지 않는다. frame_capture.py 의 fit.css·css_linear 는 끝에 길이(" 470ms")를 붙이는데,
  // 길이는 data-at 구간이 정하므로 떼고 읽는다(scene_check S20 이 구간과 그 길이를 대조한다)
  var EASE_RX = /^([a-zA-Z-]+)\(([^()]*)\)(?:\s+\+?(?:\d+(?:\.\d+)?|\.\d+)m?s)?$/;
  function easeArgs(name, fn) {
    var m = name.match(EASE_RX);
    return m && m[1].toLowerCase() === fn ? m[2].split(",").map(function (s) { return s.trim(); }) : null;
  }
  function cssBezier(args) {
    if (!args || args.length !== 4) return null;
    var v = args.map(cssNum);
    for (var i = 0; i < 4; i++) if (args[i] === "" || !isFinite(v[i])) return null;
    if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) return null;
    return bezier(v[0], v[1], v[2], v[3]);
  }
  // CSS Easing Level 2 의 linear(): 점 목록을 만들고(위치 두 개면 같은 값 두 점), 첫 점 위치 기본 0%, 끝 점 기본 100%,
  // 앞 점보다 작은 위치는 앞 점 위치로 올리고, 빈 위치는 위치가 있는 앞뒤 점 사이를 고르게 나눈다
  function cssLinear(args) {
    if (!args || args.length < 2) return null;
    var pts = [];
    for (var i = 0; i < args.length; i++) {
      var tok = args[i].split(/\s+/).filter(Boolean);
      if (!tok.length || tok.length > 3) return null;
      var val = cssNum(tok[0]);
      if (!isFinite(val)) return null;
      var pos = [];
      for (var k = 1; k < tok.length; k++) {
        var pm = tok[k].match(/^(.+)%$/);
        var pv = pm ? cssNum(pm[1]) : NaN;
        if (!isFinite(pv)) return null;
        pos.push(pv / 100);
      }
      if (!pos.length) pts.push({ v: val, x: null });
      else pos.forEach(function (p) { pts.push({ v: val, x: p }); });
    }
    var n = pts.length;
    if (pts[0].x === null) pts[0].x = 0;
    if (pts[n - 1].x === null) pts[n - 1].x = Math.max(1, pts.reduce(function (mx, p) { return p.x === null ? mx : Math.max(mx, p.x); }, 0));
    var top = -Infinity;
    pts.forEach(function (p) { if (p.x !== null) { if (p.x < top) p.x = top; top = p.x; } });
    for (var a = 0; a < n; a++) {
      if (pts[a].x !== null) continue;
      var b = a;
      while (pts[b].x === null) b++;
      var x0 = pts[a - 1].x, x1 = pts[b].x, gap = b - a + 1;
      for (var q = a; q < b; q++) pts[q].x = x0 + (x1 - x0) * (q - a + 1) / gap;
      a = b;
    }
    // 값 구하기도 명세대로: 위치가 x 이하인 마지막 점(없으면 첫 점)과 그다음 점으로 보간·외삽, 끝 점이면 한 칸 앞으로, 두 점 위치가 같으면 뒤 점 값
    return function (x) {
      var i2 = 0;
      for (var j = 0; j < n; j++) if (pts[j].x <= x) i2 = j;
      if (i2 === n - 1) i2 = n - 2;
      var p0 = pts[i2], p1 = pts[i2 + 1];
      if (p1.x === p0.x) return p1.v;
      return p0.v + (p1.v - p0.v) * (x - p0.x) / (p1.x - p0.x);
    };
  }
  // 질량 m 감쇠 용수철, 0 에서 정지 출발해 1 로. t 초 뒤 위치
  function springPos(w, z, t) {
    if (t <= 0) return 0;
    if (z < 1) {
      var wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
    }
    if (z === 1) return 1 - Math.exp(-w * t) * (1 + w * t);
    var s = Math.sqrt(z * z - 1), r1 = -w * (z - s), r2 = -w * (z + s);
    return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
  }
  var SPRING_TOL = 0.001;
  function springParams(args) {
    if (!args || args.length < 2 || args.length > 3) return null;
    var k = cssNum(args[0]), c = cssNum(args[1]), m = args.length === 3 ? cssNum(args[2]) : 1;
    if (!(k > 0) || !(c > 0) || !(m > 0) || !isFinite(k + c + m)) return null;
    var w = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
    return { w: w, z: z };
  }
  // |x-1| 가 SPRING_TOL 을 마지막으로 벗어나는 시각(초), 그 뒤로는 다시 안 나온다.
  // 미급감쇠: 포락선 e^(-zwt)/sqrt(1-z²) 이 SPRING_TOL 에 닿는 시각은 상한일 뿐이라(임계 가까이서 2~3배로 부푼다, 12/10 반증 검토)
  // 그 안을 4000칸으로 뒤에서부터 훑어 마지막으로 벗어난 칸을 찾고 이분법으로 좁힌다. 임계·과감쇠는 단조라 이분법만
  function springSettle(w, z) {
    if (z < 1) {
      var top = Math.log(1 / (SPRING_TOL * Math.sqrt(1 - z * z))) / (z * w), N = 4000, dt = top / N, last = -1;
      for (var q = N; q >= 0; q--) if (Math.abs(springPos(w, z, q * dt) - 1) > SPRING_TOL) { last = q; break; }
      if (last < 0) return 0;
      if (last >= N) return top;
      var a = last * dt, b = (last + 1) * dt;
      for (var r = 0; r < 60; r++) { var mm = (a + b) / 2; if (Math.abs(springPos(w, z, mm) - 1) > SPRING_TOL) a = mm; else b = mm; }
      return b;
    }
    var hi = 1 / w;
    while (1 - springPos(w, z, hi) > SPRING_TOL && hi < 1e4) hi *= 2;
    var lo = 0;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (1 - springPos(w, z, mid) > SPRING_TOL) lo = mid; else hi = mid; }
    return hi;
  }
  function springDur(k, c, m) {
    var p = springParams([String(k), String(c), String(m === undefined ? 1 : m)]);
    return p ? springSettle(p.w, p.z) : NaN;
  }
  function cssSpring(args) {
    var p = springParams(args);
    if (!p) return null;
    var T = springSettle(p.w, p.z), endErr = 1 - springPos(p.w, p.z, T);
    // 끝에서 정확히 1 이 되게 남은 차(0.001 아래)를 진행도에 비례해 더한다
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      return springPos(p.w, p.z, x * T) + endErr * x;
    };
  }
  var easeWarned = Object.create(null);

  // 느린 주석 퇴장(data-out-fx="linger", M7, Rosling 문법): 처음 0.18 동안(흐림 8px 이 차는 동안)은 그대로, 그 뒤 대칭 곡선으로 옅어진다
  function lingerOut(x) { return x <= 0.18 ? 0 : ease.ioSine((x - 0.18) / 0.82); }

  var easeCache = Object.create(null);   // 12/10: "constructor" 같은 이름이 Object 원형 함수를 꺼내지 않게
  // "out4", "outBack(2.2)", "inBack(1.4)", 실측 곡선 "cubic-bezier(…)" "linear(…)" "spring(k, c, m)" 를 함수로.
  // 모르는 이름은 기본값으로 떨어진다(12/10 E0 부터 콘솔에 한 번 알린다. 캐시는 기본값이 달라도 섞이지 않게 실패를 따로 적는다)
  function easeOf(name, fallback) {
    if (typeof name === "function") return name;
    name = String(name || "");
    // 프레임마다 요소마다 불리므로 원문 그대로 먼저 찾는다(긴 linear() 문자열을 매번 정규화하지 않게, 12/10 반증 검토)
    if (easeCache[name]) return easeCache[name];
    if (easeWarned[name]) return fallback || ease.out4;
    var key = name.trim().replace(/\s+/g, " ");
    if (!key) return fallback || ease.out4;
    var fn = easeCache[key] || null;
    if (!fn) {
      var m = key.match(/^(outBack|inBack)\(\s*([\d.]+)\s*\)$/), fm = key.match(EASE_RX), f = fm ? fm[1].toLowerCase() : "";
      if (m) fn = m[1] === "outBack" ? back(parseFloat(m[2])) : inBack(parseFloat(m[2]));
      else if (f === "cubic-bezier") fn = cssBezier(easeArgs(key, f));
      else if (f === "linear") fn = cssLinear(easeArgs(key, f));
      else if (f === "spring") fn = cssSpring(easeArgs(key, f));
      else if (key !== "back" && key !== "backIn" && Object.prototype.hasOwnProperty.call(ease, key)) fn = ease[key];
    }
    if (typeof fn !== "function") {
      // 실패도 적어 두어 다음 호출은 바로 기본값으로 간다(기본값은 부르는 쪽마다 달라 함수는 캐시하지 않는다). 경고는 이름마다 한 번
      if (!easeWarned[key] && window.console) console.warn("[scene] 모르는 이징, 기본값으로 대신한다:", name);
      easeWarned[key] = easeWarned[name] = 1;
      return fallback || ease.out4;
    }
    easeCache[key] = easeCache[name] = fn;
    return fn;
  }

  // fx 마다 자연스러운 기본 이징. 글자는 out4, 떨어지는 글자도 out5(넘침 0), 타자는 일정 속도, 이동·선·밝기는 io3.
  // 12/3 M6(원리 E12 '오버슈트 0, 예외는 의미 있는 순간 한 번'): drop 의 기본 넘침(outBack 1.9)을 뺐다. 넘침은 data-ease="outBack(1.05)" 처럼
  // 적을 때만 탄다
  // 12/3 P2(원리 E9·D11): 선(draw) 기본 곡선을 대칭 io3 에서 지시선 감속(leader)으로. 데이터 선은 data-draw="data"(등속, prepare 가 고른다).
  // 12/3 P1·P3·P4: 줌스루·기준값 굴리기·라벨은 실행기가 이징 전 진행(--ki)을 나눠 쓰니 lin, 마스크는 누적 막대 곡선, 바닥은 floorIn
  var FX_EASE = { drop: ease.out5, type: ease.lin, move: ease.io3, draw: ease.leader, light: ease.io3,
    "zoom-num": ease.lin, "count-base": ease.lin, "num-label": ease.lin, "co-text": ease.lin,
    "mask-up": ease.maskBar, "mask-right": ease.maskBar, floor: ease.floorIn };

  // 12/3 M3(원리 E13·E1·E2·PAC-01·PAC-06·PAC-07·E14): 효과마다 기본 길이(초). data-at 에 끝을 적지 않으면(없거나 "0.2" 꼴)
  // 시작 + 이 길이에서 끝난다(예전에는 비트 dur 전체에 걸쳐 실측 최장 사건 중앙 1.44초가 나왔다). 끝을 적은 구간은 그대로다.
  // 글줄(rise·fade) 0.30, 캡션 0.40, 판·사진(글 없는 fade) 0.60, 흐림에서 초점(focus·blur) 0.45, 보이는 초점(focus-slow) 0.20,
  // 물체(scale·grow) 0.75, 선(draw) 0.58, 주석 선(data-draw="callout") 0.40, 숫자 세기(count) 1.07. 표에 없는 효과는 예전대로 비트 끝까지.
  // 지연(비트 delay, data-at 시작)은 0.13~0.27초, 장 마디만 0.4초를 권한다(PAC-06)
  var FX_LEN = { rise: 0.30, fade: 0.30, focus: 0.45, blur: 0.45, "focus-slow": 0.20, scale: 0.75, "grow-x": 0.75, "grow-y": 0.75,
    draw: 0.58, count: 1.07,
    // 12/3 P1~P4 프리셋 길이(초). 줌스루 = 빈 0.233 + 배율 0.70(E3·D01·T10), num = 초점 0.45(E3 제자리 흐림 해제 중앙 450ms),
    // 기준값 굴리기 = 정지 0.70 + 롤 명목 1.90(D02, 보이는 착지 약 1.07), 숫자 라벨 0.40(D04), 마스크 막대 0.58(D07 550~600ms),
    // 바닥 0.50(A05), 지시선 글 0.20(D11)
    "zoom-num": 0.933, num: 0.45, "count-base": 2.60, "num-label": 0.40, "mask-up": 0.58, "mask-right": 0.58, floor: 0.50, "co-text": 0.20 };
  // ── 홍보 화법(2026-12-10, 장이나 main 의 data-register="promo") ─────────────────────────────
  // IR·마케팅·출시 자료의 두 번째 화법. 클래식 기본값은 그대로 두고, 아래 값은 실측 사냥(wf_353a40eb-755, 60fps 프레임 캡처와 곡선 맞춤,
  // A:/ClaudeScratch/ref_hunt_20261209p/synthesis/VOCABULARY.txt)에서 옮겼다. 재지 못해 정한 값은 그렇다고 적었다.
  //   pop   (V03) 커지며 한 번 넘치고 앉는다. 곡선은 원본을 60fps 로 뜬 값(linear())이다. 원본에 맞춘 용수철 식은 정점을 덜 잡아
  //         (점 말풍선 spring(337.4, 22.55) 은 넘침 8.7%) 쓰지 않았다. 기준점은 가운데(원본 상자 중심이 프레임 내내 고정).
  //         기본: Jitter 점 말풍선 폭 0→123px 0.40초. 정수 화소 ±1px 계단(135, 135, 137, 135)은 3점 평균으로 골라 넘침 10.3%
  //               (생값 11.4%. 계단 그대로면 작은 팝이 깜빡임 규칙 R3 에 걸렸다, 12/10 반증 검토)
  //         soft: Jitter 버튼 배율 0→1 0.80초 넘침 4.0%(원본 css_linear 그대로)
  //         bold: mymind 재생 버튼. 원본은 배율 1.15 에서 1.0 으로 줄며 0.95 까지 한 번 내려갔다 앉는다(0.20초). 그래서 출발 배율 기본이
  //               1.15 다(scene.css --pop-from-d). 0 에서 키우려면 --pop-from:0 을 주는데 그러면 1.33배까지 넘친다
  //         홍보 화법이 아니어도 쓸 수 있고, 넘침이라 S15 가 센다(홍보 장은 장마다)
  //   swap  (V04) 같은 자리에서 .swap-a 가 .swap-b 로 바뀐다(칩·알약·버튼 라벨). 곡선은 Cal 히어로에서 새 상태(패널·달력 격자)가
  //         들어올 때 잰 불투명도 cubic-bezier(0.021, 0.036, 0.586, 0.991) 199ms 다. 옛 상태가 사라지는 방식은 원본에서 재지 못해
  //         같은 곡선을 거꾸로 쓴다(그 사이 두 글이 반투명으로 겹친다). 칩 글자의 교체 시각은 원본에서 프레임 관찰값이다.
  //         data-swap="cut" 은 구간이 열린 첫 프레임에 바로 바뀌는 하드컷(토스페이먼츠 결제창의 한 프레임 컷)
  //   type  (V02) 홍보 화법에서는 글자 간격이 2프레임(33ms)과 가끔 3프레임(50ms) 사이에서 흔들린다. 원본 근거는 Framer 프롬프트의
  //         프레임 판독 '글자당 약 33ms, 2~3프레임'이고(곡선 값 아님), 3프레임이 나오는 비율 0.25 와 그에 따른 평균 속도(37.5ms)는
  //         재지 못해 정한 값이다. 시드는 요소 id·글로 고정해 매번 같다. data-type-beat="even|human" 으로 고른다
  //   rows  (V01) craft.js 가 맡는다(홍보 화법에서 Stripe 표 채움)
  var POP = {
    // Jitter Text Messages 회색 점 말풍선 폭(A:/ClaudeScratch/ref_hunt_20261209p/judge-kinetic-promo/fit_tm_gray_pop_w.json series 0~24 프레임,
    // 양 끝을 뺀 점은 앞뒤 프레임과의 3점 평균)
    "": { len: 0.4, ease: "linear(0, 0.1707 4.167%, 0.336 8.333%, 0.4824 12.5%, 0.6098 16.667%, 0.7182 20.833%, 0.813 25%, 0.8916 29.167%, " +
      "0.9566 33.333%, 1.0081 37.5%, 1.0488 41.667%, 1.0759 45.833%, 1.0921 50%, 1.103 54.167%, 1.103 58.333%, 1.1003 62.5%, 1.0894 66.667%, " +
      "1.0786 70.833%, 1.065 75%, 1.0515 79.167%, 1.0407 83.333%, 1.0298 87.5%, 1.019 91.667%, 1.0081 95.833%, 1)" },
    // Jitter 홈 히어로 버튼 배율 0→1(cap-kinetic-promo/jitter-home-hero_r2/curves.json _buttonWrapper s 의 css_linear)
    soft: { len: 0.8, ease: "linear(0, 0.0903 2.083%, 0.1718 4.167%, 0.2665 6.25%, 0.3635 8.333%, 0.4626 10.42%, 0.563 12.5%, 0.6632 14.58%, " +
      "0.7595 16.67%, 0.8459 18.75%, 0.9156 20.83%, 0.9655 22.92%, 0.998 25%, 1.018 27.08%, 1.03 29.17%, 1.036 31.25%, 1.04 33.33%, 1.04 35.42%, " +
      "1.04 37.5%, 1.038 39.58%, 1.036 41.67%, 1.034 43.75%, 1.031 45.83%, 1.028 47.92%, 1.026 50%, 1.023 52.08%, 1.02 54.17%, 1.017 56.25%, " +
      "1.015 58.33%, 1.012 60.42%, 1.01 62.5%, 1.008 64.58%, 1.006 66.67%, 1.005 68.75%, 1.003 70.83%, 1.002 72.92%, 1.001 75%, 0.9998 77.08%, " +
      "0.999 79.17%, 0.9983 81.25%, 0.9979 83.33%, 0.9976 85.42%, 0.9974 87.5%, 0.9975 89.58%, 0.9976 91.67%, 0.998 93.75%, 0.9985 95.83%, " +
      "0.9991 97.92%, 1)" },
    // mymind 재생 버튼 배율 1.15→1.0(cap-app-promo/app-mymind/curves.json s 의 css_linear). 출발 배율 1.15 는 scene.css 가 준다
    bold: { len: 0.2, from: 1.15, ease: "linear(0, 0.05133 8.334%, 0.214 16.67%, 0.4787 25%, 0.7933 33.33%, 1.074 41.67%, 1.259 50%, 1.331 58.33%, " +
      "1.315 66.67%, 1.236 75%, 1.119 83.33%, 1.029 91.67%, 1)" }
  };
  var SWAP_EASE = "cubic-bezier(0.021, 0.036, 0.586, 0.991)";
  var SWAP_LEN = 0.2;
  var SWAP_CUT_LEN = 1 / 60;
  var TYPE_HUMAN_FRAME = 1 / 60;
  var TYPE_HUMAN_P3 = 0.25;
  FX_EASE.pop = easeOf(POP[""].ease);
  FX_LEN.pop = POP[""].len;
  FX_EASE.swap = easeOf(SWAP_EASE);
  FX_LEN.swap = SWAP_LEN;
  // 가장 가까운 data-register(장이 main 을 이긴다). 모르는 값은 클래식으로 본다(scene_check S20 이 알린다)
  function registerOf(node) {
    var r = node && node.closest ? node.closest("[data-register]") : null;
    return r ? (r.getAttribute("data-register") || "").trim().toLowerCase() : "";
  }
  // 시드 고정 의사난수(FNV-1a 해시 → mulberry32). 같은 글은 같은 박자로 찍힌다(되감기·내보내기 같은 그림)
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    var a = h >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // 사람 박자 시간표: 글자 g 가 보이는 시각(초) t[g] 와 전체 길이. 첫 글자도 자기 간격만큼 기다린다(구간이 열린 첫 프레임에 찍으면
  // 첫 간격만 한 프레임으로 짧아졌다, 12/10 이식 시험). 마지막 글자가 구간 끝에 찍힌다. data-cps 를 주면 평균 간격이 1/cps 가 되게 늘이거나 줄인다
  function humanSchedule(node, total, cps) {
    var rnd = seeded((node.id || "") + "|" + (node.getAttribute("aria-label") || node.textContent || ""));
    var gaps = [], sum = 0;
    for (var g = 0; g < total; g++) { var d = (rnd() < TYPE_HUMAN_P3 ? 3 : 2) * TYPE_HUMAN_FRAME; gaps.push(d); sum += d; }
    var scale = cps > 0 ? (total / cps) / Math.max(1e-6, sum) : 1;
    var t = [], acc = 0;
    for (var q = 0; q < total; q++) { acc += gaps[q]; t.push(acc * scale); }
    return { t: t, len: sum * scale };
  }
  var FX_LEN_CAPTION = 0.40;
  var FX_LEN_PANEL = 0.60;
  var FX_LEN_CALLOUT = 0.40;
  // 12/3 P1(원리 E3·D01·T10): 줌스루 시간표(초). 앞 0.233 은 빈 박자(숫자 안 보임), 그 뒤 배율 4.2→1 을 0.70초 zoomNum 곡선,
  // 불투명도 0→1 0.35초(배율보다 먼저 끝), 흐림 0.6vw(1920 기준 11.5px)→0 0.53초. 원점은 숫자 가운데, 글자는 최종 크기로 그리고 배율만 쓴다
  var ZOOM = { lead: 0.233, scale: 0.70, from: 4.2, op: 0.35, blur: 0.53, blurPx: 11.5 };
  // 12/3 P1(원리 D02, stripe_cube97 59→97 실측): 기준값 정지 0.70초 뒤 expoRoll(cubic-bezier(.16,1,.3,1)) 명목 1.90초.
  // 변화량 82% 를 첫 0.5초에 쓰고 정수 반올림으로 보이는 착지는 약 1.07초다(그 뒤는 마지막 한 자리에서 머문다). 라벨은 숫자 시작 +0.20초(D04)
  var COUNT_BASE = { hold: 0.70, roll: 1.90 };
  var NUM_LABEL_DELAY = 0.20;
  // 12/3 P3(원리 E8·D07): 판 마스크 0.68초 maskPanel, 자식 마스크 간격 0.07초, 묶음 막대 grow(data-grow="bar") 1.6초 barGrow
  var MASK_PANEL_LEN = 0.68;
  var MASK_CHILD_S = 0.07;
  var GROW_BAR_LEN = 1.6;
  // 12/3 P4(원리 A05·C14): 바닥은 숫자보다 0.40초 먼저 내려가고, 퇴장(복귀)은 +0.07초에 0.52초. 스포트라이트(A03) 흐린 동료 .25, 0.25초
  var FLOOR_LEAD = 0.40;
  var FLOOR_OUT_AT = 0.07;
  var FLOOR_OUT_LEN = 0.52;
  var SPOT_LEN = 0.25;
  // 12/3 M4(원리 E13): 단어 공개(data-by="word")는 절대 시차 0.22초(Figma 평균 220ms), 단어 하나 0.25초. 줄 공개 시차 0.10초
  var STAGGER_WORD_S = 0.22;
  var PIECE_WORD_S = 0.25;
  var STAGGER_LINE_S = 0.10;
  // 12/3 M7(원리 T8·T9·A11): 퇴장 기본 0.30초 대칭 곡선, 조각은 묶음으로 같은 프레임에 나간다. 느린 주석 퇴장(linger)은 1.1초
  var OUT_LEN = 0.30;
  var OUT_LEN_LINGER = 1.1;
  // 12/3 P2(원리 A11·D11): data-out-fx="cut" 은 0ms 컷(Apple 지시선 퇴장). 0 으로 두면 구간이 비어 1ms 로 둔다
  var OUT_LEN_CUT = 0.001;

  // ── 작은 도구 ────────────────────────────────────────────────────────

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }

  // 발표자 창 문서는 슬라이드를 직접 보이지 않고 미리보기 창(iframe)이 그린다. 그 문서에서는 시계를 돌리지 않는다
  function isStill() {
    return MODE === "export" || MODE === "presenter" || params.get("still") === "1" || document.documentElement.classList.contains("mode-export");
  }

  function isReduced() {
    return !!(mqReduce && mqReduce.matches);
  }

  function isHidden() {
    return document.visibilityState === "hidden" || document.hidden === true;
  }

  function fire(name, detail) {
    try { document.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (err) { console.error("[scene]", name, err); }
  }

  // 비트 표: "4" 는 비트 4개(dur 0.8, hold 3), "0.8/3/0.4, 1.2/3" 는 비트마다 dur/hold/delay.
  // 12/3 M3: 기본 dur 1.2 → 0.8(원리 PAC-01·PAC-07, 실측 비트 첫~끝 2.38초의 원인 하나). hold 는 자동 재생 전용이라 그대로 3
  var BEAT_DUR = 0.8;
  function parseBeats(spec) {
    spec = (spec || "").trim();
    var out = [];
    if (!spec) return [{ dur: BEAT_DUR, hold: 3, delay: 0, setDelay: false }];
    if (/^\d+$/.test(spec)) {
      var n = Math.max(1, parseInt(spec, 10));
      for (var i = 0; i < n; i++) out.push({ dur: BEAT_DUR, hold: 3, delay: 0, setDelay: false });
      return out;
    }
    spec.split(",").forEach(function (part) {
      if (!part.trim()) return;
      var v = part.trim().split("/");
      out.push({
        dur: Math.max(0.01, num(v[0], BEAT_DUR)),
        hold: Math.max(0, num(v[1], 3)),
        delay: Math.max(0, num(v[2], 0)),
        setDelay: v.length > 2
      });
    });
    return out.length ? out : [{ dur: BEAT_DUR, hold: 3, delay: 0, setDelay: false }];
  }

  // 효과의 기본 길이(M3). 캡션 글은 0.40, 글 없는 fade(사진·빛·판)는 0.60, data-draw="callout" 선은 0.40. 표에 없으면 null
  function fxLen(node, main) {
    if (main === "draw") return /\bcallout\b/.test(node.getAttribute("data-draw") || "") ? FX_LEN_CALLOUT : FX_LEN.draw;
    // P3: 판 마스크는 0.68초, 묶음 막대 성장(data-grow="bar")은 1.6초(D07)
    if ((main === "mask-up" || main === "mask-right") && node.getAttribute("data-mask") === "panel") return MASK_PANEL_LEN;
    if ((main === "grow-x" || main === "grow-y") && node.getAttribute("data-grow") === "bar") return GROW_BAR_LEN;
    if (main === "rise" || main === "fade") {
      if (node.matches && node.matches(".say-cap, .cap, figcaption, .caption")) return FX_LEN_CAPTION;
      if (main === "fade" && !(node.textContent || "").trim()) return FX_LEN_PANEL;
    }
    return Object.prototype.hasOwnProperty.call(FX_LEN, main) ? FX_LEN[main] : null;
  }

  // "0.2-0.9" → [0.2, 0.9], "0.4" → [0.4, null](끝 없음: 효과 기본 길이, 표에 없는 효과는 비트 끝까지)
  function parseWindow(v) {
    v = (v || "").trim();
    if (!v) return [0, null];
    var m = v.match(/^([\d.]+)\s*(?:-\s*([\d.]+)?)?$/);
    if (!m) return [0, null];
    return [num(m[1], 0), m[2] !== undefined ? num(m[2], null) : null];
  }

  // ── 단계 창(phase windows) ──────────────────────────────────────────
  // 한 비트 안을 "비우고, 옮기고, 들어온다" 세 창으로 나눈다. 비율에 그 비트의 dur 를 곱해 초 구간이 된다.
  // 기본 비율은 레퍼런스(Visualize 스토리보드, webgl-deck-engine 타임라인)의 겹침 [0,.45] [.2,.8] [.55,1] 이다.
  // 자리를 먼저 비운 뒤에 옮기고, 옮기는 도중에 새것이 들어와서 한 자리에 두 물체가 겹치지 않는다
  var PHASE_DEF = { exit: [0, 0.45], move: [0.2, 0.8], enter: [0.55, 1] };

  function phaseWindows(st) {
    if (st.phases) return st.phases;
    var out = { exit: PHASE_DEF.exit.slice(), move: PHASE_DEF.move.slice(), enter: PHASE_DEF.enter.slice() };
    var spec = st.el.getAttribute("data-phase-windows");
    if (spec === null && stage && stage.main) spec = stage.main.getAttribute("data-phase-windows");
    (spec || "").split(/[;,]/).forEach(function (part) {
      var m = part.trim().match(/^(exit|move|enter)\s*[:=]\s*([\d.]+)\s*-\s*([\d.]+)$/i);
      if (!m) return;
      var a = clamp01(num(m[2], 0));
      var z = clamp01(num(m[3], 1));
      if (z > a) out[m[1].toLowerCase()] = [a, z];
    });
    st.phases = out;
    return out;
  }

  // 비율 창을 그 비트의 초 구간으로
  function phaseSec(st, b, frac) {
    var dur = b >= 0 && b < st.n ? st.beats[b].dur : 1;
    return [frac[0] * dur, frac[1] * dur];
  }

  function fmtCount(v, dec) {
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  // count 는 글 속 첫 숫자만 바꾼다. "72%", "1,250.5<small>억</small>" 의 단위와 안쪽 요소는 남는다.
  // 그 숫자를 글 노드 하나(it.numNode)로 떼어 두고 매 프레임 그 노드 값만 고친다. 숫자가 없으면 글 전체를 숫자 하나로 바꾼다.
  // 돌려주는 값은 찾은 숫자 문자열(없으면 null)
  var COUNT_NUM = /[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/;
  function countSlot(it, node) {
    var found = null;
    (function walk(n) {
      for (var c = n.firstChild; c && !found; c = c.nextSibling) {
        if (c.nodeType === 3) {
          var m = COUNT_NUM.exec(c.nodeValue);
          if (m) found = { node: c, at: m.index, text: m[0] };
        } else if (c.nodeType === 1 && !/^(script|style)$/i.test(c.tagName)) walk(c);
      }
    })(node);
    if (!found) {
      while (node.firstChild) node.removeChild(node.firstChild);
      it.numNode = node.appendChild(document.createTextNode(""));
      return null;
    }
    var mid = found.at ? found.node.splitText(found.at) : found.node;
    if (mid.nodeValue.length > found.text.length) mid.splitText(found.text.length);
    it.numNode = mid;
    return found.text;
  }

  // ── 글자 쪼개기 ──────────────────────────────────────────────────────
  // 글 노드만 감싼다. <br>, <mark> 같은 안쪽 요소와 공백은 그대로라 textContent 가 바뀌지 않는다.
  // 조각(.fx-p)은 잘림 상자, 그 안의 .fx-i 가 움직인다. 글자 단위면 어절을 줄바꿈 없는 .fx-w 로 묶어 어절 안에서 줄이 갈리지 않게 한다

  var NO_SPLIT = /^(svg|math|img|video|canvas|iframe|input|textarea|select|button|script|style)$/i;

  function splitText(el, byGlyph) {
    var pieces = [];
    var gi = 0;
    function piece(text, cls) {
      var p = document.createElement("span");
      p.className = "fx-p" + (cls ? " " + cls : "");
      var i = document.createElement("span");
      i.className = "fx-i";
      i.textContent = text;
      p.appendChild(i);
      pieces.push({ els: [p], last: "", on: false });
      return p;
    }
    function walk(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      kids.forEach(function (c) {
        if (c.nodeType === 3) {
          var parts = c.nodeValue.split(/(\s+)/);
          if (parts.length === 1 && !parts[0]) return;
          var frag = document.createDocumentFragment();
          parts.forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
            if (byGlyph) {
              var w = document.createElement("span");
              w.className = "fx-w";
              Array.from(t).forEach(function (ch) {
                var g = piece(ch, "fx-g");
                g.style.setProperty("--gi", String(gi++));
                w.appendChild(g);
              });
              frag.appendChild(w);
            } else {
              frag.appendChild(piece(t, "fx-w"));
            }
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1 && !NO_SPLIT.test(c.tagName) && !c.classList.contains("no-split") && !c.hasAttribute("data-fx")) {
          walk(c);
        }
      });
    }
    walk(el);
    // 자간 모으기(track)는 가운데 글자를 기준으로 퍼졌다 모인다
    if (byGlyph) {
      var mid = (gi - 1) / 2;
      pieces.forEach(function (p) {
        var g = p.els[0];
        g.style.setProperty("--gi", String(parseInt(g.style.getPropertyValue("--gi"), 10) - mid));
      });
    }
    return pieces;
  }

  // 화면 읽기용 원문. <br> 은 빈칸으로 읽는다(textContent 는 줄바꿈 앞뒤 낱말을 붙여 버린다)
  function readable(node) {
    var out = "";
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1) {
          if (c.tagName === "BR") out += " ";
          else if (!/^(script|style)$/i.test(c.tagName) && c.getAttribute("aria-hidden") !== "true") walk(c);
        }
      }
    })(node);
    return out.replace(/\s+/g, " ").trim();
  }

  // 줄 단위: 어절로 쪼갠 뒤 그려진 높이로 줄을 묶는다(글꼴을 다 읽은 뒤 한 번 더 묶는다)
  function groupLines(it) {
    var words = it.words;
    if (!words || !words.length) return;
    var lines = [];
    var lastTop = null;
    words.forEach(function (w) {
      var el = w.els[0];
      var top = el.offsetTop;
      if (lastTop === null || Math.abs(top - lastTop) > 4) { lines.push({ els: [], last: "", on: false }); lastTop = top; }
      lines[lines.length - 1].els.push(el);
    });
    it.pieces = lines;
  }

  // ── 슬라이드 상태 ────────────────────────────────────────────────────

  var stage = null;
  var states = [];
  var registry = {};
  var curIndex = -1;
  var raf = 0;
  var lastNow = 0;
  var auto = false;
  var hud = null;
  var toastEl = null;
  var toastTimer = 0;
  var lastDir = 0;
  var pendingTr = null;

  function S(i) {
    if (states[i]) return states[i];
    var el = stage.slides[i];
    var beats = parseBeats(el.getAttribute("data-beats"));
    var st = {
      i: i,
      el: el,
      beats: beats,
      n: beats.length,
      p: beats.map(function () { return 0; }),
      wait: beats.map(function () { return 0; }),
      start: beats.map(function () { return -1e3; }),
      t: 0,
      beat: 0,
      step: 0,
      stepT: 0,
      mode: "idle",
      dir: 0,
      prepared: false,
      items: [],
      sels: [],
      spots: [],
      floors: [],
      scene: null,
      layers: [],
      s: null,
      phases: null,
      lay: null,
      layDirty: true,
      layKey: "",
      hasFit: false
    };
    states[i] = st;
    return st;
  }

  // ── 프리셋(12/3 P1·P4): 숫자 라벨과 바닥 낮추기의 시작 맞추기 ──
  // 숫자 장의 주인공(줌스루·초점 숫자·기준값 굴리기·세기·.say-num 효과). 같은 비트의 첫 주인공을 기준으로 라벨과 바닥을 맞춘다
  var HERO_FX = ["zoom-num", "num", "count-base", "count"];
  function isHeroItem(it) {
    return HERO_FX.some(function (f) { return it.has[f]; }) || (it.el.matches && it.el.matches(".say-num"));
  }

  // 1) 바닥(floor)이 있는 비트의 주인공 숫자는 시작을 정하지 않았으면 바닥 시작 + 0.40초에 들어온다(A05 '바닥이 주인공보다 300~500ms 먼저').
  // 2) 숫자 라벨(num-label)은 시작을 정하지 않았으면 같은 비트 주인공의 보이는 시작 + 0.20초(D04 중앙 200ms, 줌스루는 빈 박자 뒤부터 센다)
  function presetStarts(st) {
    st.floors.forEach(function (fl) {
      st.items.forEach(function (it) {
        if (it === fl || it.b !== fl.b || it.atSet || !isHeroItem(it)) return;
        it.a = fl.a + FLOOR_LEAD;
      });
    });
    st.items.forEach(function (lb) {
      if (!lb.has["num-label"] || lb.atSet) return;
      var hero = null;
      for (var i = 0; i < st.items.length; i++) {
        var it = st.items[i];
        if (it !== lb && it.b === lb.b && isHeroItem(it)) { hero = it; break; }
      }
      if (!hero) return;
      lb.a = hero.a + (hero.zoom ? ZOOM.lead : 0) + NUM_LABEL_DELAY;
    });
    // 3) 줌스루(0.933초)·기준값 굴리기(2.60초)는 비트 dur 안에서 끝나야 실측 시간표대로 간다. 짧으면 같은 비율로 빨라지니 알린다
    st.items.forEach(function (it) {
      if (!(it.zoom || it.countBase) || it.z !== null || !it.len || it.b >= st.n) return;
      var need = it.a + it.len;
      if (st.beats[it.b].dur + 1e-6 < need) {
        console.warn("[scene] " + it.fx[0] + " 는 " + need.toFixed(2) + "초가 필요한데 비트 " + it.b + " 의 dur 가 " +
          st.beats[it.b].dur + "초다. data-beats 에서 그 비트 dur 를 늘린다", it.el);
      }
    });
  }

  // ── 스포트라이트(12/3 P4, 원리 A03·D10) ──
  // <ol data-fx="spot" data-spot="2:#b,#a; 3:all"> 비트 2 에서 #b·#a 를 담은 항목 말고는 불투명도 --spot-dim(.25)로, 비트 3 에서 모두 다시 1.
  // 항목은 직계 자식(또는 [data-spot-item]), 고르는 말은 선택자나 1 부터 센 번호, all·none(= 모두 켬). 교대는 0.25초 spot 곡선, 이동·흐림 0.
  // 항목 자체에는 불투명도를 쓰는 data-fx 를 달지 않는다(둘이 같은 opacity 를 다툰다). 들어오는 효과는 항목 안쪽에 단다
  function parseSpot(node) {
    var marked = node.querySelectorAll(":scope [data-spot-item]");
    var items = Array.prototype.slice.call(marked.length ? marked : node.children).filter(function (c) {
      return !/^(script|style|template|aside)$/i.test(c.tagName) && !c.classList.contains("sel");
    });
    var keys = [];
    (node.getAttribute("data-spot") || "").split(";").forEach(function (part) {
      var m = part.trim().match(/^(\d+)\s*:\s*(.+)$/);
      if (!m) return;
      var v = m[2].trim();
      var all = /^(all|none)$/i.test(v);
      var toks = all ? [] : v.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      var on = items.map(function (c, idx) {
        if (all) return true;
        return toks.some(function (tk) {
          if (/^\d+$/.test(tk)) return parseInt(tk, 10) === idx + 1;
          try { return c.matches(tk) || !!c.querySelector(tk); } catch (err) { return false; }
        });
      });
      keys.push({ b: parseInt(m[1], 10), on: on });
    });
    keys.sort(function (x, y) { return x.b - y.b; });
    items.forEach(function (c) {
      var f = c.getAttribute("data-fx") || "";
      if (/\b(rise|fade|focus|blur|focus-slow|scale|drop|num|zoom-num|num-label|track|type)\b/.test(f)) {
        console.warn("[scene] spot 항목에 불투명도를 쓰는 data-fx(" + f + ")가 있다. 효과는 항목 안쪽 요소에 단다", c);
      }
    });
    return { el: node, items: items, keys: keys, last: items.map(function () { return ""; }) };
  }

  // 비트 진행도만 보고 접어 계산한다(되감기면 거꾸로 돈다). 키 비트의 시작부터 0.25초(비트가 더 짧으면 비트 길이)에 다음 상태로
  function renderSpot(sp, st) {
    var dimV = sp.dim;
    if (dimV === undefined) {
      var raw = parseFloat(getComputedStyle(sp.el).getPropertyValue("--spot-dim"));
      dimV = sp.dim = isFinite(raw) ? raw : 0.25;
    }
    var vals = sp.items.map(function () { return 1; });
    for (var j = 0; j < sp.keys.length; j++) {
      var key = sp.keys[j];
      if (key.b >= st.n) break;
      var dur = st.beats[key.b].dur;
      var f = ease.spot(clamp01(atOf(st, key.b) / Math.max(0.001, Math.min(SPOT_LEN, dur))));
      if (f <= 0) break;
      for (var i = 0; i < vals.length; i++) {
        var target = key.on[i] ? 1 : dimV;
        vals[i] = vals[i] + (target - vals[i]) * f;
      }
    }
    for (var q = 0; q < vals.length; q++) {
      var s = vals[q].toFixed(4);
      if (s !== sp.last[q]) { sp.items[q].style.setProperty("--spot", s); sp.last[q] = s; }
    }
  }

  // 바닥 낮추기(12/3 P4, 원리 A05·D03·C14) 자리: data-floor-at="#id" 면 그 요소 가운데(디자인 좌표), 없으면 바닥 요소 자신의 --floor-x/y(기본 화면 가운데)
  function measureFloors(st) {
    st.floors.forEach(function (fl) {
      var sel = fl.el.getAttribute("data-floor-at");
      if (!sel) return;
      var t = null;
      try { t = st.el.querySelector(sel); } catch (err) { t = null; }
      if (!t) { console.warn("[scene] floor 의 data-floor-at 대상이 이 장에 없다: " + sel, fl.el); return; }
      var sr = st.el.getBoundingClientRect();
      var scale = sr.width / W || (stage && stage.scale) || 1;
      var r = atEndState(st, t, function () { return t.getBoundingClientRect(); });
      if (!r.width && !r.height) return;
      fl.el.style.setProperty("--floor-x", (((r.left - sr.left) + r.width / 2) / scale).toFixed(1) + "px");
      fl.el.style.setProperty("--floor-y", (((r.top - sr.top) + r.height / 2) / scale).toFixed(1) + "px");
    });
  }

  function prepare(st) {
    if (st.prepared) return;
    st.prepared = true;
    var el = st.el;
    Array.prototype.forEach.call(el.querySelectorAll("[data-fx]"), function (node) {
      var fx = (node.getAttribute("data-fx") || "").trim().split(/\s+/).filter(Boolean);
      if (!fx.length) return;
      var has = {};
      fx.forEach(function (f) { has[f] = 1; });
      // P1: count-base 는 count 의 한 갈래다(글 속 첫 숫자만 바꾸는 처리를 같이 쓴다)
      if (has["count-base"]) has.count = 1;
      var win = parseWindow(node.getAttribute("data-at"));
      var outB = node.hasAttribute("data-out") ? parseInt(node.getAttribute("data-out"), 10) : -1;
      var owin = parseWindow(node.getAttribute("data-out-at"));
      var main = fx[0];
      var inBeat = Math.max(0, parseInt(node.getAttribute("data-b") || "0", 10) || 0);
      outB = isNaN(outB) ? -1 : outB;
      // 단계 창: enter·move 는 들어오는 구간, exit 는 나가는 구간을 정한다. 직접 적은 data-at, data-out-at 이 이긴다
      var phase = (node.getAttribute("data-phase") || "").toLowerCase().split(/\s+/).filter(function (f) { return PHASE_DEF[f]; });
      if (phase.length) {
        var pw = phaseWindows(st);
        var inPhase = phase.filter(function (f) { return f !== "exit"; }).pop();
        if (phase.indexOf("exit") >= 0) {
          // exit 만 달고 data-out 이 없으면 data-b 가 나가는 비트다. 그 전까지는 처음부터 보인다
          if (outB < 0) { outB = inBeat; if (!inPhase) inBeat = 0; }
          if (!node.hasAttribute("data-out-at")) owin = phaseSec(st, outB, pw.exit);
        }
        if (inPhase && !node.hasAttribute("data-at")) win = phaseSec(st, inBeat, pw[inPhase]);
      }
      var it = {
        el: node,
        fx: fx,
        has: has,
        phase: phase,
        b: inBeat,
        a: win[0],
        z: win[1],
        ob: outB,
        oa: owin[0],
        oz: owin[1],
        ease: easeOf(node.getAttribute("data-ease"), FX_EASE[main] || ease.out4),
        stagger: clamp01(num(node.getAttribute("data-stagger"), has.track ? 0 : 0.5)),
        // M3: 끝을 안 적은 구간의 기본 길이(없으면 null, 예전처럼 비트 끝까지)
        len: fxLen(node, main),
        sAbs: null,
        pLen: null,
        // M7: 퇴장 길이·곡선·조각 시차(기본 0.30초, 대칭 곡선, 묶음 동시)
        outLen: /\blinger\b/.test(node.getAttribute("data-out-fx") || "") ? OUT_LEN_LINGER : OUT_LEN,
        outEase: easeOf(node.getAttribute("data-out-ease"), /\blinger\b/.test(node.getAttribute("data-out-fx") || "") ? lingerOut : ease.ioSine),
        outStagger: node.hasAttribute("data-out-stagger") ? clamp01(num(node.getAttribute("data-out-stagger"), 0)) : 0,
        pieces: [],
        split: false,
        cue: node.getAttribute("data-sfx") || "",
        kin0: 0,
        on: null,
        full: null,
        typing: null,
        shown: -1,
        // 작성자가 시작을 정했는가(data-at 이나 단계 창). 정하지 않은 숫자 라벨·숫자만 프리셋이 시작을 옮긴다(P1·P4)
        atSet: node.hasAttribute("data-at") || phase.length > 0
      };
      var easeSet = node.hasAttribute("data-ease");
      // P2(원리 E9·D07): 데이터 선(data-draw="data")은 길이와 상관없이 고정 시간 등속(devday 580ms linear)
      if (main === "draw" && !easeSet && /\bdata\b/.test(node.getAttribute("data-draw") || "")) it.ease = ease.lin;
      // P3(원리 E8): 판 마스크는 maskPanel 곡선. 묶음 막대 성장(data-grow="bar")은 barGrow(D07 1600ms, 300ms 에 50%)
      if ((main === "mask-up" || main === "mask-right") && !easeSet && node.getAttribute("data-mask") === "panel") it.ease = ease.maskPanel;
      if ((main === "grow-x" || main === "grow-y") && !easeSet && node.getAttribute("data-grow") === "bar") it.ease = ease.barGrow;
      // P2(원리 A11·D11): data-out-fx="cut" 은 0ms 로 치운다
      if (/\bcut\b/.test(node.getAttribute("data-out-fx") || "")) it.outLen = OUT_LEN_CUT;
      // 12/10 홍보 화법 V03·V04: pop 은 고른 원본 시계열(linear())과 그 길이, swap="cut" 은 한 프레임
      if (main === "pop") {
        var pv = (node.getAttribute("data-pop") || "").trim().toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(POP, pv)) pv = "";
        if (!easeSet) it.ease = easeOf(POP[pv].ease);
        it.len = POP[pv].len;
      }
      if (main === "swap" && (node.getAttribute("data-swap") || "").trim().toLowerCase() === "cut") {
        it.len = SWAP_CUT_LEN;
        // 구간이 열린 뒤 첫 프레임에 바로 1(프레임 위상과 상관없이 하드컷. 선형이면 위상에 따라 한 프레임 섞였다, 12/10 반증 검토)
        if (!easeSet) it.ease = function (x) { return x > 0 ? 1 : 0; };
      }
      it.register = registerOf(node);
      node.__sceneIt = it;
      it.st = st;
      // P4(원리 A05): 바닥은 글 퇴장 +0.07초에 0.52초로 돌아온다(stripe). 끝을 적으면 그 값이 이긴다
      if (has.floor) {
        it.outLen = FLOOR_OUT_LEN;
        if (!node.hasAttribute("data-out-ease")) it.outEase = ease.floorIn;
        if (!node.hasAttribute("data-out-at") && outB >= 0) it.oa = FLOOR_OUT_AT;
        st.floors.push(it);
      }
      // M4(원리 E1·E5·E12·E13): rise·blur·focus 는 기본으로 쪼개지 않는다(덩어리째 제자리 페이드 + 1.4%H 상승). 단어 공개는 data-by="word"
      // 를 단 장 제목·결론 공식에만 쓴다. 예전 기본(단어별 1.15em 잘림 상승)은 한 출처의 문법이었다. drop 은 단어, track·type 은 글자 그대로
      var by = (node.getAttribute("data-by") || (GLYPH_FX[main] ? "glyph" : main === "drop" ? "word" : "none")).toLowerCase();
      var splittable = !has.count && by !== "none" && fx.some(function (f) { return SPLIT_FX[f]; }) && (node.textContent || "").trim();
      // 절대 시차(초): data-stagger-s 가 이긴다. 끝을 안 적은 구간의 단어·줄 공개는 기본 0.22초·0.10초(M4). 글자 쪼개기는 예전 비율 시차
      if (splittable && !has.type && !has.track) {
        var sAttr = node.getAttribute("data-stagger-s");
        if (sAttr !== null) it.sAbs = Math.max(0, num(sAttr, STAGGER_WORD_S));
        else if (!node.hasAttribute("data-stagger") && by === "word") it.sAbs = STAGGER_WORD_S;
        else if (!node.hasAttribute("data-stagger") && by === "line") it.sAbs = STAGGER_LINE_S;
        it.pLen = by === "word" ? PIECE_WORD_S : (it.len || FX_LEN.rise);
      }
      if (splittable) {
        var label = readable(node);
        it.pieces = splitText(node, by === "glyph" || has.type || has.track);
        if (by === "line" && !has.type && !has.track) {
          it.words = it.pieces;
          groupLines(it);
        }
        it.split = true;
        node.classList.add("fx-split");
        if (!node.hasAttribute("aria-label")) node.setAttribute("aria-label", label);
      } else if ((has["mask-up"] || has["mask-right"]) && by === "child" && node.children.length) {
        // P3(원리 E8·D07): 묶음의 자식(막대 하나하나)이 0.07초 간격으로 잘린 가장자리에서 드러난다(stripe 67~78ms)
        it.pieces = Array.prototype.map.call(node.children, function (c) { return { els: [c], last: "", on: false }; });
        if (it.z === null) {
          it.sAbs = Math.max(0, num(node.getAttribute("data-stagger-s"), MASK_CHILD_S));
          it.pLen = it.len || FX_LEN["mask-up"];
        }
      } else {
        it.pieces = [{ els: [node], last: "", on: false }];
      }
      if (has["zoom-num"]) it.zoom = true;
      if (has.count) {
        var to = node.getAttribute("data-to");
        var numSeen = countSlot(it, node);
        it.to = num(to, numSeen !== null ? num(numSeen.replace(/,/g, ""), 0) : 0);
        it.from = num(node.getAttribute("data-from"), 0);
        it.dec = node.hasAttribute("data-dec") ? parseInt(node.getAttribute("data-dec"), 10) || 0 :
          (((to !== null ? to : numSeen) || "").split(".")[1] || "").length;
        it.lastText = null;
        // 자기 비트 전에는 시작값을 실제 값처럼 보이지 않는다(fx-count-wait). 시작값을 일부러 보이려면 data-count-show
        var cshow = node.getAttribute("data-count-show");
        it.countShow = cshow !== null && !/^(false|0|off|no)$/i.test(cshow.trim());
        it.countWait = null;
        // P1(원리 D02 '기준값을 먼저 멈춰 보여 준다'): count-base 는 기준값(data-from)이 실제 값이라 비트 전에도 보인다.
        // 기준값이 없으면 0 에서 세는 싼 판이 되니 알린다
        if (has["count-base"]) {
          it.countBase = true;
          it.countShow = true;
          if (!node.hasAttribute("data-from")) console.warn("[scene] count-base 에 data-from(기준값)이 없다. 기준값을 적는다", node);
        }
        // 읽기용 이름은 끝 값이 든 문장 그대로(단위 포함). 작성자가 단 aria-label 은 그대로 둔다
        if (!node.hasAttribute("aria-label")) {
          it.numNode.nodeValue = fmtCount(it.to, it.dec);
          node.setAttribute("aria-label", readable(node));
        }
      }
      if (has.move) {
        it.path = (node.getAttribute("data-path") || "").trim().split(/\s+/).map(function (pt) {
          var xy = pt.split(",");
          return [num(xy[0], 0), num(xy[1], 0)];
        }).filter(function (p) { return p.length === 2; });
        if (!it.path.length) it.path = [[0, 0]];
        var segs = [0];
        for (var q = 1; q < it.path.length; q++) {
          segs.push(segs[q - 1] + Math.hypot(it.path[q][0] - it.path[q - 1][0], it.path[q][1] - it.path[q - 1][1]));
        }
        it.segs = segs;
      }
      if (has.draw) {
        var shapes = /^(path|line|polyline|polygon|circle|ellipse|rect)$/i.test(node.tagName) ? [node] :
          Array.prototype.slice.call(node.querySelectorAll("path, line, polyline, polygon, circle, ellipse, rect"));
        shapes.forEach(function (sh) { if (!sh.hasAttribute("pathLength")) sh.setAttribute("pathLength", "1"); });
      }
      if (has.type) {
        it.cps = num(node.getAttribute("data-cps"), 16);
        it.keepCaret = node.getAttribute("data-caret") === "keep";
        // 12/10 V02: 박자. 홍보 화법은 사람 박자가 기본, 클래식은 예전대로 일정 간격
        var tb = (node.getAttribute("data-type-beat") || (it.register === "promo" ? "human" : "even")).trim().toLowerCase();
        it.typeHuman = tb === "human";
        it.typeCps = node.hasAttribute("data-cps") ? it.cps : 0;
      }
      if (has.spot) st.spots.push(parseSpot(node));
      st.items.push(it);
    });
    presetStarts(st);
    Array.prototype.forEach.call(el.querySelectorAll(".sel"), function (node) {
      var spec = node.getAttribute("data-rects") || "";
      if (!spec && node.getAttribute("data-sel-target")) spec = "0:" + node.getAttribute("data-sel-target");
      var keys = [];
      spec.split(";").forEach(function (part) {
        var m = part.trim().match(/^(\d+)\s*:\s*(.+)$/);
        if (!m) return;
        var v = m[2].trim();
        var k = { b: parseInt(m[1], 10), none: v === "none", target: null, r: null };
        if (!k.none) {
          if (/^[#.\[]/.test(v)) k.target = v;
          else {
            var r = v.split(",").map(function (x) { return num(x, 0); });
            k.r = [r[0] || 0, r[1] || 0, r[2] || 0, r[3] || 0];
          }
        }
        keys.push(k);
      });
      keys.sort(function (a, b) { return a.b - b.b; });
      // 손잡이 8개는 편집기 모양에서만 단다(.sel data-sel="editor", 또는 main·슬라이드 data-sel-style="editor" 안에서 data-sel="mark" 가 아닌 것).
      // 기본은 손잡이 없는 강조 표시다(2026-11-29, 블라인드 심사가 편집 비유가 없는 덱의 손잡이를 편집기 흔적으로 읽었다)
      var look = node.getAttribute("data-sel");
      var editor = look === "editor" || (look !== "mark" && !!node.closest('[data-sel-style="editor"]'));
      if (editor && !node.querySelector(":scope > .sel-h")) {
        ["nw", "n", "ne", "e", "se", "s", "sw", "w"].forEach(function (h) {
          var d = document.createElement("span");
          d.className = "sel-h";
          d.setAttribute("data-h", h);
          node.appendChild(d);
        });
      }
      node.setAttribute("aria-hidden", "true");
      st.sels.push({ el: node, keys: keys, last: "" });
    });
    measureSels(st);
    measureFloors(st);
    st.hasFit = !!el.querySelector('[data-fit="free"]');
    st.layDirty = true;
  }

  // 대상과 그 조상 가운데 효과(data-fx)가 걸린 요소를 잠깐 끝 상태(--k 1, --q 0, is-full, move 는 경로 끝)로 두고 fn 을 부른 뒤 되돌린다.
  // 같은 비트에 자라거나 올라오는 대상을 시작 모습(scaleX(0), 아래로 밀린 자리)으로 재지 않게 한다. 효과 밖의 변형(가운데 맞춤 등)은 그대로 잰다
  // 12/3 P1: 줌스루 숫자는 배율·흐림을 따로 쓰니(--zs, --zb) 끝 상태(1, 0px)로 같이 둔다
  var END_VARS = ["--k", "--kr", "--q", "--mx", "--my", "--zs", "--zo", "--zb"];
  function atEndState(st, t, fn) {
    var saved = [];
    st.items.forEach(function (it) {
      if (it.split || !(it.el === t || it.el.contains(t))) return;
      var s = it.el.style;
      saved.push({ it: it, vals: END_VARS.map(function (v) { return s.getPropertyValue(v); }), full: it.el.classList.contains("is-full") });
      s.setProperty("--k", "1");
      s.setProperty("--kr", "1");
      s.setProperty("--q", "0");
      if (it.zoom) { s.setProperty("--zs", "1"); s.setProperty("--zo", "1"); s.setProperty("--zb", "0px"); }
      if (it.has.move) {
        var pos = pathAt(it, 1);
        s.setProperty("--mx", pos[0].toFixed(2) + "px");
        s.setProperty("--my", pos[1].toFixed(2) + "px");
      }
      it.el.classList.add("is-full");
    });
    try { return fn(); } finally {
      saved.forEach(function (sv) {
        var s = sv.it.el.style;
        END_VARS.forEach(function (v, i) { if (sv.vals[i]) s.setProperty(v, sv.vals[i]); else s.removeProperty(v); });
        sv.it.el.classList.toggle("is-full", sv.full);
      });
    }
  }

  // 대상 요소의 박스를 디자인 좌표로 잰다(+18px 여백). 비트가 바뀔 때와 글꼴을 다 읽었을 때만 잰다(매 프레임 재지 않는다)
  function measureSels(st) {
    if (!st.sels.length) return;
    var sr = st.el.getBoundingClientRect();
    var scale = sr.width / W || (stage && stage.scale) || 1;
    st.sels.forEach(function (sel) {
      sel.keys.forEach(function (k) {
        if (!k.target) return;
        var t = null;
        try { t = st.el.querySelector(k.target) || document.querySelector(k.target); } catch (err) { t = null; }
        if (!t) { if (!k.r) k.r = [0, 0, 0, 0]; return; }
        var r = st.el.contains(t) ? atEndState(st, t, function () { return t.getBoundingClientRect(); }) : t.getBoundingClientRect();
        if (!r.width && !r.height) return;
        k.r = [(r.left - sr.left) / scale - 18, (r.top - sr.top) / scale - 18, r.width / scale + 36, r.height / scale + 36];
      });
    });
  }

  // ── 글 피하기(avoid)와 빈 자리(free) ─────────────────────────────────
  // 그림이 글 위에 앉지 않게 한다. 레퍼런스(webgl-deck-engine)는 글 상자 옆의 빈 띠에 장면을 맞춰 "그림이 글자 위에 떨어지지 않게" 한다.
  // 여기서는 띠 대신 가장 큰 빈 사각형을 찾는다. 글은 비트마다 들고 나니 비트마다 따로 구하고, 비트 사이는 move 창으로 잇는다.
  // 잰 값: 글 끝과 그림 사이 여백 = 화면 폭의 0.025(1920 에서 48px), 너무 작아 글 밑으로 깔린 그림의 불투명 0.42.
  // 최소 배율 0.5 는 우리 값이다(레퍼런스는 빈 띠가 화면의 0.6 보다 좁으면 줄이지 않고 글 밑으로 민다. 줄인 그림은 장식이 된다는 이유)

  var AVOID_SEL = ".say, .say-cap, .say-num, h1, h2, h3, h4, h5, h6, [data-avoid]";
  var FIT_GAP = 48;
  var FIT_MIN = 0.5;
  var SAFE_INSET = [96, 120, 120, 120]; // 위, 오른쪽, 아래, 왼쪽. 오른쪽 아래 HUD 와 왼쪽 기준선(x=120) 안쪽
  var LABEL_FLOOR = 28; // 1920 화면에서 라벨 최소 글자 크기(덱 규칙). 작은 코드(small, code)는 22px
  var CODE_FLOOR = 22;

  // "96 120" 처럼 CSS 여백 문법(1~4개 값)
  function insets(spec, def) {
    var v = String(spec || "").trim().split(/[\s,]+/).map(function (x) { return parseFloat(x); }).filter(function (x) { return isFinite(x); });
    if (!v.length) return def.slice();
    if (v.length === 1) return [v[0], v[0], v[0], v[0]];
    if (v.length === 2) return [v[0], v[1], v[0], v[1]];
    if (v.length === 3) return [v[0], v[1], v[2], v[1]];
    return v.slice(0, 4);
  }

  function attrOf(st, node, name) {
    var v = node.getAttribute(name);
    return v !== null ? v : st.el.getAttribute(name);
  }

  function rectOf(x, y, w, h) {
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 };
  }

  function grow(r, g) {
    return { x: r.x - g, y: r.y - g, w: r.w + 2 * g, h: r.h + 2 * g };
  }

  // 노드를 감싼 효과 요소들(자기 포함). 그 비트에 그 글이 보이는지 이것으로 정한다
  function gatesOf(st, node) {
    return st.items.filter(function (it) { return it.el === node || it.el.contains(node); });
  }

  // 비트 b 에 보이는가: 감싼 효과가 모두 b 이전에 들어왔고 b 이전(같은 비트 포함)에 나가지 않았다
  function presentAt(gates, b) {
    for (var i = 0; i < gates.length; i++) {
      if (gates[i].b > b) return false;
      if (gates[i].ob >= 0 && gates[i].ob <= b) return false;
    }
    return true;
  }

  // 노드에서 슬라이드까지 올라가며 맞춤 대상(data-fit)이 있으면 그것을 돌려준다
  function fitHost(n, root) {
    for (var a = n; a && a !== root; a = a.parentElement) {
      var f = a.getAttribute("data-fit");
      if (f && f !== "off") return a;
    }
    return null;
  }

  function unionRects(list) {
    var l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      if (!q || (!q.width && !q.height)) continue;
      if (q.left < l) l = q.left;
      if (q.top < t) t = q.top;
      if (q.right > r) r = q.right;
      if (q.bottom > b) b = q.bottom;
    }
    return l === Infinity ? null : { left: l, top: t, width: r - l, height: b - t };
  }

  // 글 덩어리의 실제 글자 상자. 블록 폭(max-width 1560px)이 아니라 글이 그려진 줄들의 합이다.
  // 쪼갠 글은 움직이지 않는 잘림 상자(.fx-p)로 잰다(안쪽 .fx-i 는 들어오는 도중 아래로 밀려 있다). data-avoid 를 단 요소는 그 상자 전체
  function textBox(n) {
    if (n.hasAttribute("data-avoid")) return n.getBoundingClientRect();
    var list = null;
    if (n.classList.contains("fx-split")) {
      list = Array.prototype.map.call(n.querySelectorAll(".fx-p"), function (p) { return p.getBoundingClientRect(); });
    }
    if (!list || !list.length) {
      var rg = document.createRange();
      rg.selectNodeContents(n);
      list = Array.prototype.slice.call(rg.getClientRects());
    }
    return unionRects(list) || n.getBoundingClientRect();
  }

  // 맞춤 대상 안의 글이 덱 규칙(라벨 28px, 작은 코드 22px) 아래로 내려가지 않는 최소 배율.
  // SVG 글은 viewBox 배율을 곱한 실제 크기로 본다. data-fit-label="0" 이면 보지 않는다
  function labelFloor(f, scale) {
    var main = num(f.getAttribute("data-fit-label"), LABEL_FLOOR);
    if (main <= 0) return 0;
    var need = 0;
    var seen = 0;
    var walker = document.createTreeWalker(f, NodeFilter.SHOW_TEXT, null);
    for (var t = walker.nextNode(); t && seen < 400; t = walker.nextNode()) {
      if (!/\S/.test(t.nodeValue)) continue;
      var p = t.parentElement;
      if (!p || /^(script|style|title|desc)$/i.test(p.tagName) || p.closest(".notes")) continue;
      seen++;
      var size = parseFloat(getComputedStyle(p).fontSize) || 0;
      if (!size) continue;
      var svg = null;
      for (var a = p; a && a !== f.parentElement; a = a.parentElement) if (a.tagName && a.tagName.toLowerCase() === "svg") svg = a;
      if (svg && svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) {
        var box = svg.getBoundingClientRect();
        var vb = svg.viewBox.baseVal;
        if (box.width && box.height) size *= Math.min(box.width / scale / vb.width, box.height / scale / vb.height);
      }
      var floor = p.closest("small, code, .code, [data-code]") ? Math.min(CODE_FLOOR, main) : main;
      need = Math.max(need, floor / size);
    }
    return need;
  }

  // 가장 큰 빈 사각형. 장애물(여백을 더한 사각형)의 왼쪽·오른쪽 변과 안전 구역 변을 세로 경계 후보로 두고,
  // 후보 둘 사이 띠마다 그 띠에 걸친 장애물 사이의 가장 큰 세로 틈을 본다. 장애물이 열 개 남짓이라 매번 다 세도 1ms 안이다.
  // size 를 주면(맞춤 대상의 원래 폭·높이) 넓이 대신 "그 대상이 들어갈 배율"(상한 cap)이 큰 곳을 고르고, 같으면 넓은 곳을 고른다
  function largestFree(obst, safe, size, cap) {
    var x0 = safe.x, x1 = safe.x + safe.w, y0 = safe.y, y1 = safe.y + safe.h;
    var xs = [x0, x1];
    obst.forEach(function (o) {
      if (o.x > x0 && o.x < x1) xs.push(o.x);
      if (o.x + o.w > x0 && o.x + o.w < x1) xs.push(o.x + o.w);
    });
    xs.sort(function (a, b) { return a - b; });
    var best = null, bestScore = -1, bestArea = -1;
    function consider(xa, xb, ya, yb) {
      var w = xb - xa, h = yb - ya;
      if (w < 1 || h < 1) return;
      var area = w * h;
      var score = size ? Math.min(w / size.w, h / size.h, cap === undefined ? Infinity : cap) : area;
      if (score > bestScore + 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && area > bestArea)) {
        best = { x: xa, y: ya, w: w, h: h };
        bestScore = score;
        bestArea = area;
      }
    }
    for (var i = 0; i < xs.length; i++) {
      for (var j = i + 1; j < xs.length; j++) {
        var xa = xs[i], xb = xs[j];
        if (xb - xa < 1) continue;
        var iv = [];
        for (var k = 0; k < obst.length; k++) {
          var o = obst[k];
          if (o.x < xb - 1e-6 && o.x + o.w > xa + 1e-6) iv.push([o.y, o.y + o.h]);
        }
        iv.sort(function (a, b) { return a[0] - b[0]; });
        var cur = y0;
        for (var q = 0; q < iv.length; q++) {
          if (iv[q][0] > cur) consider(xa, xb, cur, Math.min(iv[q][0], y1));
          if (iv[q][1] > cur) cur = iv[q][1];
          if (cur >= y1) break;
        }
        if (cur < y1) consider(xa, xb, cur, y1);
      }
    }
    return best ? rectOf(best.x, best.y, best.w, best.h) : null;
  }

  // 맞춤 대상 하나를 빈 사각형에 놓는다. 배율 = min(상한, 폭 비, 높이 비). 최소보다 작아야 들어가면
  // 최소 배율로 두고(줄여서 장식이 되지 않게) 빈 사각형 가운데, 안전 구역 안에 놓아 글 밑에 깐다(under)
  function placeFit(ft, fr, safe) {
    var under = !fr;
    var area = fr || safe;
    var s = Math.min(ft.max, area.w / ft.nat.w, area.h / ft.nat.h);
    if (s < ft.min) { s = ft.min; under = true; }
    var w = ft.nat.w * s, h = ft.nat.h * s;
    var x = area.x + (area.w - w) / 2;
    var y = area.y + (area.h - h) / 2;
    if (under) {
      x = w <= safe.w ? Math.min(Math.max(x, safe.x), safe.x + safe.w - w) : safe.x + (safe.w - w) / 2;
      y = h <= safe.h ? Math.min(Math.max(y, safe.y), safe.y + safe.h - h) : safe.y + (safe.h - h) / 2;
    }
    // translate·scale 속성은 transform-origin 을 중심으로 돈다. 원래 상자 왼쪽 위가 (x, y) 에 오도록 옮길 거리를 거꾸로 푼다
    return {
      x: x, y: y, w: w, h: h, s: s, under: under,
      tx: x - ft.nat.x - ft.ox * (1 - s),
      ty: y - ft.nat.y - ft.oy * (1 - s)
    };
  }

  function safeOf(st, spec) {
    var ins = insets(spec !== undefined ? spec : st.el.getAttribute("data-fit-inset"), SAFE_INSET);
    return { x: ins[3], y: ins[0], w: Math.max(1, W - ins[1] - ins[3]), h: Math.max(1, H - ins[0] - ins[2]) };
  }

  // 글 덩어리와 맞춤 대상을 잰다. 효과는 끝 상태로 두고(올라오는 중인 글을 아래 자리로 재지 않게), 맞춤 변형은 떼고 원래 자리를 잰다
  function measureLayout(st) {
    if (!st.prepared) return st.lay;
    var el = st.el;
    var sr = el.getBoundingClientRect();
    var scale = sr.width / W;
    if (!(scale > 0)) return st.lay;
    st.layDirty = false;
    var toD = function (r) { return { x: (r.left - sr.left) / scale, y: (r.top - sr.top) / scale, w: r.width / scale, h: r.height / scale }; };
    var lay = { safe: safeOf(st), gap: num(el.getAttribute("data-fit-gap"), FIT_GAP), text: [], fits: [], obst: [], free: [], cache: {} };
    var picked = [];
    Array.prototype.forEach.call(el.querySelectorAll(AVOID_SEL), function (n) {
      if (n.getAttribute("data-avoid") === "off" || n.closest(".notes, .sel, .scene-layer") || fitHost(n, el)) return;
      for (var a = n.parentElement; a && a !== el; a = a.parentElement) if (picked.indexOf(a) >= 0) return;
      var r = atEndState(st, n, function () { return textBox(n); });
      if (!r || (!r.width && !r.height)) return;
      picked.push(n);
      var d = toD(r);
      lay.text.push({ r: rectOf(d.x, d.y, d.w, d.h), el: n, gates: gatesOf(st, n) });
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-fit="free"]'), function (f) {
      if (f.closest(".notes")) return;
      if (/(^|\s)move(\s|$)/.test(f.getAttribute("data-fx") || "")) {
        console.warn("[scene] data-fit 은 data-fx=move 요소에 걸지 않는다(둘 다 translate 를 쓴다)", f);
        return;
      }
      var wasOn = f.classList.contains("fit-on");
      var wasUnder = f.classList.contains("fit-under");
      f.classList.remove("fit-on");
      var m = atEndState(st, f, function () {
        var cs = getComputedStyle(f);
        return { r: f.getBoundingClientRect(), o: String(cs.transformOrigin || "0 0").split(/\s+/).map(parseFloat), need: labelFloor(f, scale) };
      });
      if (wasOn) f.classList.add("fit-on");
      if (!m.r.width || !m.r.height) return;
      var nat = toD(m.r);
      var max = Math.max(0.01, num(attrOf(st, f, "data-fit-max"), 1));
      var min = Math.min(max, Math.max(num(attrOf(st, f, "data-fit-min"), FIT_MIN), m.need));
      lay.fits.push({
        el: f, nat: nat, ox: isFinite(m.o[0]) ? m.o[0] : 0, oy: isFinite(m.o[1]) ? m.o[1] : 0,
        min: min, max: max, need: m.need, gates: gatesOf(st, f), at: [], rooms: [], last: "", under: wasUnder
      });
    });
    // 비트마다: 그 비트에 보이는 글을 장애물로 두고 맞춤 대상을 문서 순서로 놓는다. 놓은 대상도 다음 대상과 장면의 장애물이 된다
    for (var b = 0; b < st.n; b++) {
      var obst = [];
      lay.text.forEach(function (t) { if (presentAt(t.gates, b)) obst.push(t.r); });
      lay.fits.forEach(function (ft) {
        var fr = largestFree(obst.map(function (o) { return grow(o, lay.gap); }), lay.safe, ft.nat, ft.max);
        var pos = placeFit(ft, fr, lay.safe);
        ft.at[b] = pos;
        ft.rooms[b] = fr ? copyRect(fr) : null;
        if (presentAt(ft.gates, b)) obst.push(rectOf(pos.x, pos.y, pos.w, pos.h));
      });
      lay.obst[b] = obst;
      lay.free[b] = freeRect(lay, b, null);
    }
    lay.sig = JSON.stringify(lay.free) + JSON.stringify(lay.fits.map(function (ft) { return ft.at; }));
    st.lay = lay;
    lay.fits.forEach(function (ft) { ft.last = ""; });
    return lay;
  }

  // 비트 b 의 빈 사각형. opts: { gap, inset, aspect(폭/높이), beat }. 빈 곳이 없으면 안전 구역에 blocked 표시를 달아 준다
  function freeRect(lay, b, opts) {
    var gap = opts && opts.gap !== undefined ? num(opts.gap, lay.gap) : lay.gap;
    var safe = opts && opts.inset !== undefined ? safeOfSpec(opts.inset) : lay.safe;
    var size = opts && opts.aspect > 0 ? { w: opts.aspect, h: 1 } : null;
    var obst = (lay.obst[b] || []).map(function (o) { return grow(o, gap); });
    var r = largestFree(obst, safe, size);
    if (!r) { r = rectOf(safe.x, safe.y, safe.w, safe.h); r.blocked = true; }
    return r;
  }

  function safeOfSpec(spec) {
    var ins = insets(spec, SAFE_INSET);
    return { x: ins[3], y: ins[0], w: Math.max(1, W - ins[1] - ins[3]), h: Math.max(1, H - ins[0] - ins[2]) };
  }

  function ensureLayout(st) {
    if (!st.lay || st.layDirty) measureLayout(st);
    return st.lay;
  }

  function beatOf(st, opts) {
    var b = opts && opts.beat !== undefined ? parseInt(opts.beat, 10) : st.beat;
    return Math.max(0, Math.min(st.n - 1, isNaN(b) ? st.beat : b));
  }

  function copyRect(r) {
    var o = { x: r.x, y: r.y, w: r.w, h: r.h };
    if (r.blocked) o.blocked = true;
    return o;
  }

  function avoidList(st, opts) {
    var lay = ensureLayout(st);
    if (!lay) return [];
    var b = beatOf(st, opts);
    return lay.text.filter(function (t) { return presentAt(t.gates, b); }).map(function (t) {
      var o = copyRect(t.r);
      o.el = t.el;
      return o;
    });
  }

  function freeAt(st, b, opts) {
    var lay = ensureLayout(st);
    if (!lay) return rectOf(0, 0, W, H);
    if (!opts || (opts.gap === undefined && opts.inset === undefined && !(opts.aspect > 0))) return lay.free[b] || freeRect(lay, b, null);
    var key = b + "|" + opts.gap + "|" + opts.inset + "|" + opts.aspect;
    if (!lay.cache[key]) lay.cache[key] = freeRect(lay, b, opts);
    return lay.cache[key];
  }

  // 비트 사이를 move 창(기본 그 비트 dur 의 0.2~0.8, io3)으로 잇는다. 진행도만 보고 접으니 되감기면 거꾸로, 끝 상태면 마지막 값이다
  function foldBeats(st, get) {
    var first = get(0);
    if (!first) return null;
    var cur = {};
    var k;
    for (k in first) cur[k] = first[k];
    var mv = phaseWindows(st).move;
    // 지금 비트 뒤의 비트도 본다. 되감는 동안에는 그 진행도가 아직 0 이 아니다
    for (var b = 1; b < st.n; b++) {
      var nx = get(b);
      if (!nx) continue;
      var w = phaseSec(st, b, mv);
      var m = ease.io3(clamp01((atOf(st, b) - w[0]) / Math.max(0.001, w[1] - w[0])));
      if (m <= 0) continue;
      for (k in nx) {
        if (typeof nx[k] === "number" && typeof cur[k] === "number") cur[k] += (nx[k] - cur[k]) * m;
        else if (m >= 0.5) cur[k] = nx[k];
      }
    }
    return cur;
  }

  function renderFits(st) {
    if (!st.hasFit) return;
    var lay = ensureLayout(st);
    if (!lay) return;
    for (var i = 0; i < lay.fits.length; i++) {
      var ft = lay.fits[i];
      var v = foldBeats(st, function (b) { return ft.at[b]; });
      if (!v) continue;
      var key = v.tx.toFixed(1) + "," + v.ty.toFixed(1) + "," + v.s.toFixed(4) + "," + (v.under ? 1 : 0);
      if (key === ft.last) continue;
      ft.last = key;
      var s = ft.el.style;
      s.setProperty("--fit-x", v.tx.toFixed(1) + "px");
      s.setProperty("--fit-y", v.ty.toFixed(1) + "px");
      s.setProperty("--fit-s", v.s.toFixed(4));
      ft.el.classList.add("fit-on");
      ft.el.classList.toggle("fit-under", !!v.under);
    }
  }

  // ── 시계 ────────────────────────────────────────────────────────────

  function enter(st, step, dir) {
    prepare(st);
    var beat = Math.min(step, st.n - 1);
    for (var b = 0; b < st.n; b++) {
      st.p[b] = b < beat ? 1 : b === beat ? (dir < 0 ? 1 : 0) : 0;
      st.wait[b] = 0;
      st.start[b] = -1e3;
    }
    st.t = 0;
    st.beat = beat;
    st.step = step;
    st.stepT = 0;
    st.start[beat] = 0;
    if (st.p[beat] === 0) st.wait[beat] = st.beats[beat].delay;
    st.mode = "live";
    st.dir = dir;
    // 효과음 알림의 시작점 기억은 이어지는 첫 그리기(live 아님)가 지금 값으로 맞춘다. 그래서 이미 지난 비트는 다시 울리지 않는다
    st.items.forEach(function (it) { it.kin0 = 0; });
  }

  function setStep(st, step, dir) {
    var nb = Math.min(step, st.n - 1);
    if (nb > st.beat) {
      for (var b = st.beat + 1; b <= nb; b++) {
        st.start[b] = st.t;
        if (st.p[b] === 0) st.wait[b] = b === nb ? st.beats[b].delay : 0;
      }
    }
    st.beat = nb;
    st.step = step;
    st.stepT = st.t;
    st.dir = dir;
  }

  // 한 프레임 진행. 바뀐 것이 있으면 true
  function advance(st, dt) {
    var changed = false;
    st.t += dt;
    for (var b = 0; b < st.n; b++) {
      var dur = st.beats[b].dur;
      if (b <= st.beat) {
        if (st.p[b] >= 1) continue;
        var d = dt;
        if (b === st.beat && st.mode === "live" && st.wait[b] > 0) {
          st.wait[b] -= dt;
          changed = true;
          if (st.wait[b] > 0) continue;
          d = -st.wait[b];
          st.wait[b] = 0;
        }
        var speed = b < st.beat || st.mode === "finish" ? 3 : 1;
        st.p[b] = Math.min(1, st.p[b] + d * speed / dur);
        changed = true;
      } else if (st.p[b] > 0 || st.wait[b] > 0) {
        st.wait[b] = 0;
        st.p[b] = Math.max(0, st.p[b] - dt * 2.4 / dur);
        changed = true;
      }
    }
    return changed;
  }

  function endState(st) {
    for (var b = 0; b < st.n; b++) {
      st.p[b] = b <= st.beat ? 1 : 0;
      st.wait[b] = 0;
      if (b <= st.beat && st.start[b] < -1) st.start[b] = -1e3;
    }
    var tt = 0;
    for (var c = 0; c <= st.beat; c++) tt += st.beats[c].delay + st.beats[c].dur;
    st.t = Math.max(st.t, tt);
  }

  function atOf(st, b) {
    if (b < 0 || b >= st.n) return 0;
    return st.p[b] * st.beats[b].dur;
  }

  // ── 그리기 ──────────────────────────────────────────────────────────

  function setVar(el, name, v) {
    el.style.setProperty(name, v);
  }

  // 구간은 그 비트 안에서 끝난다. 비트 시계(atOf)는 dur 에서 멈추니, dur 를 넘는 끝(data-at, 타자 기본 길이)은 dur 로 당긴다.
  // 그러지 않으면 끝 상태(내보내기·정지 화면 포함)에서도 반쯤 들어온 채로 남는다
  // 12/3 M3·M4: 끝(z)을 안 적은 구간은 시작 + len 에서 끝난다. 쪼갠 조각에 절대 시차(sAbs 초)가 있으면 조각마다 pLen 초 동안 차례로 들어온다.
  // 둘 다 비트 dur 안에 안 들어가면 같은 비율로 당긴다(끝 상태가 반쯤 들어온 채로 남지 않게)
  function windowK(it, st, b, a, z, i, n, stagger, len, sAbs, pLen) {
    var at = atOf(st, b);
    var dur = b < st.n ? st.beats[b].dur : 1;
    a = Math.min(a, Math.max(0, dur - 0.001));
    var open = z === null || z === undefined;
    if (open && n > 1 && sAbs > 0 && pLen > 0) {
      var tot = (n - 1) * sAbs + pLen;
      var room = Math.max(0.001, dur - a);
      var f = tot > room ? room / tot : 1;
      return clamp01((at - (a + i * sAbs * f)) / Math.max(0.001, pLen * f));
    }
    if (open && len > 0) z = a + len;
    var end = z === null || z === undefined ? dur : Math.min(z, dur);
    if (end <= a) end = a + 0.001;
    var L = Math.max(0.001, end - a);
    var s = n > 1 ? stagger : 0;
    var span = Math.max(0.001, L * (1 - s));
    var start = a + (n > 1 ? (i / (n - 1)) * s * L : 0);
    return clamp01((at - start) / span);
  }

  // 줌스루(P1, 원리 E3·D01·T10). kin 은 구간의 이징 전 진행(0~1, 기본 0.933초). 시간표 ZOOM 을 같은 비율로 나눠
  // --zs 배율(4.2→1, zoomNum 곡선), --zo 불투명도(0→1, 퇴장 곱함), --zb 흐림(11.5px→0, 감속)을 쓴다. 빈 박자 동안은 보이지 않는다
  var ZOOM_TOTAL = ZOOM.lead + ZOOM.scale;
  function zoomVars(el, kin, ko) {
    var t = kin * ZOOM_TOTAL - ZOOM.lead;
    var zs = t <= 0 ? ZOOM.from : ZOOM.from + (1 - ZOOM.from) * ease.zoomNum(clamp01(t / ZOOM.scale));
    var zo = t <= 0 ? 0 : clamp01(t / ZOOM.op);
    var zb = t <= 0 ? ZOOM.blurPx : ZOOM.blurPx * (1 - ease.out3(clamp01(t / ZOOM.blur)));
    setVar(el, "--zs", zs.toFixed(4));
    setVar(el, "--zo", (zo * ko).toFixed(4));
    setVar(el, "--zb", zb.toFixed(2) + "px");
  }

  function renderItem(it, st, live) {
    var n = it.pieces.length;
    var inB = it.b < st.n;
    var outB = it.ob >= 0 && it.ob < st.n;
    var anyOn = false;
    var allFull = true;
    var kin0 = 0;
    if (it.has.type) {
      var total = it.split ? it.pieces.length : 1;
      // 12/10 V02: 사람 박자면 글자마다 시각표(시드 고정)를 한 번 만들고, 끝을 안 적은 구간은 그 길이를 쓴다
      if (it.typeHuman && it.split && !it.sched) it.sched = humanSchedule(it.el, total, it.typeCps);
      var z = it.z !== null ? it.z : it.a + Math.max(0.05, it.sched ? it.sched.len : total / it.cps);
      var kinT = inB ? windowK(it, st, it.b, it.a, z, 0, 1, 0) : 0;
      var koutT = outB ? windowK(it, st, it.ob, it.oa, it.oz !== null ? it.oz : it.oa + Math.max(0.05, total / (it.cps * 2.5)), 0, 1, 0) : 0;
      var kr = kinT * (1 - koutT);
      kin0 = kinT;
      var shown = kr > 0 ? Math.min(total, Math.ceil(kr * total - 1e-9)) : 0;
      if (it.sched && kr > 0) {
        var at = kr * it.sched.len;
        shown = 0;
        while (shown < total && it.sched.t[shown] < at + 1e-9) shown++;
      }
      if (shown !== it.shown) {
        for (var g = 0; g < it.pieces.length; g++) {
          var pe = it.pieces[g].els[0];
          pe.classList.toggle("on", g < shown);
          pe.classList.toggle("fx-cur", g === shown - 1);
        }
        it.shown = shown;
      }
      var typing = (kr > 0 && kr < 1) || (it.keepCaret && kr > 0);
      if (typing !== it.typing) { it.el.classList.toggle("is-typing", typing); it.typing = typing; }
      var tv = kr.toFixed(4);
      if (it.lastType !== tv) { setVar(it.el, "--k", tv); setVar(it.el, "--kr", tv); it.lastType = tv; }
      anyOn = kr > 0;
      allFull = kinT >= 1 && koutT === 0;
    } else {
      for (var i = 0; i < n; i++) {
        var kin = inB ? windowK(it, st, it.b, it.a, it.z, i, n, it.stagger, it.len, it.sAbs, it.pLen) : 0;
        // M7(원리 T8·T9·A11): 퇴장은 기본 0.30초(linger 1.1초), 대칭 곡선, 조각 시차 0(묶음 동시). 예전 0.7초 in3, 조각별 순차
        var kout = outB ? windowK(it, st, it.ob, it.oa, it.oz !== null ? it.oz : it.oa + Math.min(it.outLen, st.beats[it.ob].dur), i, n, it.outStagger) : 0;
        if (i === 0) kin0 = kin;
        // --kt 들어오기 진행(이징 뒤), --ki 들어오기 진행(이징 전), --ko 퇴장 남은 불투명도. 퇴장은 옅어지기만 하고 옮기거나 흐리지 않는다
        // (scene.css 의 변형·흐림은 --kt·--ki 를, 불투명도는 --ko 를 곱한다). --k, --kr, --q 는 예전 뜻 그대로 둔다
        var kt = it.ease(kin);
        var ko = 1 - it.outEase(kout);
        var k = kt * ko;
        var r = kin * (1 - kout);
        var val = k.toFixed(4) + "|" + r.toFixed(4) + "|" + kout.toFixed(4) + "|" + kt.toFixed(4) + "|" + kin.toFixed(4) + "|" + ko.toFixed(4);
        var pc = it.pieces[i];
        if (val !== pc.last) {
          pc.last = val;
          var parts = val.split("|");
          for (var e = 0; e < pc.els.length; e++) {
            var pel = pc.els[e];
            setVar(pel, "--k", parts[0]);
            setVar(pel, "--kr", parts[1]);
            setVar(pel, "--q", parts[2]);
            setVar(pel, "--kt", parts[3]);
            setVar(pel, "--ki", parts[4]);
            setVar(pel, "--ko", parts[5]);
          }
          if (it.zoom) zoomVars(it.el, kin, ko);
        }
        if (r > 0) anyOn = true;
        if (kin < 1 - 1e-6 || kout > 1e-6) allFull = false; // 부동소수 잔차(0.99999999)로 끝 상태를 놓치지 않게
        if (it.has.count && i === 0) {
          // P1(원리 D02): count-base 는 기준값을 정지 구간(0.70/2.60) 동안 세운 뒤 expoRoll 로 굴린다
          var cf = it.countBase ? ease.expoRoll(clamp01((kin - COUNT_BASE.hold / (COUNT_BASE.hold + COUNT_BASE.roll)) /
            (COUNT_BASE.roll / (COUNT_BASE.hold + COUNT_BASE.roll)))) : it.ease(kin);
          var txt = fmtCount(it.from + (it.to - it.from) * cf, it.dec);
          if (txt !== it.lastText) { it.numNode.nodeValue = txt; it.lastText = txt; }
        }
        // P4: 바닥이 내려간 정도를 장에 알린다(photo.css 의 빛 번짐이 같은 순간 세기 ×0.5 로 따라 내려간다, A05)
        if (it.has.floor && i === 0) {
          var fk = k.toFixed(4);
          if (fk !== it.lastFloor) { setVar(st.el, "--floor-k", fk); it.lastFloor = fk; }
        }
        if (it.has.move && i === 0) {
          var pos = pathAt(it, k);
          var mv = pos[0].toFixed(2) + "px " + pos[1].toFixed(2) + "px";
          if (mv !== it.lastMove) { setVar(it.el, "--mx", pos[0].toFixed(2) + "px"); setVar(it.el, "--my", pos[1].toFixed(2) + "px"); it.lastMove = mv; }
        }
      }
    }
    if (anyOn !== it.on) { it.el.classList.toggle("is-on", anyOn); it.on = anyOn; }
    if (allFull !== it.full) { it.el.classList.toggle("is-full", allFull); it.full = allFull; }
    // count: 자기 비트가 시작되기 전(지금 비트가 그 앞이고 되감기 중인 진행도도 0)에는 숨긴다. 비트 0 count 는 늘 보인다.
    // 2026-12-01 F1: 견본 11_tower_s0 의 180px '0km', blind-t1-k2 02_heat_s0 의 '0도' 처럼 시작값이 실제 값으로 읽혔다
    if (it.has.count && !it.countShow) {
      var cwait = !(it.b <= st.beat || (inB && st.p[it.b] > 0));
      if (cwait !== it.countWait) { it.el.classList.toggle("fx-count-wait", cwait); it.countWait = cwait; }
    }
    // 효과음 알림: 앞으로 진행하는 프레임에서 처음 0 을 넘을 때만(되감기와 정지 화면은 조용하다)
    if (live && it.cue && it.kin0 === 0 && kin0 > 0) fire("deck:cue", { name: it.cue, el: it.el });
    it.kin0 = kin0;
  }

  function pathAt(it, k) {
    var pts = it.path;
    if (pts.length === 1) return pts[0];
    var total = it.segs[it.segs.length - 1] || 1;
    var d = clamp01(k) * total;
    for (var i = 1; i < pts.length; i++) {
      if (d <= it.segs[i] || i === pts.length - 1) {
        var seg = it.segs[i] - it.segs[i - 1] || 1;
        var u = Math.max(0, Math.min(1, (d - it.segs[i - 1]) / seg));
        // outBack 처럼 넘치는 이징은 마지막 구간 밖으로 조금 나간다
        if (k > 1 && i === pts.length - 1) u = 1 + (k - 1) * total / seg;
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
      }
    }
    return pts[pts.length - 1];
  }

  var appear = back(2.2);

  // 선택 상자: 키마다 io3 0.35초로 다음 사각형에 간다. 비트 진행도만 보고 접어 계산하니 되감기면 거꾸로 돈다
  function renderSel(sel, st) {
    var x = 0, y = 0, w = 0, h = 0, alpha = 0, first = true;
    for (var j = 0; j < sel.keys.length; j++) {
      var key = sel.keys[j];
      if (key.b >= st.n) break;
      var dur = st.beats[key.b].dur;
      var at = atOf(st, key.b);
      if (first) {
        if (key.none || !key.r) continue;
        var a = clamp01(at / Math.min(0.45, dur));
        if (a <= 0) break;
        var sc = appear(a);
        var r = key.r;
        w = r[2] * sc; h = r[3] * sc;
        x = r[0] + (r[2] - w) / 2; y = r[1] + (r[3] - h) / 2;
        alpha = Math.min(1, a * 3);
        first = false;
        continue;
      }
      var m = ease.io3(clamp01(at / Math.min(0.35, dur)));
      if (m <= 0) continue;
      if (key.none) { alpha = alpha * (1 - m); continue; }
      if (!key.r) continue;
      x += (key.r[0] - x) * m; y += (key.r[1] - y) * m; w += (key.r[2] - w) * m; h += (key.r[3] - h) * m;
      alpha += (1 - alpha) * m;
    }
    var v = x.toFixed(1) + "," + y.toFixed(1) + "," + w.toFixed(1) + "," + h.toFixed(1) + "," + alpha.toFixed(3);
    if (v === sel.last) return;
    sel.last = v;
    var s = sel.el.style;
    s.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
    s.width = Math.max(0, w).toFixed(1) + "px";
    s.height = Math.max(0, h).toFixed(1) + "px";
    s.opacity = alpha.toFixed(3);
    sel.el.classList.toggle("is-on", alpha > 0);
  }

  // JS 장면이 받는 상태. 같은 객체를 매 프레임 고쳐 쓴다
  function sceneState(st, dt) {
    var s = st.s;
    if (!s) {
      s = st.s = {
        p: st.p,
        at: function (b) { return atOf(st, b); },
        k: function (b, from, to, fn) {
          var e = easeOf(fn, ease.io3);
          var lo = from === undefined ? 0 : from;
          var hi = to === undefined ? (b < st.n ? st.beats[b].dur : 1) : to;
          return e(clamp01((atOf(st, b) - lo) / Math.max(0.001, hi - lo)));
        },
        since: function (b) {
          if (b > st.beat || b < 0 || b >= st.n) return 0;
          return Math.max(0, st.t - st.start[b]);
        },
        // 빈 사각형을 비트 사이 move 창으로 이은 값(그리는 자리로 바로 쓴다). opts 는 ctx.free 와 같다(beat 는 무시)
        free: function (opts) {
          var o = opts ? { gap: opts.gap, inset: opts.inset, aspect: opts.aspect } : null;
          var v = foldBeats(st, function (b) { return freeAt(st, b, o); });
          return v ? copyRect(v) : rectOf(0, 0, W, H);
        },
        avoid: function (opts) { return avoidList(st, opts); }
      };
    }
    s.t = st.t;
    s.dt = dt;
    s.beat = st.beat;
    s.step = st.step;
    s.dir = st.dir;
    s.reduced = isReduced();
    s.still = isStill();
    s.current = st.i === curIndex;
    return s;
  }

  function render(st, dt, live) {
    if (!st.prepared) return;
    for (var i = 0; i < st.items.length; i++) renderItem(st.items[i], st, live);
    for (var j = 0; j < st.sels.length; j++) renderSel(st.sels[j], st);
    for (var q = 0; q < st.spots.length; q++) renderSpot(st.spots[q], st);
    renderFits(st);
    // 핵심 숫자가 보이면 머무는 동안의 고리·카메라를 세운다(G0+M1, 원리 A07)
    if (st.i === curIndex) ambHold(st);
    // 지금 비트의 빈 자리가 바뀌었으면(창 크기, 글꼴, 비트) 장면에 먼저 알린다. layout(ctx) 은 고를 수 있는 손잡이다
    if (st.scene && st.scene.inst && typeof st.scene.inst.layout === "function") {
      var lay = ensureLayout(st);
      var key = lay ? lay.sig + "|" + st.beat : "";
      if (key !== st.layKey) {
        st.layKey = key;
        try { st.scene.inst.layout(st.scene.ctx); } catch (err) { console.error("[scene] layout", st.el.getAttribute("data-scene"), err); }
      }
    }
    if (st.scene && st.scene.inst && typeof st.scene.inst.update === "function") {
      try { st.scene.inst.update(sceneState(st, dt)); } catch (err) { console.error("[scene] update", st.el.getAttribute("data-scene"), err); }
    }
  }

  // ── JS 장면 ─────────────────────────────────────────────────────────

  function dprCap() { return Math.min(2, window.devicePixelRatio || 1); }

  function sizeCanvas(cv) {
    var scale = (stage && stage.scale) || 1;
    var k = Math.max(0.25, scale * dprCap());
    var bw = Math.min(3840, Math.round(W * k));
    var bh = Math.round(bw * H / W);
    if (cv.width !== bw || cv.height !== bh) {
      cv.width = bw;
      cv.height = bh;
    }
    var g = cv.getContext("2d");
    if (g) g.setTransform(bw / W, 0, 0, bh / H, 0, 0);
    return g;
  }

  function addLayer(st, node, top, fit) {
    node.classList.add("scene-layer");
    if (top) node.classList.add("is-top");
    // 슬라이드 data-fit="free" 는 그 장의 층 전부, canvas({ fit: "free" }) 는 그 층만 빈 사각형에 맞춘다
    if (fit === "free" || (fit === undefined && st.el.getAttribute("data-fit") === "free")) {
      node.setAttribute("data-fit", "free");
      st.hasFit = true;
      st.layDirty = true;
    }
    node.setAttribute("aria-hidden", "true");
    st.el.classList.add("has-layer");
    if (top) st.el.appendChild(node);
    else st.el.insertBefore(node, st.el.firstChild);
    st.layers.push(node);
    return node;
  }

  function setupScene(st) {
    var name = st.el.getAttribute("data-scene");
    if (!name || st.scene) return;
    var def = registry[name];
    if (!def || typeof def.setup !== "function") return;
    prepare(st);
    var ctx = {
      el: st.el,
      W: W,
      H: H,
      beats: st.beats.map(function (b) { return { dur: b.dur, hold: b.hold, delay: b.delay }; }),
      ease: ease,
      canvas: function (opts) {
        opts = opts || {};
        var cv = document.createElement("canvas");
        cv.className = "scene-canvas";
        addLayer(st, cv, !!opts.top, opts.fit);
        var g = sizeCanvas(cv);
        return g;
      },
      svg: function (opts) {
        opts = opts || {};
        var sv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        sv.setAttribute("viewBox", "0 0 " + W + " " + H);
        sv.setAttribute("class", "scene-svg");
        addLayer(st, sv, !!opts.top, opts.fit);
        return sv;
      },
      // 지금 비트(opts.beat 로 다른 비트)에 보이는 글 덩어리 사각형 [{x, y, w, h, el}], 디자인 좌표
      avoid: function (opts) { return avoidList(st, opts); },
      // 그 비트의 가장 큰 빈 사각형 {x, y, w, h}. opts: gap(기본 48), inset("96 120 120 120"), aspect(폭/높이, 그 비율이 가장 크게 들어갈 곳)
      free: function (opts) { return copyRect(freeAt(st, beatOf(st, opts), opts)); },
      safe: function () { var lay = ensureLayout(st); return lay ? copyRect(lay.safe) : rectOf(0, 0, W, H); }
    };
    var inst = null;
    try { inst = def.setup(ctx) || {}; } catch (err) { console.error("[scene] setup", name, err); inst = {}; }
    st.scene = { name: name, inst: inst, ctx: ctx };
  }

  function disposeScene(st) {
    if (!st.scene) return;
    var inst = st.scene.inst;
    st.scene = null;
    if (inst && typeof inst.dispose === "function") {
      try { inst.dispose(); } catch (err) { console.error("[scene] dispose", err); }
    }
    st.layers.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    st.layers = [];
    st.el.classList.remove("has-layer");
  }

  // ── HUD(오른쪽 아래 쪽번호) ─────────────────────────────────────────

  function hudOn() {
    return stage && stage.main && stage.main.getAttribute("data-hud") === "on";
  }

  function hudText(st) {
    var spec = st.el.getAttribute("data-page");
    if (spec === "none") return null;
    if (spec) {
      var vals = spec.split("|");
      return vals[Math.min(st.beat, vals.length - 1)].trim();
    }
    return String(st.i + 1);
  }

  function renderHud(st, animate) {
    if (!hudOn()) return;
    if (!hud) {
      hud = document.createElement("div");
      hud.className = "scene-hud";
      hud.setAttribute("aria-hidden", "true");
      (stage.stageEl || document.body).appendChild(hud);
    }
    var text = hudText(st);
    hud.classList.toggle("is-hidden", text === null);
    var cs = getComputedStyle(st.el);
    var color = cs.getPropertyValue("--hud-color").trim() || cs.color;
    if (hud.style.color !== color) hud.style.color = color;
    if (text === null || text === hud.getAttribute("data-text")) return;
    hud.setAttribute("data-text", text);
    hud.classList.toggle("no-anim", !animate);
    while (hud.firstChild) hud.removeChild(hud.firstChild);
    Array.from(text).forEach(function (ch, i) {
      var g = document.createElement("span");
      g.className = "hud-g";
      var inner = document.createElement("span");
      inner.textContent = ch;
      inner.style.animationDelay = (i * 60) + "ms";
      g.appendChild(inner);
      hud.appendChild(g);
    });
  }

  // ── 알림 한 줄 ──────────────────────────────────────────────────────

  function toast(msg) {
    if (!msg) return;
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "scene-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      ((stage && stage.stageEl) || document.body).appendChild(toastEl);
    }
    toastEl.textContent = String(msg);
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (toastEl) toastEl.classList.remove("on"); }, 1300);
  }

  // ── 자동 재생 ───────────────────────────────────────────────────────

  function lastSpot() {
    return stage && stage.currentSlide === stage.slides.length - 1 && stage.step >= stage.stepsOf(stage.currentSlide);
  }

  function setAuto(on, quiet, said) {
    on = !!on;
    if (on && lastSpot()) { if (!quiet) toast("마지막 장이라 자동 재생을 켜지 않는다"); on = false; }
    if (on === auto) return auto;
    auto = on;
    document.documentElement.classList.toggle("scene-autoplay", auto);
    if (!quiet) toast(said || (auto ? "자동 재생" : "직접 넘김"));
    if (auto) {
      var st = states[curIndex];
      if (st) st.stepT = st.t;
      kick();
    }
    return auto;
  }

  // 지금 단계가 다 끝났는지: 비트 시작 뒤 delay + dur + hold. 조각만 있는 단계는 0.6초 + 3초
  function autoDue(st) {
    var beat = st.step < st.n ? st.beats[st.step] : { dur: 0.6, hold: 3, delay: 0 };
    return st.t - st.stepT >= beat.delay + beat.dur + beat.hold;
  }

  // ── 매 프레임 ───────────────────────────────────────────────────────

  function liveSet() {
    var out = [];
    for (var i = Math.max(0, curIndex - 1); i <= Math.min(states.length - 1, curIndex + 1); i++) {
      if (states[i] && states[i].prepared) out.push(states[i]);
    }
    return out;
  }

  function frame(now) {
    raf = 0;
    if (isHidden()) { lastNow = 0; return; }
    var dt = lastNow ? Math.min(0.15, Math.max(0, (now - lastNow) / 1000)) : 0;
    lastNow = now;
    if (isStill()) { lastNow = 0; return; }
    // 움직임 줄이기에서도 시계는 간다(자동 재생 시간). 그림은 넘길 때 끝 상태로 한 번만 그렸으니 다시 그리지 않는다
    var reduced = isReduced();
    var busy = false;
    var list = liveSet();
    for (var i = 0; i < list.length; i++) {
      var st = list[i];
      var moving = st.mode === "live" || st.mode === "finish" ? advance(st, dt) : false;
      if (reduced) moving = false;
      if (moving || (st.scene && !reduced)) render(st, dt, moving && st.i === curIndex);
      if (moving) busy = true;
      if (st.scene && st.i === curIndex && !reduced) busy = true;
    }
    var cur = states[curIndex];
    if (auto && cur) {
      busy = true;
      if (autoDue(cur)) {
        if (lastSpot()) setAuto(false, false, "자동 재생 끝");
        else stage.next();
      }
    }
    // stage.next() 가 위에서 slidechange → kick() 으로 이미 다음 프레임을 걸었으면 또 걸지 않는다(걸면 루프가 넘길 때마다 하나씩 는다)
    if (busy) { if (!raf) raf = requestAnimationFrame(frame); }
    else if (!raf) lastNow = 0;
  }

  function kick() {
    if (raf || isHidden()) return;
    raf = requestAnimationFrame(frame);
  }

  // ── 넘김 ────────────────────────────────────────────────────────────

  function onSlideChange(d) {
    if (!stage || !d || typeof d.index !== "number") return;
    var idx = d.index;
    var step = d.step || 0;
    var dir = typeof d.dir === "number" ? d.dir : (curIndex < 0 ? 0 : idx > curIndex ? 1 : idx < curIndex ? -1 : step > (states[idx] ? states[idx].step : 0) ? 1 : -1);
    lastDir = dir;
    var still = isStill() || isReduced();
    var st = S(idx);
    var beatBefore = st.mode === "live" && idx === curIndex ? st.beat : -1;
    var enteredNew = idx !== curIndex;
    if (enteredNew) {
      var old = curIndex >= 0 ? states[curIndex] : null;
      // 앞으로 떠난 장은 남은 비트를 3배로 마저 끝내고, 뒤로 떠난 장은 그 모습 그대로 둔다(전환 복제본과 어긋나지 않게).
      // 떠나는 장은 이 이벤트 안에서 고치지 않는다(전환 모듈이 같은 이벤트에서 그 장을 복제한다)
      if (old && old !== st) old.mode = dir > 0 && Math.abs(idx - curIndex) === 1 ? "finish" : "frozen";
      curIndex = idx;
      enter(st, step, dir);
    } else {
      setStep(st, step, dir);
    }
    if (still) endState(st);
    // 비트가 바뀌면 글 피하기를 다시 잰다(잴 일이 있는 장만 그릴 때 잰다)
    if (st.beat !== beatBefore) st.layDirty = true;
    // 같은 넘김에서 먼저 온 전환 알림의 기다림을 새 장 비트 0 에 건다. 맡아 둔 알림은 넘길 때마다 비운다(다음 넘김으로 새지 않게)
    var tr = pendingTr;
    pendingTr = null;
    if (tr && enteredNew && dir > 0) applyTransitionWait(st, tr);
    else if (!tr && enteredNew && dir > 0 && !still) applyDefaultWait(st);
    // 이웃 장을 준비한다. 다음 장은 시작 모습, 앞 장은 다 연 모습으로 미리 그려 둔다(들어올 때 빈 화면이 안 비친다)
    for (var j = 0; j < stage.slides.length; j++) {
      var near = Math.abs(j - idx) <= 1;
      var sj = states[j];
      if (near) {
        var nst = S(j);
        prepare(nst);
        setupScene(nst);
        if (j !== idx && nst.mode === "idle") {
          if (j > idx) enter(nst, 0, 1);
          else enter(nst, stage.stepsOf(j), -1);
          nst.mode = "frozen";
          render(nst, 0, false);
        }
      } else if (sj) {
        if (sj.scene) disposeScene(sj);
        if (sj.mode !== "idle") sj.mode = "idle";
      }
    }
    if (st.sels.length) measureSels(st);
    if (st.floors.length) measureFloors(st);
    render(st, 0, false);
    renderHud(st, !still);
    if (!still && st.beat !== beatBefore) fire("deck:beat", { slide: idx, beat: st.beat, dir: dir });
    if (auto && lastSpot()) setAuto(false, false, "자동 재생 끝");
    if (!isStill()) kick();
  }

  // 비트 0 의 쉼을 정하지 않은 장은 전환이 반쯤 지나서 시작한다(전환 밑에서 글이 먼저 다 올라와 버리지 않게)
  // 알림에 wait(초)가 있으면(공유 요소 모핑, engine/morph.js) 비트 0 은 그만큼 기다린 뒤 제 쉼(delay)을 더해 시작한다
  function applyTransitionWait(st, d) {
    if (!st || st.mode !== "live" || st.beat !== 0 || st.p[0] !== 0) return;
    if (typeof d.wait === "number" && d.wait >= 0) {
      st.wait[0] = Math.max(st.wait[0], d.wait + st.beats[0].delay);
      return;
    }
    if (st.beats[0].setDelay) return;
    st.wait[0] = Math.max(st.wait[0], d.dur * 0.5);
  }

  // 12/3 M2(원리 T2·T8·PAC-07): 이름 있는 전환 없이 넘어온 장(엔진 기본 넘김)은 앞 장이 다 나가고 빈 판이 지난 뒤에야 보인다
  // (stage.css: 나감 --t-exit, 빈 판 --t-blank 뒤에 들어옴). 비트 0 은 그 시각까지 기다린 뒤 제 쉼(delay)을 더해 시작한다.
  // 그러지 않으면 첫 등장이 안 보이는 동안 끝나 버린다. 이름 있는 전환(morph 포함)은 deck:transition 이 와서 이 길을 타지 않는다
  function cssSec(el, name) {
    var v = "";
    try { v = getComputedStyle(el).getPropertyValue(name).trim(); } catch (err) { v = ""; }
    var m = v.match(/^(-?[\d.]+)\s*(ms|s)?$/);
    if (!m) return 0;
    var n = parseFloat(m[1]);
    return isFinite(n) ? Math.max(0, m[2] === "s" ? n : n / 1000) : 0;
  }

  function applyDefaultWait(st) {
    if (!st || st.mode !== "live" || st.beat !== 0 || st.p[0] !== 0) return;
    var el = st.el;
    if (el.classList.contains("tr-instant") || el.classList.contains("morph-instant")) return;
    var gap = cssSec(el, "--t-exit") + cssSec(el, "--t-blank");
    if (gap > 0) st.wait[0] = Math.max(st.wait[0], gap + st.beats[0].delay);
  }

  // transitions.js 는 slidechange 를 window 캡처 단계에서 받아 그 자리에서 deck:transition 을 보낸다.
  // 그때 이 실행기는 아직 새 장을 모른다(stage 는 이미 새 자리). 그러면 기다림을 맡아 두었다가 onSlideChange 가 새 장에 들어간 직후 쓴다.
  // 이미 새 장에 들어간 뒤에 온 알림(늦게 보내는 전환 모듈, 손으로 보낸 이벤트)은 바로 쓴다
  function onTransition(e) {
    var d = e && e.detail;
    if (!d || !(d.dir > 0) || !(d.dur > 0)) return;
    if (stage && (stage.currentSlide !== curIndex || (states[curIndex] && stage.step !== states[curIndex].step))) {
      pendingTr = { dur: d.dur, dir: d.dir, wait: d.wait };
      return;
    }
    applyTransitionWait(states[curIndex], d);
  }

  function onKey(e) {
    if (!stage || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    var isA = e.key === "a" || e.key === "A", isM = e.key === "m" || e.key === "M";
    if (!isA && !isM) return;
    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
    if (stage._keyAsk || (stage.overviewEl && stage.overviewEl.classList.contains("open"))) return;
    if (isM) { setAmbientPaused(!ambientPaused); return; }
    setAuto(!auto);
  }

  // M 키: 머무는 동안의 움직임(카메라 밀림, 사진 효과층의 빛 번짐·빛줄기·안개·입자)을 제자리에서 멈추고 다시 흘린다(12/2).
  // 발표자가 질의응답처럼 오래 머물 때 화면이 계속 움직이면 산만하다는 검토(design-reviewer 12/2)에서 왔다.
  // 클래스만 바꾸고(scene.css 가 animation-play-state 로 멈춘다) 자리는 그대로라 화면이 튀지 않는다
  var ambientPaused = false;
  function setAmbientPaused(on) {
    ambientPaused = !!on;
    document.documentElement.classList.toggle("scene-ambient-paused", ambientPaused);
    toast(ambientPaused ? "배경 움직임 멈춤 (M 으로 다시)" : "배경 움직임 다시");
  }

  function rerenderAll() {
    states.forEach(function (st) {
      if (!st || !st.prepared) return;
      st.layers.forEach(function (n) { if (n.tagName && n.tagName.toLowerCase() === "canvas") sizeCanvas(n); });
      if (Math.abs(st.i - curIndex) <= 1) render(st, 0, false);
    });
  }

  function regroup() {
    states.forEach(function (st) {
      if (!st || !st.prepared) return;
      st.items.forEach(function (it) {
        if (it.words) { groupLines(it); it.pieces.forEach(function (p) { p.last = ""; }); }
      });
      measureSels(st);
      measureFloors(st);
      st.layDirty = true;
    });
    rerenderAll();
    camRefresh();
  }

  // 창 크기가 바뀌면 캔버스 뒷면과 글 피하기를 다시 잰다
  function onResize() {
    states.forEach(function (st) { if (st) st.layDirty = true; });
    rerenderAll();
  }

  // ── 붙이기 ──────────────────────────────────────────────────────────

  var attached = false;
  function attach() {
    if (attached) return;
    if (!window.stage || !window.stage.slides) return false;
    attached = true;
    stage = window.stage;
    document.addEventListener("slidechange", function (e) { onSlideChange(e.detail); });
    document.addEventListener("deck:transition", onTransition);
    if (MODE !== "presenter" && MODE !== "export" && MODE !== "audience" && !(MODE === "embed" && params.get("nav") !== "1")) {
      document.addEventListener("keydown", onKey);
    }
    document.addEventListener("visibilitychange", function () {
      if (isHidden()) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        lastNow = 0;
      } else {
        lastNow = 0;
        kick();
      }
    });
    window.addEventListener("resize", function () { requestAnimationFrame(onResize); });
    if (mqReduce && mqReduce.addEventListener) {
      mqReduce.addEventListener("change", function () {
        var st = states[curIndex];
        if (st && isReduced()) { endState(st); render(st, 0, false); }
        kick();
      });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(regroup);
    // 카메라와 그림 바탕(F2): 지금 장을 판정하고 움직임을 건다(장면 상태보다 먼저, 같은 장의 첫 그리기 전에)
    camAttach();
    // 붙기 전에 이미 나간 처음 알림(init)을 다시 읽는다
    var s = stage.state();
    onSlideChange({ index: s.index, step: s.step, dir: 0 });
    return true;
  }

  function tryAttach(tries) {
    if (attach() !== false) return;
    if (tries > 600) return;
    setTimeout(function () { tryAttach(tries + 1); }, tries < 20 ? 0 : 16);
  }

  // ── 카메라와 그림 바탕(2026-12-02 최종 검토 F2) ─────────────────────
  // 왜: 비트가 끝나면(약 1.3초) 장이 완전히 멈췄다. 견본·블라인드 덱 셋 모두 +2.0초와 +4.5초 프레임이 같았다
  //   (_pk2_20261201/FINAL/review-craft/motion_t1_cover_to_heat.png, F2/frames_before_*.json 다른 화소 0).
  //   레퍼런스는 머무는 동안에도 카메라가 손에 든 것처럼 아주 느리게 흐른다(x ±0.9, y ±0.35 흔들림, 7초 동안 물러나기).
  //   그래서 그림을 담은 장은 기본으로 그림만 아주 느리게 밀고 당기고 흐르게 한다. 글은 움직이지 않는다.
  // 무엇이 그림인가(자동): 장 바로 아래의 svg.field 가운데 글(text, foreignObject)이 없고, 그림 상자 CAM_PAD(32px) 안에 다른 요소
  //   (글, 이름표, 다른 그림 조각)가 없는 것. 이름표가 그림 위에 붙어 있으면 그림만 움직여 이름표가 떨어지므로 켜지 않는다.
  //   장에 선택 상자(.sel)가 있어도 켜지 않는다(상자가 디자인 좌표에 박혀 있다). 그 svg 의 자식을 g.scene-cam 하나로 감싼다.
  // 직접 고르기: data-camera(값 없음이나 on)를 단 요소는 겹침과 상관없이 같은 카메라에 탄다(그림에 붙은 HTML 등불·창·빛줄기).
  //   글이 든 요소는 태우지 않는다(경고 한 번). data-camera="off" 는 그 svg, 장(section), 덱(main)에서 끈다.
  //   장의 data-camera-at="x,y" 는 카메라 중심(디자인 좌표). 없으면 카메라 요소 상자 합의 가운데다.
  // 한 장의 카메라 요소는 모두 한 카메라다(같은 중심, 같은 시각). 요소마다 변형 기준점이 달라도 --cam-dx/dy(기준점 - 중심)로 보정해
  //   함께 움직인다(이름표 없이 그림과 HTML 조각이 어긋나지 않는다). 움직임은 scene.css 의 @keyframes scene-cam(끝없는 CSS 애니메이션)이다.
  //   그래서 실행 검사(scene_runtime_check R1)는 그것을 '저절로 움직이는 칸'으로 안다. 장마다 그리지 않는 구역 하나(.scene-cam-zone,
  //   카메라 요소 상자 합 + CAM_PAD)를 같은 카메라로 함께 움직여, 쉬는 자리와 움직인 자리를 함께 덮는 칸이 그 구역으로 잡힌다.
  // 그림 바탕: 그림으로 고른 svg 에 scene-pic 을 단다. craft.css 가 그 위에 빛, 바닥면, 지평선 안개를 그린다(data-world 로 조절).
  // 내보내기·정지 화면(?mode=export, ?still=1, 발표자 창)에서는 html.scene-cam-live 를 달지 않아 쉬는 자리(변형 없음)에 있다.
  //   줄인 움직임과 인쇄는 scene.css 가 끈다. 장을 떠날 때는 그 순간 자세를 인라인으로 붙잡는다(전환이 그 장을 복제하거나
  //   옅게 지우는 동안 그림이 쉬는 자리로 튀지 않게). 그 장에 다시 들어오면 쉬는 자리에서 다시 시작한다.
  var CAM_PAD = 32;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var CAM_SKIP_TAGS = { defs: 1, title: 1, desc: 1, metadata: 1, style: 1, script: 1 };
  var camSlideEl = null;
  var camWarned = {};

  function camOffVal(v) { return v !== null && v !== undefined && /^(off|false|0|no|none)$/i.test(String(v).trim()); }
  function camAttr(el) { return el && el.getAttribute ? el.getAttribute("data-camera") : null; }

  function camFrame(slide) {
    var r = slide.getBoundingClientRect();
    var k = slide.offsetWidth ? r.width / slide.offsetWidth : 1;
    return { r: r, k: k > 0 ? k : 1 };
  }

  function camUnion(list) {
    var l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    list.forEach(function (q) {
      if (!q || (q.w <= 0 && q.h <= 0)) return;
      l = Math.min(l, q.x); t = Math.min(t, q.y); r = Math.max(r, q.x + q.w); b = Math.max(b, q.y + q.h);
    });
    return l === Infinity ? null : { x: l, y: t, w: r - l, h: b - t };
  }

  function camHit(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }

  // HTML 요소의 상자(디자인 좌표). offset 으로 재서 효과의 transform(오르기, 자라기)과 상관없다
  function camHtmlBox(el, slide, fr) {
    if (el.offsetParent !== null) {
      var x = 0, y = 0, n = el;
      while (n && n !== slide) {
        x += n.offsetLeft;
        y += n.offsetTop;
        var p = n.offsetParent;
        if (p !== slide && (!p || !slide.contains(p))) { n = null; break; }
        n = p;
      }
      if (n === slide) return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
    }
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return { x: (r.left - fr.r.left) / fr.k, y: (r.top - fr.r.top) / fr.k, w: r.width / fr.k, h: r.height / fr.k };
  }

  // svg 사용자 좌표 → 디자인 좌표 사상(그 svg 의 화면 행렬, 장 기준). 자식의 CSS 변형(효과, 카메라)은 들어가지 않는다
  function camSvgMap(svg, fr) {
    var m = null;
    try { m = svg.getScreenCTM(); } catch (err) { m = null; }
    if (!m) return null;
    return {
      pt: function (x, y) { return { x: (m.a * x + m.c * y + m.e - fr.r.left) / fr.k, y: (m.b * x + m.d * y + m.f - fr.r.top) / fr.k }; },
      u: Math.sqrt(m.a * m.a + m.b * m.b) / fr.k
    };
  }

  // svg 안 그림 하나의 쉬는 자리 상자(getBBox 에 자기 transform 속성만 곱한다)
  function camShapeBox(c, map) {
    var b;
    try { b = c.getBBox(); } catch (err) { return null; }
    if (!b || (b.width <= 0 && b.height <= 0)) return null;
    var pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]];
    var tl = c.transform && c.transform.baseVal;
    if (tl && tl.numberOfItems) {
      var mm = tl.consolidate().matrix;
      pts = pts.map(function (p) { return [mm.a * p[0] + mm.c * p[1] + mm.e, mm.b * p[0] + mm.d * p[1] + mm.f]; });
    }
    var q = pts.map(function (p) { return map.pt(p[0], p[1]); });
    var xs = q.map(function (p) { return p.x; }), ys = q.map(function (p) { return p.y; });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    return { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 };
  }

  function camDrawKids(svg) {
    var cam = svg.querySelector(":scope > g.scene-cam");
    var host = cam || svg;
    return Array.prototype.filter.call(host.children, function (c) { return !CAM_SKIP_TAGS[c.tagName.toLowerCase()]; });
  }

  function camDrawBox(svg, fr) {
    var map = camSvgMap(svg, fr);
    if (!map) return null;
    return camUnion(camDrawKids(svg).map(function (c) { return camShapeBox(c, map); }));
  }

  function camHasText(el) {
    if (el.namespaceURI === SVG_NS) return !!el.querySelector("text, foreignObject");
    return (el.textContent || "").trim() !== "";
  }

  // 다른 요소의 상자. 그림 svg 는 그림 상자, 장 전체를 덮는 HTML 담개(data-bleed)는 자식 상자의 합
  function camOtherBox(el, slide, fr) {
    if (el.namespaceURI === SVG_NS) return el.tagName.toLowerCase() === "svg" ? camDrawBox(el, fr) : null;
    if (el.hasAttribute("data-bleed")) {
      return camUnion(Array.prototype.map.call(el.children, function (c) {
        return c.namespaceURI === SVG_NS ? (c.tagName.toLowerCase() === "svg" ? camDrawBox(c, fr) : null) : camHtmlBox(c, slide, fr);
      }));
    }
    return camHtmlBox(el, slide, fr);
  }

  function camWrap(svg) {
    var cam = svg.querySelector(":scope > g.scene-cam");
    if (cam) return cam;
    cam = document.createElementNS(SVG_NS, "g");
    cam.setAttribute("class", "scene-cam");
    camDrawKids(svg).forEach(function (c) { cam.appendChild(c); });
    svg.appendChild(cam);
    return cam;
  }

  // 한 장을 판정한다. 결과는 장에 남기고(cam-has, data 속성 없음), 글꼴이 다 들어온 뒤의 판정만 확정으로 본다
  function camClassify(slide) {
    if (!slide || (slide._camDone && slide._camFonts)) return;
    camWorldDefs(slide);
    var fonts = !document.fonts || document.fonts.status === "loaded";
    var fr = camFrame(slide);
    var kids = Array.prototype.filter.call(slide.children, function (c) {
      var tag = c.tagName.toLowerCase();
      return tag !== "aside" && tag !== "script" && tag !== "style" && tag !== "template" && !c.classList.contains("defs") &&
        !c.classList.contains("scene-cam-zone");
    });
    var noAuto = !!slide.querySelector(".sel");
    var members = [];
    var pics = [];
    // 직접 고른 요소(장 안 어디든)
    Array.prototype.forEach.call(slide.querySelectorAll("[data-camera]"), function (el) {
      if (el === slide || el.closest("aside")) return;
      if (camOffVal(camAttr(el))) return;
      if (camHasText(el)) {
        if (!camWarned[el.className]) { camWarned[el.className] = 1; console.warn("[scene] data-camera: 글이 든 요소는 카메라에 태우지 않는다", el); }
        return;
      }
      members.push(el);
    });
    // 자동: 장 바로 아래 svg.field 는 그림 바탕(scene-pic, 정지)만 받는다. 카메라에는 태우지 않는다(12/3 G0+M1).
    // 왜: 레퍼런스 8편은 머무는 동안 글·숫자 프레임 차가 0 이고 사용자가 '배경 계속 움직이기'를 반려했다(원리 A07, PAC-05, PAC-11).
    // 카메라는 data-camera 를 단 요소만 탄다
    var autoPics = [];
    kids.forEach(function (c) {
      if (noAuto || c.tagName.toLowerCase() !== "svg" || !c.classList.contains("field")) return;
      if (camAttr(c) !== null || camHasText(c)) return;
      var box = camDrawBox(c, fr);
      if (!box || box.w < 24 || box.h < 24) return;
      var zone = { x: box.x - CAM_PAD, y: box.y - CAM_PAD, w: box.w + 2 * CAM_PAD, h: box.h + 2 * CAM_PAD };
      var blocked = kids.some(function (o) {
        if (o === c || members.indexOf(o) >= 0) return false;
        var ob = camOtherBox(o, slide, fr);
        return !!ob && ob.w > 0 && ob.h > 0 && camHit(zone, ob);
      });
      if (!blocked) autoPics.push(c);
    });
    // 쉬는 자리 상자를 재고(바꾸기 전에), 구조를 맞춘다
    var boxes = [];
    var cams = [];
    members.forEach(function (el) {
      if (el.namespaceURI === SVG_NS && el.tagName.toLowerCase() === "svg") {
        var b = camDrawBox(el, fr);
        var map = camSvgMap(el, fr);
        if (!b || !map) return;
        boxes.push(b);
        pics.push(el);
        cams.push({ el: camWrap(el), svg: true, map: map });
      } else if (el.namespaceURI !== SVG_NS) {
        var hb = camHtmlBox(el, slide, fr);
        if (!hb) return;
        boxes.push(hb);
        cams.push({ el: el, svg: false, box: hb });
      }
    });
    autoPics.forEach(function (s) { if (pics.indexOf(s) < 0) pics.push(s); });
    Array.prototype.forEach.call(slide.querySelectorAll("svg.scene-pic"), function (s) { if (pics.indexOf(s) < 0) s.classList.remove("scene-pic"); });
    pics.forEach(function (s) { s.classList.add("scene-pic"); });
    // 그림 바탕은 장 바탕이 밝은지에 따라 세기를 바꾼다(밝은 바탕에서는 빛이 바탕보다 밝을 수 없어 옅게 물들이고 그늘을 줄인다).
    // 테마마다 밝은 장을 다르게 정해서(data-tone, 방향 테마의 :root --bg) 계산한 장 바탕색으로 고른다
    var light = camBgLight(slide);
    Array.prototype.forEach.call(slide.querySelectorAll("svg.scene-pic, [data-world]"), function (w) { w.classList.toggle("world-on-light", light); });
    var zoneEl = slide.querySelector(":scope > .scene-cam-zone");
    var all = camUnion(boxes);
    if (!all) {
      slide.classList.remove("cam-has");
      if (zoneEl) zoneEl.parentNode.removeChild(zoneEl);
      Array.prototype.forEach.call(slide.querySelectorAll(".scene-cam"), function (n) { if (n.tagName.toLowerCase() !== "g") n.classList.remove("scene-cam"); });
      slide._camDone = true;
      slide._camFonts = fonts;
      return;
    }
    if (!zoneEl) {
      zoneEl = document.createElement("i");
      zoneEl.className = "scene-cam-zone";
      zoneEl.setAttribute("aria-hidden", "true");
      slide.appendChild(zoneEl);
    }
    var zb = { x: all.x - CAM_PAD, y: all.y - CAM_PAD, w: all.w + 2 * CAM_PAD, h: all.h + 2 * CAM_PAD };
    zoneEl.style.left = zb.x.toFixed(1) + "px";
    zoneEl.style.top = zb.y.toFixed(1) + "px";
    zoneEl.style.width = zb.w.toFixed(1) + "px";
    zoneEl.style.height = zb.h.toFixed(1) + "px";
    cams.push({ el: zoneEl, svg: false, box: zb });
    // 카메라 중심
    var at = (slide.getAttribute("data-camera-at") || "").split(/[\s,]+/).map(parseFloat);
    var C = at.length === 2 && isFinite(at[0]) && isFinite(at[1]) ? { x: at[0], y: at[1] } : { x: all.x + all.w / 2, y: all.y + all.h / 2 };
    cams.forEach(function (cm) {
      var el = cm.el;
      el.classList.add("scene-cam");
      var dx, dy, u;
      if (cm.svg) {
        // g.scene-cam 은 scene.css 에서 transform-box: view-box, 기준점 0 0(사용자 좌표 원점)이다
        var o = cm.map.pt(0, 0);
        u = cm.map.u > 0 ? cm.map.u : 1;
        dx = (o.x - C.x) / u;
        dy = (o.y - C.y) / u;
        u = 1 / u;
      } else {
        var to = (getComputedStyle(el).transformOrigin || "0 0").split(" ").map(parseFloat);
        dx = cm.box.x + (to[0] || 0) - C.x;
        dy = cm.box.y + (to[1] || 0) - C.y;
        u = 1;
      }
      el.style.setProperty("--cam-dx", dx.toFixed(2) + "px");
      el.style.setProperty("--cam-dy", dy.toFixed(2) + "px");
      el.style.setProperty("--cam-u", u.toFixed(4));
    });
    slide.classList.add("cam-has");
    slide._camDone = true;
    slide._camFonts = fonts;
  }

  // 장 바탕이 밝은가(상대 휘도 0.5 넘음). 바탕이 투명하면 문서 바탕을 본다
  // 계산된 색 문자열을 {r,g,b(0~255),a} 로. rgb()/rgba() 와 color-mix() 계산값(color(srgb …), oklab(), oklch()) 을 읽는다
  var camParseColor = function (c) {
    c = c || '';
    var m = /rgba?\(([^)]+)\)/.exec(c);
    if (m) {
      var q = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat);
      return {r: q[0], g: q[1], b: q[2], a: q.length > 3 ? q[3] : 1};
    }
    // color-mix() 계산값. color(srgb …) 는 0~1, oklab()/oklch() 는 sRGB 로 바꾼다(12/10, 이 꼴을 못 읽어 바탕을 건너뛰던 구멍)
    var nums = function (s) {
      return s.split(/[ ,\/]+/).filter(Boolean).map(function (v) {
        return v === 'none' ? 0 : (v.slice(-1) === '%' ? parseFloat(v) / 100 : parseFloat(v));
      });
    };
    var cl = function (v) { return Math.min(1, Math.max(0, v)); };
    m = /color\(srgb\s+([^)]+)\)/.exec(c);
    if (m) {
      var s = nums(m[1]);
      return {r: cl(s[0]) * 255, g: cl(s[1]) * 255, b: cl(s[2]) * 255, a: s.length > 3 ? cl(s[3]) : 1};
    }
    m = /okl(ab|ch)\(([^)]+)\)/.exec(c);
    if (m) {
      var o = nums(m[2]), L = o[0], A = o[1], B = o[2];
      if (m[1] === 'ch') { var h = o[2] * Math.PI / 180; A = o[1] * Math.cos(h); B = o[1] * Math.sin(h); }
      var l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
      var mm = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
      var ss = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
      var lin = [4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * ss,
                 -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * ss,
                 -0.0041960863 * l - 0.7034186147 * mm + 1.7076147010 * ss];
      var enc = lin.map(function (v) {
        v = Math.min(1, Math.max(0, v));
        return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
      });
      return {r: enc[0], g: enc[1], b: enc[2], a: o.length > 3 ? o[3] : 1};
    }
    // 나머지 꼴(lab(), lch(), color(display-p3 …) 등)은 1px 캔버스에 칠해 브라우저가 바꾼 sRGB 픽셀을 읽는다.
    // 못 읽는 값은 검은 바탕과 흰 바탕에서 fillStyle 이 갈린다
    if (!/^[a-z-]+\(/i.test(c.trim())) return null;
    try {
      var cv = document.createElement('canvas'); cv.width = cv.height = 1;
      var x = cv.getContext('2d');
      x.fillStyle = '#000'; x.fillStyle = c; var f1 = x.fillStyle;
      x.fillStyle = '#fff'; x.fillStyle = c;
      if (f1 !== x.fillStyle) return null;
      x.clearRect(0, 0, 1, 1); x.fillRect(0, 0, 1, 1);
      var d = x.getImageData(0, 0, 1, 1).data;
      return {r: d[0], g: d[1], b: d[2], a: d[3] / 255};
    } catch (e) { return null; }
  };

  function camBgLight(slide) {
    var els = [slide, document.body, document.documentElement];
    for (var i = 0; i < els.length; i++) {
      if (!els[i]) continue;
      var col = camParseColor(getComputedStyle(els[i]).backgroundColor);
      if (!col) continue;
      if (col.a === 0) continue;
      var lin = [col.r, col.g, col.b].map(function (c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] > 0.5;
    }
    return false;
  }

  function camAllOff(slide) {
    return camOffVal(camAttr(slide)) || camOffVal(camAttr(slide.closest("main")));
  }

  // 떠나는 장: 지금 자세를 인라인으로 붙잡고 애니메이션을 내린다(읽기를 다 한 뒤 쓴다)
  function camFreeze(slide) {
    if (!slide.classList.contains("cam-run")) return;
    var els = slide.querySelectorAll(".scene-cam, .scene-cam-zone");
    var poses = Array.prototype.map.call(els, function (el) { var cs = getComputedStyle(el); return [el, cs.translate, cs.scale]; });
    poses.forEach(function (p) {
      p[0].style.translate = p[1] && p[1] !== "none" ? p[1] : "";
      p[0].style.scale = p[2] && p[2] !== "none" ? p[2] : "";
    });
    slide.classList.remove("cam-run");
    slide.classList.add("cam-held");
  }

  // 들어오는 장: 붙잡아 둔 자세를 풀고 쉬는 자리에서 다시 시작한다
  function camRun(slide) {
    if (slide.classList.contains("cam-held")) {
      Array.prototype.forEach.call(slide.querySelectorAll(".scene-cam, .scene-cam-zone"), function (el) {
        el.style.translate = "";
        el.style.scale = "";
      });
      slide.classList.remove("cam-held");
    }
    camClassify(slide);
    if (slide.classList.contains("cam-has") && !camAllOff(slide)) slide.classList.add("cam-run");
  }

  // ── 머무는 동안의 사진 효과 고리(12/3 G0+M1) ──
  // photo.css 의 빛 번짐 숨쉬기·빛줄기·안개·하늘·물빛 고리는 장(또는 main)에 data-ambient 를 단 지금 장(amb-run)에서만 돈다.
  // 기본은 정지다(원리 A07·PAC-05: 레퍼런스 8편 모두 머무는 동안 프레임 차 0, 허용 예외는 토스 한 편의 드리프트 ≤0.7%/s).
  // 떠나는 장은 그 자리에서 멈춘다(amb-held). 핵심 숫자(.say-num, data-hero)가 보이는 동안은 amb-hold 로 고리와 카메라를 함께 세운다
  // (A07 '핵심 숫자가 서 있는 동안 배경도 0'). 내보내기·정지 화면은 html.scene-cam-live 가 없어 photo.css 가 돌리지 않는다
  function ambOn(slide) {
    var v = slide.getAttribute("data-ambient");
    if (v === null) { var m = slide.closest("main"); v = m ? m.getAttribute("data-ambient") : null; }
    return v !== null && !camOffVal(v);
  }

  function ambRun(slide) {
    slide.classList.remove("amb-held");
    slide.classList.toggle("amb-run", ambOn(slide));
  }

  function ambLeave(slide) {
    if (slide.classList.contains("amb-run")) slide.classList.add("amb-held");
  }

  // 지금 장에 보이는 핵심 숫자가 있는가. 효과를 단 조상(또는 자신)이 아직 안 들어왔으면 안 보이는 것으로 본다
  function heroShown(st) {
    if (!st.heroes) st.heroes = Array.prototype.slice.call(st.el.querySelectorAll(".say-num, [data-hero]"));
    for (var i = 0; i < st.heroes.length; i++) {
      var fxEl = st.heroes[i].closest("[data-fx]");
      if (!fxEl || !st.el.contains(fxEl) || fxEl.classList.contains("is-on")) return true;
    }
    return false;
  }

  function ambHold(st) {
    if (!st || !st.el) return;
    var on = heroShown(st);
    if (on !== st.ambHoldOn) { st.el.classList.toggle("amb-hold", on); st.ambHoldOn = on; }
  }

  // slidechange 를 window 캡처로 받는다. 이 파일이 transitions.js 보다 먼저 실리면 전환이 떠나는 장을 복제하기 전에 붙잡는다
  function camOnSlideChange(e) {
    var d = e && e.detail;
    var st = window.stage;
    if (!d || typeof d.index !== "number" || !st || !st.slides) return;
    var el = st.slides[d.index];
    if (!el || el === camSlideEl) return;
    if (camSlideEl) { camFreeze(camSlideEl); ambLeave(camSlideEl); }
    camSlideEl = el;
    camRun(el);
    ambRun(el);
  }

  // 글꼴이 다 들어오면 그전에 잰 판정을 다시 한다(글 폭이 바뀌어 겹침이 달라질 수 있다). 지금 장은 쉬는 자리에서 다시 시작한다
  function camRefresh() {
    if (!window.stage || !window.stage.slides) return;
    var cur = camSlideEl;
    Array.prototype.forEach.call(window.stage.slides, function (s) {
      if (!s._camDone || s._camFonts) return;
      if (s === cur && s.classList.contains("cam-run")) s.classList.remove("cam-run");
      s._camDone = false;
      camClassify(s);
      if (s === cur && s.classList.contains("cam-has") && !camAllOff(s)) s.classList.add("cam-run");
    });
  }

  // 그림 바탕 재료가 쓰는 빛 그라디언트. 재료(.world-body, .world-body-side, .world-shadow)를 쓰는 svg 마다 안에 하나씩 넣는다
  // (stop 색이 그 장의 토큰을 받게: 문서에 하나만 두면 밝은 장도 :root 색으로 칠해진다). 이름은 --world-lit 등으로 넘긴다
  var camDefsN = 0;
  function camWorldDefs(slide) {
    Array.prototype.forEach.call(slide.querySelectorAll("svg"), function (svg) {
      if (svg.querySelector(":scope > defs.scene-world-defs")) return;
      if (!svg.querySelector(".world-body, .world-body-side, .world-shadow")) return;
      var n = ++camDefsN;
      var defs = document.createElementNS(SVG_NS, "defs");
      defs.setAttribute("class", "scene-world-defs");
      defs.innerHTML =
        '<linearGradient id="world-lit-' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="world-lit-0"/><stop offset="0.45" class="world-lit-1"/><stop offset="1" class="world-lit-2"/></linearGradient>' +
        '<linearGradient id="world-lit-side-' + n + '" x1="1" y1="0" x2="0" y2="0"><stop offset="0" class="world-lit-0"/><stop offset="0.5" class="world-lit-1"/><stop offset="1" class="world-lit-2"/></linearGradient>' +
        '<radialGradient id="world-shadow-fill-' + n + '"><stop offset="0" class="world-shadow-0"/><stop offset="1" class="world-shadow-1"/></radialGradient>';
      svg.insertBefore(defs, svg.firstChild);
      svg.style.setProperty("--world-lit", "url(#world-lit-" + n + ")");
      svg.style.setProperty("--world-lit-side", "url(#world-lit-side-" + n + ")");
      svg.style.setProperty("--world-shadow-fill", "url(#world-shadow-fill-" + n + ")");
    });
  }

  function camAttach() {
    if (!isStill()) document.documentElement.classList.add("scene-cam-live");
    var s = stage.state();
    camOnSlideChange({ detail: { index: s.index } });
  }

  window.addEventListener("slidechange", camOnSlideChange, true);

  // ── 공개 API ────────────────────────────────────────────────────────

  window.DeckScene = {
    version: "1.1.0",
    ease: ease,
    easeOf: easeOf,
    springDur: springDur,
    // 12/10: 요소의 들어오기 구간 길이(초). 끝을 안 적었으면 효과 기본 길이, 그것도 없으면 비트 끝까지, 비트 dur 로 자른다(windowK 와 같다).
    // craft.js(홍보 화법 rows)와 chat.js 가 진행도 --kr 을 초로 바꿀 때 쓴다. 장면 요소가 아니면 null
    windowOf: function (el) {
      var it = el && el.__sceneIt;
      if (!it || !it.st || !it.st.beats || it.b >= it.st.n) return null;
      var dur = it.st.beats[it.b].dur;
      var a = Math.min(it.a, Math.max(0, dur - 0.001));
      var z = it.z !== null && it.z !== undefined ? it.z : (it.len > 0 ? it.a + it.len : dur);
      return Math.max(0.001, Math.min(z, dur) - a);
    },
    registerOf: registerOf,
    POP: POP,
    toast: toast,
    define: function (name, def) {
      registry[name] = def;
      if (!attached) return;
      // 덱 스크립트가 늦게 정의해도 지금 이웃 범위면 바로 세운다
      for (var i = Math.max(0, curIndex - 1); i <= Math.min(stage.slides.length - 1, curIndex + 1); i++) {
        var st = S(i);
        if (st.el.getAttribute("data-scene") === name && !st.scene) {
          if (st.mode === "idle") {
            enter(st, i === curIndex ? stage.step : i > curIndex ? 0 : stage.stepsOf(i), i < curIndex ? -1 : 1);
            if (i !== curIndex) st.mode = "frozen";
          }
          if (isStill() || isReduced()) endState(st);
          setupScene(st);
          render(st, 0, false);
        }
      }
      kick();
    },
    autoplay: function (on) { return on === undefined ? auto : setAuto(on); },
    refresh: regroup,
    phaseDefaults: { exit: PHASE_DEF.exit.slice(), move: PHASE_DEF.move.slice(), enter: PHASE_DEF.enter.slice() },
    // 시험·디버그용: 그 장의 글 사각형(비트마다), 빈 사각형(비트마다), 맞춤 대상의 원래 상자와 비트별 자리
    layout: function (i) {
      var st = states[i === undefined ? curIndex : i];
      if (!st || !st.prepared) return null;
      var lay = ensureLayout(st);
      if (!lay) return null;
      var avoid = [];
      for (var b = 0; b < st.n; b++) avoid.push(avoidList(st, { beat: b }).map(function (r) { return copyRect(r); }));
      return {
        safe: copyRect(lay.safe),
        gap: lay.gap,
        avoid: avoid,
        free: lay.free.map(copyRect),
        phases: phaseWindows(st),
        fits: lay.fits.map(function (ft) {
          return { id: ft.el.id || ft.el.className || ft.el.tagName, nat: copyRect(ft.nat), min: ft.min, max: ft.max,
            at: ft.at.map(function (p) { return { x: p.x, y: p.y, w: p.w, h: p.h, s: p.s, under: p.under }; }),
            rooms: ft.rooms.slice() };
        })
      };
    },
    // 시험·디버그용 읽기 전용 사본
    state: function (i) {
      var st = states[i === undefined ? curIndex : i];
      if (!st) return null;
      return { index: st.i, beat: st.beat, step: st.step, p: st.p.slice(), t: st.t, mode: st.mode, n: st.n, scene: !!st.scene, dir: st.dir };
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { tryAttach(0); });
  else tryAttach(0);
})();
