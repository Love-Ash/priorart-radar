/*
  확실성 표시 (certainty marking v1.2.1, 2026-11-30). classic script, 의존성 없음. certainty.css 와 짝이다.

  왜 있나
  - 사업 덱에서 확인된 숫자, 추정한 숫자, 가정으로 둔 숫자, 아직 모르는 것이 같은 모양으로 나오면
    듣는 사람은 어느 것을 믿어도 되는지 가려낼 수 없다. 주장 하나하나에 상태를 붙이고, 그림이 사실보다 과장한 곳은
    그림 위에 그 사실을 적는다. 원리는 레퍼런스("The Long Light")에서 옮겼다. 코드는 옮기지 않았다.

  덱 계약
  - <span data-claim="fact|estimate|assume|unknown">글</span>  글 앞에 상태 모양을 붙인다. 어느 요소에 달아도 된다(li, p, h2 ...).
      별칭: known·established → fact, hypo·hypothesis → estimate, spec·speculation·assumption → assume, unk → unknown.
      슬라이드(section.slide)의 data-claim 은 "그 장이 말하는 한 문장"(scene_check S6)이라 여기서 건드리지 않는다.
      상태 낱말이 아닌 값은 표시하지 않고 audit().invalid 로 알린다.
      data-claim-note="2025 IR 기준" 은 화면 읽기 문장에만 덧붙는다.
  - <aside class="claim-key"></aside>  범례. 쓴 상태만, 늘 사실·추정·가정·모름 순서로 채운다.
      data-scope="deck"(기본, 덱 전체) | "slide"(그 장만), data-show="all"(넷 다), data-pos="bl|br|tl|tr"(장 모서리 고정).
  - data-disclose="예시 데이터"  그 그림의 모서리에 과장 고지 한 줄. "예시|축척 아님" 처럼 | 로 여럿, 약어 illustrative·not-to-scale·assumed.
      data-disclose-pos="tr"(기본) | tl | bl | br | above | below. img·svg·canvas 처럼 자식을 못 담는 요소는 감싸서 단다.
  - 이름표 바꾸기: 범례나 <main class="deck"> 에 data-label-fact="측정값" 처럼(범례 값이 덱 값을 이긴다).
      기본값은 확인된 사실, 추정, 가정, 모름.

  장면 층과 함께
  - 화면 상태는 scene.js 가 그린다. 모양은 CSS(::before)라 요소의 투명도·변형을 그대로 받는다.
    글자를 쪼개는 효과에서는 여기서 처음 보이는 조각에 .cg-lead 를 달아 모양을 그 조각 안으로 옮긴다.
    첫 글이 <b>180억 원</b> 처럼 안쪽 요소에 싸여 있어도 몇 겹이든 내려가 찾는다.
    쪼갠 뒤 화면에 그리기 전에 다시 고르므로(MutationObserver) 불러오는 순서에 기대지 않는다.
  - 표 행(tr)·목록(ul, ol)에 달면 상태 낱말 글은 첫 칸·첫 항목 안에 넣는다(행 안에 span 을 바로 넣지 않는다).
    li 에 달면 브라우저 글머리(•)는 끄고 모양이 그 자리를 맡는다.
  - 화면 읽기용 상태 낱말(.claim-sr, no-split)은 scene.js 가 쪼개지 않는다. scene.js 가 먼저 쪼개 aria-label 을 만들었으면
    여기서 그 이름에 상태 낱말을 다시 넣는다.
  - 범례 칸과 고지 글은 DOM 에 넣는다. scene.js 보다 먼저 넣으려면 이 파일을 stage.js 보다 앞에 부른다.

  모양은 글을 밀지 않는다(v1.2, 2026-11-30)
  - 글줄 맨 앞의 모양은 글 왼쪽 여백에 매단다(hanging). 글의 왼쪽 끝은 모양이 없을 때와 같은 자리다.
    모양이 글 앞 칸을 차지하던 v1.1 에서는 data-claim 을 단 문단·목록의 글이 0.94em(40px 글이면 38px) 오른쪽으로 밀려
    기준선 규칙(scene_runtime_check R5)을 깼고, 모양이 있는 줄과 없는 줄의 글 끝이 어긋났다(레시피 cost-of-problem, 통합 b 단계 시험 덱).
  - 매다는 자리는 글줄을 담은 블록이다. 그 블록에 data-cg-hang 과 --cg-hang(모양 폭 + 사이, px)을 달고 첫 줄을 그만큼 내어 쓴다(text-indent).
    매달지 않는 경우: 문장 가운데 표시(앞에 글이 있다), 가운데·오른쪽 정렬, 그림(.vis) 안, 범례 안, 글이 없는 요소,
    그리고 매달 자리에 다른 글·그림·칠한 상자(아이콘 원, 옆 카드)가 있거나(앞 단, 앞 칸) 장 왼쪽 끝에 닿을 때,
    블록을 담은 칠한 상자(카드: 바탕색·테두리·그림자)의 테두리 안쪽 8px 안에 모양이 들어오지 않을 때, 위 요소가 잘라 낼 때.
    그때는 v1.1 처럼 글 앞 칸을 차지한다(v1.2.1, 검증 2차: 모양이 카드 테두리 밖과 아이콘 원 위로 나갔다).
  - 매단 블록에서 화면 읽기용 상태 낱말이 모양보다 앞에 있으면 data-cg-pre 를 달아 글 왼쪽 끝에 둔다(certainty.css).
  - 모양 크기는 모양 바로 뒤 글의 크기를 따른다(--cg-em). 값 글이 작은 감싸개 안의 큰 숫자여도 숫자 크기 기준이다(PK2-CALC 지적).

  그림 속 상태와 범례(v1.2 결정)
  - 범례는 화면에 그려진 모양을 풀어 준다. 그래서 모양이 그려지는 것만 센다.
      HTML [data-claim]               이 파일이 모양을 그린다. 센다.
      그림이 SVG 로 같은 모양을 그리고 숨은 <span data-claim> 을 둔 것(vis-compare2 pair·hbar)  센다.
      SVG 안 [data-claim-state](vis-part)  모양 대신 점선 테두리와 '(추정)' 글로 상태를 적는다. 세지 않는다.
        범례에 반원(추정)이 나오는데 그림에는 반원이 없으면 범례와 그림이 어긋난다. audit().figures 에 따로 적는다.
      SVG 요소에 단 data-claim         SVG 안에는 ::before 도 HTML 글도 못 넣는다. 표시하지 않고 세지 않으며
                                        audit().invalid(why: "svg") 와 console.warn 으로 알린다.

  공개 API: window.DeckCertainty = { version, states, labels(el), refresh(), audit() }
*/
(function () {
  "use strict";

  var STATES = ["fact", "estimate", "assume", "unknown"];

  var DEFAULT_LABEL = { fact: "확인된 사실", estimate: "추정", assume: "가정", unknown: "모름" };

  var ALIAS = {
    fact: "fact", known: "fact", established: "fact", confirmed: "fact", measured: "fact", "사실": "fact", "확인": "fact", "확인된 사실": "fact",
    estimate: "estimate", est: "estimate", hypo: "estimate", hypothesis: "estimate", inferred: "estimate", "추정": "estimate",
    assume: "assume", assumption: "assume", assumed: "assume", spec: "assume", speculation: "assume", "가정": "assume",
    unknown: "unknown", unk: "unknown", "모름": "unknown", "미상": "unknown"
  };

  // 과장 고지 약어. 그 밖의 값은 적힌 그대로 쓴다
  var DISCLOSE_WORD = {
    illustrative: "예시", example: "예시", sample: "예시",
    "not-to-scale": "축척 아님", "no-scale": "축척 아님",
    assumed: "가정", assumption: "가정",
    rescaled: "축척 조정", simulated: "모의 결과"
  };

  var POS = { tl: 1, tr: 1, bl: 1, br: 1, above: 1, below: 1 };

  // 자식을 담지 못하는(또는 담아도 그려지지 않는) 요소. 고지를 달려면 감싼다
  var REPLACED = /^(img|svg|canvas|video|iframe|picture|object|embed|input|textarea|select)$/i;

  var seq = 0;

  function norm(v) {
    if (v === null || v === undefined) return null;
    var key = String(v).trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(ALIAS, key) ? ALIAS[key] : null;
  }

  function deckRoot() {
    return document.querySelector("main.deck") || document.querySelector("main") || document.body;
  }

  function isSlide(el) {
    return el.classList && el.classList.contains("slide");
  }

  // 이름표: 범례(있으면) → 덱(main) → 문서(html) → 기본값
  function labelOf(state, near) {
    var attr = "data-label-" + state;
    var chain = [];
    if (near) {
      var key = near.closest ? near.closest(".claim-key") : null;
      if (key) chain.push(key);
    }
    chain.push(deckRoot(), document.documentElement);
    for (var i = 0; i < chain.length; i++) {
      var el = chain[i];
      if (el && el.hasAttribute(attr)) {
        var v = (el.getAttribute(attr) || "").trim();
        if (v) return v;
      }
    }
    return DEFAULT_LABEL[state];
  }

  function labels(near) {
    var out = {};
    STATES.forEach(function (s) { out[s] = labelOf(s, near); });
    return out;
  }

  // 화면 읽기용 원문. scene.js 의 규칙(글 노드, <br> 은 빈칸, aria-hidden 은 건너뜀)과 같게 읽는다.
  // withSr 가 거짓이면 여기서 넣은 상태 낱말을 빼고 읽는다(scene.js 가 넣기 전에 만든 이름인지 가려낸다)
  function readable(node, withSr) {
    var out = "";
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1) {
          if (c.tagName === "BR") out += " ";
          else if (!withSr && c.classList.contains("claim-sr")) continue;
          else if (!/^(script|style)$/i.test(c.tagName) && c.getAttribute("aria-hidden") !== "true") walk(c);
        }
      }
    })(node);
    return out.replace(/\s+/g, " ").trim();
  }

  // ── 주장 표시 ────────────────────────────────────────────────────────

  function srText(el, state) {
    var note = (el.getAttribute("data-claim-note") || "").trim();
    return "(" + labelOf(state, el) + (note ? ", " + note : "") + ") ";
  }

  // 상태 낱말 글을 넣을 부모. 표 행(tr)·목록(ul, ol)·표(table)는 정해진 자식만 담을 수 있어
  // 그 안에 span 을 바로 넣으면 구조가 틀린다(검증기·보조기술이 걸린다). 첫 칸, 첫 항목 안에 넣는다
  function srParent(el) {
    var t = el.tagName;
    var p = null;
    if (t === "TR") p = el.cells[0];
    else if (t === "TABLE" || t === "TBODY" || t === "THEAD" || t === "TFOOT") p = el.rows[0] && el.rows[0].cells[0];
    else if (t === "UL" || t === "OL" || t === "MENU") p = el.querySelector(":scope > li");
    else if (t === "DL") p = el.querySelector(":scope > dt, :scope > dd, :scope > div > dt");
    return p || el;
  }

  function findSr(el) {
    var places = [el, srParent(el)];
    for (var i = 0; i < places.length; i++) {
      for (var c = places[i].firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 1 && c.classList.contains("claim-sr")) return c;
      }
    }
    return null;
  }

  function decorateClaim(el) {
    var state = norm(el.getAttribute("data-claim"));
    var sr = findSr(el);
    var prev = el.__cgHost || el;
    if (!state) {
      // 상태가 사라졌거나 잘못 적었다: 앞서 단 표시를 걷는다
      prev.removeAttribute("data-cg");
      prev.removeAttribute("data-cg-lead");
      prev.style.removeProperty("--cg-em");
      el.removeAttribute("data-cg");
      if (sr) sr.parentNode.removeChild(sr);
      if (prev.__cgLead) prev.__cgLead.classList.remove("cg-lead");
      prev.__cgLead = null;
      clearHang(el);
      return null;
    }
    var spot = srParent(el);
    var text = srText(el, state);
    if (!sr || sr.parentNode !== spot) {
      if (sr) sr.parentNode.removeChild(sr);
      sr = document.createElement("span");
      sr.className = "claim-sr no-split";
      spot.insertBefore(sr, spot.firstChild);
    }
    if (sr.textContent !== text) sr.textContent = text;
    var host = glyphHost(el);
    if (prev !== host) {
      prev.removeAttribute("data-cg");
      prev.removeAttribute("data-cg-lead");
      prev.style.removeProperty("--cg-em");
    }
    host.setAttribute("data-cg", state);
    el.__cgHost = host;
    if (host !== el) el.setAttribute("data-cg-via", "child");
    else el.removeAttribute("data-cg-via");
    markLead(host);
    sizeFrom(host);
    fixName(el, state);
    return state;
  }

  // 모양을 그릴 요소. 칸 배치(flex, grid, 표·표 행) 요소의 ::before 는 칸 하나를 차지해 배치를 깨므로
  // 첫 자식 요소(첫 칸)의 글 앞으로 넘긴다. 칸 안이 또 칸 배치면 세 겹까지 내려간다.
  // 표 칸(table-cell) 자체는 글을 담는 상자라 그 ::before 는 글 앞에 붙는다. 더 내려가지 않는다
  var GRIDLIKE = /^(flex|inline-flex|grid|inline-grid|table|inline-table|table-row|table-row-group|table-header-group|table-footer-group)$/;

  function glyphHost(el) {
    var h = el;
    for (var d = 0; d < 3; d++) {
      var disp = getComputedStyle(h).display || "";
      if (!GRIDLIKE.test(disp)) break;
      var c = h.firstElementChild;
      while (c && c.classList.contains("claim-sr")) c = c.nextElementSibling;
      if (!c) break;
      h = c;
    }
    return h;
  }

  // ── 쪼갠 글에서 모양을 맡을 첫 조각 ──────────────────────────────────
  // 글자를 쪼개는 효과(rise, blur, drop, track, type)에서는 요소 자신은 처음부터 보이고 조각(.fx-i)만 숨어 있다.
  // 모양이 요소의 ::before 에 남으면 글보다 먼저 보인다. 그래서 문서 순서로 처음 보이는 글을 찾아
  // 그것이 조각이면 그 조각(.cg-lead)이 모양을 맡는다. 첫 글이 <b>·<span>·<em> 처럼 안쪽 요소에 싸여 있어도
  // 몇 겹이든 내려가 찾는다(굵은 숫자로 시작하는 문장이 흔하다).
  // 찾다가 쪼개지 않은 글, 그림(img, svg), 다른 주장의 모양을 먼저 만나면 멈추고 요소의 ::before 를 그대로 쓴다.
  // 쪼개지 않은 안쪽 장면 요소(data-fx 단 span 이 fade 로 들어오는 경우)를 먼저 만나면 그 요소가 모양을 맡는다
  function leadOf(host) {
    var found = null;
    var stop = false;
    (function walk(n) {
      for (var c = n.firstChild; c && !stop; c = c.nextSibling) {
        if (c.nodeType === 3) {
          if (/\S/.test(c.nodeValue)) stop = true;
          continue;
        }
        if (c.nodeType !== 1 || c.tagName === "BR" || /^(script|style|template)$/i.test(c.tagName)) continue;
        if (c.classList.contains("claim-sr") || c.classList.contains("disclose")) continue;
        if (c.classList.contains("fx-i")) { found = c; stop = true; return; }
        if (REPLACED.test(c.tagName) || c.hasAttribute("data-cg")) { stop = true; return; }
        if (c.hasAttribute("data-fx") && !c.classList.contains("fx-split") && /\S/.test(c.textContent || "")) {
          found = c;
          stop = true;
          return;
        }
        walk(c);
      }
    })(host);
    return found;
  }

  function markLead(host) {
    var lead = host.getAttribute("data-cg") ? leadOf(host) : null;
    var old = host.__cgLead;
    if (old && old !== lead) old.classList.remove("cg-lead");
    if (lead) {
      lead.classList.add("cg-lead");
      host.setAttribute("data-cg-lead", "");
    } else {
      host.removeAttribute("data-cg-lead");
    }
    host.__cgLead = lead;
  }

  function markLeads() {
    claimEls(document).forEach(function (el) {
      var host = el.__cgHost;
      if (host && host.isConnected) markLead(host);
      syncSr(el);
    });
  }

  // aria-label 이 원문을 가리면 상태 낱말이 안 읽힌다. 쪼개진 글(scene.js 가 만든 이름)은 다시 읽어 만들고,
  // 작성자가 단 이름은 앞에 상태 낱말을 붙인다(처음 이름은 data-claim-aria0 에 남겨 다시 돌려도 겹치지 않게)
  function fixName(el, state) {
    var node = el;
    while (node && node !== document.body) {
      if (node.hasAttribute && node.hasAttribute("aria-label") && node.classList.contains("fx-split")) {
        var cur = node.getAttribute("aria-label");
        var bare = readable(node, false);
        var full = readable(node, true);
        if (cur === bare && cur !== full) node.setAttribute("aria-label", full);
      }
      node = node.parentElement;
    }
    if (el.hasAttribute("aria-label") && !el.classList.contains("fx-split")) {
      if (!el.hasAttribute("data-claim-aria0")) el.setAttribute("data-claim-aria0", el.getAttribute("aria-label"));
      var base = el.getAttribute("data-claim-aria0");
      el.setAttribute("aria-label", srText(el, state) + base);
    }
  }

  var SVG_NS = "http://www.w3.org/2000/svg";

  function inSvg(el) {
    return el.namespaceURI === SVG_NS;
  }

  // 표시할 주장: 슬라이드 자신(그 장의 한 문장), 범례 안, SVG 요소는 뺀다
  function claimEls(root) {
    return Array.prototype.filter.call((root || document).querySelectorAll("[data-claim]"), function (el) {
      return !isSlide(el) && !inSvg(el) && !(el.closest && el.closest(".claim-key"));
    });
  }

  function svgClaimEls(root) {
    return Array.prototype.filter.call((root || document).querySelectorAll("[data-claim]"), inSvg);
  }

  // ── 글을 밀지 않는 모양(매달기)과 모양 크기 ────────────────────────────

  var SKIP_TEXT = /^(script|style|template|noscript)$/i;

  // 요소 안에서 처음 보이는 글 노드(상태 낱말 .claim-sr, aria-hidden 은 건너뛴다)
  function firstText(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || !/\S/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (p.closest(".claim-sr") || p.closest("[aria-hidden='true']") || SKIP_TEXT.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    return w.nextNode();
  }

  // 모양 크기는 모양 바로 뒤 글의 크기를 따른다. 감싸개 글 크기(--cg-size 의 1em)와 다르면 --cg-em 에 글 크기를 적는다
  function sizeFrom(host) {
    if (host.closest(".claim-key")) return;
    var t = firstText(host);
    var fs = t ? parseFloat(getComputedStyle(t.parentElement).fontSize) : NaN;
    var own = parseFloat(getComputedStyle(host).fontSize);
    if (isFinite(fs) && isFinite(own) && Math.abs(fs - own) > 0.5) host.style.setProperty("--cg-em", fs + "px");
    else host.style.removeProperty("--cg-em");
  }

  // 모양을 실제로 그리는 요소(그 ::before): 첫 조각, 표 행 감싸개(.craft-cell), 아니면 모양 자리 요소
  function drawerOf(host) {
    if (host.__cgLead && host.__cgLead.isConnected) return host.__cgLead;
    if (!host.hasAttribute("data-cg-lead")) {
      var cell = host.querySelector(":scope > .craft-cell");
      if (cell) return cell;
    }
    return host;
  }

  // 글줄을 담은 블록: 쪼갠 조각(.fx-*)은 인라인 블록이어도 글줄 상자가 아니다
  var BLOCKY = /^(block|list-item|flow-root|table-cell|table-caption|inline-block)$/;

  function lineBlock(el) {
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (e.classList && /(^|\s)fx-[piwg](\s|$)/.test(e.className)) continue;
      if (BLOCKY.test(getComputedStyle(e).display)) return e;
    }
    return null;
  }

  // 블록 안에서 그리는 요소 앞에 보이는 글이 있나(문장 가운데 표시)
  function textBefore(block, drawer) {
    var w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (drawer.contains(n)) return false;
      if (!(drawer.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)) return false;
      var p = n.parentElement;
      if (!/\S/.test(n.nodeValue) || !p || p.closest(".claim-sr") || SKIP_TEXT.test(p.tagName)) continue;
      return true;
    }
    return false;
  }

  var HTML_NS = "http://www.w3.org/1999/xhtml";

  // ── 자리 재기: 장면 효과가 지금 건 변형을 뺀 자리 ──
  // 매달기는 장이 보일 때(slidechange)와 불러온 뒤(load, 글꼴) 정한다. 그때 아직 안 들어온 글(rise 조각의 translateY, scale,
  // move)은 제자리가 아니다. 화면 사각형을 그대로 쓰면 장에 들어온 길(앞으로 넘김, 바로 열기, 뒤로)에 따라 판정이 달라져
  // 끝 화면이 길마다 달라진다(검증 2차 실측: blind-t2-k 6.canary 에서 앞 줄의 들어오기 전 조각이 아래로 내려와 둘째 줄을
  // 막아, 넘겨 온 길만 둘째 줄을 안 매달았다. scene_runtime_check R1 FAIL). 변형이 걸린 가장 가까운 요소의 배치 상자(offset,
  // 변형을 안 탄다)와 화면 상자의 가운데 차이만큼 되돌려 잰다. 장 자신의 변형(장 넘김, dive)은 배율 k 와 장 사각형이 맡는다
  function moved(e) {
    var cs = getComputedStyle(e);
    if (/^(inline|contents|none)$/.test(cs.display)) return false;   // 변형은 인라인 상자에 걸리지 않는다
    return (cs.transform && cs.transform !== "none") || (cs.translate && cs.translate !== "none") ||
      (cs.scale && cs.scale !== "none") || (cs.rotate && cs.rotate !== "none");
  }

  function makeGeo(slide) {
    var sr = slide.getBoundingClientRect();
    return { slide: slide, sr: sr, k: slide.offsetWidth ? sr.width / slide.offsetWidth : 1, cache: new Map() };
  }

  // 변형이 걸린 가장 가까운 요소(m)의 화면 상자(r)와 배치 상자(화면 좌표 x, y, w, h). 옮기기만이 아니라 배율도 되돌린다.
  // scale 효과(scale(0.9→1), 가운데 기준)와 grow-x(scaleX(0→1), 왼쪽 기준)는 가운데가 거의 안 움직이거나 왼쪽 끝이 그대로여도
  // 상자 왼쪽 끝이 제자리에서 (1 - 배율) × 폭의 절반만큼 비켜 있다. 가운데 차이만 되돌리면 넘겨 온 길에서만 글 왼쪽 끝이 오른쪽으로
  // 잡혀 카드 테두리 위에 모양을 매달았다(검증 3차: data-fx="scale"·"grow-x" 문단, scene_runtime_check R1 FAIL). 그래서 축마다
  // 배치 폭 ÷ 화면 폭으로 거꾸로 펼친다
  function shiftOf(node, geo) {
    var e = node && node.nodeType === 1 ? node : node && node.parentElement;
    var seen = [];
    var out = null;
    for (; e && e !== geo.slide && e !== document.body; e = e.parentElement) {
      if (geo.cache.has(e)) { out = geo.cache.get(e); break; }
      seen.push(e);
      if (e.namespaceURI !== HTML_NS || !moved(e)) continue;
      var b = boxIn(e, geo.slide);
      if (b) {
        var k = geo.k;
        out = { m: e, r: e.getBoundingClientRect(), x: geo.sr.left + b[0] * k, y: geo.sr.top + b[1] * k, w: (b[2] - b[0]) * k, h: (b[3] - b[1]) * k };
      }
      break;
    }
    for (var i = 0; i < seen.length; i++) geo.cache.set(seen[i], out);
    return out;
  }

  // 배율이 0 에 가까운 축(grow-x 가 막 시작한 scaleX(0))은 화면 상자로 거꾸로 펼 수 없다. 그 축은 노드를 담은 가장 가까운
  // 블록 요소(변형 요소까지)의 배치 상자로 잰다. 그 요소와 변형 요소 사이에는 변형이 없으므로(가장 가까운 변형 요소다) 배치 상자가 제자리다
  function layoutOf(node, d, geo) {
    for (var e = node && node.nodeType === 1 ? node : node && node.parentElement; e; e = e.parentElement) {
      if (e.namespaceURI === HTML_NS && (e === d.m || !/^(inline|contents|none)$/.test(getComputedStyle(e).display))) {
        var b = boxIn(e, geo.slide);
        if (b || e === d.m) return b && { left: geo.sr.left + b[0] * geo.k, right: geo.sr.left + b[2] * geo.k, top: geo.sr.top + b[1] * geo.k, bottom: geo.sr.top + b[3] * geo.k };
      }
      if (e === d.m) break;
    }
    return { left: d.x, right: d.x + d.w, top: d.y, bottom: d.y + d.h };
  }

  function settled(r, node, geo) {
    var d = shiftOf(node, geo);
    if (!d) return r;
    var R = d.r;
    var fx = R.width > 0.5 ? d.w / R.width : null;
    var fy = R.height > 0.5 ? d.h / R.height : null;
    var lo = (fx === null || fy === null) ? layoutOf(node, d, geo) : null;
    var left = fx === null ? lo.left : d.x + (r.left - R.left) * fx;
    var right = fx === null ? lo.right : d.x + (r.right - R.left) * fx;
    var top = fy === null ? lo.top : d.y + (r.top - R.top) * fy;
    var bottom = fy === null ? lo.bottom : d.y + (r.bottom - R.top) * fy;
    return { left: left, right: right, top: top, bottom: bottom, width: right - left, height: bottom - top };
  }

  // 매달 자리(글 왼쪽 끝에서 모양 폭 + 여유만큼)에 다른 글·그림·칠한 상자가 있나. 화면 좌표(장 배율이 곱해진 값),
  // 장면 효과 변형을 뺀 자리로 잰다
  function hangBlocked(block, geo, x0, x1, y0, y1) {
    var slide = geo.slide;
    var hit = false;
    var hits = function (r) {
      return r.width > 0.5 && r.height > 0.5 && r.right > x0 && r.left < x1 && r.bottom > y0 && r.top < y1;
    };
    var w = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT), n, rg = document.createRange();
    while (!hit && (n = w.nextNode())) {
      var p = n.parentElement;
      if (!/\S/.test(n.nodeValue) || !p || block.contains(p) || p.closest(".claim-sr, .notes") || SKIP_TEXT.test(p.tagName)) continue;
      rg.selectNodeContents(n);
      var rs = rg.getClientRects();
      for (var i = 0; i < rs.length && !hit; i++) hit = hits(settled(rs[i], p, geo));
    }
    if (hit) return true;
    var sr = geo.sr;
    var backdrop = function (r) { return r.width > sr.width * 0.9 && r.height > sr.height * 0.6; };   // 장을 덮는 바탕
    var media = slide.querySelectorAll("img, video, canvas, svg path, svg line, svg rect, svg circle, svg ellipse, svg polygon, svg polyline");
    for (var m = 0; m < media.length && !hit; m++) {
      if (block.contains(media[m]) || media[m].closest(".notes")) continue;
      var r = media[m].getBoundingClientRect();
      if (backdrop(r)) continue;
      hit = hits(settled(r, media[m], geo));
    }
    // 칠한 상자(바탕색·바탕 그림·테두리·그림자): 아이콘 원, 옆 카드, 색 띠. 글이 없어 위 글 검사로는 안 잡힌다(검증 2차:
    // 아이콘 원 옆 문단의 모양이 원 오른쪽 끝 위에 매달렸다). 블록을 담은 상자(조상)는 frameLeft 가 본다
    var all = slide.querySelectorAll("*");
    for (var a = 0; a < all.length && !hit; a++) {
      var e = all[a];
      if (e.namespaceURI !== HTML_NS || e.contains(block) || block.contains(e) || e.closest(".notes, .claim-sr")) continue;
      var er = e.getBoundingClientRect();
      if (backdrop(er) || !hits(settled(er, e, geo))) continue;
      hit = painted(getComputedStyle(e));
    }
    return hit;
  }

  // 화면에 칠이 보이는 상자인가(바탕색 알파 > 0, 바탕 그림, 보이는 테두리, 그림자, 윤곽선). 글만 있는 상자는 아니다
  function painted(cs) {
    if (cs.backgroundImage && cs.backgroundImage !== "none") return true;
    if (alpha(cs.backgroundColor) > 0.02) return true;
    if (cs.boxShadow && cs.boxShadow !== "none") return true;
    var sides = ["Top", "Right", "Bottom", "Left"];
    for (var i = 0; i < sides.length; i++) {
      var st = cs["border" + sides[i] + "Style"];
      if (st && st !== "none" && st !== "hidden" && parseFloat(cs["border" + sides[i] + "Width"]) > 0 && alpha(cs["border" + sides[i] + "Color"]) > 0.02) return true;
    }
    return !!(cs.outlineStyle && cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0 && alpha(cs.outlineColor) > 0.02);
  }

  // 계산된 색의 알파. rgb()·rgba()·color(... / a)·oklch(... / a) 꼴을 읽는다. 못 읽으면 보이는 색으로 본다
  function alpha(c) {
    if (!c || c === "transparent") return 0;
    var m = /\/\s*([\d.]+)(%?)\s*\)\s*$/.exec(c);
    if (m) return m[2] ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    m = /^rgba\(([^)]*)\)$/.exec(c);
    if (m) {
      var p = m[1].split(",");
      if (p.length === 4) return parseFloat(p[3]);
    }
    return 1;
  }

  // 블록이나 그 위 요소(장 아래까지)가 모양 자리(x 부터 오른쪽)를 감싸지 못하면 매달지 않는다.
  // - 제 상자 밖을 잘라 내면(clip-path, overflow) 매단 모양이 잘려 안 보인다. 표 행이 차례로 들어오는 효과(craft.js data-fx="rows")가
  //   칸을 clip-path 로 자른다(11/30 견본 덱 13장에서 모양이 사라짐).
  // - 칠한 상자(카드: 바탕색·테두리·그림자)면 모양이 그 상자 안쪽(테두리 안) 8px 안에 들어와야 한다. 아니면 모양이 카드 테두리를
  //   건너 카드 밖에 찍힌다(검증 2차: 테두리 2px·안쪽 여백 24px 카드 안 문단의 모양이 카드 왼쪽 테두리 밖 6px 까지 나갔다)
  function frameLeft(block, geo, x) {
    var k = geo.k;
    for (var e = block; e && e !== geo.slide && e !== document.body; e = e.parentElement) {
      var cs = getComputedStyle(e);
      var r = settled(e.getBoundingClientRect(), e, geo);
      var clips = (cs.clipPath && cs.clipPath !== "none") || (cs.overflowX && cs.overflowX !== "visible");
      if (clips && r.left > x - 0.5) return true;
      if (painted(cs) && r.left + (parseFloat(cs.borderLeftWidth) || 0) * k + 8 * k > x) return true;
    }
    return false;
  }

  function clearHang(el) {
    var old = el.__cgHang;
    if (old) {
      old.removeAttribute("data-cg-hang");
      old.style.removeProperty("--cg-hang");
    }
    el.__cgHang = null;
  }

  // 글줄 맨 앞 모양을 왼쪽 여백에 매단다. 매달 수 없으면 글 앞 칸을 차지한다(v1.1 과 같다)
  function placeHang(el) {
    var host = el.__cgHost;
    var block = null;
    var hang = 0;
    if (host && host.isConnected && host.getAttribute("data-cg") && !host.closest(".claim-key, .vis, figure[data-vis]")) {
      var drawer = drawerOf(host);
      var bs = getComputedStyle(drawer, "::before");
      hang = parseFloat(bs.width) + parseFloat(bs.marginRight);
      var t = firstText(host);
      if (bs.content !== "none" && hang > 0 && t && host.getClientRects().length) {
        block = lineBlock(drawer);
        if (block && (!block.contains(t) || textBefore(block, drawer))) block = null;
      }
      if (block) {
        var cs = getComputedStyle(block);
        var align = cs.textAlign;
        if (cs.direction !== "ltr" || !(align === "start" || align === "left" || align === "justify" || align === "-webkit-left")) block = null;
      }
      if (block) {
        var geo = makeGeo(block.closest(".slide") || deckRoot());
        var sr = geo.sr;
        var k = geo.k;
        var br = settled(block.getBoundingClientRect(), block, geo);
        var left = br.left + (parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)) * k;
        // 첫 줄 높이는 블록 상자에서 잰다(들어오기 전 조각은 아래로 내려가 있어 글 사각형으로는 줄을 잘못 잡는다)
        var lh = parseFloat(cs.lineHeight);
        if (!isFinite(lh)) lh = parseFloat(cs.fontSize) * 1.2;
        var top = br.top + (parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop)) * k;
        // 모양과 남의 글 사이는 모양과 제 글 사이의 1.5배 이상(모양이 제 글에 붙어 읽힌다), 장 왼쪽 끝에서 8px 이상
        var gap = parseFloat(bs.marginRight) || 0;
        var room = (hang + Math.max(16, gap * 1.5)) * k;
        // 매달 자리의 오른쪽 끝은 글 왼쪽 끝 1px 앞이다. 같은 기준선에서 시작하는 위아래 줄의 글(x=119.996 같은 소수점 차이)은
        // 여백에 있는 글이 아니다(검증 2차 실측: 앞 줄 글이 0.004px 걸려 둘째 줄을 막았다)
        if (left - hang * k - 8 * k < sr.left || frameLeft(block, geo, left - hang * k) || hangBlocked(block, geo, left - room, left - k, top, top + lh * k)) block = null;
      }
    }
    if (el.__cgHang && el.__cgHang !== block) clearHang(el);
    if (block) {
      block.setAttribute("data-cg-hang", "");
      block.style.setProperty("--cg-hang", (Math.round(hang * 100) / 100) + "px");
      el.__cgHang = block;
    }
    syncSr(el);
    return block;
  }

  // 화면 읽기용 상태 낱말(.claim-sr)은 position:absolute 라 제 정적 위치에 놓인다. 매단 블록에서 그 낱말이 모양을 그리는 요소
  // 밖에, 그 앞에 있으면(쪼갠 글의 첫 조각·표 행 감싸개가 모양을 맡을 때) 첫 줄 내어 쓰기를 받아 글 왼쪽 끝보다 --cg-hang 만큼
  // 왼쪽에 놓인다. 보이지 않지만 글 왼쪽 끝을 재는 도구(scene_runtime_check R5)가 그 자리를 글 끝으로 읽어 맞는 장을 실패시켰다.
  // data-cg-pre 를 달면 certainty.css 가 글 왼쪽 끝으로 되돌린다. 모양을 그리는 요소 안에 있으면 ::before 뒤라 이미 글 끝에 있다.
  // 쪼개면 모양을 그리는 요소가 바뀌므로 첫 조각을 다시 고를 때(markLeads)도 부른다
  function syncSr(el) {
    var sr = findSr(el);
    if (!sr) return;
    var block = el.__cgHang, host = el.__cgHost;
    var pre = !!(block && block.isConnected && host && host.isConnected && block.contains(sr) && !drawerOf(host).contains(sr));
    if (pre) sr.setAttribute("data-cg-pre", "");
    else sr.removeAttribute("data-cg-pre");
  }

  function placeHangs(root) {
    claimEls(root || document).forEach(function (el) {
      try { placeHang(el); } catch (err) { console.error("[certainty] hang", err); }
    });
  }

  // ── 범례 ────────────────────────────────────────────────────────────

  function usedIn(root) {
    var seen = {};
    claimEls(root).forEach(function (el) {
      var s = norm(el.getAttribute("data-claim"));
      if (s) seen[s] = 1;
    });
    return STATES.filter(function (s) { return seen[s]; });
  }

  function fillKey(key) {
    var scope = (key.getAttribute("data-scope") || "deck").toLowerCase();
    var root = scope === "slide" ? (key.closest(".slide") || deckRoot()) : deckRoot();
    var list = (key.getAttribute("data-show") || "").toLowerCase() === "all" ? STATES.slice() : usedIn(root);
    var old = key.querySelector(":scope > .claim-key-list");
    var sig = list.join(" ") + "|" + STATES.map(function (s) { return labelOf(s, key); }).join("|");
    if (old && old.getAttribute("data-sig") === sig) return list;
    var box = document.createElement("span");
    box.className = "claim-key-list";
    box.setAttribute("role", "list");
    box.setAttribute("data-sig", sig);
    list.forEach(function (s, i) {
      var it = document.createElement("span");
      it.className = "claim-key-i";
      it.setAttribute("role", "listitem");
      it.setAttribute("data-cg", s);
      it.textContent = labelOf(s, key);
      box.appendChild(it);
      if (i < list.length - 1) box.appendChild(document.createTextNode(" "));
    });
    if (old) key.replaceChild(box, old);
    else key.appendChild(box);
    if (!key.hasAttribute("aria-label")) key.setAttribute("aria-label", key.getAttribute("data-title") || "확실성 표시");
    var empty = list.length === 0;
    key.classList.toggle("is-empty", empty);
    if (empty) key.setAttribute("hidden", "");
    else key.removeAttribute("hidden");
    key.setAttribute("data-states", list.join(" "));
    return list;
  }

  // ── 모서리 범례 비키기 ──────────────────────────────────────────────
  // 결정 open_items_decided.legend_gap: 범례 상자는 쪽번호·머리줄·HUD 에서 40px 이상. certainty.css 의 기본 자리는
  // 키트 테마의 머리·꼬리 글 크기로 셈한 값이라, 진행 축(spine.js, 아래 80px 에 높이 36~80px)이나 더 큰 꼬리 글을 쓰는 덱에서는
  // 범례가 그 위에 겹쳤다(레시피 시험 덱 data-spine: '연도' 축 이름이 '확인된 사실' 위에 찍힘). 그려진 자리를 재서 40px 밖으로 옮긴다.
  // 작성자가 --claim-key-y 나 style 로 자리를 정했으면 건드리지 않는다(런타임 검사 R7 이 알린다).
  var KEY_CLEAR = 40;

  // 장 안 배치 좌표(장 왼쪽 위가 0, 디자인 px). offset 값은 변형(장 넘김의 translate, 들어오기 효과)을 타지 않는다.
  // 화면 사각형으로 재면 장이 넘어가는 중이거나 지난 장(translateY -28px)일 때 값이 달라져
  // 범례 자리가 앞서 본 장에 따라 달라졌다(런타임 검사 R1 뒤로 길, 레시피 덱 4장)
  function boxIn(e, slide) {
    var x = 0, y = 0;
    for (var n = e; n && n !== slide; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
      if (!n.offsetParent) return null;
    }
    return [x, y, x + e.offsetWidth, y + e.offsetHeight];
  }

  // 장 밖(무대 .stage)에 하나 있는 HUD·진행 축의 자리를 장 좌표로. 장의 배치 부모(main.deck)는 장 넘김 변형을 타지 않고
  // 무대와 같은 원점·폭이라, 그 화면 사각형을 기준으로 배율을 나눈다
  function boxOnStage(e, slide) {
    var stage = slide.offsetParent;
    if (!stage) return null;
    var s = stage.getBoundingClientRect(), r = e.getBoundingClientRect();
    var k = stage.offsetWidth ? s.width / stage.offsetWidth : 1;
    if (!(r.width > 0 && r.height > 0)) return null;
    return [(r.left - s.left) / k - slide.offsetLeft, (r.top - s.top) / k - slide.offsetTop, (r.right - s.left) / k - slide.offsetLeft, (r.bottom - s.top) / k - slide.offsetTop];
  }

  // 장 하나의 덱 꼬리·머리 요소. HUD·진행 축은 덱에 하나라 장마다 켜고 끄는 상태(is-hidden, is-off)는 보지 않고 늘 있다고 본다
  // (장이 보일 때마다 범례가 뛰지 않게)
  function chromeBoxes(slide) {
    var out = [];
    Array.prototype.forEach.call(slide.querySelectorAll(":scope > .slide-num, :scope > .slide-chrome, .spine-print"), function (e) {
      if (getComputedStyle(e).display === "none" || !(e.textContent || "").trim()) return;
      var b = boxIn(e, slide);
      if (b && b[2] > b[0] && b[3] > b[1]) out.push(b);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".scene-hud, .spine"), function (e) {
      if (getComputedStyle(e).display === "none") return;
      var b = boxOnStage(e, slide);
      if (b) out.push(b);
    });
    return out;
  }

  function clearKey(key) {
    var pos = (key.getAttribute("data-pos") || "").toLowerCase();
    if (!/^(bl|br|tl|tr)$/.test(pos)) return;
    var side = pos.charAt(0) === "b" ? "bottom" : "top";
    if (key.__cgMoved) key.style.removeProperty(side);
    key.__cgMoved = false;
    if (key.style.getPropertyValue(side) || getComputedStyle(key).getPropertyValue("--claim-key-y").trim()) return;
    if (key.hidden || key.classList.contains("is-empty")) return;
    var slide = key.closest(".slide");
    if (!slide) return;
    var kb = boxIn(key, slide);
    if (!kb || !(kb[2] > kb[0] && kb[3] > kb[1])) return;
    var H = slide.offsetHeight;
    var need = null;
    chromeBoxes(slide).forEach(function (b) {
      var dx = Math.max(0, kb[0] - b[2], b[0] - kb[2]);
      var dy = Math.max(0, kb[1] - b[3], b[1] - kb[3]);
      if (dx >= KEY_CLEAR || Math.sqrt(dx * dx + dy * dy) >= KEY_CLEAR) return;
      // 아래 범례는 장 아래 반쪽의 꼬리(쪽번호, HUD, 진행 축) 위로, 위 범례는 위 반쪽의 머리줄 아래로 간다.
      // 진행 축은 범례와 겹쳐 있어(가운데가 범례 위 끝보다 위) 겹침 여부로 위아래를 가르면 못 잡는다
      if (side === "bottom" && b[1] > H / 2) need = need === null ? b[1] - KEY_CLEAR : Math.min(need, b[1] - KEY_CLEAR);
      if (side === "top" && b[3] < H / 2) need = need === null ? b[3] + KEY_CLEAR : Math.max(need, b[3] + KEY_CLEAR);
    });
    if (need === null) return;
    key.style.setProperty(side, Math.ceil(side === "bottom" ? H - need : need) + "px");
    key.__cgMoved = true;
  }

  function clearKeys() {
    Array.prototype.forEach.call(document.querySelectorAll(".claim-key[data-pos]"), function (key) {
      try { clearKey(key); } catch (err) { console.error("[certainty] key", err); }
    });
  }

  // ── 과장 고지 ────────────────────────────────────────────────────────

  function discloseText(v) {
    var parts = String(v || "").split("|").map(function (t) {
      t = t.trim();
      var key = t.toLowerCase();
      return Object.prototype.hasOwnProperty.call(DISCLOSE_WORD, key) ? DISCLOSE_WORD[key] : t;
    }).filter(Boolean);
    return parts.length ? parts.join(" · ") : "예시";
  }

  // 자식을 못 담는 그림은 같은 자리를 차지하는 감싸개 안에 넣는다. 화면 배치 속성은 감싸개가 넘겨받는다
  function hostFor(el) {
    if (!REPLACED.test(el.tagName)) return el;
    var parent = el.parentElement;
    if (parent && parent.classList.contains("disclose-wrap")) return parent;
    var cs = getComputedStyle(el);
    var wrap = document.createElement(cs.display === "block" || cs.display === "flex" || cs.display === "grid" ? "div" : "span");
    wrap.className = "disclose-wrap";
    wrap.style.display = cs.display === "inline" ? "inline-block" : cs.display === "none" ? "block" : cs.display;
    if (cs.position === "absolute" || cs.position === "fixed") {
      // 왼쪽·위만 넘긴다. 계산된 right·bottom 은 지금 창 폭으로 풀린 값이라 같이 넘기면 감싸개가 늘어난다(1280 창에서 실측)
      ["position", "left", "top", "zIndex"].forEach(function (p) { wrap.style[p] = cs[p]; });
      el.style.position = "relative";
      el.style.left = el.style.top = el.style.right = el.style.bottom = "auto";
      // 위치를 넘겨받은 감싸개 안에서는 그림이 왼쪽 위에 붙는다
      el.style.display = "block";
    }
    parent.insertBefore(wrap, el);
    wrap.appendChild(el);
    return wrap;
  }

  function placeDisclose(el) {
    var text = discloseText(el.getAttribute("data-disclose"));
    var pos = (el.getAttribute("data-disclose-pos") || "tr").toLowerCase();
    if (!POS[pos]) pos = "tr";
    var host = hostFor(el);
    var lab = host.querySelector(":scope > .disclose");
    if (!lab) {
      lab = document.createElement("span");
      lab.className = "disclose no-split";
      lab.setAttribute("role", "note");
      lab.id = "disclose-" + (++seq);
      host.appendChild(lab);
      var by = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (by.indexOf(lab.id) < 0) { by.push(lab.id); el.setAttribute("aria-describedby", by.join(" ")); }
    }
    if (lab.textContent !== text) lab.textContent = text;
    lab.setAttribute("data-pos", pos);
    return { el: el, text: text, pos: pos, label: lab };
  }

  // ── 실행 ────────────────────────────────────────────────────────────

  var warnedSvg = typeof WeakSet === "function" ? new WeakSet() : null;

  function refresh() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-claim]"), function (el) {
      if (isSlide(el)) return;
      if (inSvg(el)) {
        // SVG 안에는 ::before 도 HTML 글도 못 넣는다. 표시·범례에서 빼고 한 번 알린다
        if (warnedSvg && !warnedSvg.has(el)) {
          warnedSvg.add(el);
          console.warn("[certainty] SVG 요소의 data-claim 은 표시하지 않고 범례에도 세지 않는다. 모양을 SVG 로 그리고 숨은 <span data-claim> 을 두거나(vis-compare2), data-claim-state 를 쓴다", el);
        }
        return;
      }
      decorateClaim(el);
    });
    Array.prototype.forEach.call(document.querySelectorAll("aside.claim-key, .claim-key"), fillKey);
    Array.prototype.forEach.call(document.querySelectorAll("[data-disclose]"), placeDisclose);
    // 안쪽 주장이 바깥 주장보다 늦게 표시를 받으므로 첫 조각은 다 단 뒤에 한 번 더 고른다
    markLeads();
    placeHangs(document);
    clearKeys();
    document.documentElement.classList.add("certainty-ready");
  }

  // scene.js 는 장이 처음 보일 때 글을 쪼갠다. 쪼갠 직후(같은 작업의 마이크로태스크, 화면에 그리기 전)
  // 첫 조각을 다시 골라 모양이 한 프레임도 글보다 먼저 나오지 않게 한다. 조각(.fx-p, .fx-w)이 들어온 기록만 본다
  function watchSplits() {
    if (typeof MutationObserver !== "function") return;
    var mo = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var add = records[i].addedNodes;
        for (var j = 0; j < add.length; j++) {
          var n = add[j];
          if (n.nodeType === 1 && n.classList && (n.classList.contains("fx-p") || n.classList.contains("fx-w"))) {
            markLeads();
            return;
          }
        }
      }
    });
    mo.observe(deckRoot(), { childList: true, subtree: true });
  }

  function audit() {
    var claims = [];
    var invalid = [];
    claimEls(document).forEach(function (el) {
      var raw = el.getAttribute("data-claim");
      var s = norm(raw);
      var slide = el.closest(".slide");
      var row = { state: s, raw: raw, text: readable(el, false), slide: slide ? (slide.getAttribute("data-id") || "") : "" };
      row.hang = !!el.__cgHang;
      if (s) claims.push(row);
      else invalid.push(row);
    });
    svgClaimEls(document).forEach(function (el) {
      var slide = el.closest(".slide");
      invalid.push({ state: norm(el.getAttribute("data-claim")), raw: el.getAttribute("data-claim"), text: (el.textContent || "").trim(),
                     slide: slide ? (slide.getAttribute("data-id") || "") : "", why: "svg" });
    });
    // 그림 속 상태(SVG data-claim-state): 모양 대신 글과 테두리로 적어 범례에 세지 않는다. 도구가 볼 수 있게 따로 적는다
    var figures = Array.prototype.map.call(document.querySelectorAll("[data-claim-state]"), function (el) {
      var slide = el.closest(".slide");
      var fig = el.closest("[data-vis]");
      return { state: norm(el.getAttribute("data-claim-state")) || el.getAttribute("data-claim-state"), vis: fig ? fig.getAttribute("data-vis") : "",
               slide: slide ? (slide.getAttribute("data-id") || "") : "", inLegend: false };
    });
    var keys = Array.prototype.map.call(document.querySelectorAll(".claim-key"), function (k) {
      return { scope: k.getAttribute("data-scope") || "deck", states: (k.getAttribute("data-states") || "").split(" ").filter(Boolean), hidden: k.hasAttribute("hidden") };
    });
    var disclosures = Array.prototype.map.call(document.querySelectorAll(".disclose"), function (d) {
      return { text: d.textContent, pos: d.getAttribute("data-pos") };
    });
    return { claims: claims, used: usedIn(deckRoot()), invalid: invalid, legends: keys, disclosures: disclosures, figures: figures };
  }

  window.DeckCertainty = {
    version: "1.2.1",
    states: STATES.slice(),
    labels: labels,
    refresh: refresh,
    audit: audit
  };

  function boot() {
    try { refresh(); } catch (err) { console.error("[certainty]", err); }
    try { watchSplits(); } catch (err) { console.error("[certainty]", err); }
    // scene.js 가 이 파일보다 먼저 쪼갰으면 이름을 다시 맞춘다. 장이 처음 보일 때 쪼개므로 넘길 때마다 가볍게 본다
    document.addEventListener("slidechange", function () {
      setTimeout(function () {
        claimEls(document).forEach(function (el) {
          var s = norm(el.getAttribute("data-claim"));
          if (s && el.closest(".fx-split")) fixName(el, s);
        });
        markLeads();
        // 매달 자리는 둘레 글·그림에 따라 정한다. 그림(vis)과 글꼴이 다 그려진 뒤의 지금 장을 다시 본다
        var cur = document.querySelector(".slide.is-current");
        if (cur) placeHangs(cur);
        clearKeys();
      }, 0);
    });
    // 그림 원형(vis.js 등)·쪽번호(stage.js)·HUD(scene.js)·진행 축(spine.js)은 이 파일 뒤에 생기고 글꼴은 늦게 온다. 다 온 뒤 한 번 더 고른다
    var late = function () { placeHangs(document); clearKeys(); };
    window.addEventListener("load", late);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(late);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
