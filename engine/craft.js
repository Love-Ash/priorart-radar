/*
  모션 마감 도구 (craft, 2026-11-29). classic script, 의존성 없음. scene.js 와 함께 쓴다(scene.js 가 쓰는 --k, --kr 를 읽는다).

  왜 있나
  - 11/11 모션 심층 조사(~/.claude/skills/deck/references/motion-craft-20261111.md, 원본 카드
    deck_system/references/stage_refs/motion-craft-20261111/cases.json)에서 본 다섯 원본 가운데 엔진에 들어간 것은 곡면 재질(Vercel) 하나였다.
    나머지 관찰을 data-fx 이름 네 개로 옮긴다. 원본의 코드·그림은 가져오지 않았고, 관찰한 동작의 의미만 옮겼다.

  효과 (scene.js 의 data-fx 에 이름을 더 단다. data-b, data-at, data-ease 규칙은 scene.js 와 같다)
  - sheen  제품 이미지 위를 지나는 반사 띠와 카메라 도착.
           근거: Apple 공식 영상 55분 20초(렌즈 테두리와 금속 면의 밝고 어두운 영역), 57분 25초(어두운 제품 컷).
           카드의 "카메라의 도착 위치와 정착 후의 움직임" 을 4.5% 확대에서 제자리로 오는 도착으로, 반사를 밝은 띠와 그 앞의 어두운 띠 한 쌍으로 옮겼다.
           data-sheen-mask 를 달면 안쪽 img 의 알파(누끼 제품 사진)로 띠를 잘라 물체 위에만 빛이 지난다.
  - depth  뒤로 겹친 판이 비트 진행에 맞춰 벌어진다. 뒤 판일수록 테두리가 어둡고 조금 작다.
           근거: NVIDIA 공식 영상 1시간 8분 35초(4115초), 4117.5초와 4126.0초 캡처(뒤로 겹친 프레임, 밝기가 다른 테두리, 가까이 놓인 라벨).
           직계 자식이 판이다. 첫 자식이 맨 앞. 벌어지는 방향과 거리는 --depth-dx, --depth-dy.
  - rows   표의 행이 같은 열 기준선을 지키며 잘림 상자 안에서 차례로 올라와 살짝 넘쳤다 자리 잡는다. 머리행은 처음부터 있다.
           근거: Stripe 제작자 표 클립(6.9초) 0.8초, 4.6초, 6.8초 부근(같은 열 구조에 행을 넣고 정렬을 유지한 채 등장 간격과 경로를 조정).
           data-row-stagger(0~0.9, 기본 0.55)가 행 사이 겹침이다. 행은 tbody tr, 없으면 [data-row], 없으면 직계 자식.
           12/10 홍보 화법(data-register="promo" 나 data-rows="promo"): 행이 제자리에서 켜지고 열이 차례로, 마지막 열이 옆에서 밀려 앉는다
           (Stripe 거래 표 60fps 실측, 아래 PROMO_ROWS). 머리말의 '살짝 넘쳤다'는 12/3 에 뺐다(지금 곡선은 out3, 넘침 0)
  - press  버튼이나 아이콘이 눌렸다 되튀고 상태가 바뀐다. 안쪽 [data-press-icon] 은 돌며 자리를 옮기고, 눌린 순간 is-done 이 붙는다.
           근거: Stripe 제작자 아이콘 클립(3초, 작은 아이콘의 회전과 위치 변화, 도착과 잔동작).
           data-press-turn(도, 기본 180). .press-a / .press-b 자식이 있으면 눌린 뒤 b 로 바뀐다.
  모양은 craft.css 가 정한다. 색은 테마 토큰만 쓴다.
  내보내기·정지·움직임 줄이기는 scene.js 가 끝 값(--kr 1)을 한 번 쓰니 여기서도 끝 모습(띠 지나감, 판 벌어짐, 행 다 보임, 상태 b)이 된다.

  계산이 필요한 rows·press 만 이 파일이 돈다. 따로 rAF 를 돌리지 않고, scene.js 가 요소의 style 을 고칠 때(MutationObserver) 한 번 계산한다.
  그래서 scene.js 가 멈추면(숨은 탭, 정지 화면) 이 파일도 멈춘다.
*/
(function () {
  "use strict";

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function out3(x) { var y = 1 - x; return 1 - y * y * y; }
  function io3(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function back(s) { return function (x) { var y = x - 1; return 1 + y * y * ((s + 1) * y + s); }; }
  var settle = back(1.35);

  function kr(el) {
    var v = parseFloat(el.style.getPropertyValue("--kr"));
    return isFinite(v) ? clamp01(v) : 0;
  }

  function has(el, name) {
    return (" " + (el.getAttribute("data-fx") || "") + " ").indexOf(" " + name + " ") >= 0;
  }

  // ── rows ────────────────────────────────────────────────────────────

  function rowsOf(el) {
    var list = el.querySelectorAll("tbody > tr");
    if (!list.length) list = el.querySelectorAll("[data-row]");
    if (!list.length) list = el.children;
    return Array.prototype.slice.call(list);
  }

  // ── rows 홍보 화법(12/10 V01, Stripe Borderless 거래 표 60fps 실측) ─────────────────────────
  // 행은 올라오지 않고 제자리에서 켜진다. 행 시작 간격 0.16초(실측 150~175ms), 같은 행 안의 열은 0.05초씩(금액 0, 통화 +50, 유형 +100ms),
  // 마지막 열은 +0.025초 더 늦게(상대방 +170~180ms) 32px 오른쪽에서 밀려 들어와 앉는다. 열 시차는 4열 표 하나에서만 쟀다(3열·5열의 마지막 열
  // 시각은 같은 규칙을 넓힌 것이고 재지 않았다). 칸이 켜지는 데 0.15초(실측 약 150ms, 곡선 모양은 재지 못해 out3).
  // 마지막 열 미끄러짐: 원본은 32px, 약 0.17초, 프레임당 5px 에서 2px 세 값을 쟀는데 셋은 한꺼번에 맞지 않는다(5→2px 가 곧게 줄면 35.7px).
  // 32px 와 0.17초를 지키고 처음·끝 속도 비 5:2 만 따랐다(그래서 프레임당 4.5px 에서 1.8px). 속도가 곧게 준다는 모양은 정한 것이다.
  // 구간이 짧으면 시간표를 같은 비로 줄인다.
  // 손잡이: data-row-gap-s, data-col-gap-s, data-cell-s, data-last-slide(px, 0 이면 미끄러짐 없음). data-rows="promo|classic" 이 화법을 이긴다
  var PROMO_ROWS = { rowGap: 0.16, colGap: 0.05, lastExtra: 0.025, cell: 0.15, slidePx: 32, slide: 0.17 };
  // 속도가 v0 에서 v1 로 곧게 주는 이동(v0:v1 = 5:2)의 진행도: 평균 속도로 나누면 v(0)=10/7, v(1)=4/7
  function slideCurve(u) { return u * (10 / 7 - (3 / 7) * u); }
  function numAttr(el, name, dflt) {
    var v = parseFloat(el.getAttribute(name));
    return isFinite(v) && v >= 0 ? v : dflt;
  }

  function renderRowsPromo(item) {
    var x = kr(item.el);
    var key = x.toFixed(4);
    if (key === item.last) return;
    item.last = key;
    var L = (window.DeckScene && window.DeckScene.windowOf && window.DeckScene.windowOf(item.el)) || 1;
    var p = item.promo, n = item.rows.length, cols = item.cols;
    var lastOff = cols > 1 ? (cols - 1) * p.colGap + p.lastExtra : 0;
    var total = (n - 1) * p.rowGap + lastOff + Math.max(p.cell, p.slidePx > 0 ? p.slide : 0);
    var f = total > L ? L / total : 1;
    var t = x * L;
    for (var i = 0; i < n; i++) {
      var cells = item.cells[i];
      for (var j = 0; j < cells.length; j++) {
        var last = cols > 1 && j === cells.length - 1;
        var start = (i * p.rowGap + (last ? lastOff : j * p.colGap)) * f;
        var ck = clamp01((t - start) / (p.cell * f));
        var st = cells[j].style;
        st.setProperty("--ck", out3(ck).toFixed(4));
        if (last && p.slidePx > 0) st.setProperty("--cx", (p.slidePx * (1 - slideCurve(clamp01((t - start) / (p.slide * f))))).toFixed(2) + "px");
      }
      item.rows[i].classList.toggle("is-in", t >= (i * p.rowGap + lastOff) * f + Math.max(p.cell, p.slide) * f);
    }
  }

  function renderRows(item) {
    if (item.promo) return renderRowsPromo(item);
    var x = kr(item.el);
    var n = item.rows.length;
    var s = n > 1 ? item.stagger : 0;
    var span = Math.max(0.001, 1 - s);
    var key = x.toFixed(4);
    if (key === item.last) return;
    item.last = key;
    for (var i = 0; i < n; i++) {
      var start = n > 1 ? (i / (n - 1)) * s : 0;
      var r = clamp01((x - start) / span);
      var row = item.rows[i];
      // 12/3(E1·E12): 옅기와 위치가 같은 감속 곡선이고 넘침은 없다
      row.style.setProperty("--rk", out3(r).toFixed(4));
      row.style.setProperty("--ry", (1 - out3(r)).toFixed(4));
      row.classList.toggle("is-in", r >= 1);
    }
  }

  // ── press ───────────────────────────────────────────────────────────

  // 0~0.25 누름(io3), 그 뒤 감쇠 진동으로 되튐. 1 에서 정확히 0 이다(cos 2.5π = 0)
  function pressCurve(x) {
    if (x <= 0) return 0;
    if (x < 0.25) return io3(x / 0.25);
    var y = (x - 0.25) / 0.75;
    return Math.cos(y * Math.PI * 2.5) * Math.exp(-y * 4.2);
  }

  function renderPress(item) {
    var x = kr(item.el);
    var key = x.toFixed(4);
    if (key === item.last) return;
    item.last = key;
    var rel = clamp01((x - 0.25) / 0.75);
    var st = item.el.style;
    st.setProperty("--press", (x >= 1 ? 0 : pressCurve(x)).toFixed(4));
    st.setProperty("--turn", out3(rel).toFixed(4));
    st.setProperty("--ring", rel.toFixed(4));
    item.el.classList.toggle("is-done", x >= 0.25);
  }

  // 칸 안의 내용을 움직일 안쪽 상자로 감싼다. 같은 노드를 옮기니 scene.js 가 잡아 둔 count 같은 요소도 그대로 산다
  function wrapCell(cell) {
    if (cell.firstElementChild && cell.firstElementChild.classList.contains("craft-cell") && cell.childNodes.length === 1) return;
    var inner = document.createElement("span");
    inner.className = "craft-cell";
    while (cell.firstChild) inner.appendChild(cell.firstChild);
    cell.appendChild(inner);
  }

  // ── sheen, depth 준비 ───────────────────────────────────────────────

  function prepSheen(el) {
    if (el.querySelector(":scope > .craft-sheen")) return;
    var band = document.createElement("span");
    band.className = "craft-sheen";
    band.setAttribute("aria-hidden", "true");
    el.appendChild(band);
    if (!el.hasAttribute("data-sheen-mask")) return;
    var img = el.querySelector("img");
    if (!img) return;
    // 이미지 알파로 띠를 자른다. object-fit 과 위치를 그대로 따라야 물체 테두리와 맞는다
    var apply = function () {
      var src = img.currentSrc || img.src;
      if (!src) return;
      var cs = getComputedStyle(img);
      var fit = cs.objectFit === "contain" ? "contain" : cs.objectFit === "cover" ? "cover" : "100% 100%";
      band.style.setProperty("--sheen-mask", 'url("' + src.replace(/"/g, "%22") + '")');
      band.style.setProperty("--sheen-mask-size", fit);
      band.style.setProperty("--sheen-mask-pos", cs.objectPosition || "50% 50%");
      band.classList.add("is-masked");
    };
    if (img.complete) apply(); else img.addEventListener("load", apply, { once: true });
  }

  function prepDepth(el) {
    var kids = Array.prototype.slice.call(el.children).filter(function (c) { return !c.classList.contains("craft-sheen"); });
    var n = kids.length;
    kids.forEach(function (c, i) {
      c.classList.add("craft-plane");
      if (!c.style.getPropertyValue("--z")) c.style.setProperty("--z", String(i));
      c.style.setProperty("--zn", String(n));
    });
  }

  // ── 붙이기 ──────────────────────────────────────────────────────────

  var items = [];
  var mo = null;

  function attach() {
    var nodes = document.querySelectorAll("[data-fx]");
    var watchList = [];
    Array.prototype.forEach.call(nodes, function (el) {
      if (el.__craft) return;
      var made = false;
      if (has(el, "sheen")) { prepSheen(el); made = true; }
      if (has(el, "depth")) { prepDepth(el); made = true; }
      if (has(el, "rows")) {
        var it = { el: el, kind: "rows", rows: rowsOf(el), last: "", stagger: Math.max(0, Math.min(0.9, parseFloat(el.getAttribute("data-row-stagger")) || 0.55)) };
        // 12/10 V01: 화법. data-rows 가 이기고, 없으면 가장 가까운 data-register
        var mode = (el.getAttribute("data-rows") || "").trim().toLowerCase();
        if (!mode) {
          var rg = el.closest ? el.closest("[data-register]") : null;
          mode = rg && (rg.getAttribute("data-register") || "").trim().toLowerCase() === "promo" ? "promo" : "classic";
        }
        it.cells = [];
        it.cols = 0;
        it.rows.forEach(function (r) {
          r.classList.add("craft-row");
          var cells = r.tagName.toLowerCase() === "tr" ? Array.prototype.slice.call(r.children) : [r];
          cells.forEach(wrapCell);
          var inner = cells.map(function (c) { return c.querySelector(":scope > .craft-cell") || c; });
          it.cells.push(inner);
          it.cols = Math.max(it.cols, inner.length);
        });
        if (mode === "promo") {
          it.promo = {
            rowGap: numAttr(el, "data-row-gap-s", PROMO_ROWS.rowGap), colGap: numAttr(el, "data-col-gap-s", PROMO_ROWS.colGap),
            lastExtra: PROMO_ROWS.lastExtra, cell: Math.max(1 / 60, numAttr(el, "data-cell-s", PROMO_ROWS.cell)),
            slidePx: numAttr(el, "data-last-slide", PROMO_ROWS.slidePx), slide: PROMO_ROWS.slide
          };
          el.classList.add("rows-promo");
        }
        items.push(it);
        watchList.push(it);
        made = true;
      }
      if (has(el, "press")) {
        var turn = parseFloat(el.getAttribute("data-press-turn"));
        if (isFinite(turn)) el.style.setProperty("--press-turn", turn + "deg");
        var ip = { el: el, kind: "press", last: "" };
        items.push(ip);
        watchList.push(ip);
        made = true;
      }
      if (made) el.__craft = true;
    });
    if (!watchList.length) return;
    if (!mo && window.MutationObserver) {
      mo = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var it = records[i].target.__craftItem;
          if (!it) continue;
          for (var j = 0; j < it.length; j++) (it[j].kind === "rows" ? renderRows : renderPress)(it[j]);
        }
      });
    }
    watchList.forEach(function (it) {
      (it.el.__craftItem = it.el.__craftItem || []).push(it);
      if (mo) mo.observe(it.el, { attributes: true, attributeFilter: ["style"] });
      (it.kind === "rows" ? renderRows : renderPress)(it);
    });
  }

  window.DeckCraft = {
    version: "1.0.0",
    refresh: attach,
    // 시험용
    items: function () { return items.map(function (it) { return { kind: it.kind, el: it.el, last: it.last }; }); },
    pressCurve: pressCurve
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach);
  else attach();
})();
