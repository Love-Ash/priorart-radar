/*
  청중 화면 (classic script)
  - 발표자를 따라간다. 직접 넘기면 따라가기를 멈추고, [따라가기] 를 다시 누르면 발표자의 지금 슬라이드로 돌아간다.
  - 자막: 영어가 기본, ?lang=ko 또는 [한국어로] 버튼으로 한국어. 기계번역 줄은 기울임과 "자동 번역" 표시.
    덱이 STAGE_CONFIG.captions.show = "ko" 면 한국어가 기본이다(영어로 말하는 덱). ?lang=en 이 그보다 앞선다.
    고른 언어의 자막이 비어 있으면 다른 쪽을 보여 준다(한국어 짝 없이 영어만 온 줄).
    자동 번역 표시는 말한 언어가 아닌 쪽(번역된 쪽)을 보여 줄 때만, 그 언어로 붙인다.
  - 조작부와 자막은 슬라이드 밖 빈 띠에 둔다. 세로 폰은 슬라이드 위아래에 띠가 넓어서 위 띠에 버튼, 아래 띠에 자막이 들어간다.
    띠가 좁으면(가로 화면) 슬라이드 모서리에 겹쳐 둔다.
  - 폰에서는 지금 슬라이드와 앞뒤 한 장만 그린다(긴 덱을 빨리 넘길 때 폰 브라우저가 죽는 것을 막는다).
  - 무대 창에서 ?cc=1 로 열면 자막 상자만 붙는다(행사장 화면에 영어 자막, show "ko" 덱이면 한국어 자막).
*/
(function () {
  "use strict";

  // 조작부 색(--ui-*)은 고정값이다. 테마 토큰에서 받지 않는 것은 일부러다. 조작부는 어떤 톤의 슬라이드 위에도 얹히는
  // 어두운 판이라, 밝은 테마의 --fg(어두운 색)를 받으면 판 위 글자가 안 보인다.
  var CSS = [
    ":root{--ui-bg:rgba(11,15,26,.9);--ui-fg:#e9edf3;--ui-muted:#b3bccb;--ui-line:rgba(233,237,243,.5);--ui-ink:#0b0f1a;--ui-on:#e9edf3;--ui-on-hover:#ffffff}",
    ".aud-ui{position:fixed;z-index:40;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px;",
    "pointer-events:none;font:700 15px/1.2 var(--font-sans,system-ui),sans-serif;color:var(--ui-fg);word-break:keep-all}",
    ".aud-ui>*{pointer-events:auto}",
    ".aud-status{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border-radius:8px;background:var(--ui-bg);white-space:nowrap}",
    ".aud-dot{width:8px;height:8px;border-radius:50%;background:var(--ui-muted);flex:none}", // deslop-ignore 19 연결 상태를 알리는 점

    ".aud-status[data-s=live] .aud-dot{background:#4ade80}",
    ".aud-status[data-s=offline] .aud-dot{background:#ff8a7a}",
    ".aud-btn{flex:none;min-width:44px;min-height:44px;padding:0 16px;border-radius:999px;cursor:pointer;white-space:nowrap;",
    "color:var(--ui-fg);font:inherit;background:var(--ui-bg);border:2px solid var(--ui-line);touch-action:manipulation;",
    "transition:background-color .2s ease,color .2s ease,border-color .2s ease}",
    // 눌린 버튼은 밝게 채운다. 테두리는 잉크색이라 밝은 슬라이드 위에서도 모양이 남는다(채움끼리면 1.07:1, 잉크 테두리 17.4:1)
    ".aud-btn[aria-pressed=true]{background:var(--ui-on);color:var(--ui-ink);border-color:var(--ui-ink)}",
    // hover 는 눌리지 않은 버튼에만 테두리를 밝힌다. 눌린 버튼까지 바꾸면 잉크 테두리가 덮여 밝은 슬라이드 위 경계가 1.07:1 로 돌아간다
    "@media (hover:hover){.aud-btn:not([aria-pressed=true]):hover{border-color:var(--ui-fg)}.aud-btn[aria-pressed=true]:hover{background:var(--ui-on-hover)}}",
    ".aud-btn:active{transform:translateY(1px)}",
    ".aud-btn:focus-visible{outline:3px solid var(--ui-ink);outline-offset:1px;box-shadow:0 0 0 6px var(--ui-fg)}",
    ".aud-btn:disabled{opacity:.45;cursor:default}",
    ".aud-nav{position:fixed;left:50%;transform:translateX(-50%);z-index:40;display:none;gap:12px}",
    "html.aud-paused .aud-nav,html.phone .aud-nav{display:flex}",
    ".aud-nav .aud-btn{min-width:64px;font-size:22px}",
    ".aud-cc{position:fixed;left:50%;transform:translateX(-50%);z-index:39;box-sizing:border-box;",
    "width:max-content;max-width:min(1100px,calc(100vw - 24px));padding:12px 20px;border-radius:12px;background:var(--ui-bg);",
    "color:var(--ui-fg);font:500 clamp(17px,2.2vw,26px)/1.45 var(--font-sans,system-ui),sans-serif;text-align:center;word-break:keep-all;",
    "opacity:0;transition:opacity .25s ease;pointer-events:none}",
    ".aud-cc.show{opacity:1}",
    // 기계번역 표식은 자막 앞에 같은 줄로, 자막과 거의 같은 크기로 붙인다(따로 13px 로 두면 행사장 화면에서 안 읽힌다)
    ".aud-cc .mt{margin-right:.5em;font-size:.85em;font-weight:700;color:var(--ui-muted)}",
    ".aud-cc.is-mt .aud-cc-text{font-style:italic}",
    ".aud-hint{position:fixed;left:50%;transform:translateX(-50%);z-index:38;padding:8px 12px;color:var(--ui-muted);",
    "font:500 16px/1.4 var(--font-sans,system-ui),sans-serif;text-align:center;pointer-events:none;display:none}",
    ".aud-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
    "html.phone.portrait .aud-hint{display:block}",
    // 갈림길 표 줄(2026-12-11, branch.js 의 data-branch 장). 무대 창이 poll 을 연 동안만 아래쪽에 뜬다
    ".aud-vote{position:fixed;left:12px;right:12px;z-index:41;display:none;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;",
    "pointer-events:none;font:700 15px/1.2 var(--font-sans,system-ui),sans-serif;color:var(--ui-fg);word-break:keep-all}",
    ".aud-vote.show{display:flex}",
    ".aud-vote>*{pointer-events:auto}",
    ".aud-vote-say{flex-basis:100%;display:flex;justify-content:center}",
    ".aud-vote-say span{padding:6px 12px;border-radius:8px;background:var(--ui-bg);font-weight:500;text-align:center}",
    ".aud-vote.tight .aud-vote-say{display:none}",
    ".aud-vote .aud-btn{max-width:100%;white-space:normal;line-height:1.25;padding:8px 16px}",
    // captions.band: 무대 창 자막은 슬라이드 아래 전용 띠에만 앉는다(2026-12-05 사용자 '화면을 많이가리면 안되지')
    "html.cc-band .stage-viewport{bottom:var(--cc-band)}",
    "html.cc-band .aud-cc{top:auto!important;bottom:4px!important;max-width:calc(100vw - 32px);padding:4px 18px;border-radius:8px;",
    "line-height:1.32;font-size:var(--cc-band-font)}",
    "html.phone .slide:not([data-near]){content-visibility:hidden;visibility:hidden}",
    "html.phone .slide,html.phone .stage-progress{transition:none!important}",
    "html.phone .rv-blur{filter:none}",
    "@media (prefers-reduced-motion:reduce){.aud-cc,.aud-btn{transition:none}}"
  ].join("");

  var HIDE_AFTER_MS = 12000;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function button(text) {
    var b = el("button", "aud-btn", text);
    b.type = "button";
    return b;
  }

  var box = null;
  var textEl = null;
  var mtEl = null;
  var hint = null;
  var hideTimer = 0;
  var ccOn = true;
  var lang = "en";
  var spoken = "ko"; // 발표자가 말하는 언어(STAGE_CONFIG.captions.lang). 번역된 쪽을 가리는 데 쓴다
  var stageRef = null;
  var bandOn = false; // captions.band 덱의 무대 창
  var voteBar = null; // 갈림길 표 줄(청중 화면)

  function ensureBox() {
    if (box) return;
    box = el("div", "aud-cc");
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    textEl = el("span", "aud-cc-text");
    // 표식은 번역된 쪽 자막에만 붙으니 그 자막의 언어로 쓴다(한글 표식은 영어 청중이 못 읽는다). 글과 lang 은 보여 줄 때 정한다
    mtEl = el("span", "mt", "Auto-translated");
    mtEl.setAttribute("lang", "en");
    box.appendChild(textEl);
    document.body.appendChild(box);
  }

  function bandPx() { return Math.round(Math.max(68, window.innerHeight * 0.088)); }
  function bandFont() { return Math.max(14, Math.min(30, window.innerHeight * 0.0222)); }
  // 띠를 열고 슬라이드를 그 위 공간에 다시 맞춘다. 한번 열면 발표 내내 둬서 자막마다 화면이 들썩이지 않는다
  function openBand() {
    var root = document.documentElement;
    root.style.setProperty("--cc-band", bandPx() + "px");
    root.style.setProperty("--cc-band-font", bandFont() + "px");
    if (!root.classList.contains("cc-band")) root.classList.add("cc-band");
    if (stageRef) stageRef._fit();
  }
  // 띠를 넘는 긴 자막은 들어갈 때까지 글자를 줄인다
  function fitBand() {
    if (!box) return;
    var size = bandFont();
    box.style.fontSize = "";
    while (box.offsetHeight > bandPx() - 6 && size > 12) { size -= 1; box.style.fontSize = size + "px"; }
  }

  function showCaption(c) {
    if (!c) return;
    ensureBox();
    // 자막을 끈 사람에게는 화면에도, 화면 읽기 프로그램(상자가 aria-live 다)에도 내보내지 않는다
    if (!ccOn) return;
    // 고른 언어가 비어 있으면 다른 쪽(한국어 발표 덱은 ko 가 늘 있어 예전과 같다)
    var useKo = lang === "ko" ? !!c.ko : !c.en;
    var text = useKo ? c.ko : c.en;
    if (!text) return;
    var shown = useKo ? "ko" : "en";
    textEl.textContent = text;
    textEl.setAttribute("lang", shown);
    var mt = !!c.mt && shown !== spoken;
    box.classList.toggle("is-mt", mt);
    if (mt) {
      mtEl.textContent = shown === "ko" ? "자동 번역" : "Auto-translated";
      mtEl.setAttribute("lang", shown);
      box.insertBefore(mtEl, textEl);
    } else if (mtEl.parentNode) mtEl.parentNode.removeChild(mtEl);
    if (bandOn) { openBand(); fitBand(); }
    box.classList.add("show");
    if (hint) hint.style.visibility = "hidden";
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      box.classList.remove("show");
      if (hint) hint.style.visibility = "";
    }, HIDE_AFTER_MS);
  }

  // 슬라이드 밖 빈 띠에 조작부·자막을 놓는다
  function layout(ui, nav) {
    if (!stageRef) return;
    var r = stageRef.stageEl.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var top = r.top, bottom = vh - r.bottom, right = vw - r.right;
    var phone = document.documentElement.classList.contains("phone");
    document.documentElement.classList.toggle("portrait", vh > vw);
    if (ui) {
      ui.style.left = "auto";
      if (top >= 64) {
        // 위 띠: 바닥을 슬라이드 위 끝에 맞춘다. 버튼이 두 줄로 늘어나도 위로 자라서 슬라이드를 안 덮는다
        ui.style.top = "auto";
        ui.style.bottom = (vh - top + 8) + "px";
        ui.style.right = "12px";
        ui.style.left = "12px";
      } else {
        ui.style.bottom = "auto";
        ui.style.top = (Math.max(0, top) + 12) + "px";
        ui.style.right = (Math.max(0, right) + 12) + "px";
        if (phone) ui.style.left = "12px";
      }
    }
    var navH = 52;
    var navBottom = bottom >= navH + 16 ? 12 : bottom + 12;
    if (nav) nav.style.bottom = navBottom + "px";
    var navShown = nav && getComputedStyle(nav).display !== "none";
    // 표 줄은 넘김 단추 위에 쌓고, 자막은 그 위로 올린다
    var voteShown = !!(voteBar && voteBar.classList.contains("show"));
    // 슬라이드 아래 띠가 좁으면(가로 화면) 안내 줄을 접어 단추만 남긴다. 슬라이드를 덜 가린다
    if (voteBar) voteBar.classList.toggle("tight", bottom < 150);
    if (voteShown) voteBar.style.bottom = (navShown ? navBottom + navH + 8 : navBottom) + "px";
    var lift = (navShown ? navH + 12 : 0) + (voteShown ? voteBar.offsetHeight + 8 : 0);
    if (box) {
      if (bottom >= 96 + lift) {
        box.style.top = (r.bottom + 8) + "px";
        box.style.bottom = "auto";
      } else {
        box.style.top = "auto";
        box.style.bottom = (Math.max(0, bottom) + 12 + lift) + "px";
      }
    }
    if (hint) hint.style.top = (r.bottom + 8) + "px";
  }

  function attach(stage, config) {
    stageRef = stage;
    var style = el("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    var params = new URLSearchParams(location.search);
    var cap = (config && config.captions) || {};
    spoken = /^en(?:[-_]|$)/i.test(String(cap.lang || "")) ? "en" : "ko";
    var asked = params.get("lang");
    lang = asked === "ko" || asked === "en" ? asked : (cap.show === "ko" ? "ko" : "en");
    try { if (localStorage.getItem("stage:cc") === "0") ccOn = false; } catch (err) {}
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) document.documentElement.classList.add("phone");
    ensureBox();
    bandOn = stage.mode === "screen" && !!cap.band;
    var relayout = function () {
      if (bandOn && document.documentElement.classList.contains("cc-band")) { openBand(); fitBand(); }
      layout(ui, nav);
    };
    window.addEventListener("resize", relayout);
    window.addEventListener("orientationchange", relayout);
    var ui = null, nav = null;
    if (stage.mode !== "audience") { relayout(); return; } // 무대 창 ?cc=1: 자막 상자만

    var live = stage.live;
    ui = el("div", "aud-ui");
    var status = el("span", "aud-status");
    status.setAttribute("role", "status");
    status.appendChild(el("span", "aud-dot"));
    var statusText = el("span", "", "연결 중…");
    status.appendChild(statusText);
    var follow = button("따라가기");
    var cc = button("자막");
    var lg = button(lang === "ko" ? "영어로" : "한국어로");
    if (live) {
      ui.appendChild(status);
      ui.appendChild(follow);
      ui.appendChild(cc);
      ui.appendChild(lg);
    }
    document.body.appendChild(ui);

    nav = el("div", "aud-nav");
    var prev = button("‹");
    prev.setAttribute("aria-label", "이전");
    var next = button("›");
    next.setAttribute("aria-label", "다음");
    nav.appendChild(prev);
    nav.appendChild(next);
    document.body.appendChild(nav);

    hint = el("div", "aud-hint", "가로로 돌리면 슬라이드가 크게 보입니다");
    document.body.appendChild(hint);

    // 화면 읽기 프로그램에 장이 바뀐 것을 알린다. 단계 공개마다가 아니라 장이 바뀔 때만 말한다
    var sr = el("div", "aud-sr");
    sr.setAttribute("aria-live", "polite");
    document.body.appendChild(sr);
    var lastIdx = -1;
    stage.onChange(function () {
      var i = stage.currentSlide;
      if (i === lastIdx) return;
      lastIdx = i;
      var s = stage.slides[i];
      sr.textContent = (i + 1) + " / " + stage.slides.length + ", " + (s.dataset.title || s.dataset.id || "");
    });

    function render() {
      if (!live) return;
      var following = live.following;
      var s = live.status;
      var label, key;
      // 무대 창이 보낸 덱 표지가 이 화면의 덱과 다르면 공개 사본이 낡은 것이다(원본을 고친 뒤 다시 안 올림). 장이 어긋날 수 있다
      var other = !!(live.latest && live.latest.sig && live.latest.sig !== stage.sig());
      if (!following) { label = "멈춤"; key = "paused"; }
      else if (other) { label = "덱이 다름"; key = "offline"; }
      else if (s === "online" && live.latest) { label = "따라가는 중"; key = "live"; }
      else if (s === "online") { label = "시작 전"; key = "waiting"; }
      else if (s === "offline") { label = "연결 끊김"; key = "offline"; }
      else { label = "연결 중…"; key = "waiting"; }
      statusText.textContent = label;
      status.dataset.s = key;
      if (other) status.title = "발표 화면의 덱과 이 화면의 덱이 다르다. 새로 고쳐 본다";
      else status.removeAttribute("title");
      follow.setAttribute("aria-pressed", String(following));
      cc.setAttribute("aria-pressed", String(ccOn));
      document.documentElement.classList.toggle("aud-paused", !following);
      relayout();
    }

    follow.addEventListener("click", function () {
      live.follow(!live.following);
      render();
    });
    cc.addEventListener("click", function () {
      ccOn = !ccOn;
      try { localStorage.setItem("stage:cc", ccOn ? "1" : "0"); } catch (err) {}
      if (!ccOn && box) box.classList.remove("show");
      render();
    });
    lg.addEventListener("click", function () {
      lang = lang === "ko" ? "en" : "ko";
      lg.textContent = lang === "ko" ? "영어로" : "한국어로";
    });
    prev.addEventListener("click", function () { stage._userNav(); stage.prev(); });
    next.addEventListener("click", function () { stage._userNav(); stage.next(); });
    stage.onUserNav = function () {
      if (live && live.following) { live.follow(false); render(); }
    };
    if (live) {
      live.on("status", render);
      live.on("slide", render);
      live.on("caption", function (c) { showCaption(c); });
    }

    // 갈림길 표: 무대 창이 poll 을 연 동안 갈래 단추를 띄운다. 이 폰은 표지 하나로 한 표를 내고, 다른 갈래를 누르면 표를 옮긴다
    if (live && live.vote) {
      voteBar = el("div", "aud-vote");
      voteBar.setAttribute("role", "group");
      voteBar.setAttribute("aria-label", "이어 갈 갈래 고르기");
      var say = el("div", "aud-vote-say");
      var sayText = el("span", "");
      sayText.setAttribute("role", "status");
      say.appendChild(sayText);
      voteBar.appendChild(say);
      document.body.appendChild(voteBar);
      var voteFor = "";
      var voteBtns = [];
      var labelsOf = function (p) {
        var slide = null;
        for (var i = 0; i < stage.slides.length; i++) if (stage.slides[i].dataset.id === p.id) slide = stage.slides[i];
        var names = {};
        var found = slide && window.StageBranch ? window.StageBranch.choicesOf(slide) : [];
        found.forEach(function (c) { names[c.to] = c.label; });
        return (p.choices || []).map(function (to) { return { to: to, label: names[to] || to }; });
      };
      var whyText = function (why) {
        if (why === "poll closed") return "표 받기가 끝났습니다";
        if (why === "bad choice") return "이 화면의 덱이 발표 화면과 다릅니다. 새로 고쳐 주세요";
        if (why === "not connected") return "연결이 끊겼습니다. 다시 붙으면 다시 냅니다";
        return "다시 눌러 주세요";
      };
      var renderVote = function () {
        var p = live.poll;
        if (!p || !p.open || live.status !== "online") {
          if (voteBar.classList.contains("show")) {
            voteBar.classList.remove("show");
            relayout();
          }
          return;
        }
        if (voteFor !== p.id) {
          voteFor = p.id;
          voteBtns.forEach(function (b) { voteBar.removeChild(b); });
          voteBtns = labelsOf(p).map(function (c) {
            var b = button(c.label);
            b.dataset.to = c.to;
            b.addEventListener("click", function () { live.vote(voteFor, c.to); });
            voteBar.appendChild(b);
            return b;
          });
        }
        var mine = live.ballot[p.id];
        voteBtns.forEach(function (b) {
          b.setAttribute("aria-pressed", String(!!mine && mine.state !== "no" && mine.choice === b.dataset.to));
        });
        sayText.textContent = !mine ? "발표가 이어 갈 쪽을 골라 주세요" :
          mine.state === "ok" ? "표가 들어갔습니다. 다른 쪽을 누르면 표를 옮깁니다" :
          mine.state === "sent" ? "표를 보내는 중" : "표가 들어가지 않았습니다(" + whyText(mine.why) + ")";
        voteBar.classList.add("show");
        relayout();
      };
      live.on("poll", renderVote);
      live.on("ballot", renderVote);
      live.on("status", renderVote);
      renderVote();
    }
    render();
    relayout();
  }

  window.StageAudience = { attach: attach, showCaption: showCaption };
})();
