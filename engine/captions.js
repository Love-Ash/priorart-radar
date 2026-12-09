/*
  실시간 자막 엔진 (classic script, 화면 없음)

  흐름
    발표자 마이크 → 브라우저 음성인식(ko-KR, 데스크톱 Chrome) → 지금 슬라이드 대본에서 그 줄 찾기
    → 찾으면 검수한 영어를 {ko, en, mt:false} 로 보낸다
    → 대본 밖의 말이면 Chrome 내장 번역기(Translator API, 기기 안에서 돈다)로 옮겨 {ko, en, mt:true}
       번역기가 없으면 STAGE_CONFIG.captions.fallback 이 정한다("source" 또는 옛 이름 "ko" 한국어만 보냄, "none" 안 보냄)

  줄 찾기: 음성인식은 띄어쓰기·조사·낱말을 자주 틀린다. 그래서 공백과 문장부호를 지운 글자 두 개짜리 조각(bigram)의
  겹침으로 비교한다. 들은 말의 조각이 대본 줄에 얼마나 들어 있나(0.7)와 대본 줄을 얼마나 덮었나(0.3)를 섞는다.
  지금 슬라이드를 먼저 보고 앞뒤 슬라이드는 감점해서 본다. 방금 보낸 줄의 다음 줄과 지금 단계의 줄에 가산점을 준다.

  영어로 말하는 덱 (STAGE_CONFIG.captions = { lang: "en-US", show: "ko", fallback: ... })
    음성인식 en-US → 영어 대본 줄(said)과 맞춘다 → 찾으면 그 줄의 검수한 한국어 자막을 {ko, en, mt:false} 로 보낸다
    → 한국어 짝이 없는 줄과 대본 밖의 말은 fallback 대로 간다
       "translator" 내장 번역기로 영어를 한국어로 옮겨 {ko: 번역, en, mt:true}. 번역기가 없으면 보내지 않는다
       "source"(옛 이름 "ko") 말한 언어만 보낸다. 영어 발표면 {ko: "", en, mt:true}, 한국어 발표면 {ko, en: "", mt:true}
       "none" 보내지 않는다
    한국어 발표는 예전과 같다(번역 방향 ko→en, 줄 맞추기 글자 bigram, T 의 수치 그대로).

  영어 줄 맞추기: 글자 bigram 은 영어에서 th, he, in 같은 조각이 거의 모든 문장에 있어서 대본 밖의 짧은 말이
  0.42 를 넘었다("is the screen on the phone" 이 비슷한 대본 줄에 0.59, 2026-11-20 시험). 그래서 영어 발표 덱의
  한글 없는 줄은 낱말 하나(unigram)와 이웃한 낱말 둘(bigram)을 한 주머니에 넣어 같은 공식으로 잰다.
  낱말 하나는 음성인식이 낱말 하나를 틀려도 점수를 지키고, 낱말 둘은 the, on 같은 흔한 낱말만 겹친 말을 걸러 낸다.
  같은 시험에서 대본 줄은 0.59 이상, 대본 밖 말은 0.29 이하였다. 한국어 줄은 영어 발표 덱에서도 글자 bigram 그대로다.

  시험할 때는 마이크 없이 engine.feed(text, true) 로 넣는다.
*/
(function () {
  "use strict";

  var T = {
    acceptFinal: 0.42,
    acceptEarly: 0.62,
    neighborPenalty: 0.1,
    nextBonus: 0.07,
    sameBonus: 0.03,
    stepBonus: 0.03,
    minChars: 5,
    resendGapMs: 8000
  };

  function norm(s) {
    return String(s || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  }

  function grams(s) {
    var m = new Map();
    for (var i = 0; i < s.length - 1; i++) {
      var g = s.slice(i, i + 2);
      m.set(g, (m.get(g) || 0) + 1);
    }
    var n = Math.max(0, s.length - 1);
    return { m: m, n: n };
  }

  var HANGUL = /[가-힣]/;

  // STAGE_CONFIG.captions.lang 이 en 으로 시작하면 영어 발표(script.js 의 StageScript.spokenOf 와 같다)
  function spokenOf(lang) {
    return /^en(?:[-_]|$)/i.test(String(lang || "")) ? "en" : "ko";
  }

  // 영어 줄 맞추기 조각: 낱말 하나와 이웃한 낱말 둘을 한 주머니에(머리 주석). n 은 조각 수
  function wordGrams(s) {
    var w = String(s || "").normalize("NFKC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    var m = new Map();
    function add(g) { m.set(g, (m.get(g) || 0) + 1); }
    for (var i = 0; i < w.length; i++) {
      add(w[i]);
      if (i + 1 < w.length) add(w[i] + " " + w[i + 1]);
    }
    return { m: m, n: w.length + Math.max(0, w.length - 1) };
  }

  var COMMON_ENGLISH = new Set("a an and are as at be been but by can could did do does for from had has have he her here him his how i if in is it its just may me my now of on one or our please she so some than that the their them then there these they this those to up us was we were what when where which who will with would you your".split(" "));

  function hasFragment(heard, line) {
    var meaningful = 0;
    var phrase = false;
    heard.m.forEach(function (_, gram) {
      if (!line.m.has(gram)) return;
      if (gram.includes(" ")) phrase = true;
      else if (!COMMON_ENGLISH.has(gram)) meaningful++;
    });
    return meaningful >= 2 || (meaningful === 1 && phrase);
  }

  function overlap(a, b) {
    var o = 0;
    a.m.forEach(function (v, g) {
      var w = b.m.get(g);
      if (w) o += Math.min(v, w);
    });
    return o;
  }

  function score(heard, line) {
    if (!heard.n || !line.n) return 0;
    var o = overlap(heard, line);
    return 0.7 * (o / heard.n) + 0.3 * (o / line.n);
  }

  // 말할 글: 영어 발표 줄은 said, 한국어 발표 줄은 ko(script.js 의 StageScript.said 와 같다)
  function saidOf(l) {
    return l.said !== undefined ? l.said : l.ko;
  }

  // opts.words: 영어 발표 덱. 한글 없는 줄을 낱말 조각으로 잰다. 없으면 모든 줄을 글자 bigram 으로(한국어 발표, 예전과 같음)
  function Matcher(aligned, opts) {
    var words = !!opts && !!opts.words;
    this.slides = aligned.slides.map(function (s) {
      return s.lines.map(function (l) {
        var t = saidOf(l);
        return words && !HANGUL.test(t) ? { w: wordGrams(t) } : { c: grams(norm(t)) };
      });
    });
    this.lines = aligned.slides.map(function (s) { return s.lines; });
    this.last = null;
  }

  Matcher.prototype.match = function (text, slideIndex, step, allowFragments, isFinal, previousSlide) {
    var h = norm(text);
    if (h.length < T.minChars) return null;
    var hc = grams(h);
    var hw = null;
    var best = null;
    var self = this;
    var candidates = allowFragments ? [[0, 0]] : [[0, 0], [-1, T.neighborPenalty], [1, T.neighborPenalty]];
    // 이전 장도 비교 후보에 넣어 늦게 도착한 영어를 새 장의 대본으로 잘못 맞추지 않게 한다.
    if (allowFragments && previousSlide != null && previousSlide !== slideIndex) {
      candidates.push([previousSlide - slideIndex, 0]);
    }
    candidates.forEach(function (pair) {
      var si = slideIndex + pair[0];
      var gs = self.slides[si];
      if (!gs) return;
      gs.forEach(function (lg, li) {
        if (lg.w && !hw) hw = wordGrams(text);
        var line = self.lines[si][li];
        var atStep = pair[0] === 0 && typeof step === "number" && line.step === step;
        var s = (lg.w ? score(hw, lg.w) : score(hc, lg.c)) - pair[1];
        if (allowFragments) {
          if (!line.ko || !lg.w || !hasFragment(hw, lg.w)) return;
          var threshold = atStep ? (isFinal ? 0.27 : 0.43) : (isFinal ? T.acceptFinal : T.acceptEarly);
          if (s < threshold) return;
        }
        if (self.last && self.last.slide === si) {
          if (li === self.last.line + 1) s += T.nextBonus;
          else if (li === self.last.line) s += T.sameBonus;
        }
        if (atStep) s += allowFragments ? 0.12 : T.stepBonus;
        if (!best || s > best.score) best = { slide: si, line: li, score: s };
      });
    });
    if (!best) return null;
    var l = this.lines[best.slide][best.line];
    var r = { slide: best.slide, line: best.line, score: best.score, ko: l.ko, en: l.en };
    if (l.said !== undefined) r.said = l.said;
    return r;
  };

  Matcher.prototype.accept = function (m) {
    this.last = m ? { slide: m.slide, line: m.line } : null;
  };

  function create(opts) {
    var stage = opts.stage;
    var on = opts.on || {};
    var fallback = (opts.fallback || "translator").toLowerCase();
    // "ko" 는 한국어 발표만 있던 때의 이름이다. 뜻은 "말한 언어만 보냄" 이라 영어 발표에서는 영어만 간다
    var srcOnly = fallback === "source" || fallback === "ko";
    var spoken = opts.spoken || spokenOf(opts.lang);
    var aligned = opts.aligned || { slides: stage.slides.map(function () { return { lines: [] }; }), unmatched: [] };
    var allowFragments = spoken === "en" && opts.match === "slide-fragments";
    var matcher = new Matcher(aligned, { words: spoken === "en" });
    var followClicks = allowFragments && opts.followClicks;
    var cue = null;
    var previousSlide = null;
    var lineFloor = -1;
    var translator = null;
    var recognition = null;
    var listening = false;
    var lastKey = null;
    var lastAt = 0;

    function say(ev, a, b) { if (on[ev]) { try { on[ev](a, b); } catch (err) { console.error("[captions]", err); } } }

    function emit(c, why) {
      opts.send(c);
      say("sent", c, why);
    }

    function translate(text) {
      if (!translator) return Promise.resolve(null);
      return translator.translate(text).catch(function () { return null; });
    }

    function sendMatch(m, force) {
      var k = m.slide + ":" + m.line;
      var t = Date.now();
      if (!force && k === lastKey && t - lastAt < T.resendGapMs) return;
      lastKey = k;
      lastAt = t;
      if (spoken === "en") { sendMatchEn(m); return; }
      if (m.en !== null && m.en !== undefined) {
        emit({ ko: m.ko, en: m.en, mt: false }, "줄 " + (m.line + 1) + ", 점수 " + m.score.toFixed(2));
        return;
      }
      translate(m.ko).then(function (en) {
        if (en) emit({ ko: m.ko, en: en, mt: true }, "번역(영어 짝 없음)");
        else if (srcOnly) emit({ ko: m.ko, en: "", mt: true }, "한국어만");
        // 아무것도 안 보낼 때도 발표자가 알 수 있게 이유를 남긴다(조용히 사라지면 눌렀는지조차 모른다)
        else say("mt", "영어 짝이 없고 쓸 수 있는 번역기도 없어 이 줄은 보내지 않았다");
      });
    }

    // 영어 발표: 검수한 한국어 자막이 있으면 그대로, 없으면 fallback 대로(번역, 영어만, 안 보냄)
    function sendMatchEn(m) {
      if (m.ko) {
        emit({ ko: m.ko, en: m.en || "", mt: false }, "줄 " + (m.line + 1) + ", 점수 " + m.score.toFixed(2));
        return;
      }
      var said = m.said !== undefined ? m.said : m.en;
      translate(said).then(function (ko) {
        if (ko) emit({ ko: ko, en: said, mt: true }, "번역(한국어 짝 없음)");
        else if (srcOnly) emit({ ko: "", en: said, mt: true }, "영어만(한국어 짝 없음)");
        else say("mt", "한국어 짝이 없고 쓸 수 있는 번역기도 없어 이 줄은 보내지 않았다");
      });
    }

    function feed(text, isFinal) {
      say("heard", text, isFinal);
      if (!text) return null;
      var st = stage.state();
      var m = matcher.match(text, st.index, st.step, allowFragments, isFinal, cue ? previousSlide : null);
      if (cue) {
        // 지난 단계나 아직 열지 않은 단계의 발화는 현재 자막을 바꾸지 않는다.
        if (!m || m.slide !== cue.index || m.line < lineFloor ||
            aligned.slides[m.slide].lines[m.line].step !== cue.step) return null;
        lineFloor = m.line;
      }
      if (m && (allowFragments || m.score >= (isFinal ? T.acceptFinal : T.acceptEarly))) {
        matcher.accept(m);
        sendMatch(m, false);
        return m;
      }
      if (isFinal && norm(text).length > 3) {
        lastKey = null;
        var why = "대본 밖, 점수 " + (m ? m.score.toFixed(2) : "-");
        if (spoken === "en") {
          translate(text).then(function (ko) {
            if (ko) emit({ ko: ko, en: text.trim(), mt: true }, why);
            else if (srcOnly) emit({ ko: "", en: text.trim(), mt: true }, "대본 밖, 영어만");
          });
          return m;
        }
        translate(text).then(function (en) {
          if (en) emit({ ko: text.trim(), en: en, mt: true }, why);
          else if (srcOnly) emit({ ko: text.trim(), en: "", mt: true }, "대본 밖, 한국어만");
        });
      }
      return m;
    }

    function prepareTranslator() {
      if (translator || fallback !== "translator") return Promise.resolve();
      if (!("Translator" in self)) {
        say("mt", "대본 밖 번역 없음(데스크톱 Chrome 138 이상의 내장 번역기가 필요)");
        return Promise.resolve();
      }
      var o = spoken === "en" ? { sourceLanguage: "en", targetLanguage: "ko" } : { sourceLanguage: "ko", targetLanguage: "en" };
      return self.Translator.availability(o).then(function (a) {
        if (a === "unavailable") { say("mt", "이 기기에서 내장 번역기를 쓸 수 없다"); return; }
        say("mt", "내장 번역기 준비 중…");
        return self.Translator.create(Object.assign({}, o, {
          monitor: function (mon) {
            mon.addEventListener("downloadprogress", function (e) {
              say("mt", "번역 모델 내려받는 중… " + Math.round(e.loaded * 100) + "%");
            });
          }
        })).then(function (tr) { translator = tr; say("mt", "내장 번역기 준비됨"); });
      }).catch(function (err) { say("mt", "번역기 오류: " + err.message); });
    }

    if (followClicks) {
      stage.onChange(function (state, source) {
        if (!cue || source === "init" || (cue.index === state.index && cue.step === state.step)) return;
        if (cue.index !== state.index) previousSlide = cue.index;
        cue = state;
        lineFloor = -1;
        lastKey = null;
        matcher.accept(null);
        var first = linesOf(state.index).findIndex(function (line) { return line.step === state.step && line.ko; });
        if (first !== -1) sendLine(state.index, first);
      });
    }

    function start() {
      if (listening || cue) return;
      if (followClicks) {
        cue = stage.state();
        previousSlide = null;
        lineFloor = -1;
        matcher.accept(null);
        // show the line of the step we are on now; otherwise the first caption waits for the next flip
        var nowFirst = linesOf(cue.index).findIndex(function (line) { return line.step === cue.step && line.ko; });
        if (nowFirst !== -1) sendLine(cue.index, nowFirst);
      }
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        say("listening", !!cue, cue ? "클릭 자막 켜짐 · 이 브라우저는 음성인식을 지원하지 않음" : "이 브라우저는 음성인식을 지원하지 않는다(데스크톱 Chrome)");
        return;
      }
      listening = true;
      say("listening", true, "듣는 중…(" + (opts.lang || "ko-KR") + ")");
      prepareTranslator();
      var session = new SR();
      var resultCues = new Map();
      recognition = session;
      recognition.lang = opts.lang || "ko-KR";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = function (e) {
        if (!listening || recognition !== session) return;
        var interim = "";
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i];
          if (followClicks) {
            if (!resultCues.has(i)) resultCues.set(i, cue);
            if (resultCues.get(i) !== cue) continue;
          }
          if (r.isFinal) feed(r[0].transcript, true);
          else interim += r[0].transcript;
        }
        if (interim) feed(interim, false);
      };
      recognition.onerror = function (e) {
        if (e.error === "no-speech" || e.error === "aborted") return;
        if (recognition !== session) return;
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          if (cue) {
            listening = false;
            say("listening", true, "클릭 자막 켜짐 · 마이크 권한이 막혔다");
          } else stop("마이크 권한이 막혔다: " + e.error);
        }
        else say("listening", true, "음성인식 오류: " + e.error);
      };
      // Chrome 은 침묵이나 일정 시간 뒤 세션을 끝낸다. 듣는 중이면 다시 연다.
      recognition.onend = function () {
        resultCues.clear();
        if (listening && recognition === session) setTimeout(function () {
          if (listening && recognition === session) { try { session.start(); } catch (err) {} }
        }, 250);
      };
      recognition.start();
    }

    function stop(msg) {
      listening = false;
      cue = null;
      if (recognition) { try { recognition.stop(); } catch (err) {} }
      say("listening", false, msg || "멈춤");
    }

    function linesOf(i) {
      return (aligned.slides[i] || { lines: [] }).lines;
    }

    function sendLine(slideIndex, lineIndex) {
      var l = linesOf(slideIndex)[lineIndex];
      if (!l) return;
      if (cue && slideIndex === cue.index && l.step === cue.step) lineFloor = lineIndex;
      var m = { slide: slideIndex, line: lineIndex, score: 1, ko: l.ko, en: l.en };
      if (l.said !== undefined) m.said = l.said;
      matcher.accept(m);
      sendMatch(m, true);
    }

    return {
      feed: feed,
      start: start,
      stop: stop,
      sendLine: sendLine,
      prepareTranslator: prepareTranslator,
      linesOf: linesOf,
      get active() { return listening || !!cue; },
      get listening() { return listening; },
      aligned: aligned
    };
  }

  // 무대 창 하나로 발표할 때: C 키로 자막을 켜고 끈다(대본은 STAGE_CONFIG.script, http 로 열었을 때만)
  function attachScreen(stage, config) {
    if (!config.script) return;
    var engine = null;
    stage.captionsToggle = function () {
      var go = engine ? Promise.resolve() : fetch(config.script, { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("대본을 못 읽었다: " + r.status);
        return r.text();
      }).then(function (md) {
        var lang = (config.captions && config.captions.lang) || "ko-KR";
        var aligned = window.StageScript.align(window.StageScript.parse(md, { spoken: spokenOf(lang) }), window.StageScript.slideList(stage));
        engine = create({
          stage: stage,
          aligned: aligned,
          lang: lang,
          fallback: (config.captions && config.captions.fallback) || "translator",
          match: config.captions && config.captions.match,
          followClicks: config.captions && config.captions.followClicks,
          send: function (c) {
            if (stage.live) stage.live.sendCaption(c);
            if (window.StageAudience && window.StageAudience.showCaption) window.StageAudience.showCaption(c);
          }
        });
        stage.captions = engine;
      });
      go.then(function () { if (engine.active) engine.stop(); else engine.start(); })
        .catch(function (err) { console.error("[captions]", err); });
    };
  }

  window.StageCaptions = { create: create, attachScreen: attachScreen, Matcher: Matcher, score: score, grams: grams, wordGrams: wordGrams, norm: norm, spokenOf: spokenOf, T: T };
})();
