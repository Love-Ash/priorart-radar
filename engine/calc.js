/*
  셈과 가정 바꾸기 (calc.js v1.3, 2026-11-30 PK2-CALC, 읽기·장부 대조 LEFT-CALC 1·2차). classic script, 의존성 없음. calc.css 와 짝이다.

  왜 있나
  - 결과 숫자가 곱셈·나눗셈으로 나온 것이면 그 식이 화면에 있어야 믿는다. 손으로 적은 결과는 틀리기 쉬우니
    결과는 엔진이 계산하고, 손으로 적은 값이 다르면 화면과 콘솔에 알린다(정직한 차트: 합계는 엔진이, 두 번 적지 않는다).
  - 한 가정이 결론을 바꾸는 이야기는 문장 안의 낱말과 결과 숫자가 비트마다 바뀌어야 들린다. 경우는 비트의 순수 함수다.

  1) 식 한 줄: <figure class="vis" data-vis="calc" data-w="1600" data-h="300" [data-b="0"] [data-step="1"] [data-calc-fly]>
       <script type="application/json">{"terms":[{"label","v","unit","claim"?}], "ops":["÷","÷"],
         "result":{"label","unit","dec"?,"v"?,"claim"?}, "round"?: "half-up"|"half-even", "note"?}</script></figure>
     - vis.js 뒤에 이 파일을 부른다(DeckVis.define("calc")). vis.js 의 data-w/data-h/data-b/note 계약을 그대로 쓴다.
     - ops 는 × ÷ + − (또는 * x / -). 길이는 항 수 − 1. 결과는 곱셈·나눗셈 먼저의 수학 순서로 계산하고 result.dec 자리(기본 0)에서
       반올림한다(기본 half-up). 반올림으로 값이 바뀌었으면 결과 밑에 반올림 규칙 한 줄을 적는다.
     - result.v 를 적었는데 반올림 뒤 계산과 다르면 그림 밑에 '적은 값 X ≠ 계산 Y' 를 적고 console.error. 화면 결과는 계산값이다.
       0 으로 나누면 결과 자리에 '?', 그림 밑에 오류 글, console.error. ops 길이가 틀리거나 모르는 연산이면 같다.
     - data-step="k" 이면 항이 비트마다 k 개씩 들어오고(연산 기호는 뒤 항과 같이), 결과는 그다음 비트에 센다.
       없으면 모든 항이 data-b 비트에 0.12초 간격으로 들어오고 같은 비트에 결과가 센다.
     - 결과 세기 0.9초(scene.js count, data-to 는 계산값). data-calc-fly 를 달면 항 값의 사본이 결과 자리로 0.6초 io3 로 날아가고
       (항 사이 0.12초) 다 닿은 뒤 센다. 끝 상태에는 사본이 없다(인쇄에서도 없다).
     - claim 이 fact 가 아닌 항이 있으면 결과도 가장 덜 확실한 상태(fact < estimate < assume < unknown)의 모양이다.
       값 글에 data-claim 을 달아 certainty.js 가 있으면 그 모양을, 없으면 calc.css 의 같은 모양을 그린다.
     - 항이 다섯을 넘으면 console.warn(두 줄로 나눈다). 식이 그림 폭보다 넓으면 글 크기를 0.6배까지 줄여 맞추고, 그래도 넘으면 console.warn.
     - 식 한 줄은 끝까지 남는다(내보내기·정지·움직임 줄이기·인쇄는 scene.js 가 끝 상태를 그린다).
  2) 가정 바꾸기: 감싸개 data-whatif="0:base; 1:alt" [data-whatif-names="base:이름; alt:이름"] [data-whatif-live]
       안쪽 <b data-var="err" data-values="base:±7%p|alt:±2%p" [data-nums="base:7|alt:2"]>±7%p</b>
            <b data-derive data-values="base:38|alt:51" data-unit="%" [data-dec="0"]>38</b>  또는  data-derive="100 - err * 3"
       <p data-whatif-ledger [="#감싸개id"] [data-b="2"]></p>  경우 장부. 비어 있으면 '±7%p → 38% · ±2%p → 51%' 로 채운다.
       <div data-whatif-ctl [="#감싸개id"]><button data-whatif-go="alt">…</button></div>  화면 모드 단추.
     - 경우는 비트의 순수 함수다. DeckBeat.watch(beat.js) 로 비트를 받아 그 비트의 경우(그 비트 이하의 마지막 열쇠)를 그린다.
       deck:beat 를 직접 듣지 않는다. beat.js 가 없으면 console.error 한 줄을 내고 마지막 열쇠의 경우로 그린다.
     - 바뀌는 칸은 모든 경우의 글을 한 칸(inline-grid)에 겹쳐 두고 지금 경우만 보인다. 칸 폭이 가장 긴 경우의 폭으로 고정되어
       문장이 다시 줄바꿈되지 않는다(tabular-nums). 바꿈 0.4초: 나가는 글 0.25초, 들어오는 글 0.15초 뒤 0.25초. 파생 숫자는 0.9초 센다.
     - data-derive="식" 은 eval 없는 작은 파서로 계산한다. 쓸 수 있는 것은 숫자, data-var 이름(그 경우 글의 수 또는 data-nums),
       + − × ÷ * / ( ). 그 밖의 이름(window 등), 함수 호출, 점·괄호 접근은 거부하고 console.error.
       data-var 글의 수는 그 글을 읽는 사람이 읽는 수다. 못 읽으면 거부하고 다른 수로 셈하지 않는다(꼴 목록은 readNum 머리말):
       글에 숫자가 하나, 세 자리 묶음 쉼표만, 점 하나('.5%' 0.5, '-.5%' -0.5), 지수 표기('1e3' 1000), 전각 숫자는 같은 수.
       부호는 숫자 바로 앞의 - − – ﹣ － ▼ ▽ ↓ (빼기), + ＋ ↑ (더하기)이고 ± ∓ 는 크기만 읽는다. 숫자 바로 앞이 아닌 곳의 부호 글자
       ('매출-3%', '5+')가 있으면 거부한다.
       ▲ △ 는 부호로 읽지 않고 거부한다: 한국 재무제표에서 △3·▲3 은 보통 음수(−3)이고 시세 글에서는 오름이라 글만으로 부호를 정하지 못한다.
       숫자 곁 낱말은 닫힌 목록(calc.js UNIT_OK·PART_OK·PRE_OK·POS_OK: 숫자 뒤의 '원' '명' '%p' 같은 단위와 '이면' '에서' 같은 조사,
       숫자 앞의 '약' '연' 'USD', 앞뒤의 '증가' '인상' 'up' 같은 오름 낱말)에 있을 때만 읽는다. 그 밖의 낱말은 무엇이든 거부한다. 부호를 바꾸는 낱말은 닫힌 목록으로
       다 적을 수 없기 때문이다('3% 할인', '3% 줄이면', 'cut by 3%', '3%p 낮춘', '마이너스 3' 을 +3 으로 셈하지 않는다.
       '가격 3,000원' 의 '가격', '3% 미만' 의 '미만' 도 거부한다). 괄호 수 '(3)' '【3】'(회계 음수, 어느 괄호든), 자리 단위('1.25만', '3억', '3k', '3万'),
       숫자 둘('3~5%', '1:2', 'v1.0.3', '3,5명')도 거부한다. 숫자 곁 기호도 닫힌 목록(SYM_OK: % ‰ 문장 부호, ± ≈ ~ < > ≤ ≥ =,
       ℃ ㎞ 같은 단위 기호, 화폐 기호, 괄호·따옴표)에 있을 때만 읽는다. '🔻3%' '⬇3' '↘3' '➖3' 같은 그 밖의 기호는 거부한다.
       '0,500'(0 으로 시작하는 쉼표 묶음)과 '15.000원'(점 뒤 세 자리에 돈·개수 단위)은 천 단위인지 소수인지 글이 정하지 않아 거부한다.
       손으로 적은 장부에 셈 과정('100 − 7×3 = 79')이나 연도('2026년 기준')를 넣으면 그 숫자가 칸이 아니라서 장부 밑에 오류 글이 붙는다.
       틀린 셈이라는 뜻이 아니라 엔진이 대조하지 못한다는 뜻이고, 장부를 비워 두면 엔진이 채운다. 낱말이 든 글, 거부한 글을 식에 쓰는 안전한 길은 data-nums="경우:수" 로
       부호와 수를 적는 것이다(예 data-values="base:3% 할인|alt:△3%p" data-nums="base:-3|alt:-3"). 거부한 글은 그 이름을 쓰는 식이
       있을 때 console.warn, 그 경우 결과는 '?', 장부 밑 오류 글, console.error.
     - 셈을 못 한 경우(거부한 식, 0 으로 나눔, 숫자 글이 아닌 data-values)는 결과 자리에 '?', 장부 밑에 오류 글, console.error.
       저자가 적은 원래 글로 돌아가지 않는다.
     - data-dec 가 없는 식 결과는 나누어떨어지는 가장 작은 자리(0.3 × 1 → 0.3), 없으면 유효 숫자 둘(1000 ÷ 3 → 333, 0.1 ÷ 3 → 0.033).
       반올림이 값을 바꾸면 장부 밑에 반올림 규칙 한 줄. 0 이 아닌 값이 0 으로 보이면(data-dec 가 작다) console.warn.
     - 손으로 쓴 장부는 엔진 계산값을 경우 순서대로 숫자 낱말로 담아야 하고(글 조각이 아니다: 계산 20 은 장부의 200 과 다르다),
       그 밖의 숫자 낱말은 그 경우의 가정 낱말 글·data-nums·경우 이름의 숫자여야 한다(값으로 견준다: '1,000원' 을 '1000원' 으로 써도 같다).
       장부를 경우 순서대로 토막 내 토막마다 숫자가 모두 그 경우의 자리에 놓여야 통과한다. 계산값이 없거나, 경우 순서와 다른 자리에만
       있거나, 어느 경우의 값도 아닌 숫자('10 → 200 · 20 → 40' 의 200)가 있으면 장부 밑 오류 글과 console.error.
     - 식 그림의 항 v, result.v, data-values, data-nums 는 숫자 글 그대로여야 한다('1.25만', '1.2.3' 은 거부. 쉼표는 세 자리 묶음만).
     - data-whatif-live: 화면 모드(mode=screen, 정지 아님)에서만 [ 와 ] 키(그 장의 앞·뒤 경우)와 단추가 경우를 바꾼다.
       숫자 키는 쓰지 않는다(stage.js 장 번호 입력). 단계가 바뀌면(넘김·되돌림) 그 비트의 경우로 돌아간다.
       단추 묶음은 포인터가 그 장 위에서 움직이거나 포커스가 들어오면 보이고 3초 뒤 숨는다(발표 화면·내보내기 그림에 단추가 남지 않게).
       내보내기·정지·인쇄·live 없음에서는 단추를 감춘다.
     - 장부 요소가 없으면 console.warn. 장부에 data-b 만 있고 data-fx 가 없으면 fade 를 단다(그 비트에 나타난다).

  공개 API: window.DeckCalc = { version, compute(terms, ops) → {ok, v, error}, round(v, dec, mode), parse(expr, names), evaluate(expr, vars),
             readNumber(text) → {v, dec, why}(가정 낱말 읽기. 못 읽으면 v NaN, why 에 까닭), strictNumber(v) → 수 또는 NaN,
             caseOf(wrapper), cases(wrapper), setCase(wrapper, name), defaults }
*/
(function () {
  "use strict";

  if (window.DeckCalc) return;

  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();

  // ── 기본값(1920x1080 내보내기로 확인, tools/test_calc.py 머리말과 built.json defaults_verified) ──
  var TERM_MAX = 5;          // 항 수 상한(넘으면 경고). 1600 폭 그림에서 다섯 항 + 결과가 0.6배 아래로 줄지 않고 든다
  var REVEAL = 0.6;          // 항 하나가 들어오는 길이(vis.js REVEAL 과 같다)
  var STAGGER = 0.12;        // 같은 비트에 들어오는 항 사이, 날기 사본 사이
  var COUNT = 0.9;           // 결과 세기(r3-count-to-real-number)
  // 비트가 2.4초 이상이면 기준값 굴리기(scene.js count-base 와 같은 값, D02): 앞 경우 값이 0.70초 더 서 있다가 1.9초에 굴러 앉는다
  var BASE_MIN = 2.4, BASE_HOLD = 0.7, BASE_ROLL = 1.9;
  var FLY = 0.6;             // 날기 한 사본의 길이(port_plan calc_fly). 사본은 떠나며 나타나고 닿으며 사라진다(calc.css)
  var FIT_MIN = 0.6;         // 넓은 식을 줄이는 하한
  var SWAP_OUT = 0.25;       // 가정 바꾸기: 나가는 글(calc.css 와 같은 값)
  var SWAP_IN_DELAY = 0.15;  // 들어오는 글이 기다리는 길이. 바꿈 전체 0.4초
  var CTL_HIDE_MS = 3000;    // 단추 묶음이 숨기까지

  var RANK = { fact: 0, estimate: 1, assume: 2, unknown: 3 };
  var CLAIM_WORD = { fact: "확인된 사실", estimate: "추정", assume: "가정", unknown: "모름" }; // certainty.js 기본 이름표와 같다
  var CLAIM_ALIAS = {
    fact: "fact", known: "fact", measured: "fact", confirmed: "fact",
    estimate: "estimate", est: "estimate", hypo: "estimate", inferred: "estimate",
    assume: "assume", assumption: "assume", assumed: "assume",
    unknown: "unknown", unk: "unknown"
  };

  // ── 작은 도구 ────────────────────────────────────────────────────────

  // 비트 길이 같은 엔진 값을 읽는 너그러운 읽기. 저자가 적은 셈 값(항, 결과, 경우 값)에는 쓰지 않는다(strictNum)
  function num(v, d) {
    var n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
    return isFinite(n) ? n : d;
  }

  // 저자가 적은 셈 값은 숫자 글 그대로여야 한다. parseFloat 는 앞의 숫자만 읽어 '1.25만' 을 1.25 로, '1.2.3' 을 1.2 로 셈하면서
  // 화면에는 다른 글(1, 1)을 그렸다(2026-11-30 verify2 h9·h10, 오류 표시 없음). 숫자 글이 아니면 NaN 을 돌려 셈을 거부하게 한다.
  // 쉼표는 세 자리 묶음일 때만 받는다. 맨 앞 빼기 기호는 - 와 − (U+2212), – (U+2013) 를 받는다. 지수 표기(5e-7)를 받는다
  // 쉼표 묶음의 첫 묶음은 0 으로 시작하지 않는다. '0,500' 은 천 단위(500)가 아니라 소수 쉼표(0.5)로 읽는 사람이 있어
  // 한 수로 정하지 못한다(2026-11-30 reverify CALC: '0,500' × 100 을 50,000 으로 셈했다). '01,234' '001,000' 도 같다
  var NUM_TEXT = /^[-+]?(?:[1-9]\d{0,2}(?:,\d{3})+|\d+|(?=\.\d))(?:\.\d+)?(?:e[-+]?\d+)?$/i;
  function strictNum(v) {
    if (typeof v === "number") return isFinite(v) ? v : NaN;
    if (typeof v !== "string") return NaN;
    var s = v.trim().replace(/^[−–]/, "-");
    if (!s || !NUM_TEXT.test(s)) return NaN;
    var t = s.replace(/,/g, "");
    // 배정밀도가 글의 수를 그대로 담지 못하면 셈이 다른 수로 된다('9007199254740993' 이 ...992 로). readNum 의 SIG_MAX 와 같은 15자리
    var mant = t.replace(/^[-+]/, "").split(/e/i)[0].replace(".", "").replace(/^0+/, "").replace(/0+$/, "");
    if (mant.length > 15 && !(/^[-+]?\d+$/.test(t) && Number.isSafeInteger(Number(t)))) return NaN;
    var n = Number(t);
    return isFinite(n) ? n : NaN;
  }

  function shownValue(v) {
    return typeof v === "string" ? "'" + v + "'" : String(v);
  }

  function fmt(v, dec) {
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }

  // 적은 값의 소수 자리 수. 화면 글이 셈에 쓰는 값과 같아야 하니 자르지 않는다(0.00005 가 0.0001 로 보이면 식이 거짓이 된다).
  // 5e-7 같은 지수 표기도 자리를 센다. DEC_MAX 를 넘으면 그 자리에서 반올림해 보이고 lost 를 참으로 돌려준다
  var DEC_MAX = 10;
  function decInfo(v) {
    var s = String(v).trim().replace(/^[−–]/, "-").replace(/,/g, "");
    var m = /^[-+]?\d*(?:\.(\d+))?(?:e([-+]?\d+))?$/i.exec(s);
    if (!m) {
      var n = Number(v);
      if (!isFinite(n)) return { dec: 0, lost: false };
      m = /^[-+]?\d*(?:\.(\d+))?(?:e([-+]?\d+))?$/i.exec(String(n));
      if (!m) return { dec: 0, lost: false };
    }
    var d = (m[1] ? m[1].length : 0) - (m[2] ? parseInt(m[2], 10) : 0);
    d = Math.max(0, d);
    return { dec: Math.min(d, DEC_MAX), lost: d > DEC_MAX };
  }

  function decOfValue(v) {
    return decInfo(v).dec;
  }

  function isStill() {
    return MODE === "export" || MODE === "presenter" || params.get("still") === "1" ||
      document.documentElement.classList.contains("mode-export") ||
      !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // 반올림. half-up 은 0.5 를 0 에서 먼 쪽으로, half-even 은 짝수 쪽으로. 부동소수 잔차(1.005 → 1.00499…)를 상대 1e-9 로 다룬다
  function round(v, dec, mode) {
    if (!isFinite(v)) return v;
    dec = Math.max(0, Math.min(10, parseInt(dec, 10) || 0));
    var m = Math.pow(10, dec);
    var sign = v < 0 ? -1 : 1;
    var y = Math.abs(v) * m;
    var fl = Math.floor(y);
    var frac = y - fl;
    var eps = 1e-9 * Math.max(1, y);
    var r;
    if (Math.abs(frac - 0.5) <= eps) r = mode === "half-even" ? (fl % 2 === 0 ? fl : fl + 1) : fl + 1;
    else r = frac > 0.5 ? fl + 1 : fl;
    var out = sign * r / m;
    return out === 0 ? 0 : out; // -0 을 0 으로
  }

  function roundText(dec, mode) {
    var place = ["첫째", "둘째", "셋째", "넷째", "다섯째"][Math.min(4, dec)] || (dec + 1) + "번째";
    return "소수 " + place + " 자리에서 " + (mode === "half-even" ? "짝수 쪽으로 " : "") + "반올림";
  }

  function claimOf(v) {
    if (v === undefined || v === null || v === "") return null;
    var k = String(v).trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(CLAIM_ALIAS, k) ? CLAIM_ALIAS[k] : null;
  }

  function el(tag, cls, parent, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    if (parent) parent.appendChild(n);
    return n;
  }

  function fxAttr(node, name, b, a, z, extra) {
    node.setAttribute("data-fx", name);
    node.setAttribute("data-b", String(b));
    node.setAttribute("data-at", (Math.round(a * 100) / 100) + "-" + (Math.round(Math.max(z, a + 0.01) * 100) / 100));
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) node.setAttribute(k, String(extra[k]));
    return node;
  }

  // ── 1) 식 한 줄 ──────────────────────────────────────────────────────

  var OPS = { "×": "×", "x": "×", "X": "×", "*": "×", "÷": "÷", "/": "÷", "+": "+", "−": "−", "-": "−", "–": "−" };

  // 항과 연산을 곱셈·나눗셈 먼저로 계산한다. 돌려주는 값 {ok, v, error}
  function compute(terms, ops) {
    terms = terms || [];
    ops = ops || [];
    if (!terms.length) return { ok: false, error: "항이 없다" };
    if (ops.length !== terms.length - 1) return { ok: false, error: "연산 기호가 " + ops.length + "개다. 항 " + terms.length + "개면 " + (terms.length - 1) + "개여야 한다" };
    var vals = [];
    for (var i = 0; i < terms.length; i++) {
      var raw = terms[i] && typeof terms[i] === "object" ? terms[i].v : terms[i];
      var v = strictNum(raw);
      if (!isFinite(v)) return { ok: false, error: "항 " + (i + 1) + "의 값 " + shownValue(raw) + " 은 숫자 글이 아니다(단위는 unit 에 적는다)" };
      vals.push(v);
    }
    var sym = [];
    for (var j = 0; j < ops.length; j++) {
      var o = OPS[String(ops[j]).trim()];
      if (!o) return { ok: false, error: "모르는 연산 '" + ops[j] + "' (× ÷ + − 만 쓴다)" };
      sym.push(o);
    }
    // 곱셈·나눗셈을 먼저 묶는다
    var sums = [vals[0]];
    var signs = [];
    for (var k = 0; k < sym.length; k++) {
      var rhs = vals[k + 1];
      if (sym[k] === "×" || sym[k] === "÷") {
        if (sym[k] === "÷" && rhs === 0) return { ok: false, error: "0 으로 나눌 수 없다(항 " + (k + 2) + ")" };
        var last = sums.length - 1;
        sums[last] = sym[k] === "×" ? sums[last] * rhs : sums[last] / rhs;
      } else {
        signs.push(sym[k]);
        sums.push(rhs);
      }
    }
    var out = sums[0];
    for (var q = 0; q < signs.length; q++) out = signs[q] === "+" ? out + sums[q + 1] : out - sums[q + 1];
    if (!isFinite(out)) return { ok: false, error: "결과가 수가 아니다" };
    return { ok: true, v: out, ops: sym };
  }

  function buildCalc(K, c, svg) {
    var d = c.data || {};
    var fig = c.fig;
    var terms = Array.isArray(d.terms) ? d.terms : [];
    var ops = Array.isArray(d.ops) ? d.ops : [];
    var res = d.result || {};
    var mode = d.round || "half-up";
    if (mode !== "half-up" && mode !== "half-even") {
      console.warn("[calc] round 는 'half-up' 이나 'half-even' 이다. '" + mode + "' 대신 half-up 으로 반올림한다", fig);
      mode = "half-up";
    }
    var dec = res.dec !== undefined && res.dec !== null ? Math.max(0, parseInt(res.dec, 10) || 0) : 0;
    if (terms.length > TERM_MAX) console.warn("[calc] 항이 " + terms.length + "개다. 다섯을 넘으면 식을 두 줄(두 그림)로 나눈다", fig);

    var r = compute(terms, ops);
    // 더하기·빼기만 있는 식은 항의 단위가 같아야 한다(30명 + 5만 원 은 셈이 아니다). 항 단위가 있으면 결과 단위도 같아야 한다.
    // 곱셈·나눗셈이 섞인 식은 단위가 바뀌므로 보지 않는다. 단위 글의 빈칸은 무시한다(만 원 = 만원)
    if (r.ok && r.ops.every(function (o) { return o === "+" || o === "−"; })) {
      var unitKey = function (u) { return u === undefined || u === null ? "" : String(u).replace(/\s+/g, ""); };
      var us = [], shownUnits = [];
      terms.forEach(function (t) {
        var k = unitKey(t && t.unit);
        if (us.indexOf(k) < 0) { us.push(k); shownUnits.push(k ? String(t.unit).trim() : "단위 없음"); }
      });
      if (us.length > 1) {
        r = { ok: false, error: "단위가 다른 항을 더하거나 뺀다(" + shownUnits.join(", ") + ")" };
      } else if (us[0] && res.unit !== undefined && res.unit !== null && unitKey(res.unit) !== us[0]) {
        r = { ok: false, error: "결과 단위(" + String(res.unit).trim() + ")가 항 단위(" + shownUnits[0] + ")와 다르다" };
      }
    }
    var exact = r.ok ? r.v : NaN;
    var shown = r.ok ? round(exact, dec, mode) : NaN;
    var errors = [];
    if (!r.ok) {
      errors.push(r.error);
      console.error("[calc] 셈을 못 했다: " + r.error, fig);
    } else if (res.v !== undefined && res.v !== null && res.v !== "") {
      var typed = strictNum(res.v);
      if (!isFinite(typed) || round(typed, dec, mode) !== shown) {
        var msg = "적은 값 " + (isFinite(typed) ? fmt(typed, Math.max(dec, decOfValue(typed))) : String(res.v)) + " ≠ 계산 " + fmt(shown, dec);
        errors.push(msg);
        console.error("[calc] 결과: " + msg + " (엔진 계산을 쓴다)", fig);
      }
    }

    // 확실성: 결과는 가장 덜 확실한 항의 상태
    var worst = null;
    terms.forEach(function (t, i) {
      if (!t || t.claim === undefined || t.claim === null) return;
      var cl = claimOf(t.claim);
      if (!cl) { console.warn("[calc] 항 " + (i + 1) + " 의 claim '" + t.claim + "' 은 fact|estimate|assume|unknown 이 아니다", fig); return; }
      if (worst === null || RANK[cl] > RANK[worst]) worst = cl;
    });
    var resClaim = claimOf(res.claim);
    if (worst && worst !== "fact" && (!resClaim || RANK[resClaim] < RANK[worst])) {
      if (resClaim) console.warn("[calc] 결과 claim '" + resClaim + "' 보다 덜 확실한 항(" + worst + ")이 있어 결과를 " + worst + " 로 그린다", fig);
      resClaim = worst;
    }

    // 비트: data-step="k" 면 항이 비트마다 k 개, 결과는 그다음 비트
    var stepAttr = fig.getAttribute("data-step");
    var per = stepAttr !== null ? Math.max(1, parseInt(stepAttr, 10) || 1) : 0;
    var T = terms.length;
    var termB = function (i) { return per ? c.beat(c.b0 + Math.floor(i / per), "항 비트") : c.b0; };
    var termA = function (i) { return per ? (i % per) * STAGGER : i * STAGGER; };
    var resB = per ? c.beat(c.b0 + Math.ceil(T / per), "결과 비트") : c.b0;
    var fly = fig.hasAttribute("data-calc-fly");
    var resA0 = per ? 0 : Math.max(0, T - 1) * STAGGER + REVEAL * 0.5;   // 결과 칸(이름, = 기호)이 나타나는 때
    var countA = fly ? resA0 + Math.max(0, T - 1) * STAGGER + FLY : resA0;
    var need = countA + COUNT;
    if (c.dur(resB) + 1e-6 < need) {
      console.warn("[calc] 결과 비트 " + resB + " 의 길이 " + c.dur(resB) + "초가 " + (fly ? "날기와 " : "") + "세기에 필요한 " + (Math.round(need * 100) / 100) + "초보다 짧다. 비트 길이에서 잘린다", fig);
    }

    // 그림: svg 는 화면 읽기 글(title, desc)만 맡고, 식은 HTML 한 줄로 그린다(글 폭은 글꼴이 정하고, 확실성 모양은 certainty 규칙을 그대로 쓴다)
    svg.setAttribute("class", "vis-svg calc-svg");
    var row = el("div", "calc-row", fig);
    row.setAttribute("aria-hidden", "true");
    var line = el("div", "calc-line", row);
    var nums = [];
    var desc = [];

    function valueBox(parent, text, unit, claim, cls) {
      var v = el("span", "calc-v" + (cls ? " " + cls : ""), parent);
      if (claim) v.setAttribute("data-claim", claim);
      var n = el("span", "calc-num", v, text);
      if (unit) el("span", "calc-unit", v, unit);
      return { box: v, num: n };
    }

    terms.forEach(function (t, i) {
      t = t || {};
      var b = termB(i), a = termA(i);
      if (i > 0) {
        var op = el("span", "calc-op", line, r.ops ? r.ops[i - 1] : String(ops[i - 1] || "?"));
        fxAttr(op, "rise", b, a, a + REVEAL, { "data-by": "none" });
      }
      var cell = el("span", "calc-cell calc-term", line);
      fxAttr(cell, "rise", b, a, a + REVEAL, { "data-by": "none" });
      el("span", "calc-label", cell, t.label || "");
      // 셈(compute)과 같은 읽기로 그린다. 숫자 글이 아니면 적은 글 그대로 보이고 셈은 거부된다(결과 '?')
      var v = strictNum(t.v);
      var di = decInfo(t.v);
      var txt = isFinite(v) ? fmt(v, di.dec) : String(t.v);
      if (isFinite(v) && di.lost) {
        errors.push("항 " + (i + 1) + " 은 소수 " + DEC_MAX + "자리를 넘어 " + txt + " 로 보인다");
        console.error("[calc] 항 " + (i + 1) + " 의 값 " + t.v + " 은 소수 " + DEC_MAX + "자리를 넘어 화면에 " + txt + " 로 보인다. 셈은 적은 값 그대로 한다(단위를 바꿔 자리를 줄인다)", fig);
      }
      var cl = claimOf(t.claim);
      var vb = valueBox(cell, txt, t.unit, cl);
      nums.push(vb.num);
      desc.push((i > 0 ? (r.ops ? r.ops[i - 1] : ops[i - 1]) + " " : "") + (t.label ? t.label + " " : "") + txt + (t.unit || "") + (cl && cl !== "fact" ? "(" + CLAIM_WORD[cl] + ")" : ""));
    });

    var eq = el("span", "calc-op calc-eq", line, "=");
    fxAttr(eq, "fade", resB, resA0, resA0 + REVEAL * 0.5);
    var rc = el("span", "calc-cell calc-result", line);
    fxAttr(rc, "fade", resB, resA0, resA0 + REVEAL * 0.5);
    el("span", "calc-label", rc, res.label || "");
    var rtxt = r.ok ? fmt(shown, dec) : "?";
    var rv = valueBox(rc, rtxt, res.unit, resClaim && resClaim !== "fact" ? resClaim : null, "calc-res-v");
    if (r.ok) {
      fxAttr(rv.num, "count", resB, countA, countA + COUNT, { "data-to": String(shown), "data-dec": String(dec) });
      fig.setAttribute("data-calc-result", String(shown));
    } else {
      fig.setAttribute("data-calc-error", "");
    }
    if (r.ok && Math.abs(exact - shown) > 1e-9 * Math.max(1, Math.abs(exact))) {
      el("span", "calc-round", rc, roundText(dec, mode));
      fig.setAttribute("data-calc-exact", String(exact));
    }
    desc.push("= " + (res.label ? res.label + " " : "") + rtxt + (res.unit || "") + (resClaim && resClaim !== "fact" ? "(" + CLAIM_WORD[resClaim] + ")" : ""));

    // 날기: 항 값 사본이 결과 숫자 자리로. 자리는 배치 뒤에 잰다(layoutCalc)
    var ghosts = [];
    if (fly && r.ok) {
      nums.forEach(function (n, i) {
        var g = el("span", "calc-ghost", line, n.textContent);
        g.setAttribute("aria-hidden", "true");
        // 결과에 가까운 항부터 떠난다(항 사이 0.12초). 먼 항부터 떠나면 빠른 먼 사본이 줄 밑 길에서 가까운 사본을 지나쳐
        // 사본끼리 겹쳐 밝은 덱 R3 4회/초였다. 가까운 것부터면 뒤 사본이 늘 앞 사본 왼쪽에 있다
        var a = resA0 + (nums.length - 1 - i) * STAGGER;
        // 효과 이름 calc-fly: scene.js 는 --k 만 쓰고 모양은 calc.css 가 정한다(fade 로 두면 scene.css .is-full 이 투명도를 1 로 묶는다)
        fxAttr(g, "calc-fly", resB, a, a + FLY, { "data-ease": "io3" });
        ghosts.push({ g: g, from: n });
      });
    }

    if (K && K.note) K.note(c);
    if (errors.length) {
      var er = el("p", "calc-err", fig);
      er.setAttribute("role", "status");
      er.textContent = errors.join(" · ");
    }

    c.desc.push(desc.join(" "));
    if (errors.length) c.desc.push("오류: " + errors.join(", "));
    fig.__calc = { line: line, row: row, ghosts: ghosts, target: rv.num, endText: rtxt, result: shown, exact: exact, ok: r.ok, errors: errors, claim: resClaim };
    layoutCalc(fig);
  }

  // 글꼴이 정한 폭을 재서 그림 폭에 맞추고(0.6배까지), 날기 사본의 출발·도착 자리를 적는다
  function offsetTo(node, root) {
    var x = 0, y = 0, n = node;
    while (n && n !== root) {
      x += n.offsetLeft || 0;
      y += n.offsetTop || 0;
      n = n.offsetParent;
      if (n && !root.contains(n)) break;
    }
    return { x: x, y: y };
  }

  // 결과 숫자는 scene.js count 가 0 에서 끝 값으로 센다. 그 숫자의 지금 글로 줄 폭을 재면 세는 상태에 따라 폭이 달라진다.
  // scene.js 는 다음 장을 시작 모습(결과 0)으로 미리 그리므로, 앞 장에서 넘겨 오는 길(export.py 가 걷는 길)에서는
  // 결과가 '0' 일 때 재서 배율이 커지고(다섯 항 0.844, 바로 가면 0.74) 끝 상태의 식이 그림과 장 밖으로 나갔다.
  // 잴 때만 결과 글을 끝 값으로 두고 재고 되돌린다. 글 노드는 그대로 두고 값만 바꾼다(scene.js 가 그 노드를 쥐고 매 프레임 고친다)
  function atEndText(st, fn) {
    var texts = [];
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) texts.push(c);
        else if (c.nodeType === 1) walk(c);
      }
    })(st.target);
    var saved = texts.map(function (t) { return t.nodeValue; });
    var swap = texts.length > 0 && saved.join("") !== st.endText;
    if (swap) {
      texts[0].nodeValue = st.endText;
      for (var i = 1; i < texts.length; i++) texts[i].nodeValue = "";
    }
    try {
      return fn();
    } finally {
      if (swap) for (var j = 0; j < texts.length; j++) texts[j].nodeValue = saved[j];
    }
  }

  function layoutCalc(fig) {
    var st = fig.__calc;
    if (!st || !st.line.isConnected) return;
    atEndText(st, function () { fitCalc(fig, st); });
  }

  function fitCalc(fig, st) {
    var W = fig.offsetWidth || parseFloat(fig.style.width) || 0;
    st.row.style.setProperty("--calc-fit", "1");
    var w = st.line.offsetWidth;
    if (!w) return; // 아직 배치되지 않았다(감춘 장). 장을 넘길 때, 글꼴이 온 뒤 다시 잰다
    var fit = 1;
    if (W > 0 && w > W) {
      fit = Math.max(FIT_MIN, Math.floor((W / w) * 1000) / 1000);
      st.row.style.setProperty("--calc-fit", String(fit));
      // 글 크기 하한(28px)이 있는 글은 배율대로 줄지 않으니 한 번 더 잰다
      for (var k = 0; k < 3 && st.line.offsetWidth > W && fit > FIT_MIN; k++) {
        fit = Math.max(FIT_MIN, Math.floor(fit * (W / st.line.offsetWidth) * 1000) / 1000);
        st.row.style.setProperty("--calc-fit", String(fit));
      }
      if (st.line.offsetWidth > W + 1 && !st.warnedWide) {
        st.warnedWide = true;
        console.warn("[calc] 식이 그림 폭 " + W + "px 보다 넓다(" + st.line.offsetWidth + "px, " + FIT_MIN + "배로 줄인 뒤). 항을 줄이거나 data-w 를 늘린다", fig);
      }
    }
    fig.setAttribute("data-calc-fit", String(fit));
    if (!st.ghosts.length) return;
    var to = offsetTo(st.target, st.line);
    // 사본은 제 숫자 밑으로 내려가(--k 0~0.15) 줄 밑을 지나(0.15~0.85) 결과 숫자 밑에서 올라간다(0.85~1, calc.css).
    // 내려가는 깊이는 사본 위 끝이 줄의 아래 끝(= 기호 상자 포함)보다 6px 아래가 되게 잰다. 호(가운데만 깊다)는 결과 가까이에서
    // 얕아져 다섯 항이면 사본 다섯이 = 기호 위를 지나 밝은 덱에서 R3 4회/초였다(2026-11-30 PK2-CALC fix2).
    // 그림 아래 끝 + 8px 를 넘지 않게 줄인다(출처 주석은 그림 밑 18px 에 있다)
    var lineH = st.line.offsetHeight;
    var lineTop = offsetTo(st.line, fig).y;
    var figH = fig.offsetHeight || parseFloat(fig.style.height) || 0;
    st.ghosts.forEach(function (gh) {
      var from = offsetTo(gh.from, st.line);
      var gH = gh.g.offsetHeight || gh.from.offsetHeight || 0;
      var depth = Math.max(0, lineH + 6 - from.y);
      if (figH > 0) depth = Math.max(0, Math.min(depth, figH + 8 - lineTop - from.y - gH));
      gh.g.style.left = from.x + "px";
      gh.g.style.top = from.y + "px";
      gh.g.style.setProperty("--fly-dx", (to.x - from.x) + "px");
      gh.g.style.setProperty("--fly-dy", (to.y - from.y) + "px");
      gh.g.style.setProperty("--fly-depth", Math.round(depth) + "px");
    });
  }

  function relayoutAll() {
    Array.prototype.forEach.call(document.querySelectorAll(".vis[data-vis='calc']"), function (f) { if (f.__calc) layoutCalc(f); });
  }

  function defineCalc() {
    if (!window.DeckVis || !window.DeckVis.kit) {
      // vis.js 머리말의 순서 검사 문구. 식 그림이 있을 때만 알린다(가정 바꾸기만 쓰는 덱은 vis.js 를 싣지 않는다)
      if (document.querySelector("[data-vis='calc']")) {
        (window.DeckVisMisordered = window.DeckVisMisordered || []).push("calc");
        console.error("[vis] 원형 calc: vis.js 를 먼저 부른다(원형 파일은 vis.js 뒤 같은 body 끝 묶음에)");
      }
      return;
    }
    var K = window.DeckVis.kit;
    window.DeckVis.define("calc", function (c, svg) { buildCalc(K, c, svg); });
  }

  // ── 2) 가정 바꾸기: 식 파서(eval 없음) ───────────────────────────────

  var RESERVED = /^(window|document|globalThis|self|top|parent|frames|this|constructor|prototype|__proto__|eval|Function|Math|location|alert)$/;

  function tokenize(src) {
    var out = [];
    var i = 0;
    var s = String(src);
    while (i < s.length) {
      var ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      var m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
      if (m) { out.push({ t: "num", v: parseFloat(m[0]) }); i += m[0].length; continue; }
      m = /^[A-Za-z_ㄱ-ㆎ가-힣][A-Za-z0-9_ㄱ-ㆎ가-힣]*/.exec(s.slice(i));
      if (m) { out.push({ t: "id", v: m[0] }); i += m[0].length; continue; }
      if ("+-−*/×÷()".indexOf(ch) >= 0) {
        out.push({ t: "op", v: ch === "−" ? "-" : ch === "×" ? "*" : ch === "÷" ? "/" : ch });
        i++;
        continue;
      }
      // 점·쉼표·대괄호는 토큰으로 받아 파서가 까닭(속성 접근, 함수 인자)을 적어 거부하게 한다
      if (".,[]".indexOf(ch) >= 0) { out.push({ t: "punct", v: ch }); i++; continue; }
      throw new Error("식에 쓸 수 없는 글자 '" + ch + "'");
    }
    return out;
  }

  // 식을 나무로. names 는 쓸 수 있는 이름 목록
  function parse(src, names) {
    var toks = tokenize(src);
    var p = 0;
    names = names || [];
    function peek() { return toks[p]; }
    function take() { return toks[p++]; }
    function expr() {
      var n = term();
      while (peek() && peek().t === "op" && (peek().v === "+" || peek().v === "-")) {
        var o = take().v;
        n = { op: o, a: n, b: term() };
      }
      return n;
    }
    function term() {
      var n = factor();
      while (peek() && peek().t === "op" && (peek().v === "*" || peek().v === "/")) {
        var o = take().v;
        n = { op: o, a: n, b: factor() };
      }
      return n;
    }
    function factor() {
      var tk = take();
      if (!tk) throw new Error("식이 덜 끝났다");
      if (tk.t === "op" && (tk.v === "-" || tk.v === "+")) return { op: "neg", a: factor(), s: tk.v === "-" ? -1 : 1 };
      if (tk.t === "num") return { v: tk.v };
      if (tk.t === "id") {
        if (RESERVED.test(tk.v)) throw new Error("이름 '" + tk.v + "' 은 쓸 수 없다(식은 data-var 이름과 숫자만 쓴다)");
        if (peek() && peek().t === "op" && peek().v === "(") throw new Error("함수 호출은 쓸 수 없다(" + tk.v + "(…))");
        if (peek() && peek().t === "punct") throw new Error("속성 접근은 쓸 수 없다(" + tk.v + peek().v + "…)");
        if (names.indexOf(tk.v) < 0) throw new Error("모르는 이름 '" + tk.v + "' (이 감싸개의 data-var: " + (names.join(", ") || "없음") + ")");
        return { id: tk.v };
      }
      if (tk.t === "op" && tk.v === "(") {
        var n = expr();
        var cl = take();
        if (!cl || cl.v !== ")") throw new Error("닫는 괄호가 없다");
        return n;
      }
      throw new Error(tk.t === "punct" ? "식에 쓸 수 없는 글자 '" + tk.v + "'" : "'" + tk.v + "' 자리가 틀렸다");
    }
    var tree = expr();
    if (p < toks.length) throw new Error(toks[p].t === "punct" ? "식에 쓸 수 없는 글자 '" + toks[p].v + "'" : "'" + toks[p].v + "' 앞에서 식이 끝나야 한다");
    return tree;
  }

  function run(tree, vars) {
    if (tree.v !== undefined) return tree.v;
    if (tree.id !== undefined) {
      if (!Object.prototype.hasOwnProperty.call(vars, tree.id) || !isFinite(vars[tree.id])) throw new Error("이름 '" + tree.id + "' 의 값이 숫자가 아니다");
      return vars[tree.id];
    }
    if (tree.op === "neg") return tree.s * run(tree.a, vars);
    var a = run(tree.a, vars), b = run(tree.b, vars);
    if (tree.op === "+") return a + b;
    if (tree.op === "-") return a - b;
    if (tree.op === "*") return a * b;
    if (b === 0) throw new Error("0 으로 나눌 수 없다");
    return a / b;
  }

  function evaluate(src, vars) {
    return run(parse(src, Object.keys(vars || {})), vars || {});
  }

  // 식 나무가 쓰는 이름들
  function idsOf(tree, out) {
    out = out || [];
    if (!tree) return out;
    if (tree.id !== undefined) { if (out.indexOf(tree.id) < 0) out.push(tree.id); return out; }
    if (tree.a) idsOf(tree.a, out);
    if (tree.b) idsOf(tree.b, out);
    return out;
  }

  // 식에 들어간 수의 소수 자리(가정 낱말의 숫자, 식 안 숫자) 가운데 가장 큰 것
  function inputDec(tree, numDec) {
    var d = 0;
    (function walk(t) {
      if (!t) return;
      if (t.v !== undefined) d = Math.max(d, decOfValue(t.v));
      if (t.id !== undefined && numDec[t.id]) Object.keys(numDec[t.id]).forEach(function (cs) { d = Math.max(d, numDec[t.id][cs] || 0); });
      walk(t.a);
      walk(t.b);
    })(tree);
    return d;
  }

  function isExact(v, d) {
    return Math.abs(round(v, d, "half-up") - v) <= 1e-9 * Math.max(1, Math.abs(v));
  }

  // data-dec 가 없는 식 결과의 소수 자리. 예전에는 늘 0 이라 0.3 이 0 으로 말없이 그려졌다(2026-11-30 verify2 w2_round,
  // '오류가 0.3% 이면 불량은 0%').
  // 1) 모든 경우가 나누어떨어지는 가장 작은 자리(2 자리와 들어간 수의 자리 가운데 큰 것까지)를 쓴다(0.3 × 1 → 0.3).
  // 2) 없으면 들어간 수의 자리와, 0 이 아닌 값이 유효 숫자 둘을 갖는 자리 가운데 큰 것(1000 ÷ 3 → 333, 0.1 ÷ 3 → 0.033).
  //    이때는 반올림이 값을 바꾸므로 장부에 반올림 규칙을 적는다
  var AUTO_DEC_MAX = 2;
  function autoDec(vals, inDec) {
    var top = Math.min(DEC_MAX, Math.max(AUTO_DEC_MAX, inDec));
    for (var d = 0; d <= top; d++) if (vals.every(function (v) { return isExact(v, d); })) return d;
    var out = inDec;
    vals.forEach(function (v) { if (v !== 0) out = Math.max(out, 1 - Math.floor(Math.log10(Math.abs(v)))); });
    return Math.max(0, Math.min(DEC_MAX, out));
  }

  // ── 2) 가정 바꾸기: 감싸개 준비 ─────────────────────────────────────

  // "0:base; 1:alt" → [{b:0, name:"base"}, …] (비트 순)
  function parseKeys(spec) {
    var out = [];
    String(spec || "").split(";").forEach(function (part) {
      var m = part.trim().match(/^(\d+)\s*:\s*(.+)$/);
      if (m) out.push({ b: parseInt(m[1], 10), name: m[2].trim() });
    });
    out.sort(function (a, b) { return a.b - b.b; });
    return out;
  }

  // "base:이름; alt:이름" → {base:"이름"} 과 순서
  function parseNames(spec) {
    var map = {}, order = [];
    String(spec || "").split(";").forEach(function (part) {
      var k = part.indexOf(":");
      if (k < 0) return;
      var key = part.slice(0, k).trim(), v = part.slice(k + 1).trim();
      if (!key) return;
      if (!(key in map)) order.push(key);
      map[key] = v;
    });
    return { map: map, order: order };
  }

  // "base:±7%p|alt:±2%p" → {base:"±7%p", alt:"±2%p"}
  function parseValues(spec) {
    var map = {}, order = [];
    String(spec || "").split("|").forEach(function (part) {
      var k = part.indexOf(":");
      if (k < 0) return;
      var key = part.slice(0, k).trim();
      if (!key) return;
      if (!(key in map)) order.push(key);
      map[key] = part.slice(k + 1).trim();
    });
    return { map: map, order: order };
  }

  // 엔진이 그린 숫자 글(fmt, ASCII 부호)에서 세기 자리를 찾을 때만 쓴다. 저자 글은 readNum 으로 읽는다
  var FIRST_NUM = /[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/;

  // 가정 낱말 글에서 식이 쓸 수를 읽는다. 규칙은 하나다: 그 글을 읽는 사람이 읽는 수를 읽거나, 못 읽으면 거부한다
  // (v NaN, why 에 까닭. 그 값을 쓰는 식은 그 경우 '?', 장부 밑 오류 글, console.error). 다른 수로 말없이 셈하지 않는다.
  // 예전 판은 첫 숫자 덩어리만 읽어 '.5%' 를 5, '-.5%' 를 5, 'v1.0.3' 을 1.0, '3,5명' 을 3, '1e3원' 을 1 로 셈했고
  // (2026-11-30 reverify r_leaddot: 화면 '.5% 이면 500점', 참값 50), ▲·△ 를 더하기로 읽었다(재무제표에서는 음수).
  // 읽는 꼴(tools/test_calc.py 의 READ_CASES 가 꼴마다 시험한다)
  //   읽는다: '9,900원' 9900 · '.5%' 0.5 · '-.5%' -0.5 · '5.' 5(문장 끝 점) · '−3%p' '–3' '-3' '﹣3' '－3' '▼2%' '↓5' 빼기 ·
  //           '+3' '＋3' '↑3' 더하기 · '±7%p' 7(± ∓ ≈ ~ 는 크기) · '1e3원' 1000(지수 표기, strictNumber 와 같다) ·
  //           '３%'(전각 숫자) 3 · '-$3' '−₩900'(부호와 숫자 사이 화폐 기호) · '(−4)' -4
  //   거부한다: '3,5명' '1,2345'(세 자리 묶음이 아닌 쉼표) · 'v1.0.3' '2026.11.30'(점이 둘) · '3-5' '3~5%' '1:2' '3/4' '3, 5'
  //           '1 234'(숫자가 둘) · '1.25만' '3억' '3천원' '3k' '2M'(자리 단위. 수가 12500 인지 1.25 인지 글이 정하지 않는다) ·
  //           '10²' '1½'(붙은 위첨자·분수 글자) · '▲3' '△3%p'(재무제표는 음수, 시세 글은 오름) · '(3)'(회계에서 음수) ·
  //           '마이너스 3' '3%p 하락' '감소 2' 'loss 3' '3% 할인' 'cut by 3%'(부호를 말하는 낱말) ·
  //           '값은 5' 'B-2등급' '3% 미만' 'Q3' '3万'(단위 목록에 없는 낱말. 부호 낱말 목록은 닫혀 있지 않아 모르는 낱말은 모두 거부) ·
  //           '3%▼' 'B−2' '매출-3%' '-​3' '5+'(숫자 바로 앞이 아닌 부호) · '--3' '+-3'(부호 둘) · '..5'(점이 겹침) ·
  //           '3-'(숫자 뒤 줄표) · '×3'(숫자 앞 모르는 수학 기호) · '٣'(0-9 아닌 숫자 글자) · 유효 숫자 15자리 넘음
  //   읽는다에 더해: '-  3'(부호와 숫자 사이 빈칸 여럿) · '10명이면' '5%에서'(단위·조사) · '약 3배' · '3% 인상' '증가 3'(오름 낱말)
  //   거부한다(2026-11-30 3차): '🔻3%' '⬇3' '↘3' '▾3' '📉 3%' '➖3' '⁃3' '﹘3' '˗3' '#3' '3%​'(SYM_OK 에 없는 기호.
  //           부호를 나르는 기호도 닫힌 목록으로 다 적을 수 없어, 모르는 기호는 모두 거부한다) · '（3）' '【3】' '[3]' '( 3 )'(어느 괄호든) ·
  //           '0,500' '01,234' '001,000'(0 으로 시작하는 쉼표 묶음. 소수 쉼표로 읽으면 0.5 다) ·
  //           '15.000원' '$1.500'(점 뒤 세 자리에 돈·사람·개수 단위. 천 단위로 읽는 사람이 있다) · '3% 초과'('미만' 과 같이)
  //   거부한다(2026-12-01 4차): 'KRW 15.000' 'USD 1.500' '15.000점'(화폐 코드는 화폐 기호와 같다) · '(USD 3,000)' '【USD 3】'
  //           (괄호와 숫자 사이 화폐 코드) · '$3MM' '3MM' '$3mm'(MM 은 백만) · ',500' ',3'(숫자 앞에 붙은 쉼표)
  //   그대로 읽는다: '25℃' '3㎞' '3×' '3%*' '(−3,000)' '（-3）' '1.000'(단위 없는 소수 셋째 자리) · 'USD 3' '(약 3)' '3mm'(돈 없는 밀리미터)
  //   거부한 글을 식에 쓰려면 data-nums="경우:수" 로 부호와 수를 적는다(예 data-values="base:△3%p" data-nums="base:-3")
  var MINUS_CH = "-‐‑‒–—―−﹣－⁻₋▼▽↓";
  var PLUS_CH = "+＋⁺₊↑";
  var SIGN_CH = MINUS_CH + PLUS_CH + "±∓";
  var SIGNLIKE = /[−﹣－⁻₋▼▽↓＋⁺₊▲△↑]/;
  var MAG_OK = "±∓≈~∼<>≤≥=";
  var NUM_BODY = /(?:[1-9]\d{0,2}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+/;
  var WORDCH = /[0-9A-Za-zㄱ-ㆎ가-힣]/;
  var TRI = /[▲△]/;
  // 기호 관문. 숫자 곁에 있어도 되는 기호는 이것뿐이다(퍼센트, 문장 부호, 크기 기호, 단위 기호, 화폐 기호, 괄호·따옴표,
  // 그리고 위에서 부호로 읽은 글자 하나). 그 밖의 기호는 무엇이든 거부한다. 부호를 나르는 기호도 낱말처럼 닫힌 목록으로
  // 다 적을 수 없기 때문이다(2026-11-30 reverify CALC: '🔻3%' '⬇3' '↘3' '▾3' '📉 3%' '➖3' '⁃3' '﹘3' '˗3' 을 +3 으로 셈했다)
  var SYM_OK = "%％﹪‰.,!?'\"·…/*:;" + "±∓≈~∼<>≤≥=" + "°℃℉㎡㎥㎞㎝㎜㎏㎎㎖";
  var SYM_AFTER_OK = "×";
  // 점 뒤가 꼭 세 자리이고 곁에 돈·사람·개수 단위가 있으면 소수(15.000)인지 천 단위(15,000)인지 글이 정하지 않는다
  var COUNT_UNIT = /^(?:원|명|인|개|건|곳|회|번|대|장|권|점|포인트|달러|엔|유로|위안|won|usd|krw|eur|jpy|dollars?|people|users|points?|pts?(?![A-Za-z]))/i;
  // 화폐 코드는 화폐 기호와 같다. 점 뒤 세 자리 규칙과 괄호 규칙이 기호(\p{Sc})와 숫자 뒤 낱말만 보아 'KRW 15.000' 을 15,
  // '(USD 3,000)' 을 +3000 으로 셈했다('15.000원' '$1.500' '(₩3,000)' 은 거부하면서. 2026-12-01 verify-CALC p4).
  // 그래서 숫자 앞뒤 어디의 낱말이든 이 목록에 있으면(그대로, 또는 단위+조사 '원이면') 돈·사람·개수 곁으로 센다
  var MONEY_CODE = { usd: true, krw: true, eur: true, jpy: true };
  var MONEY_WORD = /^(?:원|원대|달러|엔|유로|위안|won|usd|krw|eur|jpy|dollars?)$/;
  var COUNT_WORD = { "원": 1, "원대": 1, "명": 1, "인": 1, "개": 1, "건": 1, "곳": 1, "회": 1, "번": 1, "대": 1, "장": 1, "권": 1, "점": 1,
    "포인트": 1, "달러": 1, "엔": 1, "유로": 1, "위안": 1, won: 1, usd: 1, krw: 1, eur: 1, jpy: 1, dollar: 1, dollars: 1,
    people: 1, users: 1, point: 1, points: 1, pt: 1, pts: 1 };
  // 부호를 말하는 낱말. 이 목록은 닫혀 있지 않다(할인·줄이면·cut 처럼 늘 새 낱말이 있다). 그래서 이 목록은 까닭 글을 또렷하게 할 뿐이고,
  // 막는 것은 아래 낱말 관문이다: 숫자 곁 낱말이 wordOk 의 목록(UNIT_OK·PART_OK·PRE_OK·POS_OK)에 없으면 무엇이든 거부한다
  var NEG_WORD = new RegExp("마이너스|빼기|빼면|음수|하락|감소|손실|적자|인하|하향|역성장|떨어|줄어|줄었|줄이|줄임|줄인|줄여|내림|내려|내린|내리|" +
    "할인|낮추|낮춘|낮춰|낮아|축소|하회|삭감|감축|절감|감액|악화|저하|차감|감산|둔화|후퇴|빠짐|빠져|빠진|깎|하방|덜|" +
    "minus|negative|\\bneg\\b|decreas|declin|drop|loss|\\blos[et]\\b|\\blose\\b|deficit|\\bdown|\\bfell\\b|\\bcut|reduc|\\blower|\\bless\\b|" +
    "shrink|shrank|discount|fewer|deduct|subtract", "i");
  // 낱말 관문. 숫자 곁에 있어도 되는 낱말은 이것뿐이다(단위, 단위+조사, 조사, '약' 같은 크기 말, 부호를 바꾸지 않는 오름 낱말).
  // 그 밖의 낱말('값은', 'B', '3% 미만' 의 '미만', 'up to' 의 'to')이 하나라도 있으면 거부한다. 글만으로는 그 낱말이
  // 수나 부호를 바꾸는지 엔진이 모르기 때문이다(2026-11-30 verify CALC: '3% 할인' 을 +3 으로 셈해 문장 103, 참값 97).
  function wordSet(list) { var o = {}; list.split(" ").forEach(function (w) { if (w) o[w] = true; }); return o; }
  var UNIT_OK = wordSet("원 원대 명 인 개 개월 회 번 건 곳 점 배 년 년간 연 연간 월 월간 주 주간 일 시 시간 분 초 살 대 장 권 쪽 층 평 " +
    "단계 가지 개국 위 퍼센트 프로 포인트 퍼센트포인트 달러 엔 유로 위안 " +
    "p pp pt pts bp bps x km cm mm kg mg g ml s ms sec min h hr hrs kb mb gb tb hz khz ghz fps usd krw eur jpy won " +
    "dollar dollars pct percent point points times per year years yr yrs month months week weeks day days hour hours people users");
  var PART_OK = wordSet("이 가 은 는 을 를 의 에 에서 로 으로 와 과 도 씩 당 까지 부터 만큼 이면 면 이다 다 이고 고");
  var POS_OK = wordSet("증가 상승 인상 성장 상향 플러스 오름 올라 올림 늘어 늘림 up plus increase increased rise rises raise raised gain gains growth higher");
  // 숫자 앞에 와도 되는 낱말은 더 좁다(단위 글자가 앞에 오면 이름이다: 'H100', 'Q3', 'B-2')
  var PRE_OK = wordSet("약 대략 총 연 연간 월 월간 매월 매년 usd krw eur jpy about approx approximately around");
  function wordOk(tok, before) {
    var lo = tok.toLowerCase();
    if (POS_OK[tok] || POS_OK[lo]) return true;
    if (before) return !!(PRE_OK[tok] || PRE_OK[lo]);
    if (UNIT_OK[tok] || UNIT_OK[lo] || PART_OK[tok] || PRE_OK[tok] || PRE_OK[lo]) return true;
    if (tok === "초과") return false; // '초'+'과' 로 쪼개져 지나가던 낱말. '미만' '이상' '이하' 와 같이 거부한다
    for (var i = 1; i < tok.length; i++) {
      var head = tok.slice(0, i);
      if ((UNIT_OK[head] || UNIT_OK[head.toLowerCase()]) && PART_OK[tok.slice(i)]) return true;
    }
    return false;
  }
  var MULT_AFTER = /^(?:\s?[십백천만억조](?!큼)|(?:k|K|M|B|bn|mn)(?![A-Za-z])|\s?(?:thousand|million|billion|trillion)\b)/;
  var VULGAR = /[¼½¾⅐-⅞]/;
  var SIG_MAX = 15;
  // 글 어딘가에 돈·사람·개수 낱말(COUNT_WORD)이 있는가. 숫자 앞의 'KRW' 도 센다. moneyOnly 면 돈 낱말만 센다
  function countNear(s, moneyOnly) {
    var ws = s.match(/\p{L}+/gu) || [];
    for (var i = 0; i < ws.length; i++) {
      var lo = ws[i].toLowerCase();
      for (var k = lo.length; k >= 1; k--) {
        var head = lo.slice(0, k), tail = ws[i].slice(k);
        if (!COUNT_WORD[head] || (tail && !PART_OK[tail])) continue;
        if (!moneyOnly || MONEY_WORD.test(head)) return true;
      }
    }
    return false;
  }
  function readNum(text) {
    var raw = String(text === undefined || text === null ? "" : text);
    // 전각 숫자·점·쉼표는 같은 꼴의 ASCII 로 읽는다(사람은 같은 수로 읽는다)
    var s = raw.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/．/g, ".").replace(/，/g, ",");
    function no(why) { return { v: NaN, dec: 0, why: why }; }
    var foreign = /\p{Nd}/u.exec(s.replace(/[0-9]/g, ""));
    if (foreign) return no("0-9 가 아닌 숫자 글자('" + foreign[0] + "')는 읽지 않는다");
    var vul = VULGAR.exec(s);
    if (vul) return no("분수 글자('" + vul[0] + "')는 읽지 않는다(소수로 적는다)");
    var m = NUM_BODY.exec(s);
    if (!m) return no("숫자가 없다");
    var start = m.index, end = start + m[0].length;
    var body = m[0].replace(/,/g, "");
    if (body.charAt(0) === ".") {
      if (start > 0 && WORDCH.test(s[start - 1])) return no("점이 글자에 붙어('" + s.slice(start - 1, end) + "') 소수점인지 모른다");
      if (start > 0 && /[.,]/.test(s[start - 1])) return no("점·쉼표가 겹쳐('" + s.slice(start - 1, end) + "') 소수점인지 모른다");
      body = "0" + body;
    }
    var ex = /^[eE][-+]?\d+/.exec(s.slice(end));
    if (ex) { body += ex[0]; end += ex[0].length; }
    var shown = s.slice(start, end);
    var after = s.slice(end);
    if (TRI.test(s)) {
      return no("세모 부호('" + TRI.exec(s)[0] + "')가 음수(재무제표)인지 오름(시세)인지 글로 정하지 못한다");
    }
    var nw = NEG_WORD.exec(s);
    if (nw) return no("부호 낱말('" + nw[0] + "')이 있어 + 로 읽지 않는다");
    if (/^\.\d/.test(after)) return no("점이 둘 이상인 숫자('" + shown + after.match(/^[.\d]+/)[0] + "', 버전·날짜 꼴)라 한 수로 읽지 못한다");
    if (/^,\d/.test(after) && /^0/.test(shown)) return no("0 으로 시작하는 쉼표 묶음('" + shown + after.match(/^[,\d]+/)[0] + "')이 천 단위인지 소수 쉼표인지 글이 정하지 않는다");
    if (/^,\d/.test(after) || /^\d/.test(after)) return no("세 자리 묶음이 아닌 쉼표('" + shown + after.match(/^[,\d]+/)[0] + "')라 한 수로 읽지 못한다");
    if (/^[1-9]\d{0,2}\.\d{3}$/.test(shown) && (/\p{Sc}/u.test(s) || COUNT_UNIT.test(after.replace(/^\s+/, "")) || countNear(s)))
      return no("점 뒤 세 자리('" + shown + "')가 소수인지 천 단위인지 글이 정하지 않는다(천 단위는 쉼표로 적는다)");
    if (/^\p{No}/u.test(after)) return no("숫자에 붙은 거듭제곱·분수 글자('" + after.charAt(0) + "')를 읽지 못한다");
    var mu = MULT_AFTER.exec(after);
    if (mu) return no("자리 단위가 붙어('" + shown + mu[0] + "') 어느 수로 셀지 글이 정하지 않는다");
    // 'MM' 은 재무 글에서 백만이다('$3MM' = 3,000,000. 예전에는 밀리미터 'mm' 로 읽어 3). 소문자 'mm' 도 돈 곁이면 백만이다('$3mm').
    // 돈 낱말·기호가 없는 소문자 'mm' 만 밀리미터로 읽는다
    var mmu = /^\s?(mm)(?![A-Za-z])/i.exec(after);
    if (mmu && (mmu[1] !== "mm" || /\p{Sc}/u.test(s) || countNear(s, true)))
      return no("자리 단위가 붙어('" + shown + mmu[0] + "') 어느 수로 셀지 글이 정하지 않는다(MM 은 백만이기도 하다)");
    // 숫자 앞에 붙은 쉼표(',500' ',3')는 천 단위의 남은 묶음인지 소수 쉼표(0.5)인지 글이 정하지 않는다
    if (start > 0 && s[start - 1] === ",") return no("쉼표가 숫자 앞에 붙어('" + s.slice(start - 1, end) + "') 천 단위인지 소수 쉼표인지 글이 정하지 않는다");
    if (/^[-‐‑‒–—―](?!\d)/.test(after)) return no("숫자 뒤에 붙은 '" + after.charAt(0) + "' 를 부호로 읽지 못했다");
    var more = /\d/.exec(after);
    if (more) {
      var second = after.slice(more.index).match(/^[\d.,]*\d/)[0];
      return no("숫자가 둘 이상이다('" + shown + "', '" + second + "')");
    }
    // 배정밀도가 글의 수를 그대로 담지 못하면(안전한 정수가 아닌 16자리 넘는 수) 셈이 다른 수로 된다
    var mant = body.split(/e/i)[0].replace(".", "").replace(/^0+/, "").replace(/0+$/, "");
    if (mant.length > SIG_MAX && !(/^\d+$/.test(body) && Number.isSafeInteger(Number(body)))) return no("유효 숫자가 " + SIG_MAX + "자리를 넘어 셈이 글과 달라진다");
    // 부호: 숫자 바로 앞(빈칸 몇 개, 화폐 기호 하나까지). 그 앞이 글자·숫자면 부호가 아니다('B-2', 이 줄표는 아래에서 거부한다)
    var isSign = function (c) { return c !== undefined && (MINUS_CH + PLUS_CH).indexOf(c) >= 0; };
    var isCur = function (c) { return c !== undefined && /\p{Sc}/u.test(c); };
    var skipWs = function (k) { while (k >= 0 && /\s/.test(s[k])) k--; return k; };
    var j = start - 1, k0 = skipWs(j);
    if (k0 < j && k0 >= 0 && (isSign(s[k0]) || isCur(s[k0]))) j = k0;
    if (j >= 0 && isCur(s[j])) {
      j--;
      k0 = skipWs(j);
      if (k0 < j && k0 >= 0 && isSign(s[k0])) j = k0;
    }
    var sign = 1, used = -1;
    if (j >= 0) {
      var ch = s[j];
      var glued = j - 1 >= 0 && WORDCH.test(s[j - 1]);
      if (!glued && MINUS_CH.indexOf(ch) >= 0) { sign = -1; used = j; }
      else if (!glued && PLUS_CH.indexOf(ch) >= 0) { used = j; }
      else if (ch === "(") return no("괄호로 감싼 수는 회계에서 음수를 뜻하기도 해 부호를 정하지 못한다");
      else if (MAG_OK.indexOf(ch) < 0 && /\p{Sm}/u.test(ch)) return no("숫자 앞 '" + ch + "' 를 부호로 읽지 못했다");
      if (used > 0 && SIGN_CH.indexOf(s[used - 1]) >= 0) return no("부호가 둘이다('" + s[used - 1] + s[used] + "')");
    }
    // 여는 괄호가 부호 없이 숫자 앞에 오면(빈칸·화폐 기호를 건너) 어느 괄호든 '(3)' 과 같다: '（3）' '【3】' '[3]' '( 3 )'
    // 화폐 기호와 화폐 코드('(USD 3,000)' '[KRW 3]' '(₩ 3)')도 건너뛴다. 화폐 코드는 화폐 기호와 같다(MONEY_CODE 머리말)
    if (used < 0) {
      var pb = skipWs(start - 1);
      for (var hop = 0; hop < 4 && pb >= 0; hop++) {
        var cw = /[A-Za-z]+$/.exec(s.slice(0, pb + 1));
        if (isCur(s[pb])) pb = skipWs(pb - 1);
        else if (cw && MONEY_CODE[cw[0].toLowerCase()]) pb = skipWs(pb - cw[0].length);
        else break;
      }
      if (pb >= 0 && /\p{Ps}/u.test(s[pb])) return no("괄호로 감싼 수('" + s[pb] + "')는 회계에서 음수를 뜻하기도 해 부호를 정하지 못한다");
    }
    // 쓰지 않은 부호 글자가 글 어딘가에 남으면 거부한다(ASCII - + 도. '매출-3%' 은 글자에 붙은 줄표라 부호로 쓰지 않았지만
    // 읽는 사람은 −3% 로 읽는다. '-​3' 처럼 빈칸 아닌 글자가 끼어도 같다. 2026-11-30 verify CALC p2)
    for (var i = 0; i < s.length; i++) {
      if (i >= start && i < end) continue; // 지수의 부호('1e-4')는 숫자 글 안이다
      if (i !== used && (SIGNLIKE.test(s[i]) || s[i] === "-" || s[i] === "+" || MINUS_CH.indexOf(s[i]) >= 0))
        return no("'" + s[i] + "' 가 숫자 바로 앞에 있지 않아 부호로 읽지 못했다");
    }
    // 기호 관문(SYM_OK 머리말). 글자·빈칸·숫자 글 밖의 모든 글자를 코드 포인트로 훑는다(이모지는 대리 쌍이다)
    var symRe = /[^\s\p{L}]/gu, sm;
    while ((sm = symRe.exec(s))) {
      var si = sm.index, sc = sm[0];
      if (si >= start && si < end) continue;
      if (si === used || SIGN_CH.indexOf(sc) >= 0) continue; // 부호 글자는 위 두 단계가 이미 가렸다
      if (SYM_OK.indexOf(sc) >= 0 || /[\p{Sc}\p{Ps}\p{Pe}\p{Pi}\p{Pf}]/u.test(sc)) continue;
      if (si >= end && SYM_AFTER_OK.indexOf(sc) >= 0) continue;
      if (/\p{M}/u.test(sc) && si > 0 && /[\p{L}\p{M}]$/u.test(s.slice(0, si))) continue; // 글자에 붙은 결합 부호(풀어 쓴 한글 등)
      return no("숫자 곁 기호('" + sc + "')가 부호를 바꾸는지 몰라 읽지 않는다(data-nums 로 적는다)");
    }
    // 낱말 관문(wordOk 머리말). 숫자 글과 부호·화폐 기호 밖의 낱말이 모두 단위·조사·짧은 오름 낱말이어야 읽는다
    var pre = s.slice(0, start).match(/\p{L}+/gu) || [];
    var words = pre.concat(s.slice(end).match(/\p{L}+/gu) || []);
    for (var wi = 0; wi < words.length; wi++) {
      if (!wordOk(words[wi], wi < pre.length)) return no("숫자 곁 낱말('" + words[wi] + "')이 부호를 바꾸는지 몰라 읽지 않는다(data-nums 로 적는다)");
    }
    var v = sign * Number(body);
    if (!isFinite(v)) return no("수가 너무 크다");
    return { v: v === 0 ? 0 : v, dec: decInfo(body).dec, why: null };
  }

  // 비트 b 의 길이(scene.js 비트 표와 같은 문법: "4" 는 0.8초씩(12/3 M3 기본값), "0.8/3, 1.2/3" 은 비트마다 dur/hold)
  function beatDur(slide, b) {
    var spec = ((slide && slide.getAttribute("data-beats")) || "").trim();
    if (!spec || /^\d+$/.test(spec)) return 0.8;
    var list = spec.split(",").filter(function (p) { return p.trim(); });
    var part = list[Math.max(0, Math.min(list.length - 1, b))] || "";
    return Math.max(0.01, num(part.trim().split("/")[0], 0.8));
  }

  function beatsOf(slide) {
    var spec = ((slide && slide.getAttribute("data-beats")) || "").trim();
    if (!spec) return 1;
    if (/^\d+$/.test(spec)) return Math.max(1, parseInt(spec, 10));
    return spec.split(",").filter(function (p) { return p.trim(); }).length || 1;
  }

  var whatifs = [];

  // 고정폭 숫자(calc.css 'Deck Tnum Digits' 머리말). 칸 글꼴의 첫 이름이 나눔스퀘어 네오일 때만 그 앞에 숫자 0~9 만 담은
  // 고정폭 글꼴을 넣는다. 숫자 밖 글자는 unicode-range 밖이라 원래 글꼴로 그린다. 다른 글꼴 테마는 건드리지 않는다
  var TNUM_FAMILY = "Deck Tnum Digits";
  function tnumFont(node) {
    var ff = (window.getComputedStyle ? getComputedStyle(node).fontFamily : "") || "";
    if (ff.indexOf(TNUM_FAMILY) >= 0 || !/^\s*["']?NanumSquare Neo["']?\s*(,|$)/i.test(ff)) return;
    node.style.fontFamily = '"' + TNUM_FAMILY + '", ' + ff;
  }

  // 칸 하나에 모든 경우의 글을 겹친다. 지금 경우만 보이고 칸 폭은 가장 긴 경우의 폭이다
  function makeSlot(node, texts, cases, kind) {
    node.classList.add("wi-slot", "wi-" + kind);
    tnumFont(node);
    while (node.firstChild) node.removeChild(node.firstChild);
    var alts = {};
    cases.forEach(function (cs) {
      var a = el("span", "wi-alt", node, texts[cs]);
      a.setAttribute("data-case", cs);
      a.setAttribute("aria-hidden", "true");
      alts[cs] = a;
    });
    return alts;
  }

  function prepWhatif(wrap) {
    if (wrap.__wi) return wrap.__wi;
    var slide = wrap.closest(".slide");
    var keys = parseKeys(wrap.getAttribute("data-whatif"));
    var names = parseNames(wrap.getAttribute("data-whatif-names"));
    var cases = names.order.slice();
    keys.forEach(function (k) { if (cases.indexOf(k.name) < 0) cases.push(k.name); });
    var w = {
      wrap: wrap, slide: slide, keys: keys, names: names.map, cases: cases, vars: [], derives: [],
      shown: null, override: null, beat: null, still: true, live: wrap.hasAttribute("data-whatif-live"),
      ledger: null, ctl: [], tween: null, n: beatsOf(slide)
    };
    wrap.__wi = w;
    wrap.setAttribute("data-whatif-ready", "");
    if (!slide) console.warn("[calc] data-whatif 가 슬라이드 밖에 있다", wrap);
    if (!keys.length) console.error("[calc] data-whatif=\"" + wrap.getAttribute("data-whatif") + "\" 에서 '비트:경우' 열쇠를 못 읽었다", wrap);
    keys.forEach(function (k) {
      if (k.b > w.n - 1) console.warn("[calc] data-whatif 의 비트 " + k.b + " 가 이 장의 비트 수(" + w.n + ")를 넘어 그 경우는 나오지 않는다", wrap);
    });
    names.order.forEach(function (nm) {
      if (!keys.some(function (k) { return k.name === nm; })) console.warn("[calc] 경우 '" + nm + "' 은 data-whatif 열쇠에 없어 단추·장부로만 보인다", wrap);
    });

    // 식이 쓰는 이름. 읽지 못한 낱말 글은 식에 쓰일 때만 알린다(셈에 쓰지 않는 낱말은 말일 뿐이다. '2024~2025년' 같은 글로 경고가 쌓이지 않게)
    var usedNames = {};
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-derive]"), function (node) {
      var ex = (node.getAttribute("data-derive") || "").trim();
      if (!ex) return;
      try { tokenize(ex).forEach(function (tk) { if (tk.t === "id") usedNames[tk.v] = true; }); } catch (e) { /* 식 오류는 아래 data-derive 준비에서 알린다 */ }
    });

    // 가정 낱말
    var nums = {}, numWhy = {}, numDec = {};
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-var]"), function (node) {
      var name = (node.getAttribute("data-var") || "").trim();
      var base = node.textContent.trim();
      var vals = parseValues(node.getAttribute("data-values"));
      var nv = parseValues(node.getAttribute("data-nums"));
      var texts = {}, numsOf = {}, whyOf = {}, decOf = {};
      cases.forEach(function (cs) {
        if (!(cs in vals.map)) console.warn("[calc] data-var '" + name + "' 에 경우 '" + cs + "' 글이 없어 원래 글을 쓴다", node);
        texts[cs] = cs in vals.map ? vals.map[cs] : base;
        var rn;
        if (cs in nv.map) {
          // data-nums 는 저자가 식에 쓸 수를 따로 적은 것이라 숫자 글 그대로여야 한다
          var sv = strictNum(nv.map[cs]);
          rn = isFinite(sv) ? { v: sv, dec: decOfValue(nv.map[cs]), why: null } : { v: NaN, dec: 0, why: "data-nums 값이 숫자 글이 아니다" };
        } else {
          rn = readNum(texts[cs]);
        }
        numsOf[cs] = rn.v;
        decOf[cs] = rn.dec || 0;
        if (rn.why) {
          var src = cs in nv.map ? nv.map[cs] : texts[cs];
          whyOf[cs] = "'" + src + "' 의 " + rn.why; // 장부 밑 오류 글(짧게)
          // 숫자가 없는 낱말은 이 경고를 내지 않는다(식에 쓰면 그 경우 오류 글과 console.error 로 알린다)
          if (rn.why !== "숫자가 없다" && usedNames[name]) console.warn("[calc] data-var '" + name + "' 경우 '" + cs + "' 글 '" + src + "': " + rn.why + ". 이 이름을 쓰는 식은 그 경우 결과가 '?' 다(식에 쓸 수와 부호는 data-nums=\"" + cs + ":-3\" 처럼 적는다)", node);
        }
      });
      var v = { node: node, name: name, texts: texts, nums: numsOf, alts: makeSlot(node, texts, cases, "var") };
      w.vars.push(v);
      if (name) { nums[name] = numsOf; numWhy[name] = whyOf; numDec[name] = decOf; }
    });

    // 결과 숫자
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-derive]"), function (node) {
      var expr = (node.getAttribute("data-derive") || "").trim();
      var vals = parseValues(node.getAttribute("data-values"));
      var unit = node.getAttribute("data-unit") || "";
      var dec = node.hasAttribute("data-dec") ? Math.max(0, parseInt(node.getAttribute("data-dec"), 10) || 0) : null;
      var base = node.textContent.trim();
      var values = {}, errs = {};
      var tree = null, treeErr = null;
      if (expr) {
        try {
          tree = parse(expr, Object.keys(nums));
        } catch (err) {
          treeErr = err.message;
          console.error("[calc] data-derive=\"" + expr + "\" 를 거부했다: " + err.message + " (모든 경우 결과는 '?')", node);
          node.setAttribute("data-derive-error", err.message);
        }
      }
      // 셈을 못 한 경우는 저자가 적은 원래 글로 돌아가지 않고 '?' 로 그린다(calc.calc 와 같다). 원래 글로 돌아가면
      // '인원이 0명이면 1인당은 100만 원' 처럼 틀린 문장이 오류 표시 없이 그려졌다(2026-11-30 verify2 w4_div0)
      function fail(cs, why, whole) {
        errs[cs] = why;
        node.setAttribute("data-derive-error", why);
        if (!whole) console.error("[calc] data-derive" + (expr ? "=\"" + expr + "\"" : "") + " 경우 '" + cs + "': " + why + " (그 경우 결과는 '?')", node);
      }
      var decs = [];
      cases.forEach(function (cs) {
        var v = NaN;
        if (expr) {
          if (!tree) { fail(cs, treeErr, true); values[cs] = NaN; return; }
          var env = {};
          Object.keys(nums).forEach(function (nm) { env[nm] = nums[nm][cs]; });
          var bad = idsOf(tree).filter(function (nm) { return !isFinite(env[nm]); });
          if (bad.length) {
            fail(cs, bad.map(function (nm) { return (numWhy[nm] && numWhy[nm][cs]) || "이름 '" + nm + "' 의 값이 숫자가 아니다"; }).join(", "));
          } else {
            try { v = run(tree, env); } catch (err2) { fail(cs, err2.message); }
          }
        } else if (cs in vals.map) {
          v = strictNum(vals.map[cs]);
          if (isFinite(v)) decs.push(decOfValue(vals.map[cs]));
          else fail(cs, "data-values 의 '" + vals.map[cs] + "' 은 숫자 글이 아니다(단위는 data-unit 에 적는다)");
        } else {
          console.warn("[calc] data-derive 에 경우 '" + cs + "' 값이 없어 원래 글을 쓴다", node);
          v = strictNum(base);
          if (!isFinite(v)) fail(cs, "경우 값이 없고 원래 글 '" + base + "' 도 숫자 글이 아니다");
        }
        values[cs] = isFinite(v) ? v : NaN;
      });
      var finite = cases.map(function (cs) { return values[cs]; }).filter(function (x) { return isFinite(x); });
      var d;
      if (dec !== null) d = dec;
      else if (!expr) d = decs.length ? Math.max.apply(null, decs) : 0;
      else d = autoDec(finite, tree ? inputDec(tree, numDec) : 0);
      var texts = {}, rounded = false, zeroed = [];
      cases.forEach(function (cs) {
        var x = values[cs];
        if (!isFinite(x)) { values[cs] = NaN; texts[cs] = "?"; return; }
        var r = round(x, d, "half-up");
        if (!isExact(x, d)) rounded = true;
        if (r === 0 && x !== 0) zeroed.push(cs + " " + x);
        values[cs] = r;
        texts[cs] = fmt(r, d);
      });
      if (zeroed.length) {
        console.warn("[calc] data-derive" + (expr ? "=\"" + expr + "\"" : "") + " 결과 " + zeroed.join(", ") + " 이 소수 " + d + "자리 반올림으로 0 이 된다. data-dec 를 늘린다(장부에 반올림 규칙을 적었다)", node);
      }
      if (rounded) node.setAttribute("data-derive-rounded", String(d));
      w.derives.push({ node: node, expr: expr, values: values, texts: texts, dec: d, unit: unit, errs: errs, rounded: rounded,
        alts: makeSlot(node, texts, cases, "derive") });
    });
    if (!w.vars.length && !w.derives.length) console.warn("[calc] data-whatif 안에 data-var 도 data-derive 도 없다", wrap);

    // 경우 장부
    var id = wrap.id ? "#" + wrap.id : null;
    var ledgers = slide ? Array.prototype.filter.call(slide.querySelectorAll("[data-whatif-ledger]"), function (lg) {
      var to = (lg.getAttribute("data-whatif-ledger") || "").trim();
      return to ? (id && to === id) : !lg.__wiOwner;
    }) : [];
    var notes = ledgerNotes(w);
    if (ledgers.length) {
      var lg = ledgers[0];
      lg.__wiOwner = wrap;
      w.ledger = lg;
      var typed = lg.textContent.trim();
      if (!typed) lg.textContent = ledgerText(w);
      else notes.errors = notes.errors.concat(typedLedgerGaps(w, typed));
      lg.classList.add("wi-ledger");
      if (lg.hasAttribute("data-b") && !lg.hasAttribute("data-fx")) lg.setAttribute("data-fx", "fade");
      // 반올림 규칙과 셈 오류는 장부 밑에 적는다(끝 화면·인쇄에 남는다). 식 그림(calc.calc)의 반올림 줄·오류 글과 같은 자리 구실이다
      notes.round.forEach(function (t) { el("span", "wi-note", lg, t); });
      notes.errors.forEach(function (t) { var e = el("span", "wi-err", lg, t); e.setAttribute("role", "status"); });
      if (notes.round.length) lg.setAttribute("data-whatif-rounded", "");
      if (notes.errors.length) lg.setAttribute("data-whatif-error", "");
    } else {
      console.warn("[calc] 경우 장부(data-whatif-ledger) 가 이 장에 없다. 끝 화면에 모든 경우가 남도록 <p data-whatif-ledger></p> 를 단다", wrap);
      if (notes.round.length) console.warn("[calc] 결과를 반올림했는데(" + notes.round.join(", ") + ") 장부가 없어 화면에 반올림 규칙을 적을 곳이 없다", wrap);
    }
    if (notes.errors.length) wrap.setAttribute("data-whatif-error", "");

    // 화면 단추
    if (slide) {
      Array.prototype.forEach.call(slide.querySelectorAll("[data-whatif-ctl]"), function (ctl) {
        var to = (ctl.getAttribute("data-whatif-ctl") || "").trim();
        if (to ? !(id && to === id) : ctl.__wiOwner) return;
        ctl.__wiOwner = wrap;
        w.ctl.push(ctl);
        ctl.classList.add("wi-ctl");
        Array.prototype.forEach.call(ctl.querySelectorAll("[data-whatif-go]"), function (btn) {
          var cs = btn.getAttribute("data-whatif-go");
          if (cases.indexOf(cs) < 0) console.warn("[calc] 단추의 경우 '" + cs + "' 가 없다(경우: " + cases.join(", ") + ")", btn);
          if (!btn.textContent.trim()) btn.textContent = w.names[cs] || cs;
          if (!btn.hasAttribute("aria-label") && w.names[cs]) btn.setAttribute("aria-label", w.names[cs]);
          btn.addEventListener("click", function (e) {
            if (!liveOn(w)) return;
            w.override = cs;
            draw(w, cs, false);
            if (e.detail > 0 && btn.blur) btn.blur(); // 마우스로 누른 뒤 포커스를 남기지 않는다(Space·Enter 가 다시 단추를 누르지 않게)
          });
        });
        if (!w.live) console.warn("[calc] data-whatif-ctl 이 있지만 감싸개에 data-whatif-live 가 없어 단추를 감춘다", ctl);
      });
    }
    whatifs.push(w);
    // 처음 그림: 비트 0 의 경우(DeckBeat 가 붙으면 그 값으로 바뀐다)
    draw(w, caseFor(w, 0), true);
    return w;
  }

  function ledgerText(w) {
    return w.cases.map(function (cs) {
      var left = w.vars.length ? w.vars.map(function (v) { return v.texts[cs]; }).join(", ") : (w.names[cs] || cs);
      var right = w.derives.map(function (d) { return d.texts[cs] + d.unit; }).join(", ");
      return right ? left + " → " + right : left;
    }).join(" · ");
  }

  // 장부 밑에 적을 반올림 규칙과 셈 오류(경우 이름으로)
  function ledgerNotes(w) {
    var round = [], errors = [];
    w.derives.forEach(function (d) {
      if (d.rounded) {
        var t = "결과는 " + roundText(d.dec, "half-up");
        if (round.indexOf(t) < 0) round.push(t);
      }
      var byWhy = {}, order = [];
      w.cases.forEach(function (cs) {
        var why = d.errs[cs];
        if (!why) return;
        if (!(why in byWhy)) { byWhy[why] = []; order.push(why); }
        byWhy[why].push("‘" + (w.names[cs] || cs) + "’");
      });
      order.forEach(function (why) {
        var t = byWhy[why].join(", ") + " 경우는 셈을 못 해 ? 로 둔다: " + why;
        if (errors.indexOf(t) < 0) errors.push(t);
      });
    });
    return { round: round, errors: errors };
  }

  // 저자가 손으로 쓴 장부는 엔진이 계산한 결과를 경우 순서대로 모두 담아야 한다. 다르면 장부와 문장이 서로 다른 숫자를 말한다
  // (2026-11-30 verify2 w3_typedledger: 문장 1,188, 장부 1,200).
  // 글 조각이 아니라 숫자 낱말을 견준다. 예전에는 쉼표·빈칸을 뺀 글에서 부분 글을 찾아 계산값 20 이 장부의 200 안에서
  // '찾혔다'(2026-11-30 reverify r_typed: 문장 20 / 10, 장부 '2명 → 200 · 1명 → 100', 오류 없음).
  // 1) 장부 글에서 가정 낱말 글(경우마다 한 번, 경우 순서로)을 지운다. 지우지 않으면 '20명 → 200' 의 20명이 계산값 20 으로 잡힌다.
  // 2) 남은 글의 숫자 낱말(쉼표는 세 자리 묶음만, 바로 앞 빼기 부호 포함)을 읽는다. 숫자 글이 아닌 낱말은 어느 값과도 같지 않다.
  // 3) 경우 순서·식 순서대로 계산값과 같은 낱말을 앞에서부터 찾는다. 없으면 '없다', 앞쪽에만 있으면 '자리가 다르다'(두 경우 값이 뒤바뀐 장부)
  function ledgerTokens(text) {
    var out = [];
    var re = /(?:\d|\.\d)[\d.,]*/g, m;
    while ((m = re.exec(text))) {
      var t = m[0].replace(/[.,]+$/, "");
      var at = m.index;
      var pre = at > 0 ? text[at - 1] : "";
      var neg = MINUS_CH.indexOf(pre) >= 0 && pre !== "" && !(at > 1 && WORDCH.test(text[at - 2]));
      var v = strictNum(t);
      out.push({ v: isFinite(v) ? (neg ? -v : v) : NaN, text: (neg ? pre : "") + t, at: at });
    }
    return out;
  }

  // 장부 숫자 낱말과 견줄 '자리'. 한 자리는 받을 수 값(vals)과 숫자 글이 아닌 낱말 글(texts)을 가진다
  function sameNum(a, b) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)); }
  function slotTakes(slot, tk) {
    if (isFinite(tk.v)) return slot.vals.some(function (x) { return sameNum(tk.v, x); });
    return slot.texts.indexOf(tk.text) >= 0;
  }
  function textSlots(text, extraVal) {
    var tks = ledgerTokens(String(text || ""));
    return tks.map(function (tk) {
      var vals = isFinite(tk.v) ? [tk.v] : [];
      // 글에 숫자 낱말이 하나뿐이면 저자가 data-nums 로 적은(또는 읽은) 수로 써도 받는다('△3%p' 를 장부에 '-3%p' 로)
      if (tks.length === 1 && isFinite(extraVal)) vals.push(extraVal);
      return { vals: vals, texts: isFinite(tk.v) ? [] : [tk.text], need: false, what: "input" };
    });
  }

  // 경우 하나의 자리: 가정 낱말 글·경우 이름·단위의 숫자는 있어도 되고(need false), 계산값은 꼭 있어야 한다(need true)
  function caseSlots(w, cs) {
    var slots = [];
    w.vars.forEach(function (v) { slots = slots.concat(textSlots(v.texts[cs], v.nums[cs])); });
    slots = slots.concat(textSlots(w.names[cs]));
    w.derives.forEach(function (d) {
      slots = slots.concat(textSlots(d.unit));
      if (isFinite(d.values[cs])) slots.push({ vals: [d.values[cs]], texts: [], need: true, what: "out", d: d });
    });
    return slots;
  }

  // 토막 tks 의 숫자 낱말을 모두 서로 다른 자리에 하나씩 놓고, 꼭 있어야 하는 자리는 모두 채울 수 있는가(작은 되짚기 찾기)
  function blockFits(tks, slots, budget) {
    var need = slots.filter(function (s) { return s.need; }).length;
    if (tks.length < need) return false;
    var used = slots.map(function () { return false; });
    function go(ti, filled) {
      if (--budget.n < 0) return false;
      if (ti === tks.length) return filled === need;
      if (tks.length - ti < need - filled) return false;
      for (var si = 0; si < slots.length; si++) {
        if (used[si] || !slotTakes(slots[si], tks[ti])) continue;
        used[si] = true;
        if (go(ti + 1, filled + (slots[si].need ? 1 : 0))) return true;
        used[si] = false;
      }
      return false;
    }
    return go(0, 0);
  }

  // 저자가 손으로 쓴 장부는 엔진이 계산한 결과를 경우 순서대로 모두 담아야 하고, 그 밖의 숫자는 그 경우의 가정 낱말·경우 이름에서만
  // 와야 한다. 다르면 장부와 문장이 서로 다른 숫자를 말한다(2026-11-30 verify2 w3_typedledger: 문장 1,188, 장부 1,200).
  // 글 조각이 아니라 숫자 낱말을 값으로 견준다. 예전 판들은
  //   (1) 부분 글을 찾아 계산값 20 이 장부의 200 안에서 '찾혔고'(reverify r_typed),
  //   (2) 가정 낱말 글을 글자 그대로 찾아 지웠기에 장부가 그 글을 다르게 쓰면('1,000원' 을 '1000원', '10명' 을 '10') 지우지 못해
  //       다음 경우의 가정 값 20 이 앞 경우의 계산값 20 으로 잡혔다(2026-11-30 verify CALC p3a '10 → 200 · 20 → 40',
  //       p4a '1000원 → 20000원 · 2000원 → 4,000원': 장부의 200, 20000 이 오류 없이 남았다).
  // 이제 장부의 숫자 낱말을 경우 순서대로 이어진 토막으로 나눠, 토막마다 모든 숫자 낱말이 그 경우의 자리 하나씩을 차지하고
  // 계산값 자리는 모두 차야 통과한다. 어느 경우의 자리에도 놓이지 못하는 숫자(200, 20000)가 하나라도 있으면 실패다.
  function ledgerFits(w, toks) {
    var slotsOf = w.cases.map(function (cs) { return caseSlots(w, cs); });
    var memo = {}, budget = { n: 200000 };
    function f(i, j) {
      if (j === w.cases.length) return i === toks.length;
      var key = i + ":" + j;
      if (key in memo) return memo[key];
      var ok = false;
      for (var e = i; e <= toks.length && !ok; e++) {
        if (blockFits(toks.slice(i, e), slotsOf[j], budget) && f(e, j + 1)) ok = true;
      }
      memo[key] = ok;
      return ok;
    }
    return f(0, 0);
  }

  function typedLedgerGaps(w, typed) {
    var toks = ledgerTokens(typed);
    if (ledgerFits(w, toks)) return [];
    // 맞지 않으면 어디가 다른지 적는다. 1) 경우 순서대로 가정 낱말·이름 숫자를 앞에서부터 잡아 두고
    // 2) 남은 숫자 낱말에서 계산값을 경우 순서대로 찾는다(없다 / 자리가 다르다) 3) 그래도 다 찾으면 어느 자리에도 없는 숫자를 적는다
    var claimed = toks.map(function () { return false; }), took = toks.map(function () { return false; });
    var cur = 0;
    w.cases.forEach(function (cs) {
      caseSlots(w, cs).forEach(function (slot) {
        if (slot.need) return;
        for (var i = cur; i < toks.length; i++) if (!claimed[i] && slotTakes(slot, toks[i])) { claimed[i] = true; cur = i + 1; return; }
      });
    });
    var out = [];
    var say = function (msg) { console.error("[calc] " + msg, w.ledger || w.wrap); out.push(msg); };
    var order = w.cases.map(function (c) { return w.names[c] || c; }).join(" → ");
    cur = 0;
    w.cases.forEach(function (cs) {
      w.derives.forEach(function (d) {
        if (!isFinite(d.values[cs])) return;
        var want = d.values[cs];
        for (var i = cur; i < toks.length; i++) if (!claimed[i] && !took[i] && sameNum(toks[i].v, want)) { took[i] = true; cur = i + 1; return; }
        var t = d.texts[cs];
        say(toks.some(function (tk, k) { return !claimed[k] && sameNum(tk.v, want); })
          ? "장부 글의 ‘" + (w.names[cs] || cs) + "’ 경우 계산값 " + t + d.unit + " 이 경우 순서(" + order + ")에 맞는 자리에 없다(두 경우 값이 뒤바뀌었는지 본다)"
          : "장부 글에 ‘" + (w.names[cs] || cs) + "’ 경우의 계산값 " + t + d.unit + " 이 없다(장부를 비워 두면 엔진이 채운다)");
      });
    });
    if (!out.length) {
      var stray = toks.filter(function (tk, k) { return !claimed[k] && !took[k]; }).map(function (tk) { return tk.text; });
      say(stray.length
        ? "장부 글의 숫자 " + stray.join(", ") + " 은 어느 경우의 가정 값·계산값도 아니다(문장과 다른 숫자다. 장부를 비워 두면 엔진이 채운다)"
        : "장부 글의 숫자가 경우 순서(" + order + ")대로 놓이지 않았다(장부를 비워 두면 엔진이 채운다)");
    }
    return out;
  }

  function caseFor(w, beat) {
    if (!w.keys.length) return w.cases[0] || null;
    var name = w.keys[0].name;
    for (var i = 0; i < w.keys.length; i++) if (w.keys[i].b <= beat) name = w.keys[i].name;
    return name;
  }

  // ── 2) 가정 바꾸기: 그리기 ──────────────────────────────────────────

  function liveOn(w) {
    return w.live && MODE === "screen" && !isStill() && !printing();
  }

  function printing() {
    return !!(window.matchMedia && window.matchMedia("print").matches);
  }

  // 쪼갠 문장(scene.js)의 읽기 이름을 지금 경우로 고친다
  function fixName(w) {
    var n = w.wrap;
    var host = n.classList.contains("fx-split") ? n : n.querySelector(".fx-split");
    if (!host || !host.hasAttribute("aria-label")) return;
    var out = "";
    (function walk(e) {
      for (var c = e.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1 && c.tagName !== "SCRIPT" && c.getAttribute("aria-hidden") !== "true") walk(c);
        else if (c.nodeType === 1 && c.tagName === "BR") out += " ";
      }
    })(host);
    host.setAttribute("aria-label", out.replace(/\s+/g, " ").trim());
  }

  // 들어오는 경우의 숫자 글 노드(쪼갠 조각 안이어도 숫자 하나가 한 글 노드에 있을 때만 센다)
  function numberNode(alt) {
    var tw = document.createTreeWalker(alt, NodeFilter.SHOW_TEXT);
    var n;
    var whole = (alt.textContent || "").replace(/\s+/g, "");
    while ((n = tw.nextNode())) {
      var m = FIRST_NUM.exec(n.nodeValue);
      if (m) return whole.indexOf(m[0]) >= 0 && FIRST_NUM.exec(whole)[0] === m[0] ? { node: n, at: m.index, text: m[0] } : null;
    }
    return null;
  }

  function stopTween(w) {
    if (!w.tween) return;
    cancelAnimationFrame(w.tween.raf);
    w.tween.slots.forEach(function (s) { s.node.nodeValue = s.final; });
    w.tween = null;
  }

  function draw(w, cs, instant) {
    if (!cs) return;
    if (cs === w.shown && !instant) return;
    var prev = w.shown;
    stopTween(w);
    if (instant || prev === null) w.wrap.classList.add("wi-instant");
    var bdur = beatDur(w.slide, w.beat === null ? 0 : w.beat);
    var roll = !instant && prev !== null && bdur >= BASE_MIN;
    w.wrap.classList.toggle("wi-roll", roll); // 굴리는 동안 결과 숫자는 옅어졌다 켜지지 않는다(calc.css)
    function apply(alts) {
      Object.keys(alts).forEach(function (k) {
        var on = k === cs;
        alts[k].classList.toggle("is-case", on);
        alts[k].classList.toggle("is-left", !on && k === prev);
        if (on) alts[k].removeAttribute("aria-hidden");
        else alts[k].setAttribute("aria-hidden", "true");
      });
    }
    w.vars.forEach(function (v) { apply(v.alts); });
    w.derives.forEach(function (d) { apply(d.alts); });
    w.shown = cs;
    w.wrap.setAttribute("data-whatif-case", cs);
    w.ctl.forEach(function (ctl) {
      Array.prototype.forEach.call(ctl.querySelectorAll("[data-whatif-go]"), function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-whatif-go") === cs ? "true" : "false");
      });
    });
    fixName(w);
    if (w.wrap.classList.contains("wi-instant")) {
      void w.wrap.offsetWidth; // 바뀐 값을 전환 없이 그린 뒤 전환 규칙을 되돌린다
      w.wrap.classList.remove("wi-instant");
    }
    if (instant || prev === null) return;
    // 결과 숫자 세기(0.9초, 그 비트 길이 안에서): 들어오는 경우의 숫자를 앞 경우 값에서 센다
    var slots = [];
    w.derives.forEach(function (d) {
      var a = d.values[prev], b = d.values[cs];
      if (!isFinite(a) || !isFinite(b) || a === b) return;
      var nn = numberNode(d.alts[cs]);
      if (!nn) return;
      var whole = nn.node.nodeValue;
      slots.push({ node: nn.node, pre: whole.slice(0, nn.at), post: whole.slice(nn.at + nn.text.length), from: a, to: b, dec: d.dec, final: whole });
    });
    if (!slots.length) return;
    var hold = roll ? BASE_HOLD : 0;
    var dur = roll ? Math.min(BASE_ROLL, bdur - BASE_HOLD) : Math.min(COUNT, bdur);
    var t0 = performance.now();
    var tw = { slots: slots, raf: 0 };
    w.tween = tw;
    function frame() {
      if (w.tween !== tw) return;
      var k = Math.min(1, Math.max(0, (performance.now() - t0) / 1000 - hold) / dur);
      // out4(scene.js count 기본 이징과 같다). 굴리기는 cubic-bezier(.16,1,.3,1) 에 맞는 지수 감속(count-base)
      var e = roll ? (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)) : 1 - Math.pow(1 - k, 4);
      slots.forEach(function (s) {
        s.node.nodeValue = k >= 1 ? s.final : s.pre + fmt(round(s.from + (s.to - s.from) * e, s.dec, "half-up"), s.dec) + s.post;
      });
      if (k < 1) tw.raf = requestAnimationFrame(frame);
      else w.tween = null;
    }
    slots.forEach(function (s) { s.node.nodeValue = s.pre + fmt(s.from, s.dec) + s.post; });
    tw.raf = requestAnimationFrame(frame);
  }

  function onBeat(w, beat, info) {
    w.beat = beat;
    w.still = !!info.still;
    w.override = null;
    var animate = !info.still && info.current && (info.reason === "beat" || info.reason === "slide");
    draw(w, caseFor(w, beat), !animate);
    syncCtl(w);
  }

  // ── 2) 가정 바꾸기: 살아 있는 조작 ──────────────────────────────────

  function syncCtl(w) {
    var on = liveOn(w);
    w.ctl.forEach(function (ctl) {
      if (!on) { ctl.setAttribute("data-whatif-ctl-state", "off"); return; }
      if (ctl.getAttribute("data-whatif-ctl-state") !== "shown") ctl.setAttribute("data-whatif-ctl-state", "idle");
    });
  }

  function currentSlideEl() {
    var s = window.stage;
    return s && s.slides ? s.slides[s.currentSlide] : null;
  }

  function step(dir) {
    var cur = currentSlideEl();
    var done = false;
    whatifs.forEach(function (w) {
      if (w.slide !== cur || !liveOn(w) || !w.cases.length) return;
      var i = w.cases.indexOf(w.shown);
      var j = Math.max(0, Math.min(w.cases.length - 1, (i < 0 ? 0 : i) + dir));
      w.override = w.cases[j];
      draw(w, w.cases[j], false);
      done = true;
    });
    return done;
  }

  function onKey(e) {
    if (e.key !== "[" && e.key !== "]") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
    var s = window.stage;
    if (s && s.overviewEl && s.overviewEl.classList.contains("open")) return;
    if (step(e.key === "]" ? 1 : -1)) e.preventDefault();
  }

  var hideTimer = 0;
  function showCtl(slide) {
    var any = false;
    whatifs.forEach(function (w) {
      if (w.slide !== slide || !liveOn(w)) return;
      w.ctl.forEach(function (ctl) { ctl.setAttribute("data-whatif-ctl-state", "shown"); any = true; });
    });
    if (!any) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { hideCtl(false); }, CTL_HIDE_MS);
  }

  function hideCtl(force) {
    whatifs.forEach(function (w) {
      w.ctl.forEach(function (ctl) {
        if (ctl.getAttribute("data-whatif-ctl-state") !== "shown") return;
        if (!force && (ctl.matches(":hover") || ctl.contains(document.activeElement))) {
          clearTimeout(hideTimer);
          hideTimer = setTimeout(function () { hideCtl(false); }, CTL_HIDE_MS);
          return;
        }
        ctl.setAttribute("data-whatif-ctl-state", "idle");
      });
    });
  }

  function onSlideChange() {
    // 단계가 바뀌면 비트의 경우로 돌아간다. 비트 값이 같아 DeckBeat 가 부르지 않는 경우(장을 떠났다 돌아옴)도 여기서 되돌린다
    hideCtl(true);
    whatifs.forEach(function (w) {
      if (w.override === null) return;
      w.override = null;
      queueMicrotask(function () {
        if (w.override !== null || w.beat === null) return;
        draw(w, caseFor(w, w.beat), !(w.slide === currentSlideEl() && !w.still));
      });
    });
  }

  // ── 붙이기 ──────────────────────────────────────────────────────────

  function prepAll() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-whatif]"), prepWhatif);
  }

  var attached = false;
  function attach() {
    if (attached) return;
    attached = true;
    prepAll();
    if (!whatifs.length) return;
    if (!window.DeckBeat || typeof window.DeckBeat.watch !== "function") {
      console.error("[calc] engine/beat.js 가 없다: scene.js 바로 뒤에 부른다");
      whatifs.forEach(function (w) {
        var last = w.keys.length ? w.keys[w.keys.length - 1].name : w.cases[w.cases.length - 1];
        w.beat = w.n - 1;
        draw(w, last, true);
        syncCtl(w);
      });
      return;
    }
    whatifs.forEach(function (w) {
      if (!w.slide) return;
      window.DeckBeat.watch(w.wrap, function (beat, info) { onBeat(w, beat, info); });
      syncCtl(w);
    });
    document.addEventListener("slidechange", onSlideChange);
    if (MODE === "screen") {
      document.addEventListener("keydown", onKey);
      document.addEventListener("pointermove", function (e) {
        var s = e.target && e.target.closest ? e.target.closest(".slide") : null;
        if (s) showCtl(s);
      }, { passive: true });
      document.addEventListener("focusin", function (e) {
        var c = e.target && e.target.closest ? e.target.closest("[data-whatif-ctl]") : null;
        if (c && c.__wiOwner) showCtl(c.closest(".slide"));
      });
    }
  }

  window.DeckCalc = {
    version: "1.3.0",
    compute: compute,
    round: round,
    parse: parse,
    evaluate: evaluate,
    readNumber: readNum,
    strictNumber: strictNum,
    caseOf: function (wrap) { var w = wrap && wrap.__wi; return w ? w.shown : null; },
    cases: function (wrap) { var w = wrap && wrap.__wi; return w ? w.cases.slice() : []; },
    setCase: function (wrap, name) { var w = wrap && wrap.__wi; if (!w || w.cases.indexOf(name) < 0) return false; w.override = name; draw(w, name, isStill()); return true; },
    defaults: { termMax: TERM_MAX, reveal: REVEAL, stagger: STAGGER, count: COUNT, fly: FLY, fitMin: FIT_MIN, swapOut: SWAP_OUT, swapInDelay: SWAP_IN_DELAY }
  };

  // 식 그림: vis.js 가 보류해 둔 그림을 지금 만든다(scene.js 가 그 장을 준비하기 전)
  defineCalc();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayoutAll);
  window.addEventListener("load", relayoutAll);
  document.addEventListener("slidechange", relayoutAll);

  // 가정 바꾸기: 지금 읽힌 감싸개를 바로 준비한다(body 끝). head 에 두었으면 DOMContentLoaded 를 window 캡처로 받아
  // stage.js·scene.js(document 듣개)보다 먼저 준비한다. DeckBeat 는 DOMContentLoaded 에서 찾는다(beat.js 가 뒤에 실려도 된다)
  prepAll();
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", prepAll, true);
    document.addEventListener("DOMContentLoaded", attach);
  } else {
    setTimeout(attach, 0);
  }
})();
