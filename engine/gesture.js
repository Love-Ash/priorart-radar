/*
  휠·트랙패드 몸짓 관문 (classic script, 의존성 없음, 붙이고 싶은 덱만 불러온다)

  왜
  - stage.js 는 휠을 쌓아(60) 넘기고 0.65초 잠근다. 트랙패드 한 번 튕기기는 1~2초 관성 꼬리가 붙어, 잠금이 풀리면
    꼬리가 한 장 더(꼬리가 길면 두 장 더) 넘긴다. 전환 중에 온 휠은 진행 중인 전환을 끊고 다음 장으로 간다.
  - Codrops SlideshowAnimations(MIT, commit d05e459) 의 몸짓 관문을 의미만 옮겼다(코드는 옮기지 않았다).
    카드: references/ref_hunt_20261129/oss_port_cards.json 의 codrops-slideshow 첫 항목.

  의미
  - 한 번의 몸짓 = 한 장(조각이 남았으면 한 단계). 몸짓마다 "새것" 표식이 하나 있고, 넘기면 쓴다.
  - 표식은 둘 중 하나일 때만 다시 선다. (a) 앞 휠에서 200ms 넘게 쉬었다. (b) 지금 휠이 잦아드는 꼬리보다 뚜렷이 세다
    (앞 휠이 그 몸짓 최고치의 60% 아래로 잦아들었고, 지금 휠이 앞 휠의 1.5배 + 4 를 넘는다). 세기 = |deltaX| + |deltaY|.
  - 전환(transitions.js·morph.js)이 도는 동안에는 넘기지 않고 표식도 쓰지 않는다. 그래서 전환 중에 새로 튕긴 몸짓이
    전환이 끝난 뒤에도 이어지면 한 장 더 가고, 이미 쓴 몸짓의 꼬리는 아무것도 하지 않는다. 쌓아 두었다 넘기는 일은 없다.
  - 터치·포인터를 누르면 표식이 다시 선다(손가락 넘김은 stage.js 가 그대로 맡는다). 키보드는 관문 밖이다.
  - 같은 방향으로 10px(원본의 허용치) 넘게 움직여야 넘긴다. Ctrl+휠(트랙패드 오므리기, 화면 확대)은 넘김이 아니다.

  붙는 법
  - stage.js 를 고치지 않는다. window 의 캡처 단계에서 휠을 먼저 받아 stage.js 의 휠 처리(window 거품 단계)로
    가지 않게 막고(stopImmediatePropagation, 기본 동작은 그대로) 이 관문이 stage.next()/prev() 를 부른다.
  - 목록(O)이 열렸거나 방송 키 칸이 떠 있으면 손대지 않고 흘려보낸다(stage.js 도 그때는 휠을 무시한다).
  - 덱 <main class="deck" data-gesture="off"> 이면 관문을 끄고 stage.js 휠 그대로. data-gesture-pause="200"(ms) 로 쉼 기준을 바꾼다.
  - 내보내기(mode=export)와 넘김 없는 임베드(mode=embed, nav≠1)에서는 붙지 않는다(stage.js 가 입력을 묶지 않는 곳).

  공개: window.DeckGesture = { version, state(), reset() }
*/
(function () {
  "use strict";

  if (window.DeckGesture) return;

  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();
  if (MODE === "export" || (MODE === "embed" && params.get("nav") !== "1")) return;

  var PAUSE = 200;      // 이만큼 쉬면 새 몸짓
  var FADING = 0.6;     // 앞 휠이 최고치의 이 비율 아래면 잦아드는 꼬리
  var BURST = 1.5;      // 꼬리 중 새로 튕긴 것: 앞 휠 x 1.5 + 4 를 넘는다
  var BURST_ADD = 4;
  var TOL = 10;         // 넘기기 전 같은 방향으로 움직여야 하는 양(px)

  var g = { fresh: true, last: -1e9, strength: 0, peak: 0, acc: 0, moves: 0, refused: 0 };

  function deck() { return document.querySelector("main.deck") || document.querySelector("main"); }
  function off() {
    var m = deck();
    return !!(m && (m.getAttribute("data-gesture") || "").trim().toLowerCase() === "off");
  }
  function pause() {
    var m = deck();
    var v = m ? parseFloat(m.getAttribute("data-gesture-pause")) : NaN;
    return isFinite(v) && v >= 40 && v <= 2000 ? v : PAUSE;
  }
  // 전환이 도는 동안(덮개 전환, 공유 요소 모핑)
  function busy() {
    try {
      if (window.DeckTransitions && window.DeckTransitions.state().running) return true;
      if (window.DeckMorph && typeof window.DeckMorph.state === "function" && window.DeckMorph.state().running) return true;
    } catch (err) {}
    return false;
  }
  // 줄 단위·쪽 단위 휠을 px 로
  function px(v, mode) {
    if (mode === 1) return v * 16;
    if (mode === 2) return v * (window.innerHeight || 800);
    return v;
  }

  function move(dir) {
    var st = window.stage;
    if (busy()) { g.refused++; return; } // 표식은 그대로 둔다(전환 뒤 이어지는 같은 몸짓이 한 장 더 간다)
    g.fresh = false;
    g.acc = 0;
    g.moves++;
    if (typeof st._userNav === "function") { try { st._userNav(); } catch (err) {} }
    if (dir > 0) st.next(); else st.prev();
  }

  function onWheel(e) {
    var st = window.stage;
    if (!st || typeof st.next !== "function") return;
    if (off()) return;
    if (st._keyAsk || (st.overviewEl && st.overviewEl.classList.contains("open"))) return;
    // 여기서부터는 이 관문의 몫이다. stage.js 의 휠 처리로 가지 않게 막는다(스크롤 같은 기본 동작은 막지 않는다)
    e.stopImmediatePropagation();
    if (e.ctrlKey) return;
    var now = performance.now();
    var dx = px(e.deltaX || 0, e.deltaMode), dy = px(e.deltaY || 0, e.deltaMode);
    var d = Math.abs(dx) + Math.abs(dy);
    if (now - g.last > pause()) {
      g.fresh = true; g.peak = 0; g.acc = 0;
    } else if (g.strength < g.peak * FADING && d > g.strength * BURST + BURST_ADD) {
      g.fresh = true; g.peak = 0; g.acc = 0;
    }
    g.strength = d;
    if (d > g.peak) g.peak = d;
    g.last = now;
    if (!g.fresh) return;
    var v = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    if (g.acc !== 0 && (v > 0) !== (g.acc > 0)) g.acc = 0; // 방향을 바꾸면 다시 센다
    g.acc += v;
    if (Math.abs(g.acc) < TOL) return;
    move(g.acc > 0 ? 1 : -1);
  }

  function onPress() { g.fresh = true; g.acc = 0; }

  window.addEventListener("wheel", onWheel, { capture: true, passive: true });
  window.addEventListener("pointerdown", onPress, { capture: true, passive: true });
  window.addEventListener("touchstart", onPress, { capture: true, passive: true });

  window.DeckGesture = {
    version: "1.0.0",
    state: function () {
      return { fresh: g.fresh, strength: g.strength, peak: g.peak, moves: g.moves, refused: g.refused, off: off(), pause: pause() };
    },
    reset: function () { g.fresh = true; g.last = -1e9; g.strength = 0; g.peak = 0; g.acc = 0; g.moves = 0; g.refused = 0; }
  };
})();
