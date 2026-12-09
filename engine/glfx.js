/*
  빛과 공기 층 (glfx.js, 2026-12-05). classic script, WebGL2. cine.js 앞에 싣는다. cine 장면이 장 안의 canvas[data-glfx] 를 같은 s 로 그린다.

  왜 있나
  - react-bits 기법 이식(2026-12-05, lift.js 머리말 참고). 사진 위에 얹는 빛과 공기 둘.
    rays: 화면 밖 한 점에서 퍼지는 빛줄기. 각도 잡음 두 겹(quintic 보간), 두 갈래 부채, 근원 번짐, 부드러운 어깨 톤 매핑,
          빛줄기 안에서만 반짝이는 먼지(dust). 원본 SideRays 셰이더 그대로, 음수 밑 pow 만 제곱으로 바꿨다.
    dust: 깊이가 있는 먼지 구름. 좁은 화각(15도) 카메라, 거리에 따른 크기, 초점면(circle of confusion)으로 앞쪽이 흐려지고,
          비트에서 초점을 옮길 수 있다(rack focus). 원본 Particles 셰이더 그대로, 마우스·클릭 파동은 끈 상태로 둔다.
  - 시간은 시작 자리(at) 뒤로 지난 비트 시간(s.at 합)만 쓴다. s.at 은 비트 길이에서 멈추므로 머무는 동안 화면이 멈추고,
    되감기·내보내기·결정성 검사가 같은 그림을 본다. Math.random 없음(구름은 씨앗 mulberry32).

  쓰는 법(cine 장 안, 사진 층 뒤, 글 앞)
    <canvas class="glfx" data-bleed="빛 층은 장 전체를 덮는 그림 층이다" data-glfx='{"type":"rays", …}'></canvas>
    공통: "at":[비트,초](시작, 기본 [0,0]), "out":[비트,초](사라지기 시작, 없으면 남는다), "outDur":0.8, "opacity":1
    rays: "origin":"top-right|top-left|bottom-right|bottom-left|right|left", "colorA":"#FFC46B","colorB":"#96c8ff","blend":0.6,
          "speed":2.5,"intensity":2,"spread":2,"density":5,"sharpness":0.5,"tilt":0,"falloff":1.6,"glow":1,"saturation":1,"dust":0,"seed":37
    dust: "count":260,"spread":10,"speed":0.4,"colors":["#ffffff"],"size":100,"randomness":1,"camera":20,"glow":0.5,"twinkle":0.3,
          "dof":0.6,"focus":[[비트,초,값,길이], …](초점 거리, 기본 camera+14),"drift":"none|up|down|forward","driftSpeed":1,"variation":0
    photo: "src":"img/a.jpg","src2":"img/b.jpg"(디졸브할 때),"box":[x,y,w,h](디자인 px, 기본 무대 전체),"pos":[0.5,0.5](object-position),
          "paper":"#efe9dd","overlap":0.25,"init":{"focus":24,"print":0,"cell":18,"mix":0,"zoom":1},
          "keys":{"focus":[[비트,초,값,길이],…],"print":[…],"cell":[…],"mix":[…],"zoom":[…]}(앞 값에서 io3 으로)
          밑에 같은 사진의 <img> 를 깔아 둔다. 텍스처를 못 올리면(file://) 아무것도 안 그려 밑의 사진이 보인다.
  WebGL2 가 없으면 아무것도 그리지 않는다(장은 그대로 읽힌다).
*/
(function () {
  "use strict";
  if (window.DeckGL) return;
  var W = 1920, H = 1080;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return clamp(v, 0, 1); }
  function hex(c) {
    var m = String(c || "#ffffff").replace("#", "");
    if (m.length === 3) m = m.replace(/./g, "$&$&");
    var n = parseInt(m, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  // 시작 자리 뒤로 지난 비트 시간(초)
  function elapsed(s, at) {
    var b = at[0], t = at[1];
    if (s.beat < b) return -1;
    var sum = 0;
    for (var k = b; k <= s.beat; k++) sum += s.at(k);
    return sum - t;
  }
  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error("[glfx]", gl.getShaderInfoLog(sh)); gl.deleteShader(sh); return null; }
    return sh;
  }
  function link(gl, vs, fs) {
    var v = compile(gl, gl.VERTEX_SHADER, vs), f = compile(gl, gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    var p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error("[glfx]", gl.getProgramInfoLog(p)); return null; }
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); if (info) u[info.name.replace("[0]", "")] = gl.getUniformLocation(p, info.name); }
    return { program: p, u: u };
  }

  // ── rays ─────────────────────────────────────────────────────────────
  var RAYS_V = "#version 300 es\nconst vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));\nvoid main() { gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0); }";
  var RAYS_F = [
    "#version 300 es", "precision highp float;",
    "uniform vec2 uResolution; uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uBlend; uniform float uIntensity;",
    "uniform float uSpread; uniform float uDensity; uniform float uSharpness; uniform float uFalloff; uniform float uGlow; uniform float uSaturation;",
    "uniform float uDust; uniform float uOpacity; uniform float uReveal; uniform vec3 uFrame; uniform float uAim; uniform float uSway;",
    "out vec4 fragColor;",
    "float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float noise(vec2 p) { vec2 i = floor(p); vec2 f = p - i; vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);",
    "  float a = hash(i); float b = hash(i + vec2(1.0, 0.0)); float c = hash(i + vec2(0.0, 1.0)); float d = hash(i + vec2(1.0, 1.0));",
    "  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y); }",
    "float shafts(float u, float t, float seed, float aa) {",
    "  float sway = (0.4 * sin(t * 0.31 + seed) + 0.24 * sin(t * 0.17 + seed * 2.3)) * uSway;",
    "  float n = 0.7 * noise(vec2(u + sway + seed, t * 0.3)) + 0.3 * noise(vec2(u * 2.4 + sway * 1.5 + seed * 1.7, t * 0.45 + 3.0));",
    "  float width = mix(0.5, 0.1, uSharpness); float s = mix(smoothstep(0.5 - width, 0.5 + width, n), 0.5, aa); return mix(0.05, 1.0, s); }",
    "float motes(vec2 p, float cell, float t, float seed) {",
    "  p += vec2(t * 0.021, -t * 0.013) + seed * 7.31; vec2 grid = p / cell; vec2 id = floor(grid); vec2 f = grid - id;",
    "  float h = hash(id + seed); if (h > 0.5) return 0.0;",
    "  vec2 center = 0.25 + 0.5 * vec2(hash(id + 1.7 + seed), hash(id + 3.1 + seed)); center += 0.1 * vec2(sin(t * 0.7 + h * 31.0), cos(t * 0.6 + h * 23.0));",
    "  float size = mix(0.035, 0.09, hash(id + 5.3 + seed)); float edge = length(fwidth(grid)) * 0.7; float twinkle = 0.55 + 0.45 * sin(t * 1.9 + h * 41.0);",
    "  return (1.0 - smoothstep(size - edge, size + edge, length(f - center))) * twinkle; }",
    "void main() {",
    "  float aspect = uResolution.x / uResolution.y; vec2 q = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;",
    "  if (uFrame.x > 0.5) q.x = -q.x; if (uFrame.y > 0.5) q.y = -q.y;",
    "  vec2 source = uFrame.z > 0.5 ? vec2(aspect * 0.5 + 0.42, 0.3) : vec2(aspect * 0.5 + 0.1, 0.62);",
    "  float heading = (uFrame.z > 0.5 ? 3.42 : -2.48) + uAim + 0.035 * sin(uTime * 0.21) * uSway;",
    "  vec2 v = q - source; float r = length(v); float angle = mod(atan(v.y, v.x) - heading + 3.14159265, 6.28318531) - 3.14159265;",
    "  float t = uTime; float u = angle * uDensity; float aa = smoothstep(0.12, 0.45, fwidth(u)); float offset = uSpread * 0.22;",
    "  float da = (angle + offset) / uSpread; float db = (angle - offset) / (uSpread * 1.15);",
    "  float fanA = exp(-da * da * 1.4); float fanB = exp(-db * db * 1.4);",
    "  float lightA = fanA * shafts(u, t, 0.0, aa); float lightB = fanB * shafts(u * 0.83, t * 0.6, 17.0, aa);",
    "  float reach = 1.0 / (1.0 + pow(r / 0.4, uFalloff)); vec3 glowColor = mix(uColorA, uColorB, uBlend);",
    "  vec3 light = (uColorA * lightA * (1.0 - uBlend) + uColorB * lightB * uBlend) * 2.0 * reach;",
    "  float rr = r / 0.4; light += glowColor * uGlow * exp(-rr * rr);",
    "  if (uDust > 0.0) { float sparkle = motes(q, 0.06, t, 0.0) + 0.7 * motes(q, 0.038, t * 0.8, 9.0);",
    "    light += mix(glowColor, vec3(1.0), 0.6) * sparkle * (lightA + lightB) * reach * uDust * 2.5; }",
    "  light *= uIntensity * (1.0 - smoothstep(uReveal * 2.6 - 0.45, uReveal * 2.6, r)) * smoothstep(0.0, 0.35, uReveal);",
    "  float gray = dot(light, vec3(0.2126, 0.7152, 0.0722)); light = max(mix(vec3(gray), light, uSaturation), 0.0);",
    "  float peak = max(light.r, max(light.g, light.b));",
    "  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;",
    "  float mapped = 1.0 - exp(-peak); vec3 tone = light * (mapped / max(peak, 1e-4)); tone = mix(tone, vec3(mapped), smoothstep(0.7, 1.0, mapped) * 0.55);",
    "  vec3 shown = clamp(tone * uOpacity, 0.0, 1.0); float alpha = max(shown.r, max(shown.g, shown.b));",
    "  vec3 color = clamp(shown * alpha + grain, 0.0, 1.0); fragColor = vec4(min(color, vec3(alpha)), alpha);",
    "}"].join("\n");
  var ORIGINS = { "top-right": [0, 0, 0], "top-left": [1, 0, 0], "bottom-right": [0, 1, 0], "bottom-left": [1, 1, 0], right: [0, 0, 1], left: [1, 0, 1] };

  function rays(gl, P) {
    var prog = link(gl, RAYS_V, RAYS_F);
    if (!prog) return null;
    var vao = gl.createVertexArray();
    var S = {
      a: hex(P.colorA || "#FFC46B"), b: hex(P.colorB || "#96c8ff"), blend: clamp(P.blend === undefined ? 0.6 : P.blend, 0, 1),
      frame: ORIGINS[P.origin] || ORIGINS["top-right"], speed: Math.max(0, P.speed === undefined ? 2.5 : P.speed) * 0.4,
      intensity: Math.max(0, P.intensity === undefined ? 2 : P.intensity) * 0.75, spread: clamp(P.spread === undefined ? 2 : P.spread, 0.1, 8) * 0.225,
      density: clamp(P.density === undefined ? 5 : P.density, 1, 40), sharp: clamp(P.sharpness === undefined ? 0.5 : P.sharpness, 0, 1),
      tilt: clamp(P.tilt || 0, -180, 180) * Math.PI / 180, falloff: clamp(P.falloff === undefined ? 1.6 : P.falloff, 0.2, 6),
      glow: Math.max(0, P.glow === undefined ? 1 : P.glow) * 1.2, sat: Math.max(0, P.saturation === undefined ? 1 : P.saturation),
      dust: clamp(P.dust || 0, 0, 1), seed: P.seed === undefined ? 37 : P.seed
    };
    return function (cv, tl, op) {
      var u = prog.u;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (op <= 0.001 || tl < 0) return;
      gl.useProgram(prog.program); gl.bindVertexArray(vao);
      var k = clamp01(tl / 1.6);
      gl.uniform2f(u.uResolution, cv.width, cv.height);
      gl.uniform1f(u.uTime, S.seed + S.speed * Math.max(0, tl));
      gl.uniform3f(u.uColorA, S.a[0], S.a[1], S.a[2]); gl.uniform3f(u.uColorB, S.b[0], S.b[1], S.b[2]);
      gl.uniform1f(u.uBlend, S.blend); gl.uniform1f(u.uIntensity, S.intensity); gl.uniform1f(u.uSpread, S.spread);
      gl.uniform1f(u.uDensity, S.density); gl.uniform1f(u.uSharpness, S.sharp); gl.uniform1f(u.uFalloff, S.falloff);
      gl.uniform1f(u.uGlow, S.glow); gl.uniform1f(u.uSaturation, S.sat); gl.uniform1f(u.uDust, S.dust);
      gl.uniform1f(u.uOpacity, op); gl.uniform1f(u.uReveal, 1 - Math.pow(1 - k, 3));
      gl.uniform3f(u.uFrame, S.frame[0], S.frame[1], S.frame[2]); gl.uniform1f(u.uAim, S.tilt); gl.uniform1f(u.uSway, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // ── dust ─────────────────────────────────────────────────────────────
  var DOT_V = [
    "#version 300 es", "precision highp float;",
    "layout(location = 0) in vec2 aCorner; layout(location = 1) in vec3 aPosition; layout(location = 2) in vec4 aRandom; layout(location = 3) in vec3 aColor;",
    "uniform mat3 uRotation; uniform vec3 uOffset; uniform float uSpread; uniform float uTime; uniform float uCamera; uniform float uAspect; uniform vec2 uView;",
    "uniform float uRatio; uniform float uSize; uniform float uRandomness; uniform float uBlur; uniform float uFocus; uniform float uGlow; uniform float uTwinkle;",
    "uniform int uDrift; uniform float uTravel; uniform float uReveal;",
    "out vec2 vLocal; out float vRadius; out float vBlur; out float vAlpha; out float vHalo; out float vSeed; out vec3 vColor;",
    "vec3 bob(vec4 r, float t) { return vec3(sin(t * r.z + 6.28 * r.w) * mix(0.1, 1.5, r.x), sin(t * r.y + 6.28 * r.x) * mix(0.1, 1.5, r.w), sin(t * r.w + 6.28 * r.y) * mix(0.1, 1.5, r.z)); }",
    "void main() {",
    "  vec3 pos = aPosition * uSpread; pos.z *= 10.0; vec3 wobble = bob(aRandom, uTime); vec3 world = uRotation * pos + uOffset + wobble; float edge = 1.0;",
    "  if (uDrift == 1 || uDrift == 2) { float span = uSpread * 2.0 + 3.0;",
    "    float k = mod(aRandom.w * span + uOffset.y + wobble.y + (uDrift == 1 ? uTravel : -uTravel), span); world.y = k - span * 0.5;",
    "    edge = smoothstep(0.0, span * 0.12, k) * (1.0 - smoothstep(span * 0.88, span, k));",
    "  } else if (uDrift == 3) { float span = uSpread * 10.0 * 2.0 + 3.0;",
    "    float k = mod(aRandom.y * span + uOffset.z + wobble.z + uTravel, span); world.z = k - span * 0.5; edge = smoothstep(0.0, span * 0.1, k); }",
    "  vec3 view = world - vec3(0.0, 0.0, uCamera); float dist = length(view); float ahead = -view.z;",
    "  if (ahead < 0.10 || ahead > 100.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }",
    "  edge *= smoothstep(1.0, 4.0, ahead);",
    "  vec2 ndc = vec2(view.x * 7.595754 / uAspect, view.y * 7.595754) / ahead; vec2 screen = (ndc * 0.5 + 0.5) * uView;",
    "  float diameter = uSize * (1.0 + uRandomness * (aRandom.x - 0.5)) / dist;",
    "  float device = diameter * uRatio; float radius = max(diameter, 1.0 / uRatio) * 0.5; float coverage = min(1.0, device * device);",
    "  float blur = uBlur * max(uFocus - dist, 0.0) / max(dist, 1.0); float halo = uGlow > 0.0 ? radius * 2.5 + 2.0 : 0.0;",
    "  float extent = radius + blur + halo + 1.5;",
    "  float twinkle = 1.0 - uTwinkle * 0.6 * (0.5 + 0.5 * sin(uTime * (6.0 + aRandom.y * 14.0) + aRandom.w * 40.0));",
    "  float far = 1.0 - smoothstep(90.0, 100.0, ahead); float focus = radius / (radius + blur); float reveal = clamp(uReveal * 1.6 - aRandom.z * 0.6, 0.0, 1.0);",
    "  vLocal = aCorner * extent; vRadius = radius; vBlur = blur; vHalo = halo; vSeed = aRandom.y;",
    "  vAlpha = min(1.0, coverage * twinkle) * far * edge * max(focus, 0.35) * reveal * reveal; vColor = aColor;",
    "  gl_Position = vec4((screen + aCorner * extent) / uView * 2.0 - 1.0, 0.0, 1.0);",
    "}"].join("\n");
  var DOT_F = [
    "#version 300 es", "precision highp float;",
    "uniform float uGlow; uniform float uRatio; uniform float uTime; uniform float uShimmer; uniform float uOpacity;",
    "in vec2 vLocal; in float vRadius; in float vBlur; in float vAlpha; in float vHalo; in float vSeed; in vec3 vColor; out vec4 outColor;",
    "void main() {",
    "  float soft = vBlur + 0.7 / uRatio; float d = length(vLocal); float shape = 1.0 - smoothstep(vRadius - soft, vRadius + soft, d);",
    "  float halo = vHalo > 0.0 ? exp(-d / (vHalo * 0.35)) * uGlow * 0.4 : 0.0;",
    "  float alpha = clamp(shape + halo * (1.0 - shape), 0.0, 1.0) * vAlpha * uOpacity; if (alpha < 0.002) discard;",
    "  vec2 uv = vLocal / max(vRadius * 2.0, 0.0001) + 0.5; vec3 color = clamp(vColor + uShimmer * 0.2 * sin(uv.yxx + uTime + vSeed * 6.28), 0.0, 1.0);",
    "  outColor = vec4(color * alpha, alpha);",
    "}"].join("\n");

  function mulberry(seed) {
    var st = seed >>> 0;
    return function () { st = (st + 0x6d2b79f5) >>> 0; var t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function dust(gl, P) {
    var prog = link(gl, DOT_V, DOT_F);
    if (!prog) return null;
    var n = clamp(Math.round(P.count || 260), 1, 20000), spread = Math.max(0.1, P.spread || 10), next = mulberry((P.variation || 0) * 7919 + 1);
    var cols = (P.colors || ["#ffffff"]).map(hex);
    var pos = new Float32Array(n * 3), rnd = new Float32Array(n * 4), tint = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var x, y, z, len;
      do { x = next() * 2 - 1; y = next() * 2 - 1; z = next() * 2 - 1; len = x * x + y * y + z * z; } while (len > 1 || len === 0);
      var r = Math.cbrt(next());
      pos.set([x * r, y * r, z * r], i * 3);
      rnd.set([next(), next(), next(), next()], i * 4);
      tint.set(cols[Math.floor(next() * cols.length)], i * 3);
    }
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    function buf(data, loc, w, div) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, w, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(loc, 1);
    }
    buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 0, 2, false);
    buf(pos, 1, 3, true); buf(rnd, 2, 4, true); buf(tint, 3, 3, true);
    gl.bindVertexArray(null);
    var speed = P.speed === undefined ? 0.4 : P.speed, camera = Math.max(1, P.camera || 20), drift = { none: 0, up: 1, down: 2, forward: 3 }[P.drift || "none"] || 0;
    var focusKeys = (P.focus || []).slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return function (cv, tl, op, s) {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (op <= 0.001 || tl < 0) return;
      var clock = speed * tl, spin = 0.6 * clock, travel = (P.driftSpeed === undefined ? 1 : P.driftSpeed) * (drift === 3 ? 6 : 0.9) * tl;
      var R = clamp01(tl / 1.8), oz = -70 * Math.pow(1 - R, 3);
      var ax = Math.sin(clock * 0.2) * 0.1, ay = Math.cos(clock * 0.5) * 0.15, az = spin;
      var sx = Math.sin(ax), cx = Math.cos(ax), sy = Math.sin(ay), cy = Math.cos(ay), sz = Math.sin(az), cz = Math.cos(az);
      var M = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
      // 초점: 키마다 [비트, 초, 값, 길이], 앞 값에서 io3 으로 옮겨 간다
      var focus = camera + 14;
      focusKeys.forEach(function (fk) {
        var e = s.beat > fk[0] ? 1 : s.beat < fk[0] ? 0 : clamp01((s.at(fk[0]) - fk[1]) / Math.max(0.01, fk[3] || 1.2));
        e = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
        focus = focus + (fk[2] - focus) * e;
      });
      var u = prog.u;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog.program); gl.bindVertexArray(vao);
      gl.uniformMatrix3fv(u.uRotation, false, M); gl.uniform3f(u.uOffset, 0, 0, oz);
      gl.uniform1f(u.uSpread, spread); gl.uniform1f(u.uTime, clock); gl.uniform1f(u.uCamera, camera);
      gl.uniform1f(u.uAspect, W / H); gl.uniform2f(u.uView, W, H); gl.uniform1f(u.uRatio, cv.width / W);
      gl.uniform1f(u.uSize, P.size === undefined ? 100 : P.size); gl.uniform1f(u.uRandomness, Math.max(0.0001, P.randomness === undefined ? 1 : P.randomness));
      gl.uniform1f(u.uBlur, (P.dof === undefined ? 0.6 : P.dof) * 14); gl.uniform1f(u.uFocus, focus);
      gl.uniform1f(u.uGlow, P.glow === undefined ? 0.5 : P.glow); gl.uniform1f(u.uTwinkle, clamp(P.twinkle === undefined ? 0.3 : P.twinkle, 0, 1));
      gl.uniform1i(u.uDrift, drift); gl.uniform1f(u.uTravel, travel); gl.uniform1f(u.uReveal, R);
      gl.uniform1f(u.uShimmer, 1); gl.uniform1f(u.uOpacity, op);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
    };
  }

  // ── photo: 사진 한 장(또는 두 장)을 텍스처로 올려 초점·디졸브·망점 인쇄를 비트 키로 움직인다(2026-12-05 기법 사냥) ──
  //   초점(focus): 황금각 원반 샘플을 선형 광에서 평균하고 밝은 점에 무게를 더 준다. 하이라이트가 렌즈처럼 원반으로 번진다(lygia·Xor 의 아이디어를 새로 짬).
  //   디졸브(mix): 선형 광에서 섞고 겹치는 동안 빛이 더해지되 넘치지 않게 접는다(gl-transitions FilmDissolve, gre, MIT 의 식).
  //   인쇄(print, cell): CMYK 망점 판 넷(15·75·0·45도)을 셀 중심 색으로 찍어 종이 위에 곱한다(표준 망점 기법을 새로 짬).
  //   print 1 = 인쇄물, 0 = 사진. cell 을 줄이며 print 를 내리면 거친 신문 망점이 사진으로 풀린다.
  var PHOTO_V = "#version 300 es\nconst vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));\nvoid main() { gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0); }";
  var PHOTO_F = [
    "#version 300 es", "precision highp float;",
    "uniform sampler2D uA; uniform sampler2D uB; uniform vec2 uRes; uniform vec4 uBox; uniform vec2 uSizeA; uniform vec2 uSizeB;",
    "uniform vec2 uPos; uniform float uZoom; uniform float uFocus; uniform float uMix; uniform float uPrint; uniform float uCell;",
    "uniform float uOverlap; uniform vec3 uPaper; uniform float uOpacity; uniform float uHasB;",
    "out vec4 o;",
    "vec3 lin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }",
    "vec3 gam(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }",
    "vec2 scaleOf(vec2 size) { float bA = uBox.z / uBox.w, iA = size.x / size.y; vec2 sc = bA > iA ? vec2(1.0, iA / bA) : vec2(bA / iA, 1.0); return sc / uZoom; }",
    "vec2 uvOf(vec2 p, vec2 size) { vec2 sc = scaleOf(size); return uPos + (p - uPos) * sc; }",
    "vec3 sampA(vec2 uv, float lod) { return lin(textureLod(uA, uv, lod).rgb); }",
    "vec3 sampB(vec2 uv, float lod) { return lin(textureLod(uB, uv, lod).rgb); }",
    "vec3 bokehA(vec2 uv, vec2 k, float r) {",
    "  if (r < 0.5) return sampA(uv, 0.0);",
    "  float lod = max(0.0, log2(r / 5.0)); vec3 acc = vec3(0.0); float ws = 0.0;",
    "  for (int i = 0; i < 56; i++) { float fi = float(i) + 0.5; float rr = sqrt(fi / 56.0) * r; float a = fi * 2.39996323;",
    "    vec3 c = sampA(uv + vec2(cos(a), sin(a)) * rr * k, lod); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); float w = 1.0 + 7.0 * l * l;",
    "    acc += c * w; ws += w; }",
    "  return acc / ws; }",
    "vec3 bokehB(vec2 uv, vec2 k, float r) {",
    "  if (r < 0.5) return sampB(uv, 0.0);",
    "  float lod = max(0.0, log2(r / 5.0)); vec3 acc = vec3(0.0); float ws = 0.0;",
    "  for (int i = 0; i < 56; i++) { float fi = float(i) + 0.5; float rr = sqrt(fi / 56.0) * r; float a = fi * 2.39996323;",
    "    vec3 c = sampB(uv + vec2(cos(a), sin(a)) * rr * k, lod); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); float w = 1.0 + 7.0 * l * l;",
    "    acc += c * w; ws += w; }",
    "  return acc / ws; }",
    // 선형 광 장면 색(p: 상자 안 0~1). 두 장이면 필름 디졸브
    "vec3 sceneLin(vec2 p, float r) {",
    "  vec2 ua = uvOf(p, uSizeA), ka = scaleOf(uSizeA) / uBox.zw;",
    "  vec3 la = bokehA(ua, ka, r);",
    "  if (uHasB < 0.5 || uMix <= 0.0) return la;",
    "  vec2 ub = uvOf(p, uSizeB), kb = scaleOf(uSizeB) / uBox.zw;",
    "  vec3 lb = bokehB(ub, kb, r);",
    "  float t = mix(uMix, smoothstep(0.0, 1.0, uMix), 0.5);",
    "  vec3 base = mix(la, lb, t); float extra = uOverlap * min(t, 1.0 - t); vec3 room = max(vec3(1.0) - base, vec3(1e-5));",
    "  return base + room * (1.0 - exp(-(extra * (la + lb)) / room)); }",
    // 망점: 판 하나의 덮임(0~1). 셀 중심 색에서 그 판의 잉크량을 읽어 반지름을 정하고 이웃 셀까지 본다
    "float screenCov(vec2 px, float ang, int ch) {",
    "  float c = cos(ang), s = sin(ang); mat2 R = mat2(c, -s, s, c), Ri = mat2(c, s, -s, c);",
    "  vec2 g = R * px / uCell; float cov = 0.0;",
    "  for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {",
    "    vec2 cc = floor(g) + 0.5 + vec2(float(dx), float(dy));",
    "    vec2 cp = (Ri * (cc * uCell)) / uBox.zw;",
    "    vec3 col = gam(sceneLin(clamp(cp, 0.0, 1.0), 0.0));",
    // 검정판은 어두운 곳에만(GCR: k 제곱), 나머지 어둠은 CMY 가 나눠 진다. 망점 면적 = 잉크량(반지름 sqrt(ink/pi)), 0.785 넘으면 모서리까지 메운다
    "    float k0 = 1.0 - max(max(col.r, col.g), col.b); float k = k0 * k0;",
    "    float ink = ch == 0 ? 1.0 - col.r - k : ch == 1 ? 1.0 - col.g - k : ch == 2 ? 1.0 - col.b - k : k;",
    "    ink = clamp(ink, 0.0, 1.0); float rad = ink < 0.785 ? sqrt(ink / 3.14159265) : mix(0.5, 0.7072, (ink - 0.785) / 0.215);",
    "    float dist = length(g - cc); float aa = 0.9 / uCell;",
    "    cov = max(cov, 1.0 - smoothstep(rad - aa, rad + aa, dist)); }",
    "  return cov; }",
    "void main() {",
    "  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uBox.xy;",
    "  if (fc.x < 0.0 || fc.y < 0.0 || fc.x > uBox.z || fc.y > uBox.w) { o = vec4(0.0); return; }",
    "  vec2 p = fc / uBox.zw;",
    "  vec3 photo = gam(sceneLin(p, uFocus));",
    "  vec3 col = photo;",
    "  if (uPrint > 0.001) {",
    "    float C = screenCov(fc, 0.2617994, 0), M = screenCov(fc, 1.3089969, 1), Y = screenCov(fc, 0.0, 2), K = screenCov(fc, 0.7853982, 3);",
    "    vec3 ink = uPaper;",
    "    ink *= mix(vec3(1.0), vec3(0.0, 0.62, 0.86), C); ink *= mix(vec3(1.0), vec3(0.88, 0.05, 0.47), M);",
    "    ink *= mix(vec3(1.0), vec3(1.0, 0.92, 0.05), Y); ink *= mix(vec3(1.0), vec3(0.13, 0.12, 0.12), K);",
    "    col = mix(photo, ink, uPrint); }",
    "  o = vec4(col * uOpacity, uOpacity);",
    "}"].join("\n");

  function photo(gl, P, onReady) {
    var prog = link(gl, PHOTO_V, PHOTO_F);
    if (!prog) return null;
    var vao = gl.createVertexArray(), tex = [null, null], size = [[1, 1], [1, 1]], failed = false, need = P.src2 ? 2 : 1, got = 0;
    function load(i, src) {
      var im = new Image();
      im.onload = function () {
        try {
          var t = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          tex[i] = t; size[i] = [im.naturalWidth, im.naturalHeight];
        } catch (e) { failed = true; console.warn("[glfx] 사진 텍스처를 못 올렸다(file:// 이면 밑의 사진이 그대로 보인다)", e && e.name); }
        if (++got === need && onReady) onReady();
      };
      im.onerror = function () { failed = true; };
      im.src = src;
    }
    load(0, P.src);
    if (P.src2) load(1, P.src2);
    var box = P.box || [0, 0, W, H], init = P.init || {};
    var keys = P.keys || {};
    function val(name, def, s) {
      var v = init[name] === undefined ? def : init[name];
      (keys[name] || []).forEach(function (k) {   // [비트, 초, 값, 길이]
        var e = s.beat > k[0] ? 1 : s.beat < k[0] ? 0 : clamp01((s.at(k[0]) - k[1]) / Math.max(0.01, k[3] || 1.2));
        e = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
        v = v + (k[2] - v) * e;
      });
      return v;
    }
    var paper = hex(P.paper || "#efe9dd"), pos = P.pos || [0.5, 0.5];
    return function (cv, tl, op, s) {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (failed || !tex[0] || (P.src2 && !tex[1]) || op <= 0.001) return;
      var k = cv.width / W, u = prog.u;
      gl.useProgram(prog.program); gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.uniform1i(u.uA, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1] || tex[0]); gl.uniform1i(u.uB, 1);
      gl.uniform2f(u.uRes, cv.width, cv.height);
      gl.uniform4f(u.uBox, box[0] * k, box[1] * k, box[2] * k, box[3] * k);
      gl.uniform2f(u.uSizeA, size[0][0], size[0][1]); gl.uniform2f(u.uSizeB, size[1][0], size[1][1]);
      gl.uniform2f(u.uPos, pos[0], pos[1]);
      gl.uniform1f(u.uZoom, val("zoom", 1, s)); gl.uniform1f(u.uFocus, val("focus", 0, s) * k);
      gl.uniform1f(u.uMix, val("mix", 0, s)); gl.uniform1f(u.uPrint, val("print", 0, s));
      gl.uniform1f(u.uCell, Math.max(2, val("cell", 18, s)) * k); gl.uniform1f(u.uOverlap, P.overlap === undefined ? 0.25 : P.overlap);
      gl.uniform3f(u.uPaper, paper[0], paper[1], paper[2]); gl.uniform1f(u.uOpacity, op); gl.uniform1f(u.uHasB, P.src2 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function layer(slide, cv) {
    var P;
    try { P = JSON.parse(cv.getAttribute("data-glfx")); } catch (e) { console.warn("[glfx] data-glfx JSON 을 못 읽었다", cv); return null; }
    var st = cv.style;
    st.position = "absolute"; st.left = "0"; st.top = "0"; st.width = W + "px"; st.height = H + "px"; st.pointerEvents = "none";
    if (P.blend_mode) st.mixBlendMode = P.blend_mode;
    cv.setAttribute("aria-hidden", "true");
    var gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    var lastS = null;
    var draw = P.type === "dust" ? dust(gl, P) : P.type === "photo" ? photo(gl, P, function () { if (lastS) api.update(lastS); }) : rays(gl, P);
    if (!draw) return null;
    var at = P.at || [0, 0], out = P.out || null, outDur = P.outDur || 0.8, base = P.opacity === undefined ? 1 : P.opacity, ratio = 0;
    function size() {
      var sr = slide.getBoundingClientRect();
      var k = Math.min(2, Math.max(1, (sr.width / W || 1) * (window.devicePixelRatio || 1)));
      if (P.type !== "dust") k = Math.min(k, Math.sqrt(2.4e6 / (W * H)));
      if (Math.abs(k - ratio) > 0.01) { ratio = k; cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    }
    window.addEventListener("resize", function () { ratio = 0; });
    var api = {
      update: function (s) {
        lastS = s;
        size();
        var tl = elapsed(s, at), op = base;
        if (out) { var to = elapsed(s, out); if (to > 0) op *= 1 - clamp01(to / outDur); }
        draw(cv, tl, op, s);
      }
    };
    return api;
  }

  function mount(slide) {
    var list = [].map.call(slide.querySelectorAll("canvas[data-glfx]"), function (cv) { return layer(slide, cv); }).filter(Boolean);
    if (!list.length) return null;
    return { update: function (s) { for (var i = 0; i < list.length; i++) list[i].update(s); } };
  }
  window.DeckGL = { version: "1.0.0", mount: mount };
})();
