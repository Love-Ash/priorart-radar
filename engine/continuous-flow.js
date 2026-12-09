(function () {
  "use strict";
  // 2026-11-29 확장: 렌더러가 위치·반경·색·강도를 옵션으로 받는다. 옵션이 없으면 11/11 값 그대로라 DeckFlow.create 결과는 같다.
  // 장면 층 어댑터(engine/flow-scenes.js)가 DeckFlow.renderers 와 DeckFlow.palette 를 써서 아무 장에나 붙인다.
  const TAU = Math.PI * 2;
  const PERIOD = 24;
  const colors = { ink: "#142d41", cyan: "#79d9d0", gold: "#e8c17c", muted: "#a8c1ce" };
  const mix = (a, b, p) => a + (b - a) * p;
  const phase = (time, period, offset = 0) => ((time / period + offset) % 1 + 1) % 1;

  // 항로 장면의 기본 색. 그라디언트는 [위치, 색] 목록이다. 값은 11/11 하드코딩 그대로다
  const NETWORK_PALETTE = {
    primary: colors.gold,
    secondary: colors.cyan,
    head: "#edf9f7",
    halo: [[0, "rgba(61,139,159,0)"], [0.72, "rgba(68,159,181,.12)"], [0.79, "rgba(126,213,222,.21)"], [0.82, "rgba(68,159,181,.04)"], [1, "rgba(68,159,181,0)"]],
    ocean: [[0, "#1d4b60"], [0.65, "#123246"], [1, "#081b2b"]],
    shade: [[0, "rgba(0,10,20,0)"], [0.72, "rgba(0,10,20,.14)"], [1, "rgba(0,10,20,.78)"]],
    sweep: "rgba(121,217,208,.035)",
    sweepClear: "rgba(121,217,208,0)",
    grid: "rgba(161,201,210,.16)",
    rim: "rgba(158,208,219,.32)",
    pulse: "232,193,124",
    portRing: "#0c2233",
    leader: "rgba(191,215,225,.46)",
    outline: "rgba(3,16,27,.92)",
    label: "#e0edf1",
    code: "#87a6b8",
    font: "'NanumSquare Neo'",
    mono: "'JetBrains Mono'"
  };

  // 곡면 장면의 기본 색. 셰이더 색은 0~1 RGB 세 값이다
  const FIELD_PALETTE = {
    lane: "#a6e8e5",
    laneHi: "#ffe0a3",
    guide: "rgba(190,236,233,.12)",
    guideHi: "rgba(255,224,163,.30)",
    head: "#d4f4f0",
    headHi: "#ffe5b3",
    floor: [[0, "rgba(37,91,116,.13)"], [1, "rgba(37,91,116,0)"]],
    base: [0.008, 0.020, 0.024],
    key: [0.68, 0.85, 0.89],
    strip: [0.72, 0.85, 0.87],
    fill: [0.25, 0.46, 0.50],
    fres: [0.20, 0.37, 0.40]
  };

  function line(ctx, points, color, width) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function circle(ctx, x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function stops(gradient, list) {
    list.forEach(s => gradient.addColorStop(s[0], s[1]));
    return gradient;
  }

  // view.lon(가운데 경도), view.tilt(기울기). 기본 65, 18 은 globe-land.svg 를 구운 투영과 같다
  function earthPoint(coordinate, view) {
    const lon0 = view ? view.lon : 65;
    const tiltDeg = view ? view.tilt : 18;
    const lon = (coordinate[0] - lon0) * Math.PI / 180;
    const lat = coordinate[1] * Math.PI / 180;
    const tilt = tiltDeg * Math.PI / 180;
    return {
      x: Math.cos(lat) * Math.sin(lon),
      y: -(Math.cos(tilt) * Math.sin(lat) - Math.sin(tilt) * Math.cos(lat) * Math.cos(lon)),
      z: Math.sin(tilt) * Math.sin(lat) + Math.cos(tilt) * Math.cos(lat) * Math.cos(lon)
    };
  }

  function arcPoint(a, b, p, height, geo) {
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    const omega = Math.acos(dot);
    const divisor = Math.sin(omega);
    const first = Math.abs(divisor) < 0.00001 ? 1 - p : Math.sin((1 - p) * omega) / divisor;
    const second = Math.abs(divisor) < 0.00001 ? p : Math.sin(p * omega) / divisor;
    const R = geo ? geo.r : 390;
    const cx = geo ? geo.cx : 1270;
    const cy = geo ? geo.cy : 575;
    const radius = R * (1 + Math.sin(Math.PI * p) * height);
    return { x: cx + radius * (a.x * first + b.x * second), y: cy + radius * (a.y * first + b.y * second), z: a.z * first + b.z * second };
  }

  // options.geo {cx, cy, r}, options.view {lon, tilt}(바꾸면 다음 프레임에 경로를 다시 계산), options.palette(덮어쓸 색만),
  // options.state {density, intensity[경로별 0~1], reveal[경로별 그려진 비율 0~1], focus[경로별 강조 0~1]}. 모두 그리는 중에 바꿔도 된다.
  // options.land 가 없으면 지도 그림 대신 위경도 격자를 직접 그린다(격자는 view 를 따라 돈다)
  function networkRenderer(ctx, options) {
    const geo = options.geo || { cx: 1270, cy: 575, r: 390 };
    const view = options.view || { lon: 65, tilt: 18 };
    const pal = Object.assign({}, NETWORK_PALETTE, options.palette || {});
    const state = options.state || {};
    let viewKey = "";
    let ports = [];
    let routes = [];
    let paths = [];
    function project() {
      ports = options.ports.map(port => Object.assign({}, port, { point: earthPoint(port.coordinate, view) }));
      routes = options.routes.map(route => Object.assign({}, route, { a: ports[route.from].point, b: ports[route.to].point }));
      paths = routes.map(route => Array.from({ length: 121 }, (_, i) => arcPoint(route.a, route.b, i / 120, route.height, geo)));
      viewKey = view.lon + "," + view.tilt + "," + geo.cx + "," + geo.cy + "," + geo.r;
    }
    project();
    let surface;
    let earth;
    let landReady = Promise.resolve();
    if (options.land) {
      const land = new Image();
      land.src = options.land;
      landReady = land.decode().then(() => createImageBitmap(land)).then(bitmap => { surface = bitmap; });
    }
    const earthReady = options.texture ? (async () => {
      const image = new Image();
      image.src = options.texture;
      await image.decode();
      earth = await createImageBitmap(image);
    })() : Promise.resolve();
    const ready = Promise.all([landReady, earthReady]);

    // 지도 그림이 없을 때 쓰는 격자. 경선 12개, 위선 5개, 뒤쪽 반구는 그리지 않는다
    function graticule() {
      const R = geo.r;
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 0.9;
      const draw = list => {
        ctx.beginPath();
        let pen = false;
        list.forEach(c => {
          const q = earthPoint(c, view);
          if (q.z < 0) { pen = false; return; }
          const x = geo.cx + q.x * R;
          const y = geo.cy + q.y * R;
          if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          pen = true;
        });
        ctx.stroke();
      };
      for (let lon = -180; lon < 180; lon += 30) draw(Array.from({ length: 61 }, (_, i) => [lon, -90 + i * 3]));
      for (let lat = -60; lat <= 60; lat += 30) draw(Array.from({ length: 121 }, (_, i) => [-180 + i * 3, lat]));
      ctx.beginPath();
      ctx.arc(geo.cx, geo.cy, R - 0.7, 0, TAU);
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // options.labels === "auto"(장면 층 어댑터가 켠다): 지점 이름을 pal.labelSize, 영문 코드를 pal.codeSize 로 쓰고,
    // 지정 위치와 지점 둘레 여덟 방향 가운데 노선·다른 지점·이미 놓은 이름·화면 가장자리와 가장 덜 겹치는 자리에 둔다.
    // 시점이 도는 동안 자리가 매 프레임 튀지 않게, 지금 자리가 최선보다 1.5점 이상 나쁠 때만 옮긴다. 기본(옛 create)은 지정 위치 그대로다
    const autoLabels = options.labels === "auto";
    const labelChoice = {};
    function labelBoxes(p, wn, wc) {
      const L = pal.labelSize || 22;
      const C = pal.codeSize || 15;
      const w = Math.max(wn, wc);
      const h = L + 4 + C;
      const out = [];
      const dir = p.port.label[0] < 0 ? -1 : 1;
      const tx = p.x + p.port.label[0];
      const ty = p.y + p.port.label[1];
      out.push({ left: dir > 0 ? tx : tx - w, top: ty - 0.8 * L, w, h, align: dir > 0 ? "left" : "right", leader: true, cost: 0 });
      for (let k = 0; k < 8; k += 1) {
        const a = k * Math.PI / 4;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const bx = p.x + ca * (16 + w / 2);
        const by = p.y + sa * (16 + h / 2);
        out.push({ left: bx - w / 2, top: by - h / 2, w, h, align: ca > 0.3 ? "left" : ca < -0.3 ? "right" : "center", leader: false, cost: 0.6 });
      }
      return out;
    }
    function boxScore(b, p, all, done) {
      const pad = 10;
      const x0 = b.left - pad, x1 = b.left + b.w + pad, y0 = b.top - pad, y1 = b.top + b.h + pad;
      let s = b.cost;
      paths.forEach((path, r) => {
        const reveal = state.reveal ? state.reveal[r] : 1;
        if (reveal <= 0.001) return;
        const n = Math.round(reveal * 120);
        for (let i = 0; i <= n; i += 1) {
          const q = path[i];
          if (q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1) s += 1;
        }
      });
      all.forEach(o => { if (o !== p && o.x > x0 - 6 && o.x < x1 + 6 && o.y > y0 - 6 && o.y < y1 + 6) s += 20; });
      if (p.x > b.left - 4 && p.x < b.left + b.w + 4 && p.y > b.top - 4 && p.y < b.top + b.h + 4) s += 20;
      done.forEach(d => { if (b.left < d.left + d.w + 12 && b.left + b.w + 12 > d.left && b.top < d.top + d.h + 8 && b.top + b.h + 8 > d.top) s += 40; });
      if (b.left < 16 || b.left + b.w > 1904 || b.top < 16 || b.top + b.h > 1064) s += 100;
      return s;
    }
    function drawLabels(list) {
      const L = pal.labelSize || 22;
      const C = pal.codeSize || 15;
      const done = [];
      const report = [];
      list.forEach(p => {
        ctx.font = "700 " + L + "px " + pal.font;
        const wn = ctx.measureText(p.port.name).width;
        ctx.font = C + "px " + pal.mono;
        const wc = ctx.measureText(p.port.code).width;
        const boxes = labelBoxes(p, wn, wc);
        const scores = boxes.map(b => boxScore(b, p, list, done));
        let best = 0;
        scores.forEach((v, k) => { if (v < scores[best]) best = k; });
        const prev = labelChoice[p.port.name];
        const pick = prev !== undefined && scores[prev] <= scores[best] + 1.5 ? prev : best;
        labelChoice[p.port.name] = pick;
        const b = boxes[pick];
        done.push(b);
        report.push({ name: p.port.name, left: b.left, top: b.top, w: b.w, h: b.h, size: L, codeSize: C, score: scores[pick] - b.cost });
        const tx = b.align === "left" ? b.left : b.align === "right" ? b.left + b.w : b.left + b.w / 2;
        ctx.globalAlpha = p.front;
        if (b.leader) {
          const dir = b.align === "left" ? 1 : -1;
          line(ctx, [{ x: p.x + 8 * dir, y: p.y }, { x: tx - dir * 9, y: b.top + 0.8 * L - 7 }], pal.leader, 1);
        }
        ctx.textAlign = b.align;
        ctx.save();
        ctx.strokeStyle = pal.outline;
        ctx.lineJoin = "round";
        ctx.font = "700 " + L + "px " + pal.font;
        ctx.lineWidth = 4.5;
        ctx.fillStyle = pal.label;
        ctx.strokeText(p.port.name, tx, b.top + 0.8 * L);
        ctx.fillText(p.port.name, tx, b.top + 0.8 * L);
        ctx.font = C + "px " + pal.mono;
        ctx.fillStyle = pal.code;
        ctx.lineWidth = 3.5;
        ctx.strokeText(p.port.code, tx, b.top + L + 4 + 0.8 * C);
        ctx.fillText(p.port.code, tx, b.top + L + 4 + 0.8 * C);
        ctx.restore();
        ctx.globalAlpha = 1;
      });
      return report;
    }

    function render(time) {
      if (viewKey !== view.lon + "," + view.tilt + "," + geo.cx + "," + geo.cy + "," + geo.r) project();
      const cx = geo.cx;
      const cy = geo.cy;
      const R = geo.r;
      const s = R / 390;
      const density = state.density === undefined ? 1 : state.density;
      const glow = stops(ctx.createRadialGradient(cx, cy - 5 * s, 280 * s, cx, cy, 515 * s), pal.halo);
      circle(ctx, cx, cy, 515 * s, glow);
      const ocean = stops(ctx.createRadialGradient(cx - 150 * s, cy - 205 * s, 20 * s, cx + 50 * s, cy + 45 * s, 460 * s), pal.ocean);
      circle(ctx, cx, cy, R, ocean);
      if (earth) {
        ctx.drawImage(earth, cx - R, cy - R, R * 2, R * 2);
        ctx.globalAlpha = 0.18;
      }
      if (surface) ctx.drawImage(surface, cx - R, cy - R, R * 2, R * 2);
      else graticule();
      ctx.globalAlpha = 1;
      const shade = stops(ctx.createRadialGradient(cx - 140 * s, cy - 155 * s, 180 * s, cx + 30 * s, cy + 15 * s, 430 * s), pal.shade);
      circle(ctx, cx, cy, R, shade);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R - 1, 0, TAU);
      ctx.clip();
      const angle = phase(time, 12) * TAU;
      const sweep = ctx.createConicGradient(angle, cx, cy);
      sweep.addColorStop(0, pal.sweep);
      sweep.addColorStop(0.11, pal.sweepClear);
      sweep.addColorStop(1, pal.sweepClear);
      circle(ctx, cx, cy, R, sweep);
      ctx.restore();

      const placed = [];
      routes.forEach((route, r) => {
        const color = route.primary ? pal.primary : pal.secondary;
        const lit = state.intensity ? state.intensity[r] : 1;
        const reveal = state.reveal ? state.reveal[r] : 1;
        const focus = state.focus ? state.focus[r] : 0;
        if (lit <= 0.001 || reveal <= 0.001) return;
        const guide = reveal >= 1 ? paths[r] : paths[r].slice(0, Math.max(2, Math.round(reveal * 120) + 1));
        ctx.globalAlpha = (route.primary ? 0.33 : 0.18) * lit + focus * 0.3;
        line(ctx, guide, color, 1.2 + focus * 1.2);
        ctx.globalAlpha = 1;
        const count = Math.max(1, Math.round(route.count * density));
        for (let i = 0; i < count; i += 1) {
          const head = phase(time, route.period, i / count);
          if (head > reveal) continue;
          const fade = Math.min(1, head * 22, (1 - head) * 22) * lit;
          for (let tail = 12; tail > 0; tail -= 1) {
            const p = head - tail * 0.0025;
            if (p < 0) continue;
            const start = arcPoint(route.a, route.b, p, route.height, geo);
            const end = arcPoint(route.a, route.b, p + 0.0035, route.height, geo);
            ctx.globalAlpha = fade * (1 - tail / 13) * 0.8;
            line(ctx, [start, end], color, route.primary ? 2.6 : 1.7);
          }
          const point = arcPoint(route.a, route.b, head, route.height, geo);
          ctx.globalAlpha = fade;
          circle(ctx, point.x, point.y, route.primary ? 2.7 : 2, pal.head);
          ctx.globalAlpha = 1;
        }
      });

      ports.forEach((port, i) => {
        // 뒤쪽 반구로 넘어간 지점은 가장자리에서 사라진다(기본 시점의 네 지점은 모두 앞쪽이라 1 이다)
        const front = Math.max(0, Math.min(1, port.point.z / 0.08));
        if (front <= 0) return;
        const x = cx + port.point.x * R;
        const y = cy + port.point.y * R;
        ctx.globalAlpha = front;
        const pulse = phase(time, 6, i / 4);
        ctx.strokeStyle = "rgba(" + pal.pulse + "," + (0.32 * (1 - pulse)) + ")";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 7 + pulse * 25, 0, TAU);
        ctx.stroke();
        circle(ctx, x, y, 6, pal.portRing);
        circle(ctx, x, y, 3.4, pal.primary);
        if (autoLabels) { placed.push({ port, x, y, front }); ctx.globalAlpha = 1; return; }
        const tx = x + port.label[0];
        const ty = y + port.label[1];
        const direction = port.label[0] < 0 ? -1 : 1;
        line(ctx, [{ x: x + 8 * direction, y }, { x: tx - direction * 9, y: ty - 7 }], pal.leader, 1);
        ctx.textAlign = direction < 0 ? "right" : "left";
        ctx.font = "700 22px " + pal.font;
        ctx.save();
        ctx.strokeStyle = pal.outline;
        ctx.lineWidth = 3.5;
        ctx.lineJoin = "round";
        ctx.fillStyle = pal.label;
        ctx.strokeText(port.name, tx, ty);
        ctx.fillText(port.name, tx, ty);
        ctx.font = "15px " + pal.mono;
        ctx.fillStyle = pal.code;
        ctx.lineWidth = 2.5;
        ctx.strokeText(port.code, tx, ty + 25);
        ctx.fillText(port.code, tx, ty + 25);
        ctx.restore();
        ctx.globalAlpha = 1;
      });
      const labels = autoLabels ? drawLabels(placed) : undefined;
      ctx.textAlign = "left";
      return { labels, imagery: earth ? "nasa-blue-marble" : surface ? "natural-earth" : "graticule", sweep: angle, firstPacket: arcPoint(routes[0].a, routes[0].b, phase(time, routes[0].period), routes[0].height, geo) };
    }
    return { render, ready, palette: pal };
  }

  // options.geo {x, y, scale}(곡면 기준점과 배율, 기본 980, 650, 1), options.palette, options.state {amp(굴곡 배율), density(신호 수 배율),
  // lanes(갈래 수, 기본 7), focus(강조 갈래 번호, 기본 3, -1 이면 없음), reveal(왼쪽부터 흐름이 닿은 비율 0~1)}
  function fieldRenderer(ctx, options) {
    options = options || {};
    const geo = options.geo || { x: 980, y: 650, scale: 1 };
    const pal = Object.assign({}, FIELD_PALETTE, options.palette || {});
    const state = options.state || {};
    function point(u, v, time) {
      const t = time / PERIOD * TAU;
      const amp = state.amp === undefined ? 1 : state.amp;
      const sc = geo.scale;
      const height = 0.16 * Math.sin(u * 3.6 - t) + 0.09 * Math.cos(v * 4.4 + u * 2 + t * 2);
      return { x: geo.x + u * 640 * sc + v * 225 * sc, y: geo.y + v * 150 * sc - height * 235 * amp * sc - u * 45 * sc };
    }
    const material = createMaterialSurface(point, geo, state, pal);
    function render(time) {
      const sc = geo.scale;
      const lanes = state.lanes === undefined ? 7 : Math.max(1, Math.round(state.lanes));
      const focusLane = state.focus === undefined ? 3 : state.focus;
      const density = state.density === undefined ? 1 : state.density;
      const reveal = state.reveal === undefined ? 1 : state.reveal;
      ctx.save();
      ctx.translate(geo.x + 20 * sc, geo.y + 160 * sc);
      ctx.scale(1, 0.23);
      const shadow = stops(ctx.createRadialGradient(0, 0, 80 * sc, 0, 0, 700 * sc), pal.floor);
      circle(ctx, 0, 0, 750 * sc, shadow);
      ctx.restore();

      material.render(ctx, time);

      const packets = Math.max(1, Math.round(8 * density));
      for (let lane = 0; lane < lanes; lane += 1) {
        const v = lanes === 7 ? -0.84 + lane * 0.28 : -0.84 + lane * (1.68 / Math.max(1, lanes - 1));
        const gold = lane === focusLane;
        const color = gold ? pal.laneHi : pal.lane;
        const guide = Array.from({ length: 97 }, (_, i) => point(-1 + i / 48, v, time));
        line(ctx, reveal >= 1 ? guide : guide.slice(0, Math.max(2, Math.round(reveal * 96) + 1)), gold ? pal.guideHi : pal.guide, gold ? 1.4 : 0.8);
        for (let packet = 0; packet < packets; packet += 1) {
          const head = phase(time, gold ? 8 : 12, packet / packets + lane * 0.035);
          if (head > reveal) continue;
          const fade = Math.min(1, head * 20, (1 - head) * 20);
          for (let tail = 15; tail > 0; tail -= 1) {
            const p = head - tail * 0.003;
            if (p < 0) continue;
            const u = p * 2 - 1;
            ctx.globalAlpha = fade * (1 - tail / 16) * 0.7;
            line(ctx, [point(u, v, time), point(u + 0.008, v, time)], color, gold ? 3.2 : 1.8);
          }
          const p = point(head * 2 - 1, v, time);
          ctx.globalAlpha = fade;
          circle(ctx, p.x, p.y, gold ? 3.4 : 2.3, gold ? pal.headHi : pal.head);
          ctx.globalAlpha = 1;
        }
      }
      return { materialMode: material.mode(), firstPacket: point(phase(time, 12) * 2 - 1, -0.84, time), height: point(0, 0, time).y };
    }
    return { render, ready: Promise.resolve(), palette: pal, dispose: material.dispose };
  }

  function createMaterialSurface(point, geo, state, pal) {
    geo = geo || { x: 980, y: 650, scale: 1 };
    state = state || {};
    pal = pal || FIELD_PALETTE;
    const canvas = document.createElement("canvas");
    canvas.width = 1920;
    canvas.height = 1080;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, preserveDrawingBuffer: true });
    let gpuReady = Boolean(gl);
    let program;
    let timeUniform;
    let u = {};
    let indexCount = 0;
    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); gpuReady = false; });

    function shader(type, source) {
      const compiled = gl.createShader(type);
      gl.shaderSource(compiled, source);
      gl.compileShader(compiled);
      if (!gl.getShaderParameter(compiled, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(compiled));
      return compiled;
    }

    if (gl) {
      const vertex = `
        attribute vec2 uv;
        uniform float time;
        uniform vec2 origin;
        uniform float scale;
        uniform float amp;
        varying vec2 coordinate;
        varying vec3 position;
        void main() {
          float t = time * 6.28318530718 / 24.0;
          float h = .16*sin(uv.x*3.6-t) + .09*cos(uv.y*4.4+uv.x*2.0+t*2.0);
          vec2 pixel = vec2(origin.x+uv.x*640.0*scale+uv.y*225.0*scale, origin.y+uv.y*150.0*scale-h*235.0*amp*scale-uv.x*45.0*scale);
          coordinate = uv;
          position = vec3(uv.x, uv.y, h*amp);
          gl_Position = vec4(pixel.x/960.0-1.0, 1.0-pixel.y/540.0, 0.0, 1.0);
        }`;
      const fragment = `
        precision highp float;
        uniform float time;
        uniform float amp;
        uniform vec3 cBase;
        uniform vec3 cKey;
        uniform vec3 cStrip;
        uniform vec3 cFill;
        uniform vec3 cFres;
        varying vec2 coordinate;
        varying vec3 position;
        void main() {
          float t = time * 6.28318530718 / 24.0;
          float a = coordinate.x*3.6-t;
          float b = coordinate.y*4.4+coordinate.x*2.0+t*2.0;
          vec3 normal = normalize(vec3((-.576*cos(a)+.18*sin(b))*amp, .396*sin(b)*amp, 1.0));
          vec3 view = normalize(vec3(-.25,-2.8,4.0)-position);
          vec3 reflected = reflect(-view,normal);
          float light = max(0.0,dot(normal,normalize(vec3(-.7,-.6,1.0))));
          float fresnel = .10+.90*pow(1.0-max(0.0,dot(normal,view)),5.0);
          float key = pow(max(0.0,dot(reflected,normalize(vec3(-.55,-.4,1.0)))),24.0);
          float strip = exp(-pow((reflected.x+.16)/.10,2.0))*smoothstep(-.1,.8,reflected.z);
          float fill = pow(max(0.0,dot(reflected,normalize(vec3(.65,.2,1.0)))),10.0);
          vec3 color = cBase*(.35+.55*light);
          color += cKey*key*.85;
          color += cStrip*strip*.45;
          color += cFill*fill*.16;
          color += cFres*fresnel*.25;
          float edge = max(abs(coordinate.x),abs(coordinate.y));
          color *= 1.0-.32*smoothstep(.97,1.0,edge);
          color = pow(color/(color+vec3(.65)),vec3(.4545));
          gl_FragColor = vec4(color,1.0);
        }`;
      try {
        program = gl.createProgram();
        gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
        gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        const vertices = [];
        const indices = [];
        const columns = 160;
        const rows = 80;
        for (let row = 0; row <= rows; row += 1) {
          for (let column = 0; column <= columns; column += 1) vertices.push(-1 + column * 2 / columns, -1 + row * 2 / rows);
        }
        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            const a = row * (columns + 1) + column;
            indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
          }
        }
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
        const location = gl.getAttribLocation(program, "uv");
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
        const indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
        indexCount = indices.length;
        timeUniform = gl.getUniformLocation(program, "time");
        ["origin", "scale", "amp", "cBase", "cKey", "cStrip", "cFill", "cFres"].forEach(name => { u[name] = gl.getUniformLocation(program, name); });
      } catch (error) {
        gpuReady = false;
        console.warn("Surface material uses Canvas fallback", error.message);
      }
    }

    function drawFallback(ctx, time) {
      const t = time / PERIOD * TAU;
      const amp = state.amp === undefined ? 1 : state.amp;
      // WebGL 이 없을 때의 표면 색 배율. 기본 [.7, 1, 1.07] 은 11/11 값이다
      const k = pal.tint || [0.7, 1, 1.07];
      for (let row = 0; row < 48; row += 1) {
        const v = -1 + row / 24;
        for (let column = 0; column < 96; column += 1) {
          const uu = -1 + column / 48;
          const slope = (.576 * Math.cos(uu * 3.6 - t) - .18 * Math.sin(v * 4.4 + uu * 2 + t * 2)) * amp;
          const highlight = Math.exp(-Math.pow((slope + .18) * 4, 2));
          const value = 30 + highlight * 116;
          const quad = [point(uu, v, time), point(uu + 1 / 48, v, time), point(uu + 1 / 48, v + 1 / 24, time), point(uu, v + 1 / 24, time)];
          ctx.beginPath();
          quad.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
          ctx.closePath();
          ctx.fillStyle = `rgb(${value * k[0]},${value * k[1]},${value * k[2]})`;
          ctx.fill();
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      }
    }

    return {
      mode: () => gpuReady ? "webgl" : "canvas",
      render(ctx, time) {
        if (!gpuReady) { drawFallback(ctx, time); return; }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform1f(timeUniform, phase(time, PERIOD) * PERIOD);
        gl.uniform2f(u.origin, geo.x, geo.y);
        gl.uniform1f(u.scale, geo.scale);
        gl.uniform1f(u.amp, state.amp === undefined ? 1 : state.amp);
        gl.uniform3fv(u.cBase, pal.base);
        gl.uniform3fv(u.cKey, pal.key);
        gl.uniform3fv(u.cStrip, pal.strip);
        gl.uniform3fv(u.cFill, pal.fill);
        gl.uniform3fv(u.cFres, pal.fres);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
        ctx.drawImage(canvas, 0, 0, 1920, 1080);
      },
      // 장면 층이 장을 치울 때 WebGL 문맥을 바로 돌려준다(브라우저당 문맥 수 한도가 있다)
      dispose() {
        if (!gl) return;
        const lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
        gpuReady = false;
      }
    };
  }

  function create(canvas, options) {
    const ctx = canvas.getContext("2d", { alpha: true });
    const renderer = options.kind === "network" ? networkRenderer(ctx, options) : fieldRenderer(ctx);
    let time = 0;
    let started = performance.now();
    let frame = null;
    let enabled = false;
    let paused = false;
    let latest = {};
    let frames = 0;
    let renderedTime = 0;
    let renderReady = false;
    const ready = renderer.ready.then(() => { renderReady = true; });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const exporting = new URLSearchParams(location.search).get("mode") === "export";
    const isStatic = () => reduced.matches || exporting;
    function elapsed() { return time + (frame === null ? 0 : (performance.now() - started) / 1000); }
    function draw(at) {
      if (!renderReady) return;
      ctx.clearRect(0, 0, 1920, 1080);
      latest = renderer.render(at);
      renderedTime = at;
      frames += 1;
    }
    function notify() { canvas.dispatchEvent(new Event("flowchange")); }
    function stop() {
      time = elapsed();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    }
    function tick() {
      const at = time + (performance.now() - started) / 1000;
      draw(at);
      frame = requestAnimationFrame(tick);
    }
    function start() {
      if (!enabled || paused || document.hidden || isStatic() || frame !== null) return;
      started = performance.now();
      frame = requestAnimationFrame(tick);
    }
    function setActive(active) {
      stop();
      enabled = active;
      if (active) {
        draw(isStatic() ? 8 : time);
        start();
      }
      notify();
    }
    reduced.addEventListener("change", () => {
      stop();
      if (enabled) draw(isStatic() ? 8 : time);
      start();
      notify();
    });
    document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
    window.addEventListener("beforeprint", () => { stop(); draw(8); });
    window.addEventListener("afterprint", () => { if (enabled) draw(isStatic() ? 8 : time); start(); });
    return {
      ready,
      setActive,
      pause() { stop(); paused = true; notify(); },
      play() { paused = false; start(); notify(); },
      reset() { stop(); time = 0; paused = false; draw(isStatic() ? 8 : 0); start(); notify(); },
      seek(at) { stop(); time = Math.max(0, at); paused = true; draw(isStatic() ? 8 : time); notify(); },
      snapshot() { return { time: renderedTime, elapsed: elapsed(), frames, active: enabled, paused, running: frame !== null, static: isStatic(), ...latest }; }
    };
  }
  window.DeckFlow = {
    create,
    period: PERIOD,
    // 장면 층 어댑터용. 기존 create 는 위 기본값으로 이 렌더러를 부른다
    renderers: { network: networkRenderer, field: fieldRenderer },
    palette: { network: NETWORK_PALETTE, field: FIELD_PALETTE },
    earthPoint,
    phase
  };
})();
