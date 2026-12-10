/*
  채팅 말풍선 대본 (chat, 2026-12-10 홍보 화법 V05). classic script, 의존성 없음. scene.js 다음에 부른다.
  scene.js 가 요소에 쓰는 들어오기 진행도 --ki(이징 전), 퇴장 남은 불투명도 --ko, DeckScene.windowOf(구간의 초)를 읽어
  말풍선 한 개의 시간표를 그린다. 퇴장(data-out)은 다른 효과처럼 옅어지기만 한다.

  쓰는 법
    <link rel="stylesheet" href="../engine/chat.css">  ·  <script src="../engine/chat.js"></script>(scene.js 뒤)
    <div class="chat">
      <div class="msg" data-fx="msg" data-b="1">이번 분기 전환율 어때?</div>
      <div class="msg msg-me" data-fx="msg" data-b="2">지난달보다 <strong>18%</strong> 올랐어요</div>
    </div>
    말풍선마다 data-b·data-at 으로 언제 시작할지 정한다(대본 시점표는 비트와 data-at 으로 적는다).
    .msg-me 는 보낸 쪽(오른쪽, 강조색), 없으면 받은 쪽(왼쪽, 옅은 바탕). 안의 strong·em·a 도 단어마다 마스크로 올라온다.

  한 말풍선의 시간표(구간 시작부터 초. 구간이 이보다 짧으면 같은 비로 줄인다). 근거는 Jitter Text Messages 템플릿 60fps 화소 상자 열
  (A:/ClaudeScratch/ref_hunt_20261209p/judge-kinetic-promo/tm_gray_pop.txt, fit_tm_gray_widen_xmax.json 등)
    0         입력 중 점 말풍선이 가운데를 기준으로 0 에서 튀어나온다(원본 상자 중심은 프레임 내내 고정이었다). 곡선은 scene.js POP[""]
              (원본 폭 0→123px 시계열, 정수 화소 ±1px 계단만 3점 평균으로 고름, 0.40초, 넘침 10.3%)
    think     점이 머문다. 기본 1.504초 = 회색 말풍선이 늘어나기 시작한 시각(측정 열 시작 1483.3ms + 맞춘 곡선의 지연 20.8ms. 파란 쪽은 약 1.517초).
              data-msg-think(초)로 바꾼다. 0 이면 점 없이 바로 늘어나고, 팝 길이(0.40초)보다 짧으면 팝이 끝난 뒤 늘어난다.
    think~    말풍선이 점 폭에서 글 폭으로 늘어난다. 받은 쪽 cubic-bezier(0.283, 0.184, 0.284, 0.906) 0.263초(회색 오른쪽 끝, 맞춤 오차 최대 0.0043),
              보낸 쪽 cubic-bezier(0.257, 0.215, 0.252, 1.000) 0.303초(파란 왼쪽 끝, 0.0032). 둘 다 넘침 0. 높이가 다르면 같은 곡선으로 0.30초
              (Loom 답 말풍선 높이 펼침 t99 267ms, 첫 구간 300ms)
    단어      기준선 아래에서 하나씩 올라온다. 간격 5프레임(0.083초, 원본 4~6프레임 관찰)
  재지 못해 정한 값: 점의 깜박임(넣지 않음), 점이 사라지는 길이 0.1초, 첫 단어가 늘어나기 시작 뒤 0.05초에 출발, 한 단어가 오르는 길이 0.25초 out3.
  끝 화면(다 들어온 상태, 내보내기·정지·움직임 줄이기)은 글이 다 보이는 보통 말풍선이다.
  말풍선 모양은 제품 화면을 다시 그리는 그림이다. 장의 배치 칸으로 쓰지 않는다(craft.css 의 press 와 같은 원칙).
*/
(function () {
  "use strict";
  if (window.DeckChat) return;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function out3(x) { var y = 1 - x; return 1 - y * y * y; }

  var T = {
    think: 1.504,
    widenIn: "cubic-bezier(0.283, 0.184, 0.284, 0.906)", widenInS: 0.263,
    widenMe: "cubic-bezier(0.257, 0.215, 0.252, 1.000)", widenMeS: 0.303,
    heightS: 0.30,
    dotsOut: 0.10,
    wordLead: 0.05, wordGap: 5 / 60, wordS: 0.25
  };

  function has(el, name) {
    return (" " + (el.getAttribute("data-fx") || "") + " ").indexOf(" " + name + " ") >= 0;
  }

  function cssNum(el, name, dflt) {
    var v = parseFloat(el.style.getPropertyValue(name));
    return isFinite(v) ? v : dflt;
  }

  // 점 말풍선 튀어나옴: scene.js 의 pop 기본(원본 시계열)을 같이 쓴다
  function popDef() {
    var P = window.DeckScene && window.DeckScene.POP;
    return P && P[""] ? P[""] : { ease: "out3", len: 0.4 };
  }

  function easeOf(name) {
    var S = window.DeckScene;
    return S && S.easeOf ? S.easeOf(name, function (x) { return x; }) : function (x) { return x; };
  }

  // 글을 단어마다 기준선 마스크로 감싼다. 자식(strong·em·a 포함)을 통째로 글 상자로 옮긴 뒤, 그 안의 글 노드를 제자리에서 단어로 쪼갠다.
  // 띄어쓰기는 글 노드로 남겨 줄바꿈이 보통 글과 같다
  function wrapWords(el) {
    var text = document.createElement("span");
    text.className = "msg-text";
    while (el.firstChild) text.appendChild(el.firstChild);
    var words = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 1) { walk(c); return; }
        if (c.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(function (t) {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
          var m = document.createElement("span");
          m.className = "msg-w";
          var i = document.createElement("span");
          i.className = "msg-wi";
          i.textContent = t;
          m.appendChild(i);
          frag.appendChild(m);
          words.push(i);
        });
        node.replaceChild(frag, c);
      });
    })(text);
    var dots = document.createElement("span");
    dots.className = "msg-dots";
    dots.setAttribute("aria-hidden", "true");
    for (var d = 0; d < 3; d++) dots.appendChild(document.createElement("i"));
    el.appendChild(dots);
    el.appendChild(text);
    return { text: text, dots: dots, words: words };
  }

  // 다 들어온 크기와 점 말풍선 크기(px, 장의 설계 좌표. 장이 transform 으로 줄어도 offset 값은 그대로다).
  // 글 상자에 고정해 둔 폭을 비우고 잰다(고정 폭이 다음 측정에 되먹이지 않게)
  function measure(item) {
    var el = item.el;
    var keep = el.getAttribute("style") || "";
    var keepText = item.text.getAttribute("style") || "";
    el.classList.add("msg-measure");
    el.style.width = "";
    el.style.height = "";
    el.style.transform = "";
    item.text.style.width = "";
    var cs = getComputedStyle(el);
    // offsetWidth 는 정수로 반올림한다. 실제 폭이 410.469px 면 410 이 되어, 그 폭에 고정한 글 상자에서 끝 단어가 둘째 줄로 밀렸다
    // (12/10 시범 덱, 늘어나는 내내 잘린 채 2~3초). 계산된 소수 폭(장 transform 과 무관한 배치 값)을 올림해 쓴다
    var w = Math.ceil(parseFloat(cs.width) || el.offsetWidth), h = Math.ceil(parseFloat(cs.height) || el.offsetHeight);
    var padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    var padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    var dw = item.dots.offsetWidth + padX;
    var lh = parseFloat(cs.lineHeight);
    var dh = Math.min(h, Math.max(item.dots.offsetHeight + padY, isFinite(lh) ? lh + padY : h));
    var tw = Math.ceil(parseFloat(getComputedStyle(item.text).width) || item.text.offsetWidth);
    el.classList.remove("msg-measure");
    el.setAttribute("style", keep);
    item.text.setAttribute("style", keepText);
    if (w > 0) { item.W = w; item.H = h; item.DW = Math.min(dw, w); item.DH = dh; item.TW = tw; }
  }

  function render(item) {
    var el = item.el, st = el.style;
    var x = clamp01(cssNum(el, "--ki", cssNum(el, "--kr", 0)));
    var ko = clamp01(cssNum(el, "--ko", 1));
    var key = x.toFixed(4) + "|" + ko.toFixed(4);
    if (key === item.last) return;
    item.last = key;
    var wasZero = item.lastX === 0;
    item.lastX = x;
    if (x >= 1) {
      // 끝 화면: 보통 말풍선. 퇴장은 옅어지기만 한다
      if (!item.done) {
        st.removeProperty("width"); st.removeProperty("height"); st.removeProperty("transform");
        item.text.style.removeProperty("width");
        item.dots.style.opacity = "0";
        item.words.forEach(function (w) { w.style.setProperty("--wk", "1"); });
        el.classList.add("is-done");
        item.done = true;
      }
      if (ko < 1) st.opacity = ko.toFixed(4); else st.removeProperty("opacity");
      return;
    }
    item.done = false;
    el.classList.remove("is-done");
    // 비트 전(0)에는 매번, 그리고 0 에서 막 출발한 첫 프레임에 다시 잰다(그사이 글꼴이 왔을 수 있다)
    if (!item.W || x === 0 || (wasZero && x > 0)) measure(item);
    if (!item.W) return;
    var me = el.classList.contains("msg-me");
    var think = parseFloat(el.getAttribute("data-msg-think"));
    think = isFinite(think) && think >= 0 ? think : T.think;
    var popLen = think > 0 ? item.popLen : 0;
    var tw = think > 0 ? Math.max(think, popLen) : 0;
    var widS = me ? T.widenMeS : T.widenInS;
    var n = item.words.length;
    var wordsEnd = T.wordLead + Math.max(0, n - 1) * T.wordGap + T.wordS;
    var total = tw + Math.max(widS, T.heightS, wordsEnd);
    var L = (window.DeckScene && window.DeckScene.windowOf && window.DeckScene.windowOf(el)) || total;
    var f = total > L ? L / total : 1;
    var t = x * L / f;   // 줄이기 전 시간표의 초
    var w, h;
    if (t < tw) {
      // 점 말풍선은 크기를 바꾸지 않고 배율로 튄다(폭을 줄이면 안쪽 여백 아래로 안 줄어든다. 원본의 폭도 변형이 든 테두리 폭이었다)
      var sp = item.pop(clamp01(t / popLen));
      w = item.DW;
      h = item.DH;
      st.transform = "scale(" + sp.toFixed(4) + ")";
      item.dots.style.opacity = "1";
    } else {
      st.removeProperty("transform");
      var u = clamp01((t - tw) / widS);
      var uh = clamp01((t - tw) / T.heightS);
      var curve = me ? item.widenMe : item.widenIn;
      w = item.DW + (item.W - item.DW) * curve(u);
      h = item.DH + (item.H - item.DH) * curve(uh);
      item.dots.style.opacity = String(1 - clamp01((t - tw) / T.dotsOut));
    }
    st.width = Math.max(0, w).toFixed(2) + "px";
    st.height = Math.max(0, h).toFixed(2) + "px";
    st.opacity = ((x > 0 ? 1 : 0) * ko).toFixed(4);
    if (item.TW) item.text.style.width = item.TW + "px";
    for (var k = 0; k < n; k++) {
      var s = tw + T.wordLead + k * T.wordGap;
      item.words[k].style.setProperty("--wk", out3(clamp01((t - s) / T.wordS)).toFixed(4));
    }
  }

  var items = [];
  var mo = null;

  function remeasureAll() {
    items.forEach(function (it) { it.W = 0; it.last = ""; render(it); });
  }

  function attach() {
    var nodes = document.querySelectorAll('[data-fx~="msg"]');
    var fresh = [];
    Array.prototype.forEach.call(nodes, function (el) {
      if (el.__chat || !has(el, "msg")) return;
      if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", (el.textContent || "").replace(/\s+/g, " ").trim());
      var parts = wrapWords(el);
      var it = { el: el, text: parts.text, dots: parts.dots, words: parts.words, last: "", lastX: -1, W: 0, done: false,
        pop: easeOf(popDef().ease), widenIn: easeOf(T.widenIn), widenMe: easeOf(T.widenMe), popLen: popDef().len };
      el.__chat = it;
      items.push(it);
      fresh.push(it);
    });
    if (!fresh.length) return;
    if (!mo && window.MutationObserver) {
      mo = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var it = records[i].target.__chat;
          if (it) render(it);
        }
      });
    }
    fresh.forEach(function (it) {
      if (mo) mo.observe(it.el, { attributes: true, attributeFilter: ["style"] });
      render(it);
    });
  }

  // 글꼴이 늦게 오면 크기를 다시 잰다. fonts.ready 는 적재 요청 전이면 이미 풀려 있어 loadingdone 도 같이 듣는다(12/10 반증 검토)
  if (document.fonts) {
    if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", remeasureAll);
    if (document.fonts.ready) document.fonts.ready.then(remeasureAll);
  }

  window.DeckChat = { version: "1.1.0", refresh: attach, timing: T, items: function () { return items.slice(); } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach);
  else attach();
})();
