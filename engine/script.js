/*
  발표 대본(이중 언어 마크다운) 읽기와 슬라이드 맞추기 (classic script)

  형식 (script.md)
    ## intro                      ← 슬라이드 data-id 또는 data-title
    안녕하세요, 오늘은 ...         ← 한국어 대본 한 줄 = 자막 한 줄
    > Hello, today I ...          ← 바로 위 줄의 검수한 영어
    (클릭)                         ← 단계 공개 한 번. 이 아래 줄은 다음 단계에서 말한다
    다음 줄 ...
    > ...
    ---                            ← 슬라이드 구분(## 만으로도 된다)

  - 한글이 없는 줄은 그대로 영어 자막으로 쓴다. 영어 짝이 없는 한국어 줄은 기계번역 대상으로 남긴다.
  - (메모) 처럼 괄호로만 된 줄, 슬래시·별표로 감싼 주석 줄, HTML 주석 줄은 청중에게 나가지 않는다.
    (클릭)·(click) 은 단계 표시로 센다.
  - # 한 개짜리 제목 줄은 덱 제목으로 보고 건너뛴다.

  영어로 말하는 덱 (STAGE_CONFIG.captions.lang 이 en 으로 시작할 때, parse(md, {spoken: "en"}))
    Let me start with the skeleton.   ← 말할 영어 한 줄 = 자막 한 줄. 음성인식은 이 줄과 맞춘다
    > 뼈대부터 보겠습니다.              ← 바로 위 줄의 검수한 한국어 자막
  - 줄은 {said, ko, en, step} 이 된다. said 는 말할 글(줄 맞추기 대상), en 은 그 영어, ko 는 한국어 자막(짝이 없으면 null).
  - 한글이 든 줄은 그대로 한국어 자막으로 쓰고 en 은 null 이다(영어 발표에 한국어로 말할 줄을 넣은 경우).
  - 한국어로 말하는 덱(기본)은 예전과 똑같이 {ko, en, step} 이다. said 칸이 없으면 ko 가 말할 글이다.
*/
(function () {
  "use strict";

  var HANGUL = /[가-힣]/;
  // \b 는 u 플래그 없이 한글 뒤에서 경계로 안 잡혀 (클릭) 을 놓친다. 뒤에 공백·문장부호로 시작하는 메모만 허용한다.
  var CLICK = /^\((?:클릭|click)(?:[^a-z0-9)가-힣][^)]*)?\)$/i;
  var CUE = /^\(.*\)$|^\/\*.*\*\/$|^<!--.*-->$/;

  function clean(s) {
    return s.replace(/[*_`]/g, "").replace(/^["“]|["”]$/g, "").trim();
  }

  // STAGE_CONFIG.captions.lang 에서 말하는 언어를 고른다. en 으로 시작하면 영어, 나머지는 한국어
  function spokenOf(lang) {
    return /^en(?:[-_]|$)/i.test(String(lang || "")) ? "en" : "ko";
  }

  // 줄 맞추기에 쓰는 말할 글. 영어 발표 줄은 said, 한국어 발표 줄은 ko
  function said(l) {
    return l.said !== undefined ? l.said : l.ko;
  }

  function parse(md, opts) {
    var en = !!opts && opts.spoken === "en";
    var sections = [];
    var cur = null;
    var step = 0;
    function start(key) {
      cur = { key: key || null, lines: [], steps: 0 };
      sections.push(cur);
      step = 0;
    }
    String(md || "").replace(/\r\n?/g, "\n").split("\n").forEach(function (raw) {
      var line = raw.trim();
      if (!line) return;
      if (/^-{3,}$/.test(line)) { cur = null; return; }
      var h2 = line.match(/^##\s+(.+)$/);
      if (h2) { start(h2[1].trim()); return; }
      if (/^#\s/.test(line)) return;
      if (!cur) start(null);
      var tr = line.match(/^>\s?(.*)$/);
      if (tr) {
        var last = cur.lines[cur.lines.length - 1];
        // 영어 발표에서는 > 줄이 한국어 자막이다. 한국어 발표에서는 영어 짝이다
        if (en) { if (last && last.ko === null) last.ko = clean(tr[1]); }
        else if (last && last.en === null) last.en = clean(tr[1]);
        return;
      }
      if (CLICK.test(line)) { step += 1; cur.steps = Math.max(cur.steps, step); return; }
      if (CUE.test(line)) return;
      var text = clean(line);
      if (!text) return;
      if (en) {
        var ko = HANGUL.test(text);
        cur.lines.push({ said: text, ko: ko ? text : null, en: ko ? null : text, step: step });
      }
      else cur.lines.push({ ko: text, en: HANGUL.test(text) ? null : text, step: step });
    });
    return sections.filter(function (s) { return s.lines.length || s.key; });
  }

  function key(t) {
    return String(t || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  }

  // 1) data-id 가 같은 것 2) 제목이 같은 것 3) 제목이 서로 포함되는 것 4) 남은 것은 앞뒤 짝 사이 빈 슬라이드에 순서대로
  function align(sections, slides) {
    var n = slides.length;
    var at = new Array(sections.length).fill(-1);
    var taken = new Array(n).fill(false);
    var ids = slides.map(function (s) { return key(s.id); });
    var titles = slides.map(function (s) { return key(s.title); });
    function pass(test) {
      sections.forEach(function (sec, si) {
        if (at[si] >= 0 || !sec.key) return;
        var k = key(sec.key);
        if (!k) return;
        for (var i = 0; i < n; i++) {
          if (!taken[i] && test(k, i)) { at[si] = i; taken[i] = true; return; }
        }
      });
    }
    pass(function (k, i) { return ids[i] && k === ids[i]; });
    pass(function (k, i) { return titles[i] && k === titles[i]; });
    pass(function (k, i) { return titles[i] && (titles[i].indexOf(k) >= 0 || k.indexOf(titles[i]) >= 0); });
    for (var si = 0; si < sections.length; si++) {
      if (at[si] >= 0) continue;
      var end = si;
      while (end < sections.length && at[end] < 0) end++;
      var from = si > 0 ? at[si - 1] + 1 : 0;
      var to = end < sections.length ? at[end] : n;
      var free = [];
      for (var j = from; j < to; j++) if (!taken[j]) free.push(j);
      for (var q = si; q < end && free.length; q++) { at[q] = free.shift(); taken[at[q]] = true; }
      si = end;
    }
    var perSlide = slides.map(function () { return { lines: [], steps: 0, key: null }; });
    var unmatched = [];
    sections.forEach(function (sec, i) {
      if (at[i] >= 0) perSlide[at[i]] = sec;
      else unmatched.push(sec.key || "(제목 없음 " + (i + 1) + ")");
    });
    return { slides: perSlide, unmatched: unmatched };
  }

  function stats(aligned) {
    var lines = 0, missing = 0, missingKo = 0, covered = 0;
    aligned.slides.forEach(function (s) {
      if (s.lines.length) covered++;
      lines += s.lines.length;
      s.lines.forEach(function (l) {
        if (l.en === null) missing++;
        // 한국어 자막 짝이 없는 영어 발표 줄(한국어 발표 줄은 ko 가 말할 글이라 늘 있다)
        if (l.said !== undefined && l.ko === null) missingKo++;
      });
    });
    return { covered: covered, lines: lines, missingEn: missing, missingKo: missingKo, unmatched: aligned.unmatched };
  }

  function slideList(stage) {
    return stage.slides.map(function (s) { return { id: s.dataset.id, title: s.dataset.title || "" }; });
  }

  window.StageScript = { parse: parse, align: align, stats: stats, slideList: slideList, normKey: key, spokenOf: spokenOf, said: said };
})();
