/*
  원격 따라가기 전송층 (classic script)

  STAGE_CONFIG.live
    { transport: "relay",    url: "wss://<호스트>/ws", room: "<방 이름>" }
    { transport: "supabase", url: "https://<프로젝트>.supabase.co", publishableKey: "sb_publishable_…",
      room: "<방 이름>", audience: 40, budget: 80 }
      (예전 anon 키는 anonKey 로 적어도 된다. audience 는 예상 청중 수다. budget 은 무대 창이 쓸 초당 이벤트 수이고
       기본 80 은 Free 플랜 한도 100 에서 여유를 둔 값이다. Pro 플랜(한도 500)이면 400 정도까지 올린다)

  역할
  - host: 무대 창(screen + 방송 키. ?host 입력 칸이나 ?key= 로 받는다). 슬라이드가 바뀔 때마다, 자막이 나갈 때마다 방송한다.
  - audience: 청중 링크. 받은 상태를 따라가고(일시정지면 최신값만 보관), 자막을 화면에 띄운다.

  메시지 (attach 와 전송층 사이)
    {t:"slide", s:{index,id,step,steps,total,sig,h}}   {t:"caption", c:{ko,en,mt}}   {t:"hello"}   {t:"count", n}
    sig 는 덱 짜임(장 id 와 단계 수)의 표지다. 청중 폰이 받은 덱이 무대 창의 덱과 다르면 알아챈다.
    h 는 보낸 무대 창의 표지다. 같은 방에 다른 무대 창(다른 기기나 브라우저)이 방송하는지 가린다.
  갈림길 표(2026-12-11, engine/branch.js 의 data-branch 장)
    {t:"poll", p:{id,choices,open}}  무대 창 → 청중. 갈림길 장에 들어서면 열고 떠나면 닫는다
    {t:"vote", poll, choice, voter}  청중 → 집계. voter 는 이 폰의 표지(localStorage). 같은 표지는 한 표로 센다
    {t:"tally", poll, counts, n}     집계 → 무대 창.   {t:"voted"|"vote-no", poll, choice|why}  집계 → 표를 낸 청중
    relay 는 relay.py 가 표를 들고 세어 무대 창에 바로 준다. supabase 는 청중이 stage_vote 함수로 표를 내고,
    무대 창이 poll 이 열린 동안 stage_tally 를 TALLY_MS 마다 읽는다(Realtime 이벤트를 쓰지 않아 초당 한도에 안 걸린다).
    방송이 끊겨도 넘김은 그대로다. 집계만 멈추고 branch.js 는 마지막 집계, 발표자가 고른 갈래, 기본 갈래 순으로 간다.
  relay 는 서버가 마지막 슬라이드와 최근 자막을 들고 있다가 새로 들어온 청중에게 바로 준다.
  supabase 는 아래 supabaseTransport 설명을 본다. 설정 순서는 supabase/SETUP.md.
*/
(function () {
  "use strict";

  // 배포된 지 2주가 지난 판으로 고정한다(2.117.2, 2026-09-25 배포)
  var SUPABASE_UMD = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.js";
  // 위 파일의 SRI. 2026-10-14 브라우저로 받은 바이트(217,945)를 sha384 로 직접 계산했고, 이 값으로는 로드되고 틀린 값이면 막히는 것을 확인했다.
  // 판을 올리면 이 값도 같이 바꾼다(test_kit 의 SDK 점검이 진짜 CDN 파일로 이 값을 확인한다)
  var SUPABASE_SRI = "sha384-Rj26LVGvoeRVR6+mwQmFfcR3QOBEwT+ZmuCWpuiqeTzJpCs0ER4ITAWGb4Hiy3Ok";

  function backoff(n) {
    var base = Math.min(15000, 800 * Math.pow(1.7, n));
    return base * (0.75 + Math.random() * 0.5);
  }

  // 간격 계산용 시계. 벽시계(Date.now)는 시계 보정으로 거꾸로 갈 수 있어 다음 방송이 그만큼 밀린다
  var mono = window.performance && typeof performance.now === "function"
    ? function () { return performance.now(); }
    : function () { return Date.now(); };

  // ── relay (tools/relay.py) ─────────────────────────────────────────

  function relayTransport(cfg, role, key, on) {
    var ws = null;
    var tries = 0;
    var closed = false;
    var queue = [];
    var lastWhy = "";
    var fatal = false;

    function open() {
      if (closed) return;
      on.status("connecting");
      try {
        ws = new WebSocket(cfg.url);
      } catch (err) {
        on.status("offline", String(err));
        return setTimeout(open, backoff(tries++));
      }
      ws.onopen = function () {
        tries = 0;
        lastWhy = "";
        ws.send(JSON.stringify({ t: "join", room: cfg.room, role: role, key: key || "" }));
        // 끊긴 동안 쌓인 자막을 먼저 보내고 지금 장을 마지막에 보낸다. 지금 장을 먼저 보내면 쌓인 것 뒤로 밀려
        // relay 가 들고 있는 마지막 장이 옛 장이 된다
        while (queue.length) ws.send(queue.shift());
        on.status("online");
        on.joined();
      };
      ws.onmessage = function (ev) {
        var m;
        try { m = JSON.parse(ev.data); } catch (err) { return; }
        if (m.t === "error") {
          // 틀린 키는 relay 가 오류를 보내고 연결을 닫는다. 키는 이 창에서 바뀌지 않으니 다시 붙지 않는다
          // (다시 붙으면 붙는 순간마다 연결됨이 잠깐 떴다가 끊김으로 돌아간다). 저장된 키도 버려 새로 고치면 다시 묻게 한다
          if (m.why === "bad key") {
            fatal = true;
            if (on.keyRejected) on.keyRejected();
          }
          lastWhy = m.why === "bad key" ? "방송 키가 맞지 않는다(relay 가 첫 줄에 찍은 키와 넣은 키를 확인한다). 무대 창을 새로 고치면 키를 다시 묻는다" : "relay: " + m.why;
          on.status("offline", lastWhy);
          return;
        }
        on.message(m);
      };
      ws.onclose = function () {
        // 서버가 이유를 말하고 닫았으면(방이 가득 참 등) 그 이유를 지우지 않고 남긴다
        on.status("offline", lastWhy);
        if (!closed && !fatal) setTimeout(open, backoff(tries++));
      };
      ws.onerror = function () {};
    }

    open();
    return {
      send: function (m) {
        var raw = JSON.stringify(m);
        if (ws && ws.readyState === 1) return ws.send(raw);
        // 끊긴 동안 넘긴 장은 쌓지 않는다. 다시 붙으면 지금 장을 보낸다(joined). 자막은 마지막 몇 줄만 둔다.
        // poll 과 표도 쌓지 않는다. 다시 붙으면 무대 창은 지금 poll 을, 청중은 열린 poll 을 받은 뒤 제 표를 다시 낸다
        if (m.t !== "caption") return;
        queue.push(raw);
        while (queue.length > CAPTION_QUEUE_MAX) queue.shift();
      },
      close: function () { closed = true; if (ws) ws.close(); }
    };
  }

  // ── supabase Realtime ──────────────────────────────────────────────
  //
  // 비공개 채널 stage:<방> 하나를 쓴다. 브라우저는 이 채널로 직접 보내지 않는다.
  // - 무대 창(host): 바뀐 상태를 DB 함수 stage_publish(방, 키, 종류, 내용) 로 넘긴다. 함수가 키의 지문을
  //   확인하고 stage_state 에 저장한 뒤 realtime.send 로 방송한다. 순서 번호(seq)와 서버 시각(at)은 함수가 붙인다.
  //   무대 창도 같은 채널을 구독해서 자기 방송이 돌아오는지 본다. 마지막 장의 방송이 장으로 안 돌아오면 그 장을 한 번 더
  //   보낸다. 방송이 연달아 안 돌아오면 발표자 창에 끊김으로 알린 뒤 가끔 지금 장을 다시 내 본다(돌아오면 저절로 낫는다).
  // - realtime.send 는 서버의 복제 연결이 선 뒤에 넣은 것만 전달한다. 한동안 접속이 없던 프로젝트는 첫 구독 때
  //   복제 연결을 새로 세운다. 그래서 무대 창은 구독할 때 replication_ready 를 요청하고, 서버가 system 알림으로
  //   준비됐다고 알린 뒤에 첫 방송을 낸다. 그 알림을 주지 않는 서버를 위해 READY_MS 가 지나면 그냥 시작한다.
  // - 청중: 구독만 한다. 보낼 권한이 없어 hello 대신, 구독이 붙을 때와 화면이 다시 보일 때 stage_state_get 으로
  //   지금 상태를 읽는다. seq 가 이미 반영한 것보다 작거나 같으면 버린다(구독과 읽기 사이에 온 방송이 먼저 반영돼도 순서가 맞다).
  // - 저장된 장이 SLIDE_FRESH_MS 보다 오래됐으면 무대 창이 꺼져 있는 것으로 보고 따라가지 않는다(리허설이 남긴 장).
  //   그래서 무대 창은 장이 그대로여도 BEAT_MS 마다 지금 장을 다시 저장한다.
  // - Free 플랜 한도는 초당 100 이벤트이고, 서버는 이를 직전 1분 이동평균으로 잰다. 보낸 것과 받은 것을 모두 세므로
  //   방송 한 번이 (청중 + 1)건이다. 무대 창은 (청중 + 1) × 초당 방송 수 가 budget 을 넘지 않게 간격을 둔다.
  //   간격 안에 쌓인 장은 최신 하나만, 자막은 번역 상태가 같은 줄끼리 이어 붙여서 보내고, 장을 자막보다 먼저 보낸다.

  var CAPTION_REPLAY_MS = 5 * 60 * 1000; // 늦게 온 청중에게 다시 보여 줄 마지막 자막의 나이 한도
  var SLIDE_FRESH_MS = 30 * 60 * 1000;   // 저장된 장의 나이 한도. 넘으면 무대 창이 꺼진 것으로 본다
  var BEAT_MS = 10 * 60 * 1000;          // 장이 그대로여도 무대 창이 지금 장을 다시 저장하는 간격(위 한도의 1/3)
  var ECHO_MS = 4000;                    // 방송이 이 안에 돌아오지 않으면 한 번 더 보내고, 또 안 오면 설정 문제로 본다
  var PROBE_MS = 15000;                  // 방송이 안 돌아오는 동안 지금 장을 이 간격으로 다시 내 본다(돌아오면 저절로 낫게)
  var READY_MS = 8000;                   // 복제 준비 알림을 이만큼 기다리다 안 오면 그냥 보내기 시작한다
  var RPC_MS = 10000;                    // 함수 호출이 이 안에 답하지 않으면 실패로 보고 다시 보낸다
  var CAPTION_JOIN_MAX = 280;            // 간격 안에 쌓인 자막을 이어 붙일 때의 글자 수 한도(넘으면 따로 보낸다)
  var CAPTION_QUEUE_MAX = 4;             // 보내지 못하고 밀린 자막 묶음의 수 한도(넘으면 오래된 것부터 버린다)
  var FOREIGN_MS = 15 * 60 * 1000;       // 다른 무대 창의 방송을 본 뒤 그 알림을 발표자 창에 남겨 두는 시간(하트비트 한 바퀴보다 길게)
  var TALLY_MS = 1500;                   // poll 이 열린 동안 무대 창이 집계(stage_tally)를 읽는 간격. 함수 호출이라 Realtime 한도에 안 센다
  // 가입이 거절된 것(받기 정책 없음)은 따로 알린다. 가입은 됐는데 방송만 안 돌아오면 서버의 복제 연결이나 realtime.send 쪽이다
  var ECHO_WHY = "방송이 청중 채널로 돌아오지 않는다(무대 창이 가끔 다시 내 본다). 계속되면 대시보드 Logs 에서 Realtime 로그와 realtime.send 경고를 본다";

  // 먼저 나온 줄 a 와 새 줄 b 를 잇는다. 번역이 있고 없음과 기계번역 표시가 같은 줄끼리만 잇는다.
  // 검수한 대본 줄 뒤에 번역 없는 줄을 이으면 앞 줄의 영어가 사라지고 기계번역 표시가 대본 줄에까지 붙는다.
  // 이을 수 없으면 null 을 돌려주고, 부르는 쪽이 따로 보낸다.
  // 영어로 말하는 덱은 한국어 자막이 빈 줄(짝 없이 영어만)이 있어 한국어 유무도 같아야 잇는다(한국어 발표 줄은 ko 가 늘 있다)
  function joinCaption(a, b) {
    if (!a || !b || !!a.en !== !!b.en || !!a.ko !== !!b.ko || !!a.mt !== !!b.mt) return null;
    var ko = a.ko && b.ko ? a.ko + " " + b.ko : b.ko || a.ko || "";
    var en = a.en && b.en ? a.en + " " + b.en : "";
    if (ko.length > CAPTION_JOIN_MAX || en.length > CAPTION_JOIN_MAX) return null;
    return { ko: ko, en: en, mt: !!b.mt };
  }

  // 키가 틀리거나, 방 이름이 키의 방 패턴에 안 맞거나, 키가 만료되면 함수가 'not allowed' 로 거절한다
  function keyRefused(r) {
    var e = (r && r.error) || {};
    return e.code === "42501" && /not allowed/i.test(e.message || "");
  }

  function rpcWhy(r) {
    var e = (r && r.error) || {};
    var msg = e.message || "";
    if (keyRefused(r)) return "방송 키가 맞지 않는다(넣은 키 값, 등록한 키의 방 패턴과 만료일을 확인한다). 무대 창을 새로 고치면 키를 다시 묻는다";
    // 같은 42501 이라도 함수 실행 권한이 빠진 것이면 키 문제가 아니다(Security Advisor 경고를 '해결'하며 grant 를 걷은 경우 등)
    if (e.code === "42501") return "방송 함수를 부를 권한이 없다. SQL Editor 에서 setup.sql 을 다시 실행한다(" + msg + ")";
    if (e.code === "PGRST202") return "방송 함수 stage_publish 가 없다. SQL Editor 에서 setup.sql 을 실행한다";
    if (r && r.status === 540) return "Supabase 프로젝트가 일시 정지됐다. 대시보드에서 Restore 를 누른다";
    return "방송 실패: " + (msg || e.code || (r && r.status ? "HTTP " + r.status : "알 수 없는 오류"));
  }

  function supabaseTransport(cfg, role, key, on) {
    var host = role === "host";
    var topic = "stage:" + cfg.room;
    var apiKey = cfg.publishableKey || cfg.anonKey || "";
    var gap = Math.max(200, Math.ceil(1000 * ((Number(cfg.audience) || 40) + 1) / (Number(cfg.budget) || 80)));
    // 시험이 긴 기다림을 줄일 때만 쓴다(STAGE_CONFIG.live.timing). 발표 덱에는 적지 않는다
    var T = Object.assign({ beat: BEAT_MS, probe: PROBE_MS, tally: TALLY_MS }, cfg.timing || {});
    var client = null;
    var channel = null;
    var closed = false;
    var joined = false;
    var everJoined = false;
    var tries = 0;
    var chanWhy = "";      // 채널이 끊긴 이유. 다시 붙으면 지운다
    var chanHard = false;  // 저절로 낫지 않는 이유(받기 권한 없음, 한도 초과)면 끊김으로 알린다
    var sysWhy = "";       // 서버가 채널을 닫기 전에 system 알림으로 준 이유
    var seen = { slide: 0, caption: 0, poll: 0 };
    // 무대 창 송신 상태. 장은 최신 하나, 자막은 줄 목록(번역 상태가 같은 줄끼리만 이어 붙인다). 장을 먼저 보낸다.
    // poll 은 최신 하나만 두고 장 다음, 자막 앞에 보낸다(갈림길 장에 들어선 뒤 표 단추가 늦게 뜨지 않게)
    var pendingSlide = null;
    var pendingPoll = null;
    var tallyPoll = "";    // 집계를 읽는 poll id(열린 동안)
    var tallyTimer = null;
    var tallyBusy = false;
    var capQ = [];
    var busy = false;
    var timer = null;
    var lastAt = -Infinity;
    var fails = 0;
    var gateOpen = false;
    var gateByTime = false; // 준비 알림 없이 시간으로 문을 열었다(그 전 방송은 빠졌을 수 있다)
    var beat = null;
    var rpcOk = false;
    var rpcErr = "";
    // 방송 확인은 두 갈래다.
    // 건강: 종류를 가리지 않고 '기다리는 방송보다 새것이 이 창으로 돌아오는가' 로 판정한다(상태 줄에 쓴다).
    // 장: 마지막으로 보낸 장의 방송이 장으로 돌아왔는지 따로 본다. seq 는 장과 자막이 함께 쓰는 순번이라,
    //   장 하나가 빠진 뒤 자막이 돌아와도 그 장이 갔다는 뜻은 아니다. 안 돌아오면 그 장을 한 번 더 보낸다
    var echoSeq = 0;       // 보낸 가장 큰 seq
    var echoSeen = 0;      // 이 창으로 돌아온 가장 큰 seq(종류 무관). 함수의 답보다 방송이 먼저 와도 놓치지 않게 따로 센다
    var seenBy = { slide: 0, caption: 0 };
    var latestSlideSeq = 0;
    var echoTimer = null;
    var echoWaitFor = 0;   // 건강 시계가 기다리는 seq
    var echoGaveUp = 0;    // 이 seq 까지는 놓친 것으로 이미 셌다(같은 방송을 두 번 세지 않는다)
    var misses = 0;
    var echoOk = null;
    var confirming = false; // 끊겼다 다시 붙은 뒤 아직 확인되지 않은 방송이 있다
    var probe = null;
    var confirmTimer = null;
    var slideWait = null;  // { seq, body, retried, timer }
    var retryBody = null;
    var lastSlideJson = "";
    var lastSlideAt = -Infinity;
    var slideFailed = false;
    var readTimer = null;
    var readTries = 0;

    function report() {
      if (closed) return;
      if (!host) {
        if (joined) return on.status("online");
        return on.status(chanHard ? "offline" : "connecting", chanWhy);
      }
      if (rpcErr) return on.status("offline", rpcErr);
      if (!joined && chanWhy) return on.status(chanHard ? "offline" : "connecting", chanWhy);
      if (echoOk === false) return on.status("offline", ECHO_WHY);
      if (confirming) return on.status("connecting", "다시 붙었다. 방송이 청중 채널로 돌아오는지 확인하는 중");
      if (rpcOk && joined) return on.status("online");
      on.status("connecting");
    }

    function deliver(ev, p, replay) {
      if (!p || typeof p.seq !== "number" || p.seq <= seen[ev]) return;
      seen[ev] = p.seq;
      if (ev === "slide" && p.s) on.message({ t: "slide", s: p.s });
      else if (ev === "caption" && p.c) on.message(replay ? { t: "captions", list: [p.c] } : { t: "caption", c: p.c });
      else if (ev === "poll" && p.p) on.message({ t: "poll", p: p.p });
    }

    function onBroadcast(ev, msg) {
      var p = msg && msg.payload;
      if (!host) return deliver(ev, p, false);
      if (!p || typeof p.seq !== "number") return;
      var s0 = p.seq;
      // 다른 무대 창(다른 기기나 브라우저)의 방송은 이 창의 확인에 세지 않는다. 다른 장을 냈으면 attach 가 발표자 창에 알린다
      var mine = ev === "slide" ? !!(p.s && p.s.h === on.hid) : p.h === on.hid;
      if (!mine) {
        // 마지막 장보다 새 장만 본다. 자막 순번으로 거르면 늦게 온 다른 창의 최신 장을 놓친다
        if (ev === "slide" && s0 > latestSlideSeq) {
          latestSlideSeq = s0;
          // 다른 창이 장을 바꿨으면 이전 장으로 직접 돌아와도 다시 보내야 한다
          if (on.foreign && on.foreign(p.s)) lastSlideJson = "";
        }
        return;
      }
      var s = p.seq;
      if (ev === "slide" && s > latestSlideSeq) latestSlideSeq = s;
      if (s > echoSeen) echoSeen = s;
      if (seenBy.hasOwnProperty(ev) && s > seenBy[ev]) seenBy[ev] = s;
      if (slideWait && seenBy.slide >= slideWait.seq) settleSlide();
      else if (slideWait && slideWait.retried && !slideWait.timer) {
        // 장과 그 재전송이 둘 다 빠졌는데 이 창의 방송이 다시 돌아오기 시작했다(자막 에코 등). 그 장은 청중에게 간 적이 없으니
        // 지금 장을 다시 낸다. 자막 에코가 먼저 와 연결됨으로 돌아가도 장은 앞 장에 남는 일을 막는다
        slideWait = null;
        lastSlideJson = "";
        on.current();
      }
      if (echoTimer) {
        if (echoSeen < echoWaitFor) return; // 기다리는 것보다 오래된 방송이 늦게 왔다
        clearTimeout(echoTimer);
        echoTimer = null;
      }
      healthy();
      armEcho();
    }

    function healthy() {
      misses = 0;
      confirming = false;
      clearTimeout(probe);
      probe = null;
      if (echoOk !== true) echoOk = true;
      report();
    }

    // 건강 시계는 가장 오래된 미확인 방송부터 잰다. 새 방송마다 시계를 다시 걸면 자막이 4초보다 촘촘할 때 끝내 판정하지 못한다
    function armEcho() {
      if (closed || !joined || echoTimer || echoSeq <= Math.max(echoSeen, echoGaveUp)) return;
      echoWaitFor = echoSeq;
      echoTimer = setTimeout(echoMissed, ECHO_MS);
    }

    function echoMissed() {
      echoTimer = null;
      if (closed || !joined) return;
      if (echoSeen >= echoWaitFor) {
        healthy();
        return armEcho();
      }
      misses++;
      echoGaveUp = echoWaitFor;
      // 하나를 놓친 것만으로는 끊김으로 보지 않는다(장은 따로 한 번 더 보낸다). 그 뒤 방송까지 놓치면 알린다
      if (misses >= 2) {
        echoOk = false;
        confirming = false;
        report();
        scheduleProbe();
      }
      armEcho();
    }

    // 끊김을 알린 뒤에도 지금 장을 가끔 다시 내 본다. 복제 연결이 다시 서면 아무도 안 넘겨도 연결됨으로 돌아온다
    function scheduleProbe() {
      clearTimeout(probe);
      probe = setTimeout(function () {
        probe = null;
        if (closed || echoOk !== false) return;
        lastSlideJson = "";
        on.current();
      }, T.probe);
    }

    function expectEcho(seq, ev, body) {
      if (typeof seq !== "number") return;
      if (seq > echoSeq) echoSeq = seq;
      if (ev === "slide") {
        if (seq > latestSlideSeq) latestSlideSeq = seq;
        watchSlide(seq, body);
      }
      if (echoSeen >= seq) return healthy(); // 답보다 방송이 먼저 왔다
      armEcho();
    }

    function watchSlide(seq, body) {
      if (slideWait) clearTimeout(slideWait.timer);
      var w = { seq: seq, body: body, retried: body === retryBody, timer: null };
      retryBody = null;
      slideWait = w;
      if (seenBy.slide >= seq) return settleSlide();
      if (joined) w.timer = setTimeout(function () { slideMissed(w); }, ECHO_MS);
    }

    function settleSlide() {
      if (!slideWait) return;
      clearTimeout(slideWait.timer);
      slideWait = null;
    }

    function slideMissed(w) {
      w.timer = null;
      if (closed || slideWait !== w || !joined) return; // 끊긴 동안이면 다시 붙을 때 다시 잰다
      if (w.retried) return; // 한 번 더 보낸 것도 안 왔다. 방송이 다시 돌아오면 onBroadcast 가 지금 장을 다시 낸다
      // 그사이 다른 장이 쌓였거나(pendingSlide) 더 새 장을 이미 보냈으면(답을 기다리는 중 포함) 그 장이 이긴다.
      // 지난 장을 다시 보내면 그 seq 가 더 커서 청중이 한 장 뒤로 간다
      if (!pendingSlide && JSON.stringify(w.body.s) === lastSlideJson) {
        pendingSlide = w.body;
        retryBody = w.body;
      }
      pump();
    }

    // 채널이 끊긴 동안에는 돌아오는지 볼 수 없다. 시계만 멈추고, 이미 확인된 실패(echoOk false)와 회복 탐침은 그대로 둔다
    function pauseEcho() {
      clearTimeout(echoTimer);
      echoTimer = null;
      if (slideWait) {
        clearTimeout(slideWait.timer);
        slideWait.timer = null;
      }
    }

    function resumeEcho() {
      armEcho();
      if (slideWait && !slideWait.timer) {
        var w = slideWait;
        w.timer = setTimeout(function () { slideMissed(w); }, ECHO_MS);
      }
    }

    function readState() {
      if (closed || !client) return;
      clearTimeout(readTimer);
      readTimer = null;
      var done = false;
      var watchdog = setTimeout(function () { finish(null); }, RPC_MS);
      function finish(r) {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        if (closed) return;
        if (!r || r.error || !r.data) {
          // 한 번 실패로 '시작 전' 에 머물지 않게 간격을 늘리며 다시 읽는다. 읽기가 겹쳐 둘 다 실패해도 타이머는 하나만 둔다
          clearTimeout(readTimer);
          if (readTries < 6) readTimer = setTimeout(readState, backoff(readTries++));
          return;
        }
        readTries = 0;
        var st = r.data.state;
        if (!st) return; // 아직 방송이 없던 방
        // 서버 시각끼리 비교한다(청중 폰 시계가 틀려도 나이가 맞다)
        var now = Number(r.data.now) || 0;
        if (st.slide && now - (Number(st.slide.at) || 0) <= SLIDE_FRESH_MS) deliver("slide", st.slide, true);
        if (st.caption && now - (Number(st.caption.at) || 0) <= CAPTION_REPLAY_MS) deliver("caption", st.caption, true);
        // 늦게 들어온 폰도 열린 갈림길 표를 받는다(리허설이 남긴 poll 은 장과 같은 나이 한도로 거른다)
        if (st.poll && now - (Number(st.poll.at) || 0) <= SLIDE_FRESH_MS) deliver("poll", st.poll, true);
      }
      try {
        client.rpc("stage_state_get", { p_room: cfg.room }).then(finish, function () { finish(null); });
      } catch (err) {
        finish(null);
      }
    }

    // 폰 화면이 꺼졌다 켜지거나 망이 돌아오면 그사이 놓친 방송이 있을 수 있다. 지금 상태를 다시 읽는다
    function watchReturn() {
      function again() { if (joined) readState(); }
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") again(); });
      window.addEventListener("online", again);
      window.addEventListener("pageshow", function (e) { if (e.persisted) again(); });
    }

    // 자막 한 줄을 목록에 넣는다. 앞이나 뒤의 줄과 번역 상태가 같으면 잇고, 아니면 따로 둔다.
    // front 는 실패해서 다시 넣는 줄이다(먼저 나온 줄이라 앞에 둔다)
    function putCaption(c, front) {
      var i = front ? 0 : capQ.length - 1;
      var near = capQ[i];
      var joinedLine = near && (front ? joinCaption(c, near.c) : joinCaption(near.c, c));
      if (joinedLine) capQ[i] = { c: joinedLine };
      else if (front) capQ.unshift({ c: c });
      else capQ.push({ c: c });
      // 망이 막혀 밀리면 오래된 줄부터 버린다. 청중이 보는 것은 마지막 몇 줄이다
      while (capQ.length > CAPTION_QUEUE_MAX) capQ.shift();
    }

    // 실패했거나 돌아오지 않은 것을 다시 둔다. 그사이 새 장이 쌓였으면 새 장이 이긴다
    function requeue(ev, body) {
      if (ev === "caption") putCaption(body.c, true);
      else if (ev === "poll") { if (!pendingPoll) pendingPoll = body; }
      else if (!pendingSlide) pendingSlide = body;
    }

    // 무대 창: poll 이 열린 동안 집계를 읽어 attach 에 tally 로 넘긴다. 읽기가 겹치지 않게 하나만 띄운다
    function readTally() {
      if (closed || !client || !tallyPoll || tallyBusy) return;
      var id = tallyPoll;
      tallyBusy = true;
      var done = false;
      var watchdog = setTimeout(function () { finish(null); }, RPC_MS);
      function finish(r) {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        tallyBusy = false;
        if (closed || !r || r.error || !r.data) return;
        on.message({ t: "tally", poll: id, counts: r.data.counts || {}, n: Number(r.data.n) || 0 });
      }
      try {
        client.rpc("stage_tally", { p_room: cfg.room, p_poll: id }).then(finish, function () { finish(null); });
      } catch (err) {
        finish(null);
      }
    }

    function watchTally(p) {
      clearInterval(tallyTimer);
      tallyTimer = null;
      tallyPoll = p && p.id ? p.id : "";
      if (!tallyPoll) return;
      // 열 때 한 번, 닫을 때도 한 번 읽는다(닫기 직전에 들어온 표를 집계에 넣는다). 열린 동안만 되풀이한다
      readTally();
      if (p.open) tallyTimer = setInterval(readTally, T.tally);
    }

    function voteWhy(r) {
      var e = (r && r.error) || {};
      var msg = e.message || "";
      if (/poll closed/i.test(msg)) return "poll closed";
      if (/bad choice/i.test(msg)) return "bad choice";
      if (/poll full/i.test(msg)) return "poll full";
      if (e.code === "PGRST202") return "표 함수 stage_vote 가 없다. SQL Editor 에서 setup.sql 을 다시 실행한다";
      return msg || e.code || "vote failed";
    }

    // 청중: 표 하나를 stage_vote 로 낸다. 함수가 poll 이 열렸는지, 갈래가 맞는지 보고 표지마다 한 표로 저장한다
    function vote(m) {
      if (!client) return on.message({ t: "vote-no", poll: m.poll, why: "not connected" });
      var done = false;
      var watchdog = setTimeout(function () { finish(null); }, RPC_MS);
      function finish(r) {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        if (closed) return;
        if (r && !r.error && r.data && r.data.ok) on.message({ t: "voted", poll: m.poll, choice: r.data.choice });
        else on.message({ t: "vote-no", poll: m.poll, why: voteWhy(r) });
      }
      try {
        client.rpc("stage_vote", { p_room: cfg.room, p_poll: m.poll, p_choice: m.choice, p_voter: m.voter })
          .then(finish, function () { finish(null); });
      } catch (err) {
        finish(null);
      }
    }

    function setAuth() {
      try { return Promise.resolve(client.realtime.setAuth()).catch(function () {}); } catch (err) { return Promise.resolve(); }
    }

    function pump() {
      if (busy || closed || !client || !gateOpen || timer) return;
      // 다른 무대 창 뒤에는 이미 쌓였거나 실패로 다시 넣은 옛 장도 버린다. 직접 넘기면 quiet 가 풀린다
      if (pendingSlide && on.quiet && on.quiet()) pendingSlide = null;
      var ev = pendingSlide ? "slide" : pendingPoll ? "poll" : capQ.length ? "caption" : "";
      if (!ev) return;
      var wait = Math.min(gap, lastAt + gap - mono());
      if (wait > 0) {
        timer = setTimeout(function () { timer = null; pump(); }, wait);
        return;
      }
      var body;
      if (ev === "slide") {
        body = pendingSlide;
        pendingSlide = null;
        // 같은 장 건너뛰기는 보낸 순간을 기준으로 한다. 답을 기다리는 사이에 같은 장을 또 넣는 일(다시 붙은 직후 등)을 막는다
        lastSlideJson = JSON.stringify(body.s);
        lastSlideAt = mono();
      } else if (ev === "poll") {
        body = pendingPoll;
        pendingPoll = null;
      } else {
        body = capQ.shift();
      }
      busy = true;
      lastAt = mono();
      var done = false;
      var ctrl = typeof AbortController === "function" ? new AbortController() : null;
      // 답이 끝내 안 오면(망이 반쯤 죽은 경우) busy 에 묶여 그 뒤 방송이 전부 멈춘다. 시간을 넘기면 실패로 본다
      var watchdog = setTimeout(function () {
        if (ctrl) ctrl.abort();
        finish(null, "방송 응답이 없다(망을 확인한다). 다시 보낸다");
      }, RPC_MS);
      function finish(r, why) {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        busy = false;
        if (closed) return;
        if (why || !r || r.error) {
          rpcOk = false;
          rpcErr = why || rpcWhy(r);
          if (!why && keyRefused(r) && on.keyRejected) on.keyRejected();
          if (ev === "slide") slideFailed = true;
          requeue(ev, body);
          report();
          timer = setTimeout(function () { timer = null; pump(); }, backoff(fails++));
          return;
        }
        fails = 0;
        rpcOk = true;
        rpcErr = "";
        if (ev === "slide") slideFailed = false;
        expectEcho(r.data, ev, body);
        report();
        pump();
      }
      try {
        // 자막에도 이 창의 표지를 싣는다(장은 attach 가 s.h 로 싣는다). 다른 무대 창의 방송을 이 창의 확인에 세지 않게
        var payload = ev === "caption" ? { c: body.c, h: on.hid } : ev === "poll" ? { p: body.p, h: on.hid } : body;
        var q = client.rpc("stage_publish", { p_room: cfg.room, p_key: key || "", p_event: ev, p_payload: payload });
        if (ctrl && q && typeof q.abortSignal === "function") q = q.abortSignal(ctrl.signal);
        q.then(function (r) { finish(r); }, function (err) {
          finish(null, "방송 실패: " + ((err && err.message) || String(err)));
        });
      } catch (err) {
        finish(null, "방송 실패: " + ((err && err.message) || String(err)));
      }
    }

    // 첫 방송은 복제 연결이 선 뒤에 낸다. 열 때 지금 장을 넣는다(구독이 늦어 문이 시간으로 열려도 청중이 시작 전에 머물지 않게)
    function openGate(byTime) {
      if (gateOpen || closed || !client) return;
      gateOpen = true;
      gateByTime = !!byTime;
      on.current();
      pump();
      // 하트비트의 목적이 같은 장을 다시 저장하는 것이라 같은 장 건너뛰기를 풀고 낸다
      beat = setInterval(function () {
        if (closed) return;
        lastSlideJson = "";
        on.current();
      }, T.beat);
    }

    function onSystem(ch, p) {
      if (closed || ch !== channel || !p) return;
      if (p.status === "ok") {
        if (!host || !/replication/i.test(p.message || "")) return;
        if (!gateOpen) return openGate(false);
        // 문이 시간으로 먼저 열렸거나 확인되지 않은 방송이 있으면, 그 방송은 복제 연결 전에 들어가 빠졌을 수 있다.
        // 그때는 같은 장 건너뛰기를 풀고 지금 장을 다시 낸다. 모두 확인된 뒤 다시 붙은 것이면 30초 안의 같은 장은 건너뛴다
        if (gateByTime || echoSeq > echoSeen || echoOk === false) lastSlideJson = "";
        gateByTime = false;
        on.current();
        return;
      }
      // 서버는 채널을 닫기 전에(토큰 만료, 한도 초과, 권한 회수, 복제 연결 실패) 이유를 system 으로 먼저 보낸다
      sysWhy = p.message || String(p.status || "");
    }

    function onState(ch, state, err) {
      // 버린 채널이 늦게 알려 오는 것(removeChannel 의 CLOSED 등)은 무시한다
      if (closed || ch !== channel) return;
      if (state === "SUBSCRIBED") {
        tries = 0;
        joined = true;
        chanWhy = "";
        chanHard = false;
        sysWhy = "";
        // 끊겼다 다시 붙은 것인데 그 전 방송이 아직 확인되지 않았으면, 확인될 때까지 연결됨으로 돌아가지 않는다
        if (host && everJoined && echoSeq > echoSeen && echoOk !== false) confirming = true;
        everJoined = true;
        report();
        if (host) {
          resumeEcho();
          if (confirming) armConfirm();
        } else readState();
        return;
      }
      joined = false;
      pauseEcho();
      var msg = (err && err.message) || "";
      if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
        // 라이브러리가 다시 붙는다. 그동안 이유를 알린다. 읽기 권한이 없어 가입을 거절당한 것은 저절로 낫지 않는다
        chanHard = /permission|unauthori[sz]ed|forbidden/i.test(msg);
        chanWhy = state === "TIMED_OUT" ? "청중 채널 가입 응답이 없다. 다시 붙는 중"
          : chanHard ? "청중 채널 가입이 거절됐다. setup.sql 5절의 받기 정책과 Realtime 설정을 확인한다(" + msg + ")"
          : "청중 채널 오류, 다시 붙는 중" + (msg ? "(" + msg + ")" : "");
        report();
      } else if (state === "CLOSED") {
        // 서버가 닫은 채널은 라이브러리가 다시 붙지 않는다. 새로 만든다
        chanHard = /too many|rate limit|limit exceeded/i.test(sysWhy);
        chanWhy = "서버가 청중 채널을 닫았다" + (sysWhy ? "(" + sysWhy + ")" : "") +
          (chanHard ? ". 초당 이벤트 한도를 넘었으니 STAGE_CONFIG.live 의 audience·budget 을 확인한다" : ". 다시 붙는 중");
        report();
        resubscribeLater(ch);
      }
    }

    // 다시 붙은 뒤 확인할 방송이 남지 않는 경우가 있다(놓친 것으로 이미 센 방송뿐일 때). 준비 알림을 주는 서버면 onSystem 이
    // 지금 장을 다시 내 확인이 시작된다. 알림을 안 주는 서버를 위해 READY_MS 뒤에도 재는 것이 없으면 지금 장을 내 확인한다
    function armConfirm() {
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(function () {
        confirmTimer = null;
        if (closed || !joined || !confirming || echoTimer || (slideWait && slideWait.timer)) return;
        lastSlideJson = "";
        on.current();
      }, READY_MS);
    }

    function resubscribeLater(ch) {
      channel = null;
      setTimeout(function () {
        if (closed) return;
        try { if (ch) client.removeChannel(ch); } catch (err) {}
        setAuth().then(subscribe).catch(function () { resubscribeLater(null); });
      }, backoff(tries++));
    }

    function subscribe() {
      if (closed) return;
      joined = false;
      var ch = null;
      try {
        // 무대 창은 복제 연결이 섰다는 알림을 달라고 한다(그 전에 넣은 방송은 청중에게 가지 않는다)
        var bc = host ? { self: false, ack: false, replication_ready: true } : { self: false, ack: false };
        ch = client.channel(topic, { config: { private: true, broadcast: bc } });
        channel = ch;
        ["slide", "caption", "poll"].forEach(function (ev) {
          ch.on("broadcast", { event: ev }, function (msg) { onBroadcast(ev, msg); });
        });
        ch.on("system", {}, function (p) { onSystem(ch, p); });
        ch.subscribe(function (state, err) { onState(ch, state, err); });
      } catch (err) {
        // 채널을 못 만들면(소켓이 막 끊긴 때 등) 조금 뒤 처음부터 다시 한다
        chanHard = false;
        chanWhy = "청중 채널을 못 만들었다(" + ((err && err.message) || String(err)) + "). 다시 붙는 중";
        report();
        resubscribeLater(ch);
      }
    }

    // SDK 는 고정한 판의 무결성 해시와 맞을 때만 실행한다. 못 읽으면(망, CDN, 파일이 바뀜) 간격을 늘리며 다시 읽는다.
    // 설정이 비어 있으면 다시 읽어도 소용없으니 바로 알린다
    var sdkTries = 0;
    function start() {
      if (closed) return;
      if (!cfg.url || !apiKey) return on.status("offline", "STAGE_CONFIG.live 에 url 과 publishableKey 가 없다");
      on.status("connecting");
      var integrity = "sdkIntegrity" in cfg ? cfg.sdkIntegrity : cfg.sdkUrl ? "" : SUPABASE_SRI;
      window.StageLoad(cfg.sdkUrl || SUPABASE_UMD, integrity).then(function () {
        if (closed) return;
        try {
          client = window.supabase.createClient(cfg.url, apiKey, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
          });
        } catch (err) {
          return on.status("offline", "Supabase 연결을 못 만들었다. STAGE_CONFIG.live 의 url 과 키를 확인한다(" + ((err && err.message) || String(err)) + ")");
        }
        return setAuth().then(function () {
          if (host) setTimeout(function () { openGate(true); }, READY_MS);
          else watchReturn();
          subscribe();
        });
      }, function () {
        on.status("offline", "SDK 를 못 읽었다(망이나 CDN, 또는 파일이 바뀌어 무결성 확인 실패). 다시 시도한다");
        setTimeout(start, backoff(sdkTries++));
      }).catch(function (err) {
        // 위 단계 안에서 예상 밖 예외가 나도 조용히 묻히지 않게 상태로 알린다
        on.status("offline", "Supabase 연결 준비 중 오류: " + ((err && err.message) || String(err)));
      });
    }
    start();

    return {
      send: function (m) {
        // 청중은 채널로 보낼 권한이 없다(hello 도 보내지 않는다. 지금 상태는 readState 가 읽는다). 표만 stage_vote 함수로 낸다
        if (!host) {
          if (m.t === "vote") vote(m);
          return;
        }
        if (m.t === "poll" && m.p) {
          pendingPoll = { p: m.p };
          watchTally(m.p);
          return pump();
        }
        if (m.t !== "slide" && m.t !== "caption") return;
        if (m.t === "caption") {
          putCaption(m.c, false);
          return pump();
        }
        var j = JSON.stringify(m.s);
        // 다시 붙을 때마다 같은 장을 또 보내면, 한도로 끊겼다 붙는 동안 방송이 되먹임된다. 30초 안에 보냈거나 보내는 중인
        // 같은 장은 건너뛴다. 그때 그 뒤에 쌓인 다른 장은 지운다(다음, 다음, 이전으로 되돌아온 넘김이 대기 장에 묻히지 않게).
        // 앞선 장 방송이 실패했으면 건너뛰지 않는다(다시 보내야 한다)
        if (!slideFailed && j === lastSlideJson && mono() - lastSlideAt < 30000) {
          if (pendingSlide && JSON.stringify(pendingSlide.s) !== j) pendingSlide = null;
          return;
        }
        pendingSlide = { s: m.s };
        pump();
      },
      close: function () {
        closed = true;
        clearTimeout(timer);
        clearTimeout(echoTimer);
        clearTimeout(probe);
        clearTimeout(confirmTimer);
        clearTimeout(readTimer);
        clearInterval(tallyTimer);
        if (slideWait) clearTimeout(slideWait.timer);
        clearInterval(beat);
        if (client && channel) client.removeChannel(channel);
      }
    };
  }

  // ── 붙이기 ────────────────────────────────────────────────────────

  var VOTER_RE = /^[A-Za-z0-9_-]{8,64}$/;

  // 이 폰의 표지. 새로 고치거나 다시 붙어도 같은 값이라 집계가 한 사람을 두 번 세지 않는다.
  // 사생활 창이나 저장소를 지운 폰은 새 표지가 된다(서버는 표지만 보고 사람을 모른다. 한 사람 한 표는 폰 한 대 한 표다)
  function voterId() {
    var v = "";
    try { v = localStorage.getItem("stage-voter") || ""; } catch (err) {}
    if (!VOTER_RE.test(v)) {
      v = "";
      var c = window.crypto;
      if (c && typeof c.getRandomValues === "function") {
        var a = new Uint8Array(12);
        c.getRandomValues(a);
        for (var i = 0; i < a.length; i++) v += ("0" + a[i].toString(16)).slice(-2);
      } else {
        while (v.length < 24) v += Math.random().toString(36).slice(2);
        v = v.slice(0, 24);
      }
      try { localStorage.setItem("stage-voter", v); } catch (err) {}
    }
    return v;
  }

  function attach(stage, cfg, opts) {
    cfg = Object.assign({ room: stage.id }, cfg || {});
    // relay 가 덱도 같이 내주면 주소를 비워 두거나 "auto" 로 둔다: 지금 주소의 /ws 로 붙는다
    if (cfg.transport !== "supabase" && (!cfg.url || cfg.url === "auto")) {
      cfg.url = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws";
    }
    var role = opts.role;
    var listeners = { status: [], caption: [], slide: [], count: [], warn: [] };
    // 이 무대 창의 표지. 장 방송에 실어 보내 같은 방에 다른 무대 창(다른 기기나 브라우저)이 방송하는지 가린다
    var hid = role === "host" ? Math.random().toString(36).slice(2, 10) : "";
    var voter = role === "audience" ? voterId() : "";
    function storedVote(poll) {
      try { return localStorage.getItem("stage-vote:" + cfg.room + ":" + poll) || ""; } catch (err) { return ""; }
    }
    var lastLocalAt = 0;  // 이 브라우저에서 마지막으로 넘긴 때(발표자 창에서 넘긴 것 포함)
    var foreignAt = 0;    // 다른 무대 창이 다른 장을 방송한 것을 마지막으로 본 때
    var foreignTimer = null;
    var keyDropped = false;
    var api = {
      role: role,
      status: "connecting",
      why: "",
      warn: "",
      latest: null,
      following: true,
      on: function (ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); },
      sendCaption: function (c) { if (role === "host") t.send({ t: "caption", c: c }); },
      // 갈림길 표. poll 은 지금 열리거나 닫힌 poll, tally 는 무대 창이 받은 마지막 집계, ballot 은 청중의 poll 마다 표 상태
      poll: null,
      tally: null,
      ballot: {},
      openPoll: function (id, choices) {
        if (role !== "host") return;
        api.poll = { id: String(id), choices: (choices || []).map(String), open: true };
        t.send({ t: "poll", p: api.poll });
      },
      closePoll: function (id) {
        if (role !== "host" || !api.poll || api.poll.id !== id || !api.poll.open) return;
        api.poll = { id: api.poll.id, choices: api.poll.choices, open: false };
        t.send({ t: "poll", p: api.poll });
      },
      vote: function (poll, choice) {
        if (role !== "audience") return;
        api.ballot[poll] = { choice: choice, state: "sent" };
        try { localStorage.setItem("stage-vote:" + cfg.room + ":" + poll, choice); } catch (err) {}
        t.send({ t: "vote", poll: poll, choice: choice, voter: voter });
        fire("ballot", poll, api.ballot[poll]);
      },
      follow: function (on) {
        api.following = on;
        if (on && api.latest) stage.apply(api.latest, { source: "remote" });
      }
    };
    function fire(ev, a, b) {
      (listeners[ev] || []).forEach(function (cb) {
        try { cb(a, b); } catch (err) { console.error("[live]", err); }
      });
    }
    function hostSlide(st) {
      var s = Object.assign({}, st);
      s.h = hid;
      return { t: "slide", s: s };
    }
    // 다른 무대 창이 이 창이 마지막으로 넘긴 뒤에 다른 장을 냈으면, 이 창은 스스로(하트비트, 다시 붙음, 회복 탐침) 장을 내지 않는다.
    // 남겨 둔 리허설 창이 발표 중인 창의 청중을 끌어가지 않게 한다. 이 창에서 넘기면 다시 이 창이 낸다
    function quiet() { return foreignAt > lastLocalAt; }
    function foreignSlide(s) {
      if (role !== "host" || !s || s.h === hid) return;
      var cur = stage.state();
      // 같은 장이면(같은 브라우저의 무대 창 둘이 함께 넘기는 경우) 끼어든 것이 아니다. 그 경우는 발표자 창이 무대 창 수로 알린다
      if (s.id === cur.id && s.step === cur.step) return;
      foreignAt = mono();
      if (!api.warn) {
        api.warn = "다른 무대 창(다른 기기나 브라우저)이 이 방에 다른 장을 방송했다. 그 창을 닫는다";
        fire("warn", api.warn);
      }
      clearTimeout(foreignTimer);
      foreignTimer = setTimeout(function () {
        api.warn = "";
        fire("warn", "");
      }, FOREIGN_MS);
      return true;
    }
    var handlers = {
      hid: hid,
      quiet: quiet,
      foreign: foreignSlide,
      // 키가 거절되면(틀린 키, 방 패턴, 만료) 저장된 키를 버린다. 무대 창을 새로 고치면 키를 다시 묻는다.
      // 발표 중에 입력 칸을 바로 띄우면 프로젝터 화면을 덮으니 띄우지는 않는다
      keyRejected: function () {
        if (keyDropped || role !== "host") return;
        keyDropped = true;
        if (typeof stage.forgetHostKey === "function") stage.forgetHostKey();
      },
      status: function (s, why) {
        if (s === api.status && (why || "") === api.why) return;
        api.status = s;
        api.why = why || "";
        fire("status", s, why);
      },
      // 무대 창의 지금 장을 내보낸다(문을 열 때, 장이 그대로인 채 오래 지날 때)
      current: function () {
        if (role === "host" && !quiet()) t.send(hostSlide(stage.state()));
      },
      joined: function () {
        if (role === "host") {
          if (!quiet()) t.send(hostSlide(stage.state()));
          // 다시 붙으면(relay 를 다시 띄운 경우 포함) 지금 poll 을 다시 알린다. 청중은 그것을 받고 제 표를 다시 낸다
          if (api.poll && !quiet()) t.send({ t: "poll", p: api.poll });
        } else t.send({ t: "hello" });
      },
      message: function (m) {
        if (m.t === "slide" && m.s) {
          if (role !== "audience") return foreignSlide(m.s);
          api.latest = m.s;
          if (api.following) stage.apply(m.s, { source: "remote" });
          fire("slide", m.s);
        } else if (m.t === "captions" && Array.isArray(m.list)) {
          if (role === "audience" && m.list.length) fire("caption", m.list[m.list.length - 1], { replay: true });
        } else if (m.t === "caption" && m.c) {
          if (role === "audience") fire("caption", m.c);
        } else if (m.t === "hello") {
          if (role === "host" && !quiet()) t.send(hostSlide(stage.state()));
        } else if (m.t === "count") {
          fire("count", m.n);
        } else if (m.t === "poll" && m.p && typeof m.p.id === "string") {
          if (role !== "audience") return;
          api.poll = m.p;
          // 이 폰이 이 poll 에 낸 표가 있으면(새로 고침, 다시 붙음, relay 재시작) 다시 낸다. 같은 표지라 한 표로 센다
          var mine = (api.ballot[m.p.id] && api.ballot[m.p.id].choice) || storedVote(m.p.id);
          if (m.p.open && mine && Array.isArray(m.p.choices) && m.p.choices.indexOf(mine) >= 0) {
            api.ballot[m.p.id] = { choice: mine, state: "sent" };
            t.send({ t: "vote", poll: m.p.id, choice: mine, voter: voter });
          }
          fire("poll", m.p);
        } else if (m.t === "tally" && typeof m.poll === "string") {
          if (role !== "host") return;
          api.tally = { poll: m.poll, counts: m.counts || {}, n: Number(m.n) || 0 };
          fire("tally", api.tally);
        } else if ((m.t === "voted" || m.t === "vote-no") && typeof m.poll === "string") {
          if (role !== "audience") return;
          var b = api.ballot[m.poll] || {};
          api.ballot[m.poll] = m.t === "voted" ? { choice: m.choice, state: "ok" } : { choice: b.choice, state: "no", why: m.why };
          if (m.t === "vote-no") {
            try { localStorage.removeItem("stage-vote:" + cfg.room + ":" + m.poll); } catch (err) {}
          }
          fire("ballot", m.poll, api.ballot[m.poll]);
        }
      }
    };
    var make = cfg.transport === "supabase" ? supabaseTransport : relayTransport;
    var t = make(cfg, role, opts.key, handlers);

    if (role === "host") {
      stage.onChange(function (st, source) {
        if (source === "remote" || source === "init") return;
        lastLocalAt = mono();
        t.send(hostSlide(st));
      });
      // 발표자 창에서 BroadcastChannel 로 넘어온 자막을 그대로 방송한다
      stage.onCaptionLocal = function (c) { api.sendCaption(c); };
      var lastCount = null;
      var presence = function () {
        var m = { t: "presence", status: api.status };
        if (api.why) m.why = api.why;
        // 끊긴 동안 끊기기 전 청중 수를 붙이면 몇 명이 붙어 있는 것처럼 보인다
        if (lastCount !== null && api.status === "online") m.audience = lastCount;
        if (api.warn) m.warn = api.warn;
        stage.postLocal(m);
      };
      api.on("count", function (n) { lastCount = n; presence(); });
      api.on("status", function () { presence(); });
      api.on("warn", function () { presence(); });
      // 발표자 창은 몇 초마다 묻는다. 답은 방송 키로 연 무대 창만 한다(키 없이 다시 연 무대 창은 답하지 않아 발표자 창이 알아챈다)
      stage.onPresenceRequest = presence;
      // 무대 창을 닫거나 새로 고치면 발표자 창에 바로 알린다. 새로 고친 것이면 다음 물음에 다시 답한다
      window.addEventListener("pagehide", function () {
        stage.postLocal({ t: "presence", status: "offline", gone: true, why: "무대 창이 닫혔다(새로 고치는 중이면 곧 돌아온다)" });
      });
    }
    stage.live = api;
    // 갈림길 장(branch.js)이 덱에 있으면 표를 잇는다. branch.js 는 덱이 stage.js 뒤에 싣는다
    if (window.StageBranch && typeof window.StageBranch.bindLive === "function") {
      try { window.StageBranch.bindLive(stage, api); } catch (err) { console.error("[live] branch", err); }
    }
    return api;
  }

  window.StageLive = { attach: attach };
})();
