/*
  Prior-Art Radar 덱의 JS 장면(engine/scene.js 의 DeckScene.define).
  radar: 표지와 맺음의 레이더. 모든 도형을 원의 중심 (cx, cy) 를 기준으로 캔버스에 직접 그린다.
  빔은 중심에서 뻗고 중심을 축으로 돈다(2026-11-25 구엔진 판에서 CSS transform-origin 이 어긋나 꼭짓점이 800px 까지 떠돌았던 일을 구조로 막는다).
  - 비트 0: 고리와 십자선이 켜진다. 비트 1: 점이 켜진다(안쪽 = 같은 분야, 가장자리 = 다른 분야).
  - 빔은 비트마다 한 바퀴 돌고 정지 각도에 선다. 머무는 동안은 멈춘다.
  - 맺음(data-radar="rim")은 가장자리 점 하나만 강조색으로 남는다.
*/
(function () {
  "use strict";
  if (!window.DeckScene) return;

  var TAU = Math.PI * 2;
  var STILL_ANGLE = -0.62;           // 정지 화면의 빔 각도(라디안, 오른쪽 위)

  function cssVar(el, name, fallback) {
    var v = getComputedStyle(el).getPropertyValue(name).trim();
    return v || fallback;
  }
  function c01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // 고정 씨앗의 점 배치(되감아도 같은 자리)
  function blips(seed) {
    var out = [];
    var s = seed >>> 0;
    function rnd() { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 10000) / 10000; }
    for (var i = 0; i < 9; i++) out.push({ a: rnd() * TAU, r: 0.16 + rnd() * 0.30, kind: "same" });
    for (var j = 0; j < 7; j++) out.push({ a: rnd() * TAU, r: 0.74 + rnd() * 0.20, kind: "other" });
    return out;
  }

  DeckScene.define("radar", {
    setup: function (ctx) {
      var el = ctx.el;
      var g = ctx.canvas();
      var cx = parseFloat(el.getAttribute("data-radar-x") || "1300");
      var cy = parseFloat(el.getAttribute("data-radar-y") || "540");
      var R = parseFloat(el.getAttribute("data-radar-r") || "400");
      var mode = el.getAttribute("data-radar") || "cover";
      var pts = blips(20261207);
      var rimPick = 3;               // 맺음에서 남는 가장자리 점(다른 분야 점 가운데 하나)
      var angle = STILL_ANGLE;
      var accent = cssVar(el, "--accent", "#58B78F");
      var fg = cssVar(el, "--fg", "#FAFAFA");

      function draw(s) {
        g.clearRect(0, 0, 1920, 1080);
        var kRing = s.k(0, 0.1, 1.2);
        var kDots = s.k(1, 0.05, 0.9);
        if (kRing <= 0) return;
        g.save();
        g.translate(cx, cy);
        // 고리 넷과 십자선
        g.lineWidth = 1.5;
        for (var i = 1; i <= 4; i++) {
          g.beginPath();
          g.strokeStyle = "rgba(250,250,250," + (i === 2 ? 0.30 : 0.16) * kRing + ")";
          g.arc(0, 0, R * i / 4, 0, TAU);
          g.stroke();
        }
        g.strokeStyle = "rgba(250,250,250," + 0.10 * kRing + ")";
        g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.moveTo(0, -R); g.lineTo(0, R); g.stroke();
        // 빔: 중심에서 뻗는 부채꼴, 뒤로 갈수록 옅다(원뿔 그라디언트의 중심 = 원의 중심)
        var trail = 1.05;
        var grad = g.createConicGradient(angle - trail, 0, 0);
        grad.addColorStop(0, "rgba(88,183,143,0)");
        grad.addColorStop(trail / TAU * 0.999, "rgba(88,183,143," + 0.42 * kRing + ")");
        grad.addColorStop(trail / TAU, "rgba(88,183,143,0)");
        g.fillStyle = grad;
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, angle - trail, angle); g.closePath(); g.fill();
        g.strokeStyle = accent; g.globalAlpha = 0.85 * kRing; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(angle) * R, Math.sin(angle) * R); g.stroke();
        g.globalAlpha = 1;
        // 점: 빔이 지나간 직후 밝고 천천히 옅어진다(각도의 순수 함수)
        for (var j = 0; j < pts.length; j++) {
          var p = pts[j];
          var behind = ((angle - p.a) % TAU + TAU) % TAU;          // 빔이 지나간 뒤 각도
          var glow = Math.exp(-behind / 1.6);
          var x = Math.cos(p.a) * R * p.r, y = Math.sin(p.a) * R * p.r;
          var other = p.kind === "other";
          var keep = mode !== "rim" || (other && j === 9 + rimPick);
          var a = kDots * (keep ? (0.45 + 0.55 * glow) : 0.22);
          g.beginPath();
          g.fillStyle = other && keep ? accent : fg;
          g.globalAlpha = a;
          g.arc(x, y, other ? 7 : 5, 0, TAU);
          g.fill();
          if (other && keep && mode === "rim") {
            g.globalAlpha = kDots * 0.35;
            g.lineWidth = 2; g.strokeStyle = accent;
            g.beginPath(); g.arc(x, y, 22, 0, TAU); g.stroke();
          }
        }
        g.globalAlpha = 1;
        // 가운데: 내 특허
        g.fillStyle = fg;
        g.beginPath(); g.arc(0, 0, 9 * kRing, 0, TAU); g.fill();
        g.restore();
      }

      return {
        update: function (s) {
          // 빔은 비트마다 중심을 축으로 한 바퀴 돌고 정지 각도에 내려앉는다. 머무는 동안은 멈춘다(원리 A07, 12/3 사용자 결정).
          // 각도는 비트 진행도의 순수 함수라 즉시 그림(내보내기)과 재생 끝 화면이 같다(R1)
          if (s.still || s.reduced) angle = STILL_ANGLE;
          else {
            var turns = s.k(0, 0, 1.4, "out3") + s.k(1, 0, 1.2, "out3");
            angle = STILL_ANGLE - TAU * (2 - turns);
          }
          draw(s);
        },
        dispose: function () {}
      };
    }
  });

  /*
    pull: 대표 사례. 고리 = 단어 검색 순위의 로그 눈금(가운데 1위, 가장자리 539,602위).
    거리 r(rank) = R * log10(rank + 1) / log10(539,603). 각도는 보기 좋게 고른 값이고 뜻이 없다.
    비트 0 고리, 1 상위 10건과 가장자리의 Varonis 점(228,653위), 2 다리 특허와 선 셋, 3 점이 선을 따라 8위 고리로 들어온다.
    모든 위치는 비트 진행도의 순수 함수(R1). 글은 HTML 이 같은 좌표에 놓는다(이 함수와 parts/07-pull.html 의 숫자를 같이 고친다).
  */
  DeckScene.define("pull", {
    setup: function (ctx) {
      var el = ctx.el;
      var g = ctx.canvas();
      var cx = 1150, cy = 640, R = 355, LOGN = Math.log10(539603);
      var accent = cssVar(el, "--accent", "#58B78F");
      function rr(rank) { return R * Math.log10(rank + 1) / LOGN; }
      function at(rank, deg) { var a = deg * Math.PI / 180, r = rr(rank); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }
      var top10 = [[1, -150], [2, -60], [3, 40], [4, 160], [5, 100], [6, -20], [7, 200], [9, 130], [10, 70]];
      var V0 = at(228653, 20), V1 = at(8, 20);
      var B = [cx + Math.cos(-25 * Math.PI / 180) * 440, cy + Math.sin(-25 * Math.PI / 180) * 440];
      var S1 = at(1, -150), S2 = at(2, -60);

      function line(a, b, k, color, w) {
        if (k <= 0) return;
        g.strokeStyle = color; g.lineWidth = w;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); g.stroke();
      }
      function dot(p, r, color, alpha) {
        g.globalAlpha = alpha; g.fillStyle = color;
        g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); g.globalAlpha = 1;
      }

      function draw(s) {
        g.clearRect(0, 0, 1920, 1080);
        var k0 = s.k(0, 0.05, 1.0, "out3");
        var k1 = s.k(1, 0, 0.8, "out3");
        var k2a = s.k(2, 0.15, 0.75, "out3");
        var k2b = s.k(2, 0.35, 0.95, "out3");
        var k2c = s.k(2, 0.55, 1.15, "out3");
        var k3 = s.k(3, 0.15, 1.35, "io3");
        if (k0 <= 0) return;
        // 상위 10건 원판: 사람들이 실제로 읽는 자리
        g.globalAlpha = 0.16 * k0; g.fillStyle = accent;
        g.beginPath(); g.arc(cx, cy, rr(10), 0, TAU); g.fill(); g.globalAlpha = 1;
        // 고리: 10, 100, 1,000, 10,000, 100,000 위, 가장자리
        [10, 100, 1000, 10000, 100000].forEach(function (n, i) {
          g.strokeStyle = "rgba(250,250,250," + (i === 0 ? 0.42 : 0.17) * k0 + ")";
          g.lineWidth = i === 0 ? 1.6 : 1.2;
          g.beginPath(); g.arc(cx, cy, rr(n), 0, TAU); g.stroke();
        });
        g.setLineDash([3, 7]);
        g.strokeStyle = "rgba(250,250,250," + 0.22 * k0 + ")"; g.lineWidth = 1.2;
        g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
        g.setLineDash([]);
        // 가운데: 조사한 특허
        dot([cx, cy], 9, "#FAFAFA", k0);
        // 상위 10건 점
        top10.forEach(function (t) { dot(at(t[0], t[1]), t[0] <= 2 ? 6 : 4, "#D4D4D8", (t[0] <= 2 ? 0.95 : 0.55) * k1); });
        // 다리 특허와 선 셋
        if (k2a > 0) {
          g.globalAlpha = k2a; g.strokeStyle = "#D4D4D8"; g.lineWidth = 2;
          g.strokeRect(B[0] - 11, B[1] - 11, 22, 22); g.globalAlpha = 1;
        }
        line(B, S1, k2b, "rgba(212,212,216,.55)", 1.6);
        line(B, S2, k2b, "rgba(212,212,216,.55)", 1.6);
        var V = [V0[0] + (V1[0] - V0[0]) * k3, V0[1] + (V1[1] - V0[1]) * k3];
        line(B, V, k2c, accent, 2.2);
        // Varonis: 처음 자리에 남는 흔적, 그리고 움직이는 점
        if (k1 > 0) {
          g.globalAlpha = k1 * (0.35 + 0.65 * (1 - k3));
          g.strokeStyle = accent; g.lineWidth = 1.6;
          g.beginPath(); g.arc(V0[0], V0[1], 11, 0, TAU); g.stroke(); g.globalAlpha = 1;
          if (k3 > 0) {
            g.setLineDash([2, 6]); g.strokeStyle = "rgba(88,183,143,.5)"; g.lineWidth = 1.4;
            g.beginPath(); g.moveTo(V0[0], V0[1]); g.lineTo(V[0], V[1]); g.stroke(); g.setLineDash([]);
          }
          dot(V, 9, accent, k1);
        }
      }
      return { update: function (s) { draw(s); }, dispose: function () {} };
    }
  });
})();
