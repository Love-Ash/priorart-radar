/*
  갈림길 장 (classic script. stage.js 다음에 싣는다: <script src="../engine/branch.js"></script>)
  2026-12-11 장부 practical-trust-branch-sync(Evolution of Trust 의 분기를 청중 폰과 맞추기)

  덱 계약
  - 갈림길 장: <section class="slide" data-id="fork" data-branch> 안에 갈래마다 data-branch-to="<갈 장 id>" 를 단
    요소를 둘 이상(여덟까지) 둔다. 누를 수 있게 <button type="button"> 을 권한다. 갈래 이름은 data-branch-label 이 있으면 그것,
    없으면 그 요소의 글이다. 표가 없고 발표자도 안 골랐을 때 갈 곳은 장의 data-branch-default(없으면 첫 갈래).
  - 갈래 장의 끝에서 다시 합칠 곳: 그 장에 data-branch-next="<장 id>". 다음으로 넘기면 그 장으로 간다.
  - 장 id 와 갈래 이름은 [A-Za-z0-9_-] 만 쓴다(relay.py, setup.sql 이 표의 갈래 이름을 이 꼴로 확인한다).

  넘김
  - 갈림길 장의 마지막 단계에서 다음으로 넘기면 (1) 발표자가 고른 갈래 (2) 청중 표가 가장 많은 갈래(같으면 앞 갈래)
    (3) 기본 갈래 순으로 정해진 장으로 간다. 그 장에서 단계 0 에서 이전으로 가면 갈림길 장으로 돌아온다.
  - 발표자가 고르기: 무대 창이나 발표자 창 미리보기에서 갈래를 누르면 그 갈래로 정한다(다시 누르면 풀린다). 같은 PC 의 다른 창
    (무대 창, 발표자 창, 미리보기)은 BroadcastChannel 로 고른 것과 집계를 나눠 갖고 같은 갈래로 넘긴다.
  - 방송(live.js)이 끊겨도 넘김은 그대로다. 집계만 멈추고 마지막 집계로 정한다.

  표(live.js 가 나른다. relay.py 와 supabase 두 길 모두)
  - 무대 창(방송 키가 있는 screen)은 갈림길 장에 들어서면 poll 을 열고 떠나면 닫는다. poll id 는 장 id, 갈래는 data-branch-to 값.
  - 청중 폰은 audience.js 가 표 단추 줄을 띄운다. 슬라이드 안의 갈래를 눌러도 표가 된다. 한 폰 한 표(다시 붙어도 한 표).
  - 집계는 무대 창의 갈래마다 .branch-tally 로 보인다(표 수와 비율, 비율만큼 긴 선). 방송이 없는 창(내보내기, 방송 키 없는
    무대 창)에는 집계 줄을 달지 않는다.
*/
(function () {
  "use strict";

  var ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
  var MAX_CHOICES = 8;
  var CSS = [
    // 갈래 단추는 장의 글처럼 보이게 둔다(색 상자 없이). 눌린 갈래만 밑줄로 짚는다. 표 수는 무대 1920px 기준 34px 아래로 줄지 않는다(행사장 화면)
    "[data-branch-to]{cursor:pointer;font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:inherit;",
    "-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    "[data-branch-to]:focus-visible{outline:3px solid currentColor;outline-offset:6px}",
    "[data-branch-to][aria-pressed=true] .branch-name{text-decoration:underline;text-decoration-thickness:.08em;text-underline-offset:.18em}",
    ".branch-tally{display:block;margin-top:.4em;font-size:max(.72em,34px);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:0;opacity:.85}",
    ".branch-line{display:block;height:6px;margin-top:.3em;background:currentColor;transform-origin:left center;",
    "transform:scaleX(var(--branch-share,0));transition:transform .4s cubic-bezier(.2,.7,.2,1)}",
    "@media (prefers-reduced-motion:reduce){.branch-line{transition:none}}"
  ].join("");

  function choicesOf(slide) {
    var out = [];
    var seen = {};
    var els = slide ? slide.querySelectorAll("[data-branch-to]") : [];
    for (var i = 0; i < els.length && out.length < MAX_CHOICES; i++) {
      var to = els[i].getAttribute("data-branch-to") || "";
      if (!ID_RE.test(to) || seen[to]) continue;
      seen[to] = true;
      var label = els[i].getAttribute("data-branch-label") || els[i].textContent || to;
      out.push({ to: to, label: label.replace(/\s+/g, " ").trim().slice(0, 40), el: els[i] });
    }
    return out;
  }

  function isFork(slide) {
    return !!(slide && slide.hasAttribute("data-branch") && choicesOf(slide).length >= 2);
  }

  // 갈 곳: 고른 갈래, 표가 가장 많은 갈래(같으면 앞 갈래), 기본 갈래 순
  function decide(slide, picked, tally) {
    var ch = choicesOf(slide);
    if (ch.length < 2) return "";
    var ids = ch.map(function (c) { return c.to; });
    if (picked && ids.indexOf(picked) >= 0) return picked;
    var counts = (tally && tally.counts) || {};
    var best = "", bestN = 0;
    ids.forEach(function (id) {
      var n = Number(counts[id]) || 0;
      if (n > bestN) { best = id; bestN = n; }
    });
    if (best) return best;
    var def = slide.getAttribute("data-branch-default");
    return def && ids.indexOf(def) >= 0 ? def : ids[0];
  }

  function indexOf(stage, id) {
    for (var i = 0; i < stage.slides.length; i++) if (stage.slides[i].dataset.id === id) return i;
    return -1;
  }

  function attach(stage) {
    if (!stage || stage._branch) return stage && stage._branch;
    var forks = stage.slides.filter(isFork);
    var hasNext = stage.slides.some(function (s) { return s.hasAttribute("data-branch-next"); });
    if (!forks.length && !hasNext) return null;
    var mode = stage.mode;
    var st = { picked: {}, tally: {}, trail: [], live: null, openId: "" };
    stage._branch = st;

    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    // 같은 PC 의 창끼리(무대 창, 발표자 창, 미리보기) 고른 것과 집계를 나눈다
    var bc = null;
    if ("BroadcastChannel" in window && location.protocol !== "file:" && mode !== "audience" && mode !== "export") {
      bc = new BroadcastChannel("stage-branch:" + stage.id);
      bc.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.t === "branch" && typeof m.fork === "string") {
          if (m.picked !== undefined) st.picked[m.fork] = m.picked || "";
          if (m.tally) st.tally[m.fork] = m.tally;
          render(m.fork);
        } else if (m.t === "branch?" && mode === "screen") {
          Object.keys(st.picked).concat(Object.keys(st.tally)).forEach(function (f) { share(f); });
        }
      };
      if (mode !== "screen") bc.postMessage({ t: "branch?" });
    }
    function share(fork) {
      if (bc) bc.postMessage({ t: "branch", fork: fork, picked: st.picked[fork] || "", tally: st.tally[fork] || null });
    }

    // 무대 창의 집계 줄: 방송이 붙었거나 다른 창에서 집계를 받았을 때만 단다
    function render(forkId) {
      var i = indexOf(stage, forkId);
      if (i < 0) return;
      var slide = stage.slides[i];
      var t = st.tally[forkId];
      var picked = st.picked[forkId] || "";
      // 청중 폰에서는 눌린 갈래가 이 폰의 표다
      var ballot = mode === "audience" && st.live && st.live.ballot ? st.live.ballot[forkId] : null;
      var pressed = mode === "audience" ? (ballot && ballot.state !== "no" ? ballot.choice : "") : picked;
      var showTally = mode !== "audience" && (!!t || (!!st.live && mode === "screen"));
      var total = t ? Number(t.n) || 0 : 0;
      choicesOf(slide).forEach(function (c) {
        c.el.setAttribute("aria-pressed", String(c.to === pressed));
        if (!showTally) return;
        var box = c.el.querySelector(".branch-tally");
        if (!box) {
          // 갈래 이름을 .branch-name 으로 감싸 밑줄을 이름에만 긋는다
          if (!c.el.querySelector(".branch-name")) {
            var name = document.createElement("span");
            name.className = "branch-name";
            while (c.el.firstChild) name.appendChild(c.el.firstChild);
            c.el.appendChild(name);
          }
          box = document.createElement("span");
          box.className = "branch-tally";
          box.setAttribute("aria-live", "polite");
          var num = document.createElement("span");
          num.className = "branch-num";
          var line = document.createElement("span");
          line.className = "branch-line";
          line.setAttribute("aria-hidden", "true");
          box.appendChild(num);
          box.appendChild(line);
          c.el.appendChild(box);
        }
        var n = t ? Number((t.counts || {})[c.to]) || 0 : 0;
        var pct = total ? Math.round((100 * n) / total) : 0;
        box.querySelector(".branch-num").textContent = "청중 " + n + "표" + (total ? " (" + pct + "%)" : "");
        box.style.setProperty("--branch-share", total ? String(n / total) : "0");
      });
      slide.setAttribute("data-branch-goes", decide(slide, picked, t));
    }

    function pick(forkId, to) {
      st.picked[forkId] = st.picked[forkId] === to ? "" : to;
      render(forkId);
      share(forkId);
    }

    // 갈래 누르기: 청중 폰에서는 표, 그 밖의 창에서는 발표자가 고르기
    stage.slides.forEach(function (slide) {
      if (!isFork(slide)) return;
      var forkId = slide.dataset.id;
      choicesOf(slide).forEach(function (c) {
        var el = c.el;
        if (el.tagName !== "BUTTON") {
          el.setAttribute("role", "button");
          if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
        } else if (!el.getAttribute("type")) el.setAttribute("type", "button");
        el.setAttribute("aria-pressed", "false");
        function act(e) {
          if (mode === "export") return;
          e.preventDefault();
          e.stopPropagation();
          if (mode === "audience") {
            if (stage.live && stage.live.vote) stage.live.vote(forkId, c.to);
          } else pick(forkId, c.to);
        }
        el.addEventListener("click", act);
        el.addEventListener("keydown", function (e) {
          if (el.tagName !== "BUTTON" && (e.key === "Enter" || e.key === " ")) act(e);
        });
      });
      render(forkId);
    });

    // 넘김: 인스턴스의 next/prev 를 감싼다(키, 바퀴, 쓸기, 발표자 창 단추가 모두 이것을 부른다)
    // 장을 순서대로 모두 재야 하는 도구는 갈림길을 건너뛰지 않는다. ?branch=linear 로 열거나, 키트의 실행 검사
    // (tools/scene_runtime_check.py 가 심는 window.__rt)가 덱을 stage.next() 로 처음부터 끝까지 넘길 때다
    var linear = /(?:^|[?&])branch=linear(?:&|$)/.test(location.search);
    function walkAll() { return linear || !!window.__rt; }
    var baseNext = stage.next;
    var basePrev = stage.prev;
    stage.next = function () {
      var cur = this.slides[this.currentSlide];
      if (cur && !walkAll() && this.step >= this.stepsOf(this.currentSlide)) {
        var to = "";
        if (isFork(cur)) {
          var mine = mode === "audience" && this.live && this.live.ballot && this.live.ballot[cur.dataset.id];
          to = decide(cur, st.picked[cur.dataset.id] || (mine && mine.choice) || "", st.tally[cur.dataset.id]);
        } else if (cur.hasAttribute("data-branch-next")) to = cur.getAttribute("data-branch-next");
        var i = to ? indexOf(this, to) : -1;
        if (i >= 0 && i !== this.currentSlide) {
          st.trail.push({ from: this.currentSlide, to: i });
          if (st.trail.length > 32) st.trail.shift();
          return this.goTo(i, 0, { source: "local" });
        }
      }
      return baseNext.apply(this, arguments);
    };
    stage.prev = function () {
      var top = st.trail[st.trail.length - 1];
      if (this.step === 0 && top && top.to === this.currentSlide && !walkAll()) {
        st.trail.pop();
        return this.goTo(top.from, Infinity, { source: "local" });
      }
      return basePrev.apply(this, arguments);
    };

    // 무대 창: 갈림길 장에 들어서면 poll 을 열고, 떠나면 닫는다
    function syncPoll() {
      var live = st.live;
      if (!live || mode !== "screen") return;
      var cur = stage.slides[stage.currentSlide];
      var id = isFork(cur) ? cur.dataset.id : "";
      if (st.openId && st.openId !== id) live.closePoll(st.openId);
      if (id && st.openId !== id) live.openPoll(id, choicesOf(cur).map(function (c) { return c.to; }));
      st.openId = id;
    }
    stage.onChange(function () { syncPoll(); });

    st.render = render;
    st.share = share;
    st.syncPoll = syncPoll;
    if (stage.live) bindLive(stage, stage.live);
    return st;
  }

  // live.js 가 attach 끝에 부른다(방송 키를 나중에 넣어 늦게 붙어도). 무대 창은 집계를 받아 그리고 같은 PC 의 창에 나눈다
  function bindLive(stage, live) {
    var st = stage._branch || attach(stage);
    if (!st || st.live === live) return;
    st.live = live;
    if (live.role === "host") {
      live.on("tally", function (t) {
        if (!t || !ID_RE.test(t.poll || "") || indexOf(stage, t.poll) < 0) return;
        st.tally[t.poll] = t;
        st.render(t.poll);
        st.share(t.poll);
      });
    } else {
      live.on("ballot", function (poll) { if (indexOf(stage, poll) >= 0) st.render(poll); });
    }
    stage.slides.forEach(function (s) { if (isFork(s)) st.render(s.dataset.id); });
    st.syncPoll();
  }

  function boot() {
    if (window.stage && window.stage.slides) attach(window.stage);
  }

  window.StageBranch = { attach: attach, bindLive: bindLive, choicesOf: choicesOf, decide: decide, isFork: isFork };
  if (window.stage && window.stage.slides) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
