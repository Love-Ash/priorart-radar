/*
  장면 층 소리 (classic script, 의존성 없음, 소리 파일 없음)

  WebAudio 로 그 자리에서 합성하는 작은 효과음이다. 강의실에서 거슬리지 않게 짧고 여리게 만들었고, 기본은 꺼짐이다.
  모든 음높이는 D1=36.708Hz 의 배음이거나 순정률 비(1, 9/8, 5/4, 11/8, 3/2, 27/16, 15/8 x 2^n)다. 여러 소리가 겹쳐도
  한 화음 안에 머물러서 탁하지 않다. 미끄러지는 소리(glide)는 양 끝만 이 음에 둔다.

  켜고 끄기
  - M 키(무대 창). 발표자 창에서 누른 M 은 같은 PC 의 무대 창에 건넨다(무대 창을 한 번이라도 눌렀어야 소리가 난다).
  - 덱 <main class="deck" data-sound="on"> 이면 첫 키·클릭에서 켠다. 사용자 몸짓 전에는 AudioContext 를 만들지 않는다.
  - <main data-sound-volume="0.8"> 전체 크기(0~1.5, 기본 1). <main data-sfx-auto="off"> 는 비트마다의 똑딱과 장 넘김 바람소리를 끈다.
  - 소리는 무대 창(mode=screen)에서만 난다. 발표자 창, 미리보기(embed, ?still=1), 청중 폰, 내보내기는 조용하다.

  듣는 것 (document 의 CustomEvent)
  - deck:transition {name, dur, dir}  전환이 시작될 때(engine/transitions.js). 이름마다 소리가 있다. 뒤로 가면 소리를 내지 않는다
                                       (되감기는 조용하다. 앞서 울리던 전환 소리만 접는다).
  - deck:transition-end {cut}         전환이 끊기거나 3.5배로 당겨져 일찍 끝나면 그 소리도 0.18초에 접는다.
  - deck:beat {slide, beat, dir}       비트가 시작될 때(engine/scene.js). 앞으로 갈 때 비트 1 부터 아주 작은 똑딱.
                                       슬라이드 data-beat-sfx="-, select, pop .6" 은 비트마다 소리를 고른다("-" 는 없음, "none" 은 모두 없음).
  - deck:cue {name, el}                요소 효과가 시작될 때(요소의 data-sfx). 앞으로 갈 때만 울린다.
  - slidechange                        전환 없이 앞으로 넘어가면 여린 바람소리(줄인 움직임 설정이면 움직임이 없으니 소리도 없다),
                                       슬라이드 data-bed 로 바탕음을 바꾼다.
  탭이 숨었거나 장치가 멈춰 있으면(깨우는 중이 아니면) 효과음을 만들지 않는다. 멈춘 시계에 쌓였다가 돌아올 때 한꺼번에 터지지 않게 한다.

  소리 지정 문법(data-sfx, data-beat-sfx): "이름 [크기] [^단계]" 를 + 로 잇는다. 예 "select+pop .6", "drip ^2".
  크기는 곱(기본 1), ^단계는 오음 사다리(1, 9/8, 5/4, 3/2, 27/16)로 올리는 칸 수다. 같은 음색이 0.7초 안에 이어지면
  저절로 한 칸씩 올라간다(목록이 차례로 지워지며 음이 오르는 식).

  효과음: tick, type, select, delete, whoosh, thud, pop, paper, bell, riser, slam, rip, flap, drip
  바탕음(data-bed): room(방 공기), drone(낮은 배음 지속음), tick(시계), pulse(맥박). 바뀔 때 0.8초 넘게 걸쳐 갈아탄다.

  같은 이름은 18ms 안에 두 번 울리지 않고, 120ms 안에 26개를 넘지 않는다(레퍼런스 실측 값).
  마스터: 합 -> 압축기(-15dB, knee 10, 비 5, 공격 4ms, 해제 220ms) -> 이득 .557 -> 부드러운 클립 -> 끄기 문(60ms).

  공개: window.DeckSfx = { on, off, toggle, isOn, play, cue, transition, bed, bedGoal, names, beds, stats, renderOffline }
  bedGoal({ratio, cutoff, tc}) 은 engine/spine.js 의 시대 색이 drone 바탕음의 목표를 옮기는 고리 하나다(2026-11-29 r3).
*/
(function () {
  "use strict";

  if (window.DeckSfx) return; // 두 번 불러도 한 벌만 붙는다

  var params = new URLSearchParams(location.search);
  var MODE = (params.get("mode") || "screen").toLowerCase();
  var STILL = params.get("still") === "1";
  var CAN_SOUND = MODE === "screen" && !STILL; // 소리를 내는 창은 무대 창 하나다
  var REMOTE = MODE === "presenter";           // 발표자 창은 M 을 무대 창에 건네기만 한다

  var D1 = 36.708;
  function H(n) { return D1 * n; }
  var LADDER = [1, 9 / 8, 5 / 4, 3 / 2, 27 / 16]; // 이어지는 소리가 오르는 오음 사다리(순정률)
  var TONAL = { tick: 1, type: 1, select: 1, "delete": 1, pop: 1, drip: 1, flap: 1, bell: 1 };

  var GAP_MS = 18;
  var WIN_MS = 120;
  var WIN_MAX = 26;
  var MAX_VOICES = 64;

  // ── 작은 도구 ──────────────────────────────────────────────────────

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  // 이름표에서 찾을 때 Object.prototype 의 이름(constructor, toString 등)이 걸리지 않게 한다
  var hasOwn = Object.prototype.hasOwnProperty;
  function own(table, key) { return typeof key === "string" && hasOwn.call(table, key); }

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // 씨앗이 같으면 같은 소리가 난다(시험이 같은 파형을 다시 잰다)
  function prng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function ladder(step) {
    step = step | 0;
    var n = LADDER.length;
    var oct = Math.floor(step / n);
    var i = step - oct * n;
    return LADDER[i] * Math.pow(2, oct);
  }

  // 0 에서 오르고 0 으로 내리는 언덕(정점 위치 pk, 모양 pw). 시작과 끝이 0 이라 딸깍 소리가 안 난다
  function hump(pk, pw, n) {
    n = n || 96;
    var a = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      var y = x < pk ? Math.sin(Math.PI / 2 * x / pk) : Math.cos(Math.PI / 2 * (x - pk) / (1 - pk));
      a[i] = Math.pow(Math.max(0, y), pw);
    }
    a[0] = 0;
    a[n - 1] = 0;
    return a;
  }

  // 차오르다 끝에서 짧게 빠지는 곡선(라이저, 다가오는 소리)
  function swell(pk, pw, n) {
    n = n || 96;
    var a = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      a[i] = x < pk ? Math.pow(x / pk, pw) : Math.pow(Math.cos(Math.PI / 2 * (x - pk) / (1 - pk)), 1.5);
    }
    a[0] = 0;
    a[n - 1] = 0;
    return a;
  }

  // 종이처럼 거친 결: 둥근 몸통에 무작위 알갱이를 곱하고 이웃끼리 살짝 고른다
  function grainy(rnd, n, floor, pk) {
    var a = new Float32Array(n);
    var g = 0;
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      var body = x < pk ? Math.sin(Math.PI / 2 * x / pk) : Math.cos(Math.PI / 2 * (x - pk) / (1 - pk));
      var r = rnd();
      g = g * 0.35 + (floor + (1 - floor) * r * r) * 0.65;
      a[i] = Math.max(0, body) * g;
    }
    a[0] = 0;
    a[n - 1] = 0;
    return a;
  }

  // 찢어지는 소리: 뒤로 갈수록 알갱이가 촘촘하고 세진다
  function crackle(rnd, n) {
    var a = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      var body = x < 0.72 ? Math.pow(x / 0.72, 0.6) : Math.cos(Math.PI / 2 * (x - 0.72) / 0.28);
      var dens = 0.35 + 0.5 * x;
      var r = rnd();
      a[i] = Math.max(0, body) * (r < dens ? 0.45 + 0.55 * rnd() : 0.12 * rnd());
    }
    a[0] = 0;
    a[n - 1] = 0;
    return a;
  }

  function scaled(curve, k) {
    var a = new Float32Array(curve.length);
    for (var i = 0; i < curve.length; i++) a[i] = curve[i] * k;
    return a;
  }

  function softClip() {
    var n = 2048;
    var a = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1) * 2 - 1;
      a[i] = Math.tanh(x * 1.1) / Math.tanh(1.1) * 0.86;
    }
    return a;
  }

  // ── 소리 그래프 (실시간 창과 시험용 오프라인 렌더가 같은 길을 쓴다) ────────

  function noiseBuffers(c) {
    var len = Math.floor(c.sampleRate * 2.5);
    var rnd = prng(0x5eed);
    var white = c.createBuffer(1, len, c.sampleRate);
    var pink = c.createBuffer(1, len, c.sampleRate);
    var brown = c.createBuffer(1, len, c.sampleRate);
    var w = white.getChannelData(0), p = pink.getChannelData(0), b = brown.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (var i = 0; i < len; i++) {
      var x = rnd() * 2 - 1;
      w[i] = x * 0.5;
      // 분홍 잡음(Paul Kellet 근사)
      b0 = 0.99886 * b0 + x * 0.0555179;
      b1 = 0.99332 * b1 + x * 0.0750759;
      b2 = 0.969 * b2 + x * 0.153852;
      b3 = 0.8665 * b3 + x * 0.3104856;
      b4 = 0.55 * b4 + x * 0.5329522;
      b5 = -0.7616 * b5 - x * 0.016898;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
      b6 = x * 0.115926;
      last = (last + 0.02 * x) / 1.02;
      b[i] = last * 3.2;
    }
    // 고리처럼 이어 돌려도 이음매에서 딸깍하지 않게 끝을 앞과 섞는다
    var fade = Math.floor(c.sampleRate * 0.05);
    [w, p, b].forEach(function (d) {
      for (var j = 0; j < fade; j++) {
        var k = j / fade;
        d[len - fade + j] = d[len - fade + j] * (1 - k) + d[j] * k;
      }
    });
    return { white: white, pink: pink, brown: brown };
  }

  // 작은 방 울림(1.3초). 소리가 맨살로 튀지 않고 같은 방 안에 있게 한다
  function roomIR(c) {
    var sec = 1.3;
    var len = Math.floor(c.sampleRate * sec);
    var ir = c.createBuffer(2, len, c.sampleRate);
    var pre = Math.floor(c.sampleRate * 0.012);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch);
      var rnd = prng(0xa11 + ch * 7919);
      var lp = 0;
      for (var i = pre; i < len; i++) {
        var t = (i - pre) / c.sampleRate;
        var x = rnd() * 2 - 1;
        lp = lp + (x - lp) * (0.55 - 0.4 * t / sec); // 뒤로 갈수록 어두워진다
        // 끝 0.25초는 0 으로 접는다. 잘린 꼬리는 -55dB 라도 조용한 방에서는 뚝 끊겨 들린다
        var end = Math.min(1, (sec - t) / 0.25);
        d[i] = lp * Math.exp(-t * 4.6) * 0.42 * Math.sin(Math.PI / 2 * Math.max(0, end));
      }
    }
    return ir;
  }

  function buildGraph(c, volume) {
    var mute = c.createGain();
    mute.gain.value = 1;
    mute.connect(c.destination);
    var clip = c.createWaveShaper();
    clip.curve = softClip();
    clip.oversample = "2x";
    clip.connect(mute);
    var post = c.createGain();
    post.gain.value = 0.557 * (volume == null ? 1 : volume);
    post.connect(clip);
    var comp = c.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 10;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    comp.connect(post);
    var sum = c.createGain();
    sum.connect(comp);
    var hit = c.createGain();
    var tr = c.createGain();
    var bed = c.createGain();
    hit.connect(sum);
    tr.connect(sum);
    bed.connect(sum);
    var rev = c.createConvolver();
    rev.normalize = false;
    rev.buffer = roomIR(c);
    rev.connect(sum);
    return { c: c, hit: hit, tr: tr, bed: bed, rev: rev, post: post, mute: mute, noise: noiseBuffers(c), seed: 1 };
  }

  // ── 목소리 하나(효과음 한 번). 원천이 다 끝나면 스스로 연결을 끊는다 ────────

  var voices = [];

  function Voice(g, bus, o) {
    var c = g.c;
    this.g = g;
    this.c = c;
    this.out = c.createGain();
    this.out.gain.value = o.gain == null ? 1 : o.gain;
    this.nodes = [this.out];
    var last = this.out;
    if (o.pan && c.createStereoPanner) {
      var p = c.createStereoPanner();
      p.pan.value = clamp(o.pan, -1, 1);
      this.out.connect(p);
      this.nodes.push(p);
      last = p;
    }
    last.connect(bus);
    this.sendNode = c.createGain();
    this.sendNode.gain.value = 0;
    last.connect(this.sendNode);
    this.sendNode.connect(g.rev);
    this.nodes.push(this.sendNode);
    this.live = 0;
    this.srcs = [];
    this.end = 0;
    this.started = c.currentTime;
    this.kind = o.kind || "hit";
    this.name = o.name || "";
    this.rnd = prng(o.seed || (g.seed = (g.seed * 1103515245 + 12345) >>> 0));
    this.done = false;
    voices.push(this);
  }

  Voice.prototype.send = function (x) {
    this.sendNode.gain.value = Math.max(this.sendNode.gain.value, x);
  };

  Voice.prototype.pick = function (arr) {
    return arr[Math.floor(this.rnd() * arr.length) % arr.length];
  };

  // 원천 -> 거르개들 -> 봉투 -> (원천별 위치) -> 목소리 출구
  Voice.prototype._chain = function (src, o) {
    var c = this.c;
    var node = src;
    var self = this;
    var dur = o.curve ? o.d : (o.a || 0.002) + o.d;
    (o.filters || []).forEach(function (f) {
      var bq = c.createBiquadFilter();
      bq.type = f.type;
      bq.Q.value = f.q == null ? 0.707 : f.q;
      bq.frequency.setValueAtTime(f.f, o.t);
      if (f.f2 && f.f3) {
        bq.frequency.exponentialRampToValueAtTime(f.f2, o.t + dur * (f.at || 0.5));
        bq.frequency.exponentialRampToValueAtTime(f.f3, o.t + dur);
      } else if (f.f2) {
        bq.frequency.exponentialRampToValueAtTime(f.f2, o.t + (f.glide || dur));
      }
      node.connect(bq);
      self.nodes.push(bq);
      node = bq;
    });
    var e = c.createGain();
    if (o.curve) {
      e.gain.value = 0;
      e.gain.setValueCurveAtTime(scaled(o.curve, o.g), o.t, o.d);
    } else {
      var a = o.a || 0.002;
      e.gain.value = 0;
      e.gain.setValueAtTime(0, o.t);
      e.gain.linearRampToValueAtTime(o.g, o.t + a);
      e.gain.exponentialRampToValueAtTime(Math.max(1e-5, o.g * 1e-4), o.t + a + o.d);
      e.gain.linearRampToValueAtTime(0, o.t + a + o.d + 0.008);
    }
    node.connect(e);
    this.nodes.push(e);
    node = e;
    if (o.pan && c.createStereoPanner) {
      var p = c.createStereoPanner();
      p.pan.value = clamp(o.pan, -1, 1);
      if (o.pan2 != null) {
        p.pan.setValueAtTime(clamp(o.pan, -1, 1), o.t);
        p.pan.linearRampToValueAtTime(clamp(o.pan2, -1, 1), o.t + dur);
      }
      node.connect(p);
      this.nodes.push(p);
      node = p;
    }
    node.connect(this.out);
    return o.t + dur + 0.03;
  };

  Voice.prototype._src = function (s, t, stopAt) {
    var self = this;
    this.nodes.push(s);
    s.start(t);
    s.stop(stopAt);
    this.live++;
    this.srcs.push(s);
    this.end = Math.max(this.end, stopAt);
    s.onended = function () {
      self.live--;
      if (self.live <= 0) self._finish();
    };
  };

  Voice.prototype.tone = function (o) {
    var c = this.c;
    var s = c.createOscillator();
    s.type = o.type || "sine";
    s.frequency.setValueAtTime(o.f, o.t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, o.t + (o.glide || o.d));
    this._src(s, o.t, this._chain(s, o));
  };

  Voice.prototype.noise = function (o) {
    var c = this.c;
    var s = c.createBufferSource();
    var buf = this.g.noise[o.kind || "white"];
    s.buffer = buf;
    s.loop = true;
    if (o.rate) s.playbackRate.value = o.rate;
    var stopAt = this._chain(s, o);
    this.nodes.push(s);
    s.start(o.t, this.rnd() * (buf.duration - 0.1));
    s.stop(stopAt);
    this.live++;
    this.srcs.push(s);
    this.end = Math.max(this.end, stopAt);
    var self = this;
    s.onended = function () {
      self.live--;
      if (self.live <= 0) self._finish();
    };
  };

  // 끊을 때도 딸깍 없이 짧게 줄인다
  Voice.prototype.cut = function (fade) {
    if (this.done) return;
    var now = this.c.currentTime;
    var g = this.out.gain;
    var v = g.value;
    g.cancelScheduledValues(now);
    g.setValueAtTime(v, now);
    g.linearRampToValueAtTime(0, now + fade);
    var at = now + fade + 0.02;
    this.end = Math.min(this.end, at);
    this.srcs.forEach(function (s) {
      try { s.stop(at); } catch (err) {}
    });
  };

  Voice.prototype._finish = function () {
    if (this.done) return;
    this.done = true;
    this.nodes.forEach(function (n) {
      try { n.disconnect(); } catch (err) {}
    });
    this.nodes = [];
    this.srcs = [];
    var i = voices.indexOf(this);
    if (i >= 0) voices.splice(i, 1);
  };

  // ── 효과음 만드는 법. k = { g: 크기 곱, p: 음높이 곱(순정률), dur, pan } ───────

  function bellNote(v, f, t, g, len) {
    v.tone({ f: f, t: t, a: 0.003, d: len, g: g });
    v.tone({ f: f * 2, t: t, a: 0.002, d: len * 0.55, g: g * 0.22 });
    v.tone({ f: f * 3, t: t, a: 0.002, d: len * 0.3, g: g * 0.06 });
  }

  var HIT = {};

  HIT.tick = function (v, t, k) {
    var r = v.pick([1, 9 / 8, 5 / 4, 15 / 16]);
    v.noise({ kind: "white", t: t, a: 0.0008, d: 0.026, g: 0.62 * k.g, filters: [{ type: "bandpass", f: H(64) * r * k.p, q: 3.5 }] });
    v.tone({ f: H(96) * r * k.p, t: t, a: 0.0012, d: 0.02, g: 0.07 * k.g });
    v.send(0.05);
  };

  HIT.type = function (v, t, k) {
    var r = v.pick([1, 9 / 8, 5 / 4, 15 / 16, 3 / 4, 27 / 32]);
    v.noise({ kind: "white", t: t, a: 0.0008, d: 0.02, g: 0.26 * k.g, filters: [{ type: "highpass", f: 1500 }, { type: "bandpass", f: H(80) * r * k.p, q: 1.4 }] });
    v.tone({ f: H(32) * r * k.p, t: t, a: 0.0015, d: 0.05, g: 0.09 * k.g, type: "triangle" });
    v.send(0.06);
  };

  // 두 음 종(배음 24 와 33, 11/8 간격). 레퍼런스의 선택 소리와 같은 음정이다
  HIT.select = function (v, t, k) {
    bellNote(v, H(24) * k.p, t, 0.12 * k.g, 0.5);
    bellNote(v, H(33) * k.p, t + 0.065, 0.09 * k.g, 0.62);
    v.send(0.22);
  };

  HIT["delete"] = function (v, t, k) {
    v.tone({ f: H(4.5) * k.p, f2: H(27 / 16) * k.p, glide: 0.085, t: t, a: 0.002, d: 0.13, g: 0.5 * k.g });
    v.noise({ kind: "white", t: t, a: 0.001, d: 0.035, g: 0.1 * k.g, filters: [{ type: "lowpass", f: 1100 }] });
    v.send(0.05);
  };

  HIT.whoosh = function (v, t, k) {
    var d = k.dur || 0.9;
    var f = k.f || [H(8), H(64), H(16)];
    v.noise({
      kind: "pink", t: t, d: d, curve: hump(k.pk || 0.45, 1.6), g: 0.42 * k.g,
      // 위쪽 쉿 소리는 강의실에서 거슬린다. 대역을 지난 뒤 4.5kHz 위를 깎는다
      filters: [{ type: "bandpass", f: f[0] * k.p, f2: f[1] * k.p, f3: f[2] * k.p, at: k.pk || 0.45, q: 1.0 }, { type: "lowpass", f: 4500, q: 0.5 }],
      pan: -0.35, pan2: 0.35
    });
    v.send(0.14);
  };

  HIT.thud = function (v, t, k) {
    v.tone({ f: H(3) * k.p, f2: H(1.5) * k.p, glide: 0.14, t: t, a: 0.004, d: 0.4, g: 0.46 * k.g });
    v.tone({ f: H(2) * k.p, t: t, a: 0.006, d: 0.26, g: 0.16 * k.g });
    v.noise({ kind: "brown", t: t, a: 0.002, d: 0.09, g: 0.28 * k.g, filters: [{ type: "lowpass", f: 320 }] });
    v.send(0.12);
  };

  HIT.pop = function (v, t, k) {
    v.tone({ f: H(6) * k.p, f2: H(20) * k.p, glide: 0.07, t: t, a: 0.002, d: 0.09, g: 0.3 * k.g });
    v.tone({ f: H(12) * k.p, f2: H(40) * k.p, glide: 0.07, t: t, a: 0.002, d: 0.05, g: 0.05 * k.g });
    v.send(0.12);
  };

  HIT.paper = function (v, t, k) {
    var d = k.dur || 0.38;
    v.noise({
      kind: "white", t: t, d: d, curve: grainy(v.rnd, 48, 0.3, 0.35), g: 0.22 * k.g,
      filters: [{ type: "highpass", f: 700 }, { type: "bandpass", f: H(64) * k.p, q: 0.8 }]
    });
    v.send(0.1);
  };

  // 종: 부분음 비를 순정률로 맞춘 레퍼런스 종(0.5, 1, 1.5, 2, 2.75, 4, 5.5), 꼬리는 강의실용으로 줄였다
  HIT.bell = function (v, t, k) {
    var f = H(16) * k.p;
    var ratios = [0.5, 1, 1.5, 2, 2.75, 4, 5.5];
    var gains = [0.3, 0.9, 0.22, 0.4, 0.18, 0.1, 0.05];
    var decays = [2.4, 2.2, 1.4, 1.5, 0.8, 0.5, 0.28];
    var len = k.len || 1;
    for (var i = 0; i < ratios.length; i++) {
      v.tone({ f: f * ratios[i], t: t, a: 0.003, d: decays[i] * len, g: gains[i] * 0.1 * k.g, pan: i % 2 ? 0.22 : -0.22 });
    }
    v.send(0.32);
  };

  HIT.riser = function (v, t, k) {
    var d = k.dur || 2.3;
    var parts = [8, 12, 16, 24, 32];
    var gains = [0.035, 0.025, 0.021, 0.014, 0.008];
    var c = swell(0.9, 2.2);
    for (var i = 0; i < parts.length; i++) {
      v.tone({ f: H(parts[i]) * k.p, f2: H(parts[i] * 2) * k.p, glide: d, t: t, d: d, curve: c, g: gains[i] * k.g, filters: [{ type: "lowpass", f: 500, f2: 6000, glide: d }] });
    }
    v.noise({ kind: "pink", t: t, d: d, curve: c, g: 0.085 * k.g, filters: [{ type: "bandpass", f: H(16) * k.p, f2: H(128) * k.p, glide: d, q: 1.2 }] });
    v.send(0.22);
  };

  HIT.slam = function (v, t, k) {
    v.noise({ kind: "white", t: t, a: 0.002, d: 0.28, g: 0.5 * k.g, filters: [{ type: "lowpass", f: 2400, f2: 220, glide: 0.25 }] });
    v.noise({ kind: "brown", t: t, a: 0.003, d: 0.5, g: 0.5 * k.g, filters: [{ type: "lowpass", f: 400 }] });
    v.tone({ f: H(3) * k.p, f2: H(1) * k.p, glide: 0.35, t: t, a: 0.003, d: 0.95, g: 0.55 * k.g });
    [2.75, 4.5, 6.75, 11].forEach(function (n, i) {
      v.tone({ f: H(n) * k.p, t: t + 0.005, a: 0.004, d: 0.75 - 0.1 * i, g: 0.07 * k.g, type: "triangle" });
    });
    HIT.paper(v, t + 0.01, { g: 0.5 * k.g, p: 1, dur: 0.5 });
    v.send(0.28);
  };

  HIT.rip = function (v, t, k) {
    var d = k.dur || 0.75;
    v.noise({
      kind: "white", t: t, d: d, curve: crackle(v.rnd, 256), g: 0.34 * k.g,
      filters: [{ type: "highpass", f: 600 }, { type: "bandpass", f: H(40) * k.p, f2: H(96) * k.p, glide: d, q: 1.1 }]
    });
    v.noise({ kind: "brown", t: t, d: d, curve: hump(0.6, 1), g: 0.12 * k.g, filters: [{ type: "lowpass", f: 520 }] });
    v.send(0.08);
  };

  HIT.flap = function (v, t, k) {
    var r = v.pick([1, 9 / 8, 5 / 4, 15 / 16]);
    v.noise({ kind: "white", t: t, a: 0.0006, d: 0.016, g: 0.3 * k.g, filters: [{ type: "bandpass", f: H(90) * r * k.p, q: 2.2 }], pan: k.pan });
    v.tone({ f: H(20) * r * k.p, t: t, a: 0.001, d: 0.022, g: 0.07 * k.g, pan: k.pan });
    v.send(0.04);
  };

  HIT.drip = function (v, t, k) {
    v.tone({ f: H(16) * k.p, f2: H(40) * k.p, glide: 0.035, t: t, a: 0.001, d: 0.12, g: 0.14 * k.g });
    v.tone({ f: H(32) * k.p, f2: H(64) * k.p, glide: 0.02, t: t + 0.004, a: 0.001, d: 0.04, g: 0.025 * k.g });
    v.send(0.4);
  };

  var NAMES = Object.keys(HIT);

  function kk(o) {
    o = o || {};
    return { g: o.g == null ? 1 : o.g, p: o.p || 1, dur: o.dur, pan: o.pan, f: o.f, pk: o.pk, len: o.len };
  }

  // ── 전환 소리. 전환 길이 D 에 맞춰 늘고 준다 ───────────────────────────

  var TR = {};

  // 엔진 기본 전환(옅어지며 오르기)일 때의 여린 바람
  TR.fade = function (v, t, D) {
    v.noise({ kind: "pink", t: t, d: 0.5, curve: hump(0.5, 1.4), g: 0.16, filters: [{ type: "bandpass", f: H(10), f2: H(24), f3: H(11), at: 0.5, q: 1.1 }] });
    v.send(0.1);
  };

  // 뒤로 가는 전환은 소리가 없다(되감기는 조용하다). data-enter 가 있든 없든 같다. transition() 이 dir<0 을 먼저 거른다

  TR["portal-in"] = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.5, dur: D * 0.95, f: [H(5), H(40), H(12)], pk: 0.5 }));
    var c = hump(0.55, 1.2);
    [[4, 0.05], [6, 0.035], [8, 0.03], [12, 0.012]].forEach(function (p) {
      v.tone({ f: H(p[0]), t: t, d: D * 1.05, curve: c, g: p[1], filters: [{ type: "lowpass", f: 300, f2: 1800, glide: D }] });
    });
    HIT.thud(v, t + 0.12 * D, kk({ g: 0.4 }));
    HIT.bell(v, t + 0.7 * D, kk({ g: 0.45, len: 0.7 }));
  };

  TR["portal-out"] = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.45, dur: D, f: [H(8), H(32), H(80)], pk: 0.6 }));
    var c = hump(0.6, 1.2);
    [6, 9, 12].forEach(function (n) {
      v.tone({ f: H(n), f2: H(n * 2), glide: D * 0.9, t: t, d: D, curve: c, g: 0.03, filters: [{ type: "lowpass", f: 600, f2: 2400, glide: D }] });
    });
    HIT.pop(v, t + 0.955 * D, kk({ g: 0.8 }));
    HIT.bell(v, t + 0.96 * D, kk({ g: 0.3, p: 2, len: 0.6 }));
  };

  // 접혀 선이 되는 동안 내려가고, 선은 배음 32 와 33 이 D1 빠르기로 맥놀이하며 떨리고, 펼쳐지며 다시 오른다
  TR.line = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.4, dur: D * 0.45, f: [H(64), H(24), H(8)], pk: 0.4 }));
    HIT.tick(v, t + 0.44 * D, kk({ g: 0.7 }));
    var c = hump(0.3, 1);
    v.tone({ f: H(32), t: t + 0.42 * D, d: 0.24 * D, curve: c, g: 0.03 });
    v.tone({ f: H(33), t: t + 0.42 * D, d: 0.24 * D, curve: c, g: 0.03 });
    HIT.whoosh(v, t + 0.58 * D, kk({ g: 0.35, dur: D * 0.42, f: [H(8), H(48), H(24)], pk: 0.55 }));
  };

  TR.slam = function (v, t, D) {
    var a = 0.285 * D;
    v.noise({ kind: "pink", t: t, d: a, curve: swell(0.92, 2), g: 0.35, filters: [{ type: "lowpass", f: 300, f2: 3200, glide: a }] });
    HIT.riser(v, t, kk({ g: 0.5, dur: a }));
    HIT.slam(v, t + a, kk({ g: 1 }));
  };

  TR.tear = function (v, t, D) {
    HIT.rip(v, t, kk({ g: 1, dur: 0.56 * D }));
    HIT.paper(v, t + 0.5 * D, kk({ g: 0.6, dur: 0.4 }));
    HIT.thud(v, t + 0.6 * D, kk({ g: 0.35 }));
  };

  // 판이 왼쪽 위에서 오른쪽 아래로 뒤집힌다: 딸깍이 왼쪽에서 오른쪽으로 쓸고, 마지막 큰 판과 둔한 소리로 닫는다
  TR.flaps = function (v, t, D) {
    var n = Math.min(60, Math.round(24 * D + 12));
    for (var i = 0; i < n; i++) {
      var x = n > 1 ? i / (n - 1) : 0;
      var tt = t + D * (0.08 + 0.82 * x) + (v.rnd() - 0.5) * 0.016;
      HIT.flap(v, tt, kk({ g: 0.35 + 0.65 * Math.sin(Math.PI * x), pan: -0.8 + 1.6 * x }));
    }
    HIT.flap(v, t + 0.95 * D, kk({ g: 1.5, p: 3 / 4 }));
    HIT.thud(v, t + 0.955 * D, kk({ g: 0.35 }));
  };

  TR["wipe-diag"] = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.32, dur: D, f: [H(12), H(64), H(20)] }));
  };

  TR["wipe-circle"] = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.28, dur: D, f: [H(8), H(48), H(32)], pk: 0.6 }));
    HIT.pop(v, t + 0.08 * D, kk({ g: 0.35 }));
  };

  TR["wipe-check"] = function (v, t, D) {
    for (var i = 0; i < 6; i++) HIT.tick(v, t + D * (i + 0.5) / 6, kk({ g: 0.5, p: ladder(i) }));
    HIT.whoosh(v, t, kk({ g: 0.16, dur: D }));
  };

  // 빛이 부풀었다 가라앉는다: 얕은 whoosh 한 겹(정점이 가운데)과 가벼운 shimmer(배음 40 과 60, 3/2 간격). 펀치(thud, pop)는 없다
  TR["light-match"] = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.22, dur: D, f: [H(10), H(36), H(14)], pk: 0.5 }));
    var c = hump(0.5, 1.3);
    [[40, 0.014], [60, 0.008]].forEach(function (p) {
      v.tone({ f: H(p[0]), t: t + 0.05 * D, d: 0.9 * D, curve: c, g: p[1], filters: [{ type: "lowpass", f: 1500, f2: 3600, glide: 0.5 * D }] });
    });
    v.send(0.2);
  };

  // 바람이 길게 스친다: 긴 whoosh 위에 분홍 소음을 한 겹 더 깔고, 그 겹의 저역 필터가 D 의 팔 할 동안 서서히 열린다
  TR.flyover = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.3, dur: D, f: [H(6), H(28), H(10)], pk: 0.4 }));
    v.noise({ kind: "pink", t: t, d: D, curve: swell(0.7, 1.6), g: 0.15, filters: [{ type: "lowpass", f: 180, f2: 3000, glide: 0.8 * D }], pan: -0.2, pan2: 0.2 });
    v.send(0.12);
  };

  // 낮고 긴 공기 흐름: 낮은 대역의 whoosh 한 겹과, 저역만 지나는 분홍 소음 한 겹이 가운데에서 가장 크게 지나간다. 펀치 없음
  TR.pan = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.26, dur: D, f: [H(3), H(12), H(5)], pk: 0.5 }));
    v.noise({ kind: "pink", t: t, d: D, curve: hump(0.5, 1.4), g: 0.12, filters: [{ type: "lowpass", f: 260, f2: 700, glide: 0.5 * D }], pan: -0.3, pan2: 0.3 });
    v.send(0.1);
  };

  // 부드러운 숨: 흐려지는 동안 숨을 들이쉬고(앞쪽), 선명해지며 천천히 내쉰다(뒤쪽). 두 겹 다 여린 대역 소음이라 펀치가 없다
  TR.focus = function (v, t, D) {
    v.noise({ kind: "pink", t: t, d: 0.5 * D, curve: hump(0.6, 1.5), g: 0.12, filters: [{ type: "bandpass", f: H(8), f2: H(18), f3: H(12), at: 0.6, q: 0.9 }, { type: "lowpass", f: 3000, q: 0.5 }] });
    v.noise({ kind: "pink", t: t + 0.4 * D, d: 0.6 * D, curve: hump(0.35, 1.5), g: 0.1, filters: [{ type: "bandpass", f: H(14), f2: H(8), f3: H(6), at: 0.4, q: 0.9 }, { type: "lowpass", f: 2600, q: 0.5 }] });
    v.send(0.14);
  };

  TR["default"] = function (v, t, D) {
    HIT.whoosh(v, t, kk({ g: 0.3, dur: Math.min(D, 1.2) }));
  };

  // ── 바탕음. 장 하나 동안 낮게 깔린다 ──────────────────────────────────

  var BEDS = {};

  function loopNoise(b, kind, filters, g) {
    var c = b.c;
    var s = c.createBufferSource();
    s.buffer = b.g.noise[kind];
    s.loop = true;
    var node = s;
    filters.forEach(function (f) {
      var bq = c.createBiquadFilter();
      bq.type = f.type;
      bq.frequency.value = f.f;
      bq.Q.value = f.q == null ? 0.707 : f.q;
      node.connect(bq);
      b.nodes.push(bq);
      node = bq;
    });
    var e = c.createGain();
    e.gain.value = g;
    node.connect(e);
    e.connect(b.mix);
    b.nodes.push(s, e);
    b.srcs.push(s);
    s.start(b.t0, b.rnd() * 2);
    return e;
  }

  function loopTone(b, f, g, type, dest) {
    var c = b.c;
    var s = c.createOscillator();
    s.type = type || "sine";
    s.frequency.value = f;
    var e = c.createGain();
    e.gain.value = g;
    s.connect(e);
    e.connect(dest || b.mix);
    b.nodes.push(s, e);
    b.srcs.push(s);
    s.start(b.t0);
    return { osc: s, gain: e };
  }

  function lfo(b, rate, depth, param) {
    var c = b.c;
    var s = c.createOscillator();
    s.frequency.value = rate;
    var e = c.createGain();
    e.gain.value = depth;
    s.connect(e);
    e.connect(param);
    b.nodes.push(s, e);
    b.srcs.push(s);
    s.start(b.t0);
    return { osc: s, gain: e };
  }

  BEDS.room = function (b) {
    loopNoise(b, "brown", [{ type: "lowpass", f: 380 }], 0.05);
    loopNoise(b, "pink", [{ type: "highpass", f: 2000 }, { type: "lowpass", f: 6000 }], 0.004);
    var lo = b.c.createGain();
    lo.gain.value = 1;
    lo.connect(b.mix);
    b.nodes.push(lo);
    loopTone(b, H(2), 0.006, "sine", lo);
    loopTone(b, H(4), 0.003, "sine", lo);
    lfo(b, 0.07, 0.35, lo.gain);
  };

  BEDS.drone = function (b) {
    var c = b.c;
    var lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 520;
    lp.Q.value = 0.9;
    // 시대 목표(bedGoal)의 밝기는 비트의 밝기(lp)와 따로 논다. 둘째 저역 필터를 뒤에 하나 더 둔다(기본은 열림)
    var eraLp = c.createBiquadFilter();
    eraLp.type = "lowpass";
    eraLp.frequency.value = 2400;
    eraLp.Q.value = 0.5;
    lp.connect(eraLp);
    eraLp.connect(b.mix);
    b.nodes.push(lp, eraLp);
    var tones = [];
    [[2, 0.05], [3, 0.035], [4, 0.03], [6, 0.018], [8, 0.01]].forEach(function (p) {
      tones.push([loopTone(b, H(p[0]), p[1], p[0] > 4 ? "triangle" : "sine", lp).osc, H(p[0])]);
    });
    lfo(b, 0.05, 160, lp.frequency);
    b.to = function (beat) {
      var now = c.currentTime;
      lp.frequency.cancelScheduledValues(now);
      lp.frequency.setTargetAtTime(Math.min(2400, 520 * Math.pow(1.35, beat)), now, 0.8);
    };
    // 음높이는 순정률 비만큼 통째로 옮기고(양 끝이 배음 x 순정률 비), 밝기는 eraLp 로. 지수 접근이라 천천히 미끄러진다
    b.goal = function (g, tc) {
      var now = c.currentTime;
      tones.forEach(function (t) { t[0].frequency.setTargetAtTime(t[1] * g.ratio, now, tc); });
      eraLp.frequency.setTargetAtTime(g.cutoff, now, tc);
    };
  };

  // 시계: 똑, 딱(배음 48 과 36, 4:3). 비트가 오를수록 조금씩 빨라진다
  BEDS.tick = function (b) {
    loopNoise(b, "brown", [{ type: "lowpass", f: 300 }], 0.025);
    var period = 1;
    var next = b.t0 + 0.4;
    var n = 0;
    b.to = function (beat) { period = Math.max(0.5, 1 / Math.pow(1.12, beat)); };
    b.schedule = function (until) {
      while (next < until) {
        var v = new Voice(b.g, b.mix, { kind: "bed", name: "tick" });
        var f = n % 2 ? H(36) : H(48);
        v.tone({ f: f, t: next, a: 0.001, d: 0.03, g: 0.05 });
        v.noise({ kind: "white", t: next, a: 0.0008, d: 0.012, g: 0.03, filters: [{ type: "bandpass", f: f * 2, q: 3 }] });
        v.send(0.1);
        b.ticks.push(v);
        next += period;
        n++;
      }
      b.ticks = b.ticks.filter(function (x) { return !x.done; });
    };
  };

  // 맥박: 배음 4, 6, 8, 10 화음을 느린 숨처럼 부풀린다. 비트마다 숨이 두 배로 빨라진다(4Hz 까지)
  BEDS.pulse = function (b) {
    var c = b.c;
    var lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    var amp = c.createGain();
    amp.gain.value = 0.5;
    amp.connect(lp);
    lp.connect(b.mix);
    b.nodes.push(lp, amp);
    [[4, 0.035], [6, 0.025], [8, 0.018], [10, 0.01]].forEach(function (p) { loopTone(b, H(p[0]), p[1], "sine", amp); });
    var l = lfo(b, 0.5, 0.42, amp.gain);
    b.to = function (beat) {
      var now = c.currentTime;
      l.osc.frequency.cancelScheduledValues(now);
      l.osc.frequency.setTargetAtTime(Math.min(4, 0.5 * Math.pow(2, beat)), now, 0.6);
    };
  };

  var BED_TRIM = { room: 0.9, drone: 0.8, tick: 0.8, pulse: 0.7 };
  var bedsAlive = [];

  function makeBed(g, name, fadeIn, when) {
    var c = g.c;
    var b = {
      name: name, g: g, c: c, t0: when == null ? c.currentTime + 0.02 : when, nodes: [], srcs: [], ticks: [],
      rnd: prng(0xbed + name.length), to: function () {}, schedule: null, timer: null, dead: false
    };
    b.out = c.createGain();
    b.out.gain.value = 0;
    b.out.connect(g.bed);
    b.mix = c.createGain();
    b.mix.gain.value = BED_TRIM[name] || 0.8;
    b.mix.connect(b.out);
    b.nodes.push(b.out, b.mix);
    BEDS[name](b);
    if (bedGoal && b.goal && g === graph) b.goal(bedGoal, 0.05); // 새로 깐 실시간 바탕음은 지금 목표에서 바로 시작한다(오프라인 렌더는 빼고)
    b.out.gain.setValueAtTime(0, b.t0);
    b.out.gain.setTargetAtTime(1, b.t0, Math.max(0.05, fadeIn / 3.5));
    if (b.schedule) {
      if (typeof OfflineAudioContext !== "undefined" && c instanceof OfflineAudioContext) {
        b.schedule(b.t0 + c.length / c.sampleRate);
      } else {
        b.schedule(c.currentTime + 0.28);
        b.timer = setInterval(function () { b.schedule(c.currentTime + 0.28); }, 90);
      }
    }
    bedsAlive.push(b);
    return b;
  }

  function stopBed(b, fade) {
    if (!b || b.dead) return;
    b.dead = true;
    if (b.timer) clearInterval(b.timer);
    var c = b.c;
    var now = c.currentTime;
    b.out.gain.cancelScheduledValues(now);
    b.out.gain.setValueAtTime(b.out.gain.value, now);
    b.out.gain.setTargetAtTime(0, now, Math.max(0.02, fade / 4));
    var at = now + fade * 1.3 + 0.05;
    b.ticks.forEach(function (v) { v.cut(Math.max(0.02, Math.min(fade, 0.2))); });
    var left = b.srcs.length;
    var finish = function () {
      b.nodes.forEach(function (n) { try { n.disconnect(); } catch (err) {} });
      b.nodes = [];
      var i = bedsAlive.indexOf(b);
      if (i >= 0) bedsAlive.splice(i, 1);
    };
    if (!left) return finish();
    b.srcs.forEach(function (s) {
      s.onended = function () { if (--left <= 0) finish(); };
      try { s.stop(at); } catch (err) {}
    });
  }

  // ── 상태 ───────────────────────────────────────────────────────────

  var ctx = null;
  var graph = null;
  var on = false;
  var autoTried = false;
  var curBed = null;
  var bedGoal = null; // 바깥 모듈(engine/spine.js 의 시대 색)이 민 바탕음 목표 {ratio, cutoff, tc}
  var lastTr = null;
  var lastIndex = null;
  var pendingTimer = 0;
  var trVoice = null;
  var lastByName = {};
  var recent = [];
  var seq = {};
  var waking = false; // resume() 를 불렀고 아직 끝나지 않았다
  var stats = { played: {}, tr: {}, beds: {}, dropped: 0, contexts: 0, quietBacks: 0, refused: 0 };

  function mainEl() { return document.querySelector("main.deck") || document.querySelector("main"); }
  function deckAttr(name) { var m = mainEl(); return m ? m.getAttribute(name) : null; }
  function autoOn() { return deckAttr("data-sfx-auto") !== "off"; }
  function slides() { return Array.prototype.slice.call(document.querySelectorAll("main.deck > .slide, main > section.slide")); }
  function inactive() { return !CAN_SOUND || document.documentElement.classList.contains("mode-export"); }

  function volume() {
    var v = parseFloat(deckAttr("data-sound-volume"));
    return isNaN(v) ? 1 : clamp(v, 0, 1.5);
  }

  // 몸짓 안에서만 부른다
  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC({ latencyHint: "interactive" });
    } catch (err) {
      return null;
    }
    stats.contexts++;
    graph = buildGraph(ctx, volume());
    return ctx;
  }

  function toast(msg) {
    var DS = window.DeckScene;
    if (DS && typeof DS.toast === "function") {
      try { DS.toast(msg); return; } catch (err) {}
    }
    // 장면 층이 없을 때만 쓰는 한 줄 알림. 1.6초 뒤 스스로 사라지고 요소도 떼어 낸다
    var el = document.querySelector(".sfx-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "sfx-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.style.cssText = "position:fixed;left:50%;bottom:6vh;transform:translateX(-50%);padding:.55em 1.1em;border-radius:999px;" +
        "background:rgba(12,14,20,.84);color:#fff;font:500 15px/1.3 system-ui,sans-serif;z-index:2147483000;pointer-events:none;" +
        "opacity:0;transition:opacity .18s ease;white-space:nowrap";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    clearTimeout(el._t1);
    clearTimeout(el._t2);
    requestAnimationFrame(function () { el.style.opacity = "1"; });
    el._t1 = setTimeout(function () {
      el.style.opacity = "0";
      el._t2 = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 1600);
  }

  // 소리를 내야 할 때(켜져 있고 탭이 보일 때)만 장치를 깨운다. resume 은 여러 번 불러도 된다
  function wake() {
    if (!ctx || !on || document.visibilityState === "hidden") return;
    waking = true;
    var done = function () { waking = false; };
    ctx.resume().then(done, done);
  }

  // 지금 효과음을 만들어도 되나. 숨은 탭이나 멈춘 장치(깨우는 중이 아닐 때)에 만들면 멈춘 시계 위에 쌓였다가
  // 돌아올 때 한꺼번에 울린다. 켜는 순간처럼 resume 을 기다리는 동안은 받는다(곧 흐른다)
  function audible() {
    if (!on || !ctx) return false;
    if (document.visibilityState === "hidden") return false;
    return ctx.state === "running" || (ctx.state === "suspended" && waking);
  }

  // 장치를 쉬게 한다. suspend 가 끝나기 전에 다시 켜면 state 가 아직 running 이라 깨우기를 건너뛴다.
  // 그래서 끝난 뒤에 한 번 더 보고, 그 사이 켜졌으면 다시 깨운다(11/29 시험에서 잡힌 경합)
  function rest() {
    if (!ctx) return;
    ctx.suspend().then(wake, function () {});
  }

  function setOn(want, quiet) {
    if (inactive()) return false;
    if (want === on) return on;
    if (want) {
      if (!ensureCtx()) return false;
      on = true;
      wake();
      var now = ctx.currentTime;
      graph.mute.gain.cancelScheduledValues(now);
      graph.mute.gain.setValueAtTime(graph.mute.gain.value, now);
      graph.mute.gain.linearRampToValueAtTime(1, now + 0.06);
      syncBed(1.2);
      play("select", { gain: 0.6 });
      if (!quiet) toast("소리를 켰다. M 으로 끈다");
    } else {
      on = false;
      var t = ctx.currentTime;
      graph.mute.gain.cancelScheduledValues(t);
      graph.mute.gain.setValueAtTime(graph.mute.gain.value, t);
      graph.mute.gain.linearRampToValueAtTime(0, t + 0.06);
      voices.slice().forEach(function (v) { v.cut(0.05); });
      if (curBed) { stopBed(curBed, 0.05); curBed = null; }
      // 소리를 끄면 장치도 쉬게 한다(끊긴 원천의 끝 알림이 다 온 뒤에)
      setTimeout(function () { if (!on) rest(); }, 260);
      if (!quiet) toast("소리를 껐다");
    }
    return on;
  }

  // ── 재생 ───────────────────────────────────────────────────────────

  function play(name, o) {
    o = o || {};
    if (!on || !ctx || !own(HIT, name)) return false;
    if (!audible()) { stats.refused++; return false; }
    var now = performance.now();
    if (lastByName[name] != null && now - lastByName[name] < GAP_MS) { stats.dropped++; return false; }
    while (recent.length && now - recent[0] >= WIN_MS) recent.shift();
    if (recent.length >= WIN_MAX || voices.length >= MAX_VOICES) { stats.dropped++; return false; }
    lastByName[name] = now;
    recent.push(now);
    stats.played[name] = (stats.played[name] || 0) + 1;
    var v = new Voice(graph, graph.hit, { pan: o.pan, name: name });
    var t = ctx.currentTime + 0.012 + (o.delay || 0);
    HIT[name](v, t, kk({ g: o.gain == null ? 1 : o.gain, p: o.pitch || 1, dur: o.dur }));
    if (!v.live) v._finish();
    return true;
  }

  // "select+pop .6 ^2" 같은 지정을 풀어 울린다. 울린 수를 돌려준다
  function playSpec(spec, base) {
    base = base || {};
    var n = 0;
    String(spec || "").split("+").forEach(function (part) {
      var tok = part.trim().split(/\s+/);
      var name = (tok[0] || "").toLowerCase();
      if (!own(HIT, name)) return;
      var gain = 1;
      var step = 0;
      for (var i = 1; i < tok.length; i++) {
        if (/^\^-?\d+$/.test(tok[i])) step = parseInt(tok[i].slice(1), 10);
        else if (!isNaN(parseFloat(tok[i]))) gain = clamp(parseFloat(tok[i]), 0, 2);
      }
      if (base.auto && own(TONAL, name)) {
        var now = performance.now();
        var s = seq[name];
        s = s && now - s.at < 700 ? { n: Math.min(6, s.n + 1), at: now } : { n: 0, at: now };
        seq[name] = s;
        step += s.n;
      }
      if (play(name, { gain: gain * (base.gain == null ? 1 : base.gain), pitch: ladder(step), pan: base.pan })) n++;
    });
    return n;
  }

  // 요소가 무대 왼쪽에 있으면 소리도 조금 왼쪽에서 난다
  function panOf(el) {
    if (!el || !el.getBoundingClientRect) return 0;
    var r = el.getBoundingClientRect();
    var w = window.innerWidth || 1;
    if (!r.width && !r.height) return 0;
    return clamp(((r.left + r.width / 2) / w - 0.5) * 0.9, -0.45, 0.45);
  }

  function cutTransition(fade) {
    if (trVoice && !trVoice.done && ctx && trVoice.end - ctx.currentTime > 0.3) trVoice.cut(fade);
    trVoice = null;
  }

  function transition(name, dur, dir) {
    if (!on || !ctx) return false;
    // 되감기는 조용하다: 앞서 울리던 전환 소리만 접고 새 소리는 내지 않는다
    if (dir < 0) {
      cutTransition(0.12);
      stats.quietBacks++;
      return false;
    }
    if (!audible()) {
      cutTransition(0.12);
      stats.refused++;
      return false;
    }
    var D = clamp(+dur || 1.5, 0.3, 4);
    var key = own(TR, name) ? name : "default";
    cutTransition(0.12);
    stats.tr[key] = (stats.tr[key] || 0) + 1;
    var v = new Voice(graph, graph.tr, { kind: "tr", name: key });
    TR[key](v, ctx.currentTime + 0.015, D);
    if (!v.live) v._finish();
    else {
      trVoice = v;
      v.expect = D;
      v.wall = performance.now();
    }
    return true;
  }

  // 지금 장의 바탕음으로 맞춘다
  function syncBed(fadeIn, fadeOut) {
    if (!on || !ctx) return;
    var list = slides();
    var idx = lastIndex == null ? (window.stage ? window.stage.currentSlide : 0) : lastIndex;
    var s = list[idx];
    var want = s && s.getAttribute("data-bed");
    if (want && !own(BEDS, want)) want = null;
    if (curBed && curBed.name === want) { curBed.to(0); return; }
    if (curBed) stopBed(curBed, fadeOut || 0.8);
    curBed = null;
    if (want) {
      curBed = makeBed(graph, want, fadeIn || 1.2);
      stats.beds[want] = (stats.beds[want] || 0) + 1;
    }
  }

  function resolveSlide(x) {
    var list = slides();
    if (typeof x === "number") return x;
    if (x && x.nodeType === 1) return list.indexOf(x);
    if (typeof x === "string") {
      for (var i = 0; i < list.length; i++) if (list[i].dataset.id === x) return i;
    }
    return lastIndex;
  }

  // data-beat-sfx 의 비트 칸. null 이면 정한 것이 없다(기본을 따른다), "" 면 조용히
  function beatSpec(slide, beat) {
    var raw = slide && slide.getAttribute("data-beat-sfx");
    if (raw == null) return null;
    raw = raw.trim();
    if (raw === "none") return "";
    var list = raw.split(",");
    if (beat >= list.length) return null;
    var v = list[beat].trim();
    return v === "-" ? "" : v;
  }

  // ── 이벤트 ─────────────────────────────────────────────────────────

  function onSlideChange(e) {
    var d = e.detail || {};
    var idx = d.index;
    var prev = typeof d.prevIndex === "number" ? d.prevIndex : lastIndex;
    var dir = typeof d.dir === "number" ? d.dir : prev == null ? 0 : idx > prev ? 1 : idx < prev ? -1 : 0;
    lastIndex = idx;
    if (prev == null || idx === prev) return;
    // 전환 모듈은 같은 slidechange 를 (window 캡처 단계에서) 듣고 deck:transition 을 보낸다. 그 사이 떠나는 장을 복제하느라
    // 무거운 장에서는 수백 ms 가 걸려, 이 처리기에서 잰 시각과 비교하면 놓친다(11/29 검증: 250개 요소 장에서 167ms).
    // 그래서 이 slidechange 가 만들어진 시각(e.timeStamp)을 기준으로 삼는다. 그 뒤에 온 deck:transition 은 이 넘김의 것이다.
    // 듣는 순서가 반대여도(전환이 나중에 오면) 아래 대기 안에 오므로 같은 기준으로 잡힌다
    var now = performance.now();
    var ts = e.timeStamp;
    var anchor = typeof ts === "number" && ts > 0 && ts <= now + 1 && now - ts < 10000 ? ts : now;
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(function () {
      var tr = lastTr && !lastTr.used && lastTr.at >= anchor - 1 ? lastTr : null;
      if (tr) tr.used = true;
      if (on && ctx && !tr) {
        cutTransition(0.2);
        // 엔진 기본 넘김(옅어지기)도 줄인 움직임 설정에서는 움직이지 않는다. 움직임이 없으면 소리도 없다
        if (dir > 0 && autoOn() && !reducedMotion()) transition("fade", 0.7, 1);
      }
      var D = tr ? tr.dur : 0.7;
      syncBed(Math.max(1.2, 1.1 * D), Math.max(0.8, 0.85 * D));
    }, 60);
  }

  function onTransition(e) {
    var d = e.detail || {};
    lastTr = { name: String(d.name || ""), dur: +d.dur || 1.5, dir: d.dir < 0 ? -1 : 1, at: performance.now(), used: false };
    if (on) transition(lastTr.name, lastTr.dur, lastTr.dir);
  }

  // 전환이 3.5배로 당겨졌거나 중간에 끊겼으면 소리도 그 자리에서 접는다. 제 길이대로 끝났으면 꼬리(종의 여운)는 둔다
  function onTransitionEnd(e) {
    var d = e.detail || {};
    var v = trVoice;
    if (!v || v.done) return;
    var spent = (performance.now() - v.wall) / 1000;
    if (d.cut || spent < 0.85 * v.expect) cutTransition(0.18);
  }

  function onBeat(e) {
    var d = e.detail || {};
    var idx = resolveSlide(d.slide);
    var beat = d.beat | 0;
    if (curBed && idx === lastIndex) curBed.to(beat);
    if (!on || !(d.dir > 0)) return;
    if (beat > 0 && trVoice && ctx && ctx.currentTime - trVoice.started > 0.25) cutTransition(0.35);
    var spec = beatSpec(slides()[idx], beat);
    if (spec === null) {
      if (beat > 0 && autoOn()) play("tick", { gain: 0.55 });
    } else if (spec) {
      playSpec(spec);
    }
  }

  function onCue(e) {
    var d = e.detail || {};
    if (!on || d.dir < 0) return;
    var el = d.el;
    var spec = d.name;
    if (!spec || !own(HIT, String(spec).split(/[\s+]/)[0].toLowerCase())) spec = (el && el.getAttribute && el.getAttribute("data-sfx")) || spec;
    playSpec(spec, { pan: panOf(el), auto: true });
  }

  function isTyping(e) {
    var t = e.target;
    if (!t) return false;
    var tag = (t.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
  }

  // M 키. 한글 입력기가 켜져 있으면 e.key 가 'ㅡ'(또는 조합 중 'Process')라 물리 키 자리(e.code KeyM)로도 받는다.
  // 다만 e.key 가 라틴 글자·기호이면 그 글자로만 본다(AZERTY 처럼 KeyM 자리에 다른 글자가 있는 배열에서 엉뚱한 키가 켜지지 않게)
  function isMKey(e) {
    var k = e.key || "";
    if (k === "m" || k === "M") return true;
    return e.code === "KeyM" && !/^[\x20-\x7e]$/.test(k);
  }

  function keyBlocked(e) {
    if (isTyping(e) || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return true;
    var st = window.stage;
    if (st && st._keyAsk) return true;
    var ov = document.querySelector(".stage-overview.open");
    return !!ov;
  }

  // 발표자 창과 무대 창 사이(같은 PC, 같은 덱)
  var channel = null;
  function chan() {
    if (channel || !("BroadcastChannel" in window) || location.protocol === "file:") return channel;
    var id = (window.stage && window.stage.id) || location.pathname.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "deck";
    channel = new BroadcastChannel("stage-sfx:" + id);
    return channel;
  }

  function bindScreen() {
    document.addEventListener("slidechange", onSlideChange);
    document.addEventListener("deck:transition", onTransition);
    document.addEventListener("deck:transition-end", onTransitionEnd);
    document.addEventListener("deck:beat", onBeat);
    document.addEventListener("deck:cue", onCue);
    // 덱 엔진보다 먼저 듣는다(capture). 그래야 첫 키가 넘김이어도 그 넘김 소리가 난다
    window.addEventListener("keydown", function (e) {
      if (keyBlocked(e)) return;
      if (isMKey(e)) {
        autoTried = true;
        setOn(!on);
        return;
      }
      if (!autoTried && deckAttr("data-sound") === "on") {
        autoTried = true;
        setOn(true);
      }
    }, true);
    window.addEventListener("pointerdown", function () {
      if (!autoTried && deckAttr("data-sound") === "on") {
        autoTried = true;
        setOn(true);
      }
    }, true);
    document.addEventListener("visibilitychange", function () {
      if (!ctx) return;
      if (document.visibilityState === "hidden") rest();
      else wake();
    });
    var boot = function () {
      var c = chan();
      if (!c) return;
      c.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.t !== "toggle") return;
        var ua = navigator.userActivation;
        if (ua && !ua.hasBeenActive && !ctx) {
          c.postMessage({ t: "result", ok: false, on: on, why: "무대 창을 한 번 눌러야 소리가 난다" });
          return;
        }
        autoTried = true;
        setOn(!on, true);
        c.postMessage({ t: "result", ok: true, on: on });
      };
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
    else setTimeout(boot, 0);
  }

  function bindPresenter() {
    var waiting = 0;
    window.addEventListener("keydown", function (e) {
      if (keyBlocked(e) || !isMKey(e)) return;
      var c = chan();
      if (!c) { toast("파일 주소로 연 창은 무대 창에 닿지 않는다"); return; }
      c.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.t !== "result") return;
        clearTimeout(waiting);
        toast(m.ok ? (m.on ? "무대 창 소리를 켰다" : "무대 창 소리를 껐다") : m.why);
      };
      clearTimeout(waiting);
      waiting = setTimeout(function () { toast("무대 창이 답하지 않는다"); }, 700);
      c.postMessage({ t: "toggle" });
    }, true);
  }

  if (CAN_SOUND) bindScreen();
  else if (REMOTE) bindPresenter();

  // ── 공개 ───────────────────────────────────────────────────────────

  window.DeckSfx = {
    D1: D1,
    names: NAMES.slice(),
    beds: Object.keys(BEDS),
    transitions: Object.keys(TR),
    isOn: function () { return on; },
    on: function () { autoTried = true; return setOn(true, true); },
    off: function () { return setOn(false, true); },
    toggle: function () { autoTried = true; return setOn(!on, true); },
    // 장면 스크립트가 직접 울릴 때: DeckSfx.play("pop", { gain: .6, pitch: 5/4, pan: -.2 })
    play: function (name, o) { return play(String(name), o); },
    cue: function (spec, el) { return playSpec(spec, { pan: panOf(el), auto: true }); },
    transition: function (name, dur, dir) { return transition(String(name || ""), dur, dir || 1); },
    bed: function () { return curBed ? curBed.name : null; },
    // 바탕음 목표(engine/spine.js 가 시대 색마다 민다): { ratio(순정률 비), cutoff(Hz), tc(지수 접근 시간상수 초) }.
    // 소리가 꺼져 있어도 목표는 남겨 두고, 켜지거나 바탕음이 새로 깔릴 때 그 목표에서 시작한다. 인자 없이 부르면 지금 목표만 읽는다.
    // 목표를 받는 바탕음은 지금 drone 하나다(applied 가 그 여부)
    bedGoal: function (g) {
      if (g && typeof g === "object") {
        var r = +g.ratio, f = +g.cutoff, tc = +g.tc;
        bedGoal = {
          ratio: clamp(isFinite(r) && r > 0 ? r : 1, 0.5, 2),
          cutoff: clamp(isFinite(f) && f > 0 ? f : 2400, 120, 4000),
          tc: clamp(isFinite(tc) && tc > 0 ? tc : 2.5, 0.05, 10)
        };
        if (curBed && curBed.goal && !curBed.dead) curBed.goal(bedGoal, bedGoal.tc);
      }
      var out = bedGoal ? { ratio: bedGoal.ratio, cutoff: bedGoal.cutoff, tc: bedGoal.tc } : null;
      if (out) { out.applied = !!(on && curBed && curBed.goal && !curBed.dead); out.bed = curBed ? curBed.name : null; }
      return out;
    },
    stats: function () {
      return {
        on: on,
        active: !inactive(),
        state: ctx ? ctx.state : "none",
        contexts: stats.contexts,
        played: JSON.parse(JSON.stringify(stats.played)),
        tr: JSON.parse(JSON.stringify(stats.tr)),
        beds: JSON.parse(JSON.stringify(stats.beds)),
        dropped: stats.dropped,
        quietBacks: stats.quietBacks,
        refused: stats.refused,
        voices: voices.length,
        bedsAlive: bedsAlive.length,
        bed: curBed ? curBed.name : null
      };
    },
    // 시험과 귀 대신 쓰는 오프라인 렌더. 화면에 소리를 내지 않는다(AudioContext 를 만들지 않는다)
    // kind: "hit"(기본) | "transition" | "bed"
    renderOffline: function (name, o) {
      o = o || {};
      name = String(name);
      var table = o.kind === "transition" ? TR : o.kind === "bed" ? BEDS : HIT;
      if (o.kind !== "transition" && !own(table, name)) return Promise.reject(new Error("모르는 소리 이름: " + name));
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      var sr = o.sampleRate || 48000;
      var len = o.length || 3;
      var oc = new OAC(2, Math.ceil(sr * len), sr);
      var g = buildGraph(oc, o.volume);
      g.seed = o.seed || 7;
      var t = 0.01;
      if (o.kind === "transition") {
        var v = new Voice(g, g.tr, { kind: "tr", name: name });
        (own(TR, name) ? TR[name] : TR["default"])(v, t, clamp(o.dur || 1.5, 0.3, 4));
      } else if (o.kind === "bed") {
        var b = makeBed(g, name, o.fadeIn || 0.4, t);
        if (o.beat) b.to(o.beat);
      } else {
        var h = new Voice(g, g.hit, { name: name, pan: o.pan });
        HIT[name](h, t, kk({ g: o.gain == null ? 1 : o.gain, p: o.pitch || 1, dur: o.dur }));
      }
      return oc.startRendering().then(function (buf) {
        // 렌더용 목소리·바탕음은 실시간 목록에서 뺀다
        for (var i = voices.length - 1; i >= 0; i--) if (voices[i].c === oc) voices.splice(i, 1);
        for (var j = bedsAlive.length - 1; j >= 0; j--) if (bedsAlive[j].c === oc) bedsAlive.splice(j, 1);
        return buf;
      });
    }
  };
})();
