/*
  발표자 창 (classic script, ?mode=presenter)
  - 왼쪽: 무대와 같은 화면(무대 창을 따라가는 미리보기), 아래 조작부
  - 오른쪽: 다음 클릭 뒤의 화면, 지금 슬라이드의 대본(단계별로 지난 줄은 흐리게, 지금 단계는 강조)
  - 대본은 STAGE_CONFIG.script(이중 언어 마크다운)를 읽고, 없으면 슬라이드의 <aside class="notes"> 를 쓴다
  - 자막을 켜면 이 창이 마이크를 듣고, 자막은 BroadcastChannel 로 무대 창에 넘겨 무대 창이 청중에게 방송한다
  - http 로 열어야 한다(tools/relay.py --serve, 또는 python -m http.server 같은 정적 서버). file:// 에서는 창끼리 못 잇는다
*/
(function () {
  "use strict";

  // 발표자 창 색은 차가운 남색 계열 고정값(--pv-*)이다. 테마 토큰에서 받지 않는 것은 일부러다.
  // 밝은 테마 덱이면 --fg 가 어두운 색이라, 받아 쓰면 어두운 발표자 창 위 글자가 안 보인다.
  // 배치: 왼쪽 열은 지금 화면 프레임 폭만큼(높이 64vh 에 맞춘 16:9), 남는 폭은 오른쪽(다음 화면과 대본)이 받는다.
  // 비율(62fr 38fr)로 나누면 넓은 화면에서 프레임이 높이에 걸려 줄고 열 사이가 벌어졌다(2026-10-14 심사, 2560x1080 에서 342px).
  // 창 높이를 고정하고 대본 칸만 안에서 스크롤한다. 지금 줄이 접힌 선 아래로 가면 스크롤해 보여 준다.
  var CSS = [
    ":root{--pv-bg:#0d1320;--pv-panel:#141c2c;--pv-panel-2:#1b2537;--pv-fg:#e9edf3;--pv-muted:#a9b4c6;--pv-line:rgba(233,237,243,.45);",
    "--pv-line-soft:rgba(233,237,243,.22);--pv-warn:#ffb48a;--pv-on-hover:#ffffff}",
    "html.mode-presenter,html.mode-presenter body{overflow:hidden;background:var(--pv-bg);color:var(--pv-fg);color-scheme:dark}",
    "html.mode-presenter .stage-viewport{display:none}",
    ".pv{display:grid;grid-template-columns:min(62%,calc(64vh * 16 / 9)) minmax(0,1fr);gap:16px;height:100vh;box-sizing:border-box;padding:16px;",
    "font:400 16px/1.5 var(--font-sans,system-ui),sans-serif;word-break:keep-all}",
    ".pv.resizable{--pv-start:min(62%,calc(64vh * 16 / 9));",
    "grid-template-columns:clamp(260px,var(--pv-left-width,var(--pv-start)),calc(100% - 280px)) 20px minmax(0,1fr);gap:0}",
    ".pv-divider{position:relative;z-index:1;align-self:stretch;display:grid;place-items:center;cursor:col-resize;touch-action:none}",
    ".pv-divider::before{content:'';width:2px;height:100%;background:var(--pv-line-soft)}",
    ".pv-divider::after{content:'';position:absolute;width:8px;height:38px;border-radius:4px;background:var(--pv-muted)}",
    ".pv.resizable .pv-right{display:flex;gap:12px}",
    ".pv.resizable .pv-right .pv-frame{width:min(100%,calc(var(--pv-next-height,40vh) * 16 / 9))}",
    ".pv-divider-height{flex:none;height:20px;margin:-6px 0;cursor:row-resize}",
    ".pv-divider-height::before{width:100%;height:2px}",
    ".pv-divider-height::after{width:38px;height:8px}",
    ".pv.resizing.resizing-height{cursor:row-resize}",
    ".pv-divider:hover::before,.pv-divider:focus-visible::before,.pv.resizing .pv-divider::before{background:var(--pv-fg)}",
    ".pv-divider:focus-visible{outline:2px solid var(--pv-fg);outline-offset:-2px}",
    ".pv.resizing{user-select:none;cursor:col-resize}",
    ".pv-left,.pv-right{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0}",
    // 칸 안 스크롤이 버튼 포커스 링(바깥 2px+3px)을 자르지 않게 안쪽에 여유를 두고 같은 만큼 바깥으로 당긴다
    ".pv-left{overflow:auto;padding:8px;margin:-8px}",
    ".pv-frame{position:relative;flex:none;box-sizing:border-box;width:min(100%,calc(64vh * 16 / 9));aspect-ratio:16/9;background:#000;border:1px solid var(--pv-line-soft)}",
    ".pv-right .pv-frame{width:min(100%,calc(40vh * 16 / 9))}",
    // 21:9 같은 아주 넓은 화면: 오른쪽을 두 칸으로 나눠 다음 화면 옆을 대본이 채운다
    "@media (min-aspect-ratio:2/1){.pv-right{display:grid;grid-template-columns:min(55%,calc(46vh * 16 / 9)) minmax(0,1fr);",
    "grid-template-rows:auto auto minmax(0,1fr);column-gap:16px;row-gap:12px}",
    ".pv-right>:nth-child(1){grid-area:1/1}.pv-right>:nth-child(2){grid-area:2/1;width:100%}",
    ".pv-right>:nth-child(3){grid-area:1/2}.pv-right>:nth-child(4){grid-area:2/2/4/3}}",
    // 미리보기는 보기만 한다. 누르면 포커스가 그 안 문서로 들어가 발표자 창 단축키(→, T, Space)가 조용히 죽는다
    ".pv-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}",
    ".pv-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
    ".pv-label{font:700 13px/1.2 var(--font-sans,system-ui),sans-serif;color:var(--pv-muted)}",
    ".pv-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 28px;font-variant-numeric:tabular-nums}",
    ".pv-big{font:800 32px/1.1 var(--font-sans,system-ui),sans-serif;color:var(--pv-fg)}",
    ".pv-dim{color:var(--pv-muted)}",
    ".pv-controls{display:flex;flex-wrap:wrap;gap:8px}",
    ".pv-btn{min-height:44px;min-width:44px;padding:0 16px;border-radius:8px;cursor:pointer;white-space:nowrap;",
    "font:700 15px/1 var(--font-sans,system-ui),sans-serif;color:var(--pv-fg);background:var(--pv-panel);border:2px solid var(--pv-line);",
    "transition:background-color .2s ease,border-color .2s ease}",
    "@media (hover:hover){.pv-btn:hover{background:var(--pv-panel-2);border-color:var(--pv-fg)}}",
    ".pv-btn:active{transform:translateY(1px)}",
    ".pv-btn:focus-visible{outline:3px solid var(--pv-fg);outline-offset:2px}",
    ".pv-btn:disabled{opacity:.45;cursor:default}",
    // 켜진 상태(타이머 도는 중, 자막 듣는 중)는 채움으로 보인다. 라벨이 상태를 말하므로 aria-pressed 는 달지 않는다
    ".pv-btn.on{background:var(--pv-fg);color:var(--pv-bg);border-color:var(--pv-fg)}",
    "@media (hover:hover){.pv-btn.on:hover{background:var(--pv-on-hover);border-color:var(--pv-on-hover)}}",
    ".pv-btn.armed{border-color:var(--pv-warn);color:var(--pv-warn)}",
    ".pv-status{font-size:14px;color:var(--pv-muted)}",
    ".pv-warn-line{color:var(--pv-warn);max-width:46ch}.pv-warn-line:empty{display:none}",
    ".pv-script-toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}",
    ".pv-script-size{display:flex;align-items:center;gap:4px}",
    ".pv-script-size .pv-btn{padding:0 8px;min-width:36px;min-height:36px;font-size:13px}",
    ".pv-script{flex:1 1 0;min-height:120px;overflow:auto;overflow-wrap:anywhere;overscroll-behavior:contain;padding:4px 2px 24px;border-top:1px solid var(--pv-line-soft)}",
    ".pv-script h2{margin:16px 0 8px;font:700 calc(18px * var(--pv-script-scale,1))/1.3 var(--font-sans,system-ui),sans-serif;color:var(--pv-fg)}",
    ".pv-line{display:block;width:100%;text-align:left;margin:0;padding:8px 12px;border:0;border-left:4px solid transparent;background:none;",
    "color:var(--pv-fg);font:400 calc(19px * var(--pv-script-scale,1))/1.5 var(--font-sans,system-ui),sans-serif;cursor:pointer;transition:background-color .2s ease}",
    "@media (hover:hover){.pv-line:hover{background:var(--pv-panel-2)}}",
    ".pv-line:active{background:var(--pv-panel)}",
    ".pv-line:focus-visible{outline:3px solid var(--pv-fg);outline-offset:-3px}",
    // .sub 는 영어로 말하는 덱에서 영어 줄 아래 붙는 한국어 자막(.en 과 같은 자리, 같은 모양)
    ".pv-line .en,.pv-line .sub{display:block;font-size:calc(15px * var(--pv-script-scale,1));line-height:1.45;color:var(--pv-muted)}",
    ".pv-line .miss{color:var(--pv-warn)}",
    // 지난 줄은 흐리게 하되 영어 줄(15px)이 마우스를 올린 상태까지 4.5:1 위에 남게. 0.76 이면 바탕 위 5.57:1, 올렸을 때 4.86:1, 보낸 줄 5.23:1(렌더 실측)
    ".pv-line.past{opacity:.76}",
    ".pv-line.now{border-left-color:var(--pv-fg)}",
    ".pv-line.sent{background:var(--pv-panel)}",
    ".pv-cue{margin:12px 0 4px;font:700 13px/1.2 var(--font-sans,system-ui),sans-serif;color:var(--pv-muted)}",
    ".pv-cue.now{color:var(--pv-fg)}",
    ".pv-cc{font-size:14px;color:var(--pv-muted);min-height:1.5em}",
    ".pv-modal{position:fixed;inset:0;z-index:80;display:none;place-items:center;background:rgba(5,8,14,.86)}",
    ".pv-modal.open{display:grid}",
    ".pv-modal-box{width:min(78vh,90vw);text-align:center;color:var(--pv-fg);font:700 18px/1.4 var(--font-sans,system-ui),sans-serif}",
    ".pv-modal-box .qr{background:#fff;padding:16px;margin-bottom:12px}",
    ".pv-modal-box .url{word-break:break-all;font:400 15px/1.4 var(--font-mono,monospace);color:var(--pv-muted)}",
    ".pv-modal-box .pv-btn{margin-top:16px}",
    "@media (max-width:900px){html.mode-presenter,html.mode-presenter body{overflow:auto}.pv,.pv.resizable{grid-template-columns:1fr;height:auto;min-height:100vh;gap:16px}.pv-divider{display:none}",
    ".pv-left{overflow:visible}.pv-script{flex:none;max-height:60vh}}",
    "@media (prefers-reduced-motion:reduce){.pv-btn,.pv-line{transition:none}}"
  ].join("");

  var CLOCK = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function btn(label, aria) {
    var b = el("button", "pv-btn", label);
    b.type = "button";
    if (aria) b.setAttribute("aria-label", aria);
    return b;
  }

  function frameUrl(params) {
    var u = new URL(location.href);
    u.searchParams.delete("key");
    Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); });
    u.hash = "";
    return u.toString();
  }

  function fmt(ms) {
    var s = Math.floor(ms / 1000);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var ss = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(ss).padStart(2, "0");
  }

  // 영어로 말하는 덱의 노트 줄은 대본의 영어 발표 줄과 같은 모양({said, ko, en})으로 둔다. 노트에는 한국어 짝 줄이 없다
  function notesFromSlides(stage, spoken) {
    var slides = stage.slides.map(function (s) {
      var n = s.querySelector(".notes, aside.notes");
      var lines = [];
      var step = 0;
      if (n) {
        n.textContent.split(/\n+/).forEach(function (raw) {
          var t = raw.trim();
          if (!t) return;
          if (/^\((?:클릭|click)(?:[^a-z0-9)가-힣][^)]*)?\)$/i.test(t)) { step += 1; return; }
          var ko = /[가-힣]/.test(t);
          if (spoken === "en") lines.push({ said: t, ko: ko ? t : null, en: ko ? null : t, step: step });
          else lines.push({ ko: t, en: ko ? null : t, step: step });
        });
      }
      return { lines: lines, steps: step, key: s.dataset.id };
    });
    return { slides: slides, unmatched: [] };
  }

  function bindDivider(root, divider, pane, orientation, label, measure, cssProperty, min) {
    var vertical = orientation === "vertical";
    var axis = vertical ? "clientX" : "clientY";
    var less = vertical ? "ArrowLeft" : "ArrowUp";
    var more = vertical ? "ArrowRight" : "ArrowDown";
    var resizing = vertical ? "resizing" : "resizing-height";
    divider.tabIndex = 0;
    divider.title = "끌어서 크기 조절 · 더블 클릭으로 초기화";
    divider.setAttribute("role", "separator");
    divider.setAttribute("aria-label", label);
    divider.setAttribute("aria-orientation", orientation);
    divider.setAttribute("aria-controls", pane.id);

    function report() {
      var size = measure();
      divider.setAttribute("aria-valuemin", min);
      divider.setAttribute("aria-valuemax", Math.round(size.max));
      divider.setAttribute("aria-valuenow", Math.min(Math.round(size.max), Math.max(min, Math.round(size.value))));
    }

    function setSize(value, max) {
      root.style.setProperty(cssProperty, Math.max(min, Math.min(max, value)) + "px");
      report();
    }

    var drag = null;
    divider.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || drag) return;
      e.preventDefault();
      drag = { pointer: e.pointerId, start: e[axis], value: measure().value };
      divider.setPointerCapture(drag.pointer);
      root.classList.add("resizing", resizing);
    });
    divider.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.pointer) return;
      setSize(drag.value + e[axis] - drag.start, measure().max);
    });
    divider.addEventListener("lostpointercapture", function () {
      drag = null;
      root.classList.remove("resizing", resizing);
    });
    divider.addEventListener("keydown", function (e) {
      var size = measure();
      var values = { Home: min, End: size.max };
      values[less] = size.value - 24;
      values[more] = size.value + 24;
      if (!Object.prototype.hasOwnProperty.call(values, e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      setSize(values[e.key], size.max);
    });
    divider.addEventListener("dblclick", function () {
      root.style.removeProperty(cssProperty);
      report();
    });
    new ResizeObserver(report).observe(pane);
    report();
  }

  function enableWidthDivider(root, left, right) {
    root.classList.add("resizable");
    var divider = el("div", "pv-divider");
    left.id = "pv-preview-pane";
    root.insertBefore(divider, right);
    bindDivider(root, divider, left, "vertical", "대본과 미리보기 폭 조절", function () {
      var width = left.getBoundingClientRect().width - 16;
      var available = width + divider.offsetWidth + right.getBoundingClientRect().width;
      return { value: width, max: Math.max(260, available - 280) };
    }, "--pv-left-width", 260);
  }

  function enableHeightDivider(root, right, preview, scriptLabel) {
    var divider = el("div", "pv-divider pv-divider-height");
    preview.id = "pv-next-preview";
    right.insertBefore(divider, scriptLabel);
    bindDivider(root, divider, preview, "horizontal", "다음 화면과 대본 높이 조절", function () {
      var max = Math.min(right.clientHeight - 215, right.clientWidth * 9 / 16);
      return { value: preview.getBoundingClientRect().height, max: Math.max(72, max) };
    }, "--pv-next-height", 72);
  }

  function scriptSizeControls(script) {
    var toolbar = el("div", "pv-script-size");
    toolbar.setAttribute("role", "group");
    toolbar.setAttribute("aria-label", "대본 글자 크기");
    var smaller = btn("A−", "대본 글자 작게");
    var reset = btn("100%", "대본 글자 크기 초기화");
    var larger = btn("A+", "대본 글자 크게");
    var percent = 100;
    var maxPercent = 300;

    function resize(value) {
      percent = Math.max(80, Math.min(maxPercent, value));
      script.style.setProperty("--pv-script-scale", percent / 100);
      reset.textContent = percent + "%";
      reset.setAttribute("aria-label", percent + "% · 대본 글자 크기 초기화");
      smaller.disabled = percent === 80;
      larger.disabled = percent === maxPercent;
    }

    smaller.addEventListener("click", function () { resize(percent - 10); });
    larger.addEventListener("click", function () { resize(percent + 10); });
    reset.addEventListener("click", function () { resize(100); });
    toolbar.append(smaller, reset, larger);
    return toolbar;
  }

  function attach(stage, config) {
    var style = el("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    document.title = "발표자 창, " + (stage._baseTitle || document.title);

    var root = el("div", "pv");
    var left = el("div", "pv-left");
    var right = el("div", "pv-right");
    root.appendChild(left);
    root.appendChild(right);
    document.body.appendChild(root);
    if (config.resizablePresenter) enableWidthDivider(root, left, right);

    var cur = el("div", "pv-frame");
    var curFrame = el("iframe");
    curFrame.title = "지금 화면";
    curFrame.tabIndex = -1;
    curFrame.src = frameUrl({ mode: "embed", follow: "local" }) + "#/" + (stage.currentSlide + 1) + (stage.step ? "." + stage.step : "");
    cur.appendChild(curFrame);
    left.appendChild(el("div", "pv-label", "지금 화면"));
    left.appendChild(cur);

    var meta = el("div", "pv-meta");
    var pos = el("span", "pv-big");
    var stepEl = el("span", "pv-dim");
    var timer = el("span", "pv-big");
    var clock = el("span", "pv-dim");
    // 숫자만 있으면 화면 읽기 프로그램이 무슨 시간인지 모른다. 보이지 않는 이름을 앞에 붙인다(숫자는 tick 이 갈아 끼운다)
    function named(label, valueEl) {
      var w = el("span");
      w.appendChild(el("span", "pv-sr", label + " "));
      w.appendChild(valueEl);
      return w;
    }
    meta.appendChild(pos);
    meta.appendChild(stepEl);
    meta.appendChild(named("발표 시간", timer));
    meta.appendChild(named("현재 시각", clock));
    left.appendChild(meta);

    var controls = el("div", "pv-controls");
    var bPrev = btn("이전", "이전 단계 또는 슬라이드");
    var bNext = btn("다음", "다음 단계 또는 슬라이드");
    var bTimer = btn("타이머 시작");
    var bReset = btn("타이머 0으로");
    var bCopy = btn("청중 링크 복사");
    var bQr = btn("QR 크게");
    var bCc = btn("자막 켜기");
    [bPrev, bNext, bTimer, bReset, bCopy, bQr, bCc].forEach(function (b) { controls.appendChild(b); });
    left.appendChild(controls);
    var status = el("div", "pv-status", "방송 상태 확인 중…");
    status.setAttribute("role", "status");
    // 링크 복사 결과는 따로 둔다. 상태 줄은 4초마다 무대 창의 답으로 바뀌어, 클립보드가 없을 때 보여 준 주소가 지워졌다
    var note = el("div", "pv-status pv-note", "");
    note.setAttribute("role", "status");
    var ccStatus = el("div", "pv-cc", "");
    ccStatus.setAttribute("role", "status");
    left.appendChild(status);
    left.appendChild(note);
    left.appendChild(ccStatus);

    var nxt = el("div", "pv-frame");
    var nextFrame = el("iframe");
    nextFrame.title = "다음 클릭 뒤 화면";
    nextFrame.tabIndex = -1;
    nextFrame.src = frameUrl({ mode: "embed", still: "1" });
    nxt.appendChild(nextFrame);
    right.appendChild(el("div", "pv-label", "다음"));
    right.appendChild(nxt);
    var script = el("div", "pv-script");
    var scriptLabel = el("div", "pv-label", "대본");
    var scriptToolbar = scriptLabel;
    if (config.resizablePresenter) {
      scriptToolbar = el("div", "pv-script-toolbar");
      scriptToolbar.appendChild(scriptLabel);
      scriptToolbar.appendChild(scriptSizeControls(script));
    }
    right.appendChild(scriptToolbar);
    right.appendChild(script);
    if (config.resizablePresenter) enableHeightDivider(root, right, nxt, scriptToolbar);

    var modal = el("div", "pv-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "청중 링크 QR");
    var mbox = el("div", "pv-modal-box");
    var qrBox = el("div", "qr");
    var urlEl = el("div", "url");
    var bClose = btn("닫기");
    mbox.appendChild(qrBox);
    mbox.appendChild(el("div", "", "청중은 이 QR 로 들어와 발표를 따라온다"));
    mbox.appendChild(urlEl);
    var localEl = el("div", "pv-warn-line", "");
    mbox.appendChild(localEl);
    mbox.appendChild(bClose);
    modal.appendChild(mbox);
    document.body.appendChild(modal);

    // ── 대본 ──────────────────────────────────────────────────────
    // 말하는 언어(STAGE_CONFIG.captions.lang). en 이면 대본 줄은 영어, 그 아래 한국어 자막(script.js 머리 주석)
    var ccLang = (config.captions && config.captions.lang) || "ko-KR";
    var spoken = /^en(?:[-_]|$)/i.test(ccLang) ? "en" : "ko";
    var ccFallback = String((config.captions && config.captions.fallback) || "translator").toLowerCase();
    var aligned = notesFromSlides(stage, spoken);
    var engine = null;
    var sentKey = null;

    function loadScript() {
      if (!config.script || !window.StageScript) return Promise.resolve();
      return fetch(config.script, { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      }).then(function (md) {
        aligned = window.StageScript.align(window.StageScript.parse(md, { spoken: spoken }), window.StageScript.slideList(stage));
        var st = window.StageScript.stats(aligned);
        ccStatus.textContent = "대본 " + st.lines + "줄(슬라이드 " + st.covered + "장), " +
          (spoken === "en" ? "한국어 짝 없는 줄 " + st.missingKo : ccFallback === "translator" ? "영어 짝 없는 줄 " + st.missingEn : "자막은 한국어만") +
          (st.unmatched.length ? ", 슬라이드를 못 찾은 절 " + st.unmatched.length : "");
      }).catch(function (err) {
        ccStatus.textContent = "대본을 못 읽었다(" + err.message + "). 슬라이드 노트로 대신한다";
      });
    }

    var renderedSlide = -1;
    function renderScript() {
      var i = stage.currentSlide;
      var s = aligned.slides[i] || { lines: [] };
      var slide = stage.slides[i];
      // 줄을 다시 그리기 전에 키보드 포커스가 어느 줄에 있었는지 기억했다가 같은 장이면 돌려준다(Enter 로 보낸 뒤 포커스가 사라지지 않게)
      var ae = document.activeElement;
      var focusLi = renderedSlide === i && ae && ae.classList && ae.classList.contains("pv-line") ? ae.getAttribute("data-li") : null;
      renderedSlide = i;
      script.textContent = "";
      script.appendChild(el("h2", "", (i + 1) + ". " + (slide.dataset.title || slide.dataset.id)));
      if (!s.lines.length) {
        script.appendChild(el("p", "pv-dim", "이 슬라이드에는 대본이 없다"));
        return;
      }
      var lastStep = -1;
      s.lines.forEach(function (l, li) {
        if (l.step !== lastStep) {
          lastStep = l.step;
          if (l.step > 0) script.appendChild(el("div", "pv-cue" + (l.step === stage.step ? " now" : ""), "(클릭 " + l.step + ")"));
        }
        var b = el("button", "pv-line");
        b.type = "button";
        b.setAttribute("data-li", String(li));
        if (spoken === "en") {
          // 영어로 말하는 덱: 말할 영어를 크게, 청중에게 나갈 한국어 자막을 그 아래에
          var sd = el("span", "said", l.said !== undefined ? l.said : l.en);
          if (!/[가-힣]/.test(sd.textContent)) sd.setAttribute("lang", "en");
          b.appendChild(sd);
          if (l.ko && l.ko !== sd.textContent) {
            var sub = el("span", "sub", l.ko);
            sub.setAttribute("lang", "ko");
            b.appendChild(sub);
          }
          else if (!l.ko) b.appendChild(el("span", "sub miss", ccFallback === "translator" ? "한국어 짝 없음, 자막은 기계번역" :
            ccFallback === "none" ? "한국어 짝 없음, 자막 안 나감" : "한국어 짝 없음, 자막은 영어만"));
        }
        else {
          b.appendChild(document.createTextNode(l.ko));
          if (l.en) {
            var en = el("span", "en", l.en);
            en.setAttribute("lang", "en");
            b.appendChild(en);
          }
          else if (/[가-힣]/.test(l.ko) && ccFallback === "translator") b.appendChild(el("span", "en miss", "영어 짝 없음, 자막은 기계번역"));
        }
        if (l.step < stage.step) b.classList.add("past");
        if (l.step === stage.step) b.classList.add("now");
        if (sentKey === i + ":" + li) b.classList.add("sent");
        // 줄을 누르면 마이크와 상관없이 그 줄을 자막으로 보낸다(음성인식이 엉뚱한 줄을 골랐을 때, 마이크가 없을 때의 손 조작)
        b.addEventListener("click", function () {
          if (!ensureEngine()) { ccStatus.textContent = "자막 모듈이 없어 줄을 보낼 수 없다"; return; }
          // 검수한 짝(한국어 발표는 영어, 영어 발표는 한국어 자막)이 있으면 바로 보낸다
          if (spoken === "en" ? l.ko : l.en) { engine.sendLine(i, li); return; }
          // 짝이 없는 줄은 번역기가 있어야 간다. 자막을 켜기 전이면 번역기가 아직 없으니 먼저 준비한다
          ccStatus.textContent = (spoken === "en" ? "한국어" : "영어") + " 짝이 없는 줄이라 번역기를 준비하는 중…";
          engine.prepareTranslator().then(function () { engine.sendLine(i, li); });
        });
        script.appendChild(b);
      });
      if (focusLi !== null) {
        var back = script.querySelector('.pv-line[data-li="' + focusLi + '"]');
        if (back) back.focus({ preventScroll: true });
      }
      // 지금 단계 줄이 대본 칸 밖(접힌 선 아래)에 있으면 칸 안에서만 스크롤해 보여 준다
      var nowLine = script.querySelector(".pv-line.now");
      if (nowLine) {
        var sr = script.getBoundingClientRect(), lr = nowLine.getBoundingClientRect();
        if (lr.top < sr.top || lr.bottom > sr.bottom) {
          var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          script.scrollTo({ top: script.scrollTop + (lr.top - sr.top) - 48, behavior: reduce ? "auto" : "smooth" });
        }
      }
    }

    // ── 화면 상태 ─────────────────────────────────────────────────
    function nextState() {
      var st = stage.state();
      if (st.step < st.steps) return { index: st.index, step: st.step + 1 };
      if (st.index < st.total - 1) return { index: st.index + 1, step: 0 };
      return null;
    }

    function syncNext() {
      var ns = nextState();
      var w = nextFrame.contentWindow;
      if (!w || !w.stage) return;
      if (ns) w.stage.goTo(ns.index, ns.step, { source: "api" });
      w.document.documentElement.style.opacity = ns ? "1" : ".25";
    }

    function renderMeta() {
      var st = stage.state();
      pos.textContent = (st.index + 1) + " / " + st.total;
      stepEl.textContent = st.steps ? "단계 " + st.step + " / " + st.steps : "단계 없음";
      bPrev.disabled = st.index === 0 && st.step === 0;
      bNext.disabled = st.index === st.total - 1 && st.step === st.steps;
    }

    nextFrame.addEventListener("load", function () {
      var tries = 0;
      (function wait() {
        var w = nextFrame.contentWindow;
        if (w && w.stage) syncNext();
        else if (tries++ < 50) setTimeout(wait, 100);
      })();
    });

    // ── 타이머 ────────────────────────────────────────────────────
    var t0 = 0;
    var acc = 0;
    var running = false;
    function tick() {
      var ms = acc + (running ? Date.now() - t0 : 0);
      timer.textContent = fmt(ms);
      var d = new Date();
      clock.textContent = CLOCK.format(d);
    }
    function setRunning(on) {
      if (on === running) return;
      if (on) { t0 = Date.now(); } else { acc += Date.now() - t0; }
      running = on;
      bTimer.textContent = running ? "타이머 멈춤" : "타이머 시작";
      bTimer.classList.toggle("on", running);
      tick();
    }
    setInterval(tick, 500);
    tick();

    // ── 방송 상태(무대 창이 알려 준다) ─────────────────────────────
    // 무대 창은 상태가 바뀔 때 알려 주고, 이 창은 ASK_MS 마다 다시 묻는다. 답은 방송 키로 연 무대 창만 한다.
    // 무대 창이 둘 이상이면 창마다 마지막 답을 따로 들고 합쳐 보인다(틀린 키로 연 옛 창의 답이 맞는 창을 덮지 않게).
    // 답이 STALE_MS 넘게 없는 창은 뺀다. 남은 창이 없으면 무대 창이 닫혔거나 키 없이 다시 열린 것이다(그때 청중 폰은 따라오지 않는다)
    var ASK_MS = 4000;
    var STALE_MS = 10000;
    var mono = function () { return window.performance && performance.now ? performance.now() : Date.now(); };
    var hosts = {};
    var gone = null;
    var lastPresence = 0;
    var shown = "";
    var waited = false;
    var FILE_MSG = "file:// 로 연 덱은 창끼리 이어지지 않는다. relay.py --serve 로 연 http 주소에서 무대 창을 열고 P 를 누른다";
    var NOKEY_MSG = "청중 방송 없음. 무대 창을 ?host 로 열어 방송 키를 넣고 STAGE_CONFIG.live 를 채우면 청중 폰이 따라온다";
    var LONELY_MSG = "무대 창과 닿지 않는다. 무대 창에서 P 로 연다(같은 주소, 같은 브라우저 창이어야 서로 들린다)";
    function show(text) {
      // 같은 글이면 다시 쓰지 않는다. 상태 줄은 화면 읽기 프로그램이 읽는 자리라 4초마다 같은 말을 다시 읽히지 않게 한다
      if (text === shown) return;
      shown = text;
      status.textContent = text;
    }
    function line(m) {
      // 이유를 무대 창이 알면 그대로 보인다(키가 틀렸는데 다시 붙는 중이라고만 하면 고칠 곳을 모른다)
      if (m.status === "offline") return m.why ? "청중 방송 끊김: " + m.why : "청중 방송 끊김, 다시 붙는 중…";
      if (m.status === "online") return "청중 방송 연결됨";
      return m.why ? "청중 방송 연결 중: " + m.why : "청중 방송 연결 중…";
    }
    function render() {
      var now = mono();
      var list = [];
      Object.keys(hosts).forEach(function (k) {
        if (now - hosts[k].at > STALE_MS) delete hosts[k];
        else list.push(hosts[k].m);
      });
      if (!list.length) {
        if (gone && now - gone.at <= STALE_MS) return show(line(gone.m));
        if (lastPresence) return show("무대 창이 답하지 않는다. 닫혔거나 방송 키 없이 다시 열렸으면 청중 폰은 따라오지 않는다(무대 창을 ?host 로 다시 열어 방송 키를 넣는다)");
        // 처음 몇 초는 무대 창의 답을 기다린다. 그 뒤로는 물을 때마다 다시 판정한다(발표자 창을 먼저 열고 무대 창을 나중에 열어도 맞는 말로 바뀌게)
        if (!waited) return;
        return show(location.protocol === "file:" ? FILE_MSG : stage.sawScreen ? NOKEY_MSG : LONELY_MSG);
      }
      var on = list.filter(function (m) { return m.status === "online"; });
      var off = list.filter(function (m) { return m.status !== "online"; });
      var parts = [on.length ? "청중 방송 연결됨" : line(off[0])];
      var counts = on.map(function (m) { return m.audience; }).filter(function (n) { return typeof n === "number"; });
      if (counts.length) parts.push("청중 " + Math.max.apply(null, counts) + "명");
      if (on.length && off.length) parts.push("무대 창 " + list.length + "개 중 " + off.length + "개는 방송하지 못한다(" + (off[0].why || "연결 중") + "). 그 창을 닫는다");
      else if (on.length > 1) parts.push("무대 창 " + on.length + "개가 함께 방송한다(방송이 그만큼 겹쳐 나간다). 하나만 남기고 닫는다");
      else if (list.length > 1) parts.push("무대 창 " + list.length + "개");
      // 다른 기기나 브라우저의 무대 창이 이 방에 다른 장을 낸 것(무대 창이 알아채 알려 준다)
      var warn = list.map(function (m) { return m.warn; }).filter(Boolean)[0];
      if (warn) parts.push(warn);
      show(parts.join(", "));
    }
    stage.onPresence = function (m) {
      var from = m.from || "?";
      lastPresence = mono();
      if (m.gone) {
        delete hosts[from];
        gone = { m: m, at: mono() };
      } else {
        hosts[from] = { m: m, at: mono() };
      }
      render();
    };
    // 창을 열 때 보낸 hello 의 답은 이 처리기가 붙기 전에 와서 버려졌을 수 있다. 붙었으니 바로 다시 묻는다
    stage.postLocal({ t: "presence?" });
    // 4초 안에 답이 없으면 판정을 시작한다. 같은 브라우저의 무대 창 소식이 아예 없으면 두 창이 서로 못 듣는 것이다
    // (주소가 다르거나 다른 프로필·시크릿 창, 또는 file://). 소식은 있는데 답이 없으면 무대 창에 방송 키가 없다
    setTimeout(function () {
      waited = true;
      render();
    }, 4000);
    setInterval(function () {
      stage.postLocal({ t: "presence?" });
      render();
    }, ASK_MS);

    // ── 자막 ──────────────────────────────────────────────────────
    // 자막 엔진은 마이크 없이도 만든다. 줄을 손으로 눌러 보내는 길은 음성인식이 없는 브라우저에서도 살아 있어야 한다
    function ensureEngine() {
      if (engine || !window.StageCaptions) return engine;
      engine = window.StageCaptions.create({
        stage: stage,
        aligned: aligned,
        lang: ccLang,
        spoken: spoken,
        fallback: ccFallback,
        match: config.captions && config.captions.match,
        followClicks: config.captions && config.captions.followClicks,
        send: function (c) { stage.postLocal({ t: "caption", c: c }); },
        on: {
          listening: function (on, msg) {
            bCc.textContent = on ? "자막 끄기" : "자막 켜기";
            bCc.classList.toggle("on", on);
            ccStatus.textContent = msg;
          },
          mt: function (msg) { ccStatus.textContent = msg; },
          sent: function (c, why) {
            // 보낸 영어는 lang 을 달아 화면 읽기 프로그램이 영어 발음으로 읽게 한다.
            // 영어로 말하는 덱은 청중이 볼 한국어 자막을 보여 준다(없으면 영어)
            ccStatus.textContent = "보냄(" + why + "): ";
            var showEn = spoken === "en" ? !c.ko : !!c.en;
            var said = el("span", "", showEn ? c.en : c.ko);
            if (showEn) said.setAttribute("lang", "en");
            ccStatus.appendChild(said);
            var m = /^줄 (\d+)/.exec(why);
            sentKey = m ? stage.currentSlide + ":" + (parseInt(m[1], 10) - 1) : null;
            renderScript();
          }
        }
      });
      stage.captions = engine;
      return engine;
    }

    function toggleCaptions() {
      if (!ensureEngine()) { ccStatus.textContent = "자막 모듈이 없다"; return; }
      if (engine.active) engine.stop(); else engine.start();
    }

    // ── 조작 ──────────────────────────────────────────────────────
    function go(fn) {
      if (!running && !acc) setRunning(true);
      fn();
    }
    bPrev.addEventListener("click", function () { go(function () { stage.prev(); }); });
    bNext.addEventListener("click", function () { go(function () { stage.next(); }); });
    bTimer.addEventListener("click", function () { setRunning(!running); });
    // 발표 중 실수로 누르기 쉬운 자리라 두 번 눌러야 0 이 된다
    var armTimer = 0;
    bReset.addEventListener("click", function () {
      if (!bReset.classList.contains("armed")) {
        bReset.classList.add("armed");
        bReset.textContent = "한 번 더 누르면 0으로";
        clearTimeout(armTimer);
        armTimer = setTimeout(function () { bReset.classList.remove("armed"); bReset.textContent = "타이머 0으로"; }, 3000);
        return;
      }
      clearTimeout(armTimer);
      bReset.classList.remove("armed");
      bReset.textContent = "타이머 0으로";
      acc = 0;
      t0 = Date.now();
      tick();
    });
    // 루프백 주소(127.0.0.1, localhost)로 연 덱의 청중 링크와 QR 은 이 PC 에서만 열린다. 같은 와이파이의 폰을 받으려면
    // STAGE_CONFIG.publicUrl 이 있어야 한다(Supabase 덱은 bundle.py 가 맞춰 준다)
    function localOnly(url) {
      if (config.publicUrl) return "";
      var h = "";
      try { h = new URL(url).hostname; } catch (err) { return ""; }
      if (h !== "127.0.0.1" && h !== "localhost" && h !== "[::1]") return "";
      return "이 주소는 이 PC 에서만 열린다. 폰이 들어오려면 STAGE_CONFIG.publicUrl 에 공개 사본 주소나 " +
        "PC 의 와이파이 주소(relay.py 를 --host 0.0.0.0 으로 켜면 첫 줄에 찍힌다)를 적는다";
    }
    bCopy.addEventListener("click", function () {
      var url = stage.audienceUrl();
      var warn = localOnly(url);
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
        note.textContent = "청중 링크를 복사했다: " + url + (warn ? ". " + warn : "");
      }).catch(function () { note.textContent = "청중 링크: " + url + (warn ? ". " + warn : ""); });
    });
    var lastFocus = null;
    function openQr(open) {
      var was = modal.classList.contains("open");
      if (open && !was) {
        var url = stage.audienceUrl();
        qrBox.innerHTML = stage.qrSvg(url);
        urlEl.textContent = url;
        localEl.textContent = localOnly(url);
        lastFocus = document.activeElement;
        root.inert = true;
        modal.classList.add("open");
        bClose.focus();
      } else if (!open && was) {
        modal.classList.remove("open");
        root.inert = false;
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }
    }
    bQr.addEventListener("click", function () { openQr(true); });
    bClose.addEventListener("click", function () { openQr(false); });
    modal.addEventListener("click", function (e) { if (e.target === modal) openQr(false); });
    bCc.addEventListener("click", toggleCaptions);
    // 막힌 버튼의 이유는 툴팁(비활성 버튼에는 안 뜬다)이 아니라 상태 줄에 글로 남긴다
    if (!config.script && !aligned.slides.some(function (s) { return s.lines.length; })) {
      bCc.disabled = true;
      ccStatus.textContent = "대본(STAGE_CONFIG.script)이 없어 자막을 켤 수 없다";
    }

    document.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (modal.classList.contains("open")) {
        if (e.key === "Escape" || e.key === "q" || e.key === "Q") { e.preventDefault(); openQr(false); }
        return;
      }
      // 버튼·대본 줄에 포커스가 있으면 Enter·Space 는 그 버튼을 누르는 키다
      if ((e.key === " " || e.key === "Enter") && t && t.closest && t.closest("button, a[href]")) return;
      switch (e.key) {
        case "ArrowRight": case "ArrowDown": case "PageDown": case " ":
          e.preventDefault(); go(function () { stage.next(); }); break;
        case "ArrowLeft": case "ArrowUp": case "PageUp":
          e.preventDefault(); go(function () { stage.prev(); }); break;
        case "Home": e.preventDefault(); stage.goTo(0, 0, { source: "local" }); break;
        case "End": e.preventDefault(); stage.goTo(stage.slides.length - 1, Infinity, { source: "local" }); break;
        case "t": case "T": setRunning(!running); break;
        case "q": case "Q": openQr(!modal.classList.contains("open")); break;
        case "c": case "C": if (!bCc.disabled) toggleCaptions(); break;
        case "Escape": openQr(false); break;
      }
    });

    stage.onChange(function () {
      renderMeta();
      renderScript();
      syncNext();
    });
    loadScript().then(function () {
      if (engine) {
        engine.stop();
        engine = null;
      } // 대본이 바뀌었으면 자막 엔진을 다시 만든다
      bCc.disabled = !aligned.slides.some(function (s) { return s.lines.length; });
      if (bCc.disabled) ccStatus.textContent = "대본에 줄이 없어 자막을 켤 수 없다";
      renderScript();
    });
    renderMeta();
    renderScript();
    window.StagePresenterUi = { nextFrame: nextFrame, curFrame: curFrame, toggleCaptions: toggleCaptions, aligned: function () { return aligned; } };
  }

  window.StagePresenter = { attach: attach };
})();
