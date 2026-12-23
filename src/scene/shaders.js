// GLSL used by both the home scene and the planet detail view. Colours are
// written directly as screen (sRGB) values, so what you type is what you see.

export const flatVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vPos;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Deep space, the sun's glow and faint coloured haze, in one full-screen pass.
export const skyFragment = /* glsl */ `
  uniform vec2 uSize;
  uniform vec2 uSun;
  uniform float uSunRadius;
  uniform float uTime;
  uniform float uTall;
  uniform sampler2D uNoise;
  varying vec2 vPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 p = vPos / uSize + 0.5;
    float unit = min(uSize.x, uSize.y);
    vec3 col = vec3(0.004, 0.006, 0.014);

    float cloud = texture2D(uNoise, vPos / (unit * 2.6)).r;
    float wisps = texture2D(uNoise, vPos / (unit * 1.3) + cloud * 0.25).b;

    // blue light rising from below
    vec2 blueAt = mix(vec2(0.43, 0.02), vec2(0.2, 0.1), uTall);
    float blue = length((p - blueAt) * uSize) / unit;
    col += vec3(0.05, 0.17, 0.4) * exp(-blue * 2.6) * (0.55 + 0.9 * cloud);
    col += vec3(0.07, 0.16, 0.2) * exp(-blue * 1.7) * smoothstep(0.4, 0.85, wisps) * 0.8;

    // red haze in the far corner
    vec2 redAt = mix(vec2(1.03, 0.92), vec2(1.1, 0.8), uTall);
    float red = length((p - redAt) * uSize) / unit;
    col += vec3(0.46, 0.13, 0.08) * exp(-red * 2.4) * (0.6 + 0.6 * cloud);

    // the sun's glow, broken up by slow streamers
    vec2 s = vPos - uSun;
    float d = length(s) / uSunRadius;
    float turn = atan(s.y, s.x) / 6.28318;
    float streams = texture2D(uNoise, vec2(turn * 5.0, d * 0.22 - uTime * 0.008)).r;
    float flares = texture2D(uNoise, vec2(turn * 9.0 + 0.3, d * 0.5 - uTime * 0.012)).g;
    float out1 = max(d - 1.0, 0.0);
    col += vec3(0.78, 0.07, 0.01) * exp(-out1 * mix(8.5, 3.6, streams));
    col += vec3(0.95, 0.36, 0.04) * exp(-out1 * mix(34.0, 11.0, flares));

    col += (hash(gl_FragCoord.xy) - 0.5) / 128.0; // hides colour banding
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const sunFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSunRadius;
  uniform sampler2D uNoise;
  varying vec2 vUv;

  vec3 fire(float h) {
    vec3 c = mix(vec3(0.26, 0.015, 0.0), vec3(0.74, 0.11, 0.0), smoothstep(0.12, 0.38, h));
    c = mix(c, vec3(0.98, 0.36, 0.01), smoothstep(0.34, 0.56, h));
    c = mix(c, vec3(1.0, 0.66, 0.12), smoothstep(0.54, 0.74, h));
    return mix(c, vec3(1.0, 0.95, 0.76), smoothstep(0.74, 0.98, h));
  }

  void main() {
    vec2 q = vUv * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;

    // wrap the flat noise around a ball
    vec2 s = q * asin(r) / max(r, 0.001) * 0.58;
    s.x += uTime * 0.0012;

    float big = texture2D(uNoise, s * 1.1 + 0.2).b;
    float a = texture2D(uNoise, s * 2.2 + uTime * 0.0016).r;
    float b = texture2D(uNoise, s * 3.4 + (a - 0.5) * 0.22 - uTime * 0.002).g;
    float c = texture2D(uNoise, s * 8.0 + (b - 0.5) * 0.12 + uTime * 0.003).g;
    float dark = texture2D(uNoise, s * 1.7 + (b - 0.5) * 0.1 + 0.55).g;

    float h = 0.03 + a * 0.3 + b * 0.38 + c * 0.24;
    h += smoothstep(0.52, 0.86, big) * 0.42 * (0.45 + b);
    h -= smoothstep(0.62, 0.9, dark) * (1.0 - big) * 0.3;
    h -= smoothstep(0.55, 1.0, r) * 0.1;

    vec3 col = fire(h);
    col += vec3(0.7, 0.16, 0.01) * pow(r, 14.0) * 0.8;
    float edge = 1.0 - smoothstep(1.0 - 2.0 / uSunRadius, 1.0, r);
    gl_FragColor = vec4(col, edge);
  }
`;

export const starVertex = /* glsl */ `
  attribute vec3 aStar; // size, brightness, twinkle offset
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vLight;
  void main() {
    vLight = aStar.y * (0.75 + 0.25 * sin(uTime * (0.4 + aStar.z) + aStar.z * 40.0));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aStar.x * uPixelRatio;
  }
`;

export const starFragment = /* glsl */ `
  varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), (1.0 - smoothstep(0.2, 1.0, d)) * vLight);
  }
`;

export const orbitVertex = /* glsl */ `
  attribute vec3 aLine; // side (-1..1), half width, opacity
  varying vec3 vLine;
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const orbitFragment = /* glsl */ `
  uniform float uActive;
  varying vec3 vLine;
  void main() {
    float inside = (1.0 - abs(vLine.x)) * vLine.y;
    float alpha = clamp(inside, 0.0, 1.0) * vLine.z;
    vec3 col = mix(vec3(0.8, 0.79, 0.8), vec3(1.0, 0.72, 0.38), uActive);
    gl_FragColor = vec4(col, min(alpha * (1.0 + uActive * 0.9), 1.0));
  }
`;

export const cometFragment = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  uniform sampler2D uNoise;
  varying vec2 vUv;
  void main() {
    // head at the left end of the quad, tail fanning out to the right
    float x = vUv.x - 0.08;
    float y = (vUv.y - 0.5) * 0.3;
    float head = exp(-pow(length(vec2(x, y)) / 0.032, 2.0));
    float t = clamp(x / 0.9, 0.0, 1.0);
    float width = 0.018 + t * 0.045;
    float body = exp(-pow(y / width, 2.0)) * step(0.0, x) * pow(1.0 - t, 1.8);
    float grain = texture2D(uNoise, vec2(vUv.x * 1.4 - uTime * 0.03, vUv.y * 0.7)).g;
    vec3 col = vec3(0.92, 1.0, 0.95) * head * 1.2;
    col += mix(vec3(0.75, 0.78, 0.95), vec3(0.42, 0.3, 0.78), t) * body * (0.35 + 0.8 * grain);
    gl_FragColor = vec4(col * uOpacity, 1.0);
  }
`;

export const planetVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const viewDirection = /* glsl */ `
  vec3 toViewer(vec3 world) {
    return isOrthographic
      ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
      : normalize(cameraPosition - world);
  }
`;

export const planetFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uLight;
  uniform vec3 uGlow;
  uniform vec3 uCentre;
  uniform vec3 uRingAxis;
  uniform float uRadius;
  uniform float uRingShadow;
  uniform float uGain;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  ${viewDirection}
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 l = normalize(uLight - vWorld);
    float facing = dot(n, l);
    float day = smoothstep(-0.12, 0.85, facing);

    // the rings block some sunlight
    if (uRingShadow > 0.5) {
      float slope = dot(l, uRingAxis);
      float t = -dot(vWorld - uCentre, uRingAxis) / (abs(slope) < 0.001 ? 0.001 : slope);
      float hit = length(vWorld + l * t - uCentre) / uRadius;
      float band = smoothstep(1.4, 1.55, hit) * (1.0 - smoothstep(2.2, 2.27, hit));
      day *= 1.0 - 0.6 * band * step(0.0, t);
    }

    vec3 col = texture2D(uMap, vUv).rgb;
    col = min(col * uGain, 1.0) * mix(0.03, 1.02, day);
    float rim = pow(1.0 - max(dot(n, toViewer(vWorld)), 0.0), 3.0);
    col += uGlow * rim * day * 0.5;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const atmosphereFragment = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uGlow;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  ${viewDirection}
  void main() {
    vec3 n = normalize(vNormalW);
    float depth = clamp(-dot(n, toViewer(vWorld)) / 0.3, 0.0, 1.0);
    float day = smoothstep(-0.35, 0.7, dot(n, normalize(uLight - vWorld)));
    gl_FragColor = vec4(uGlow * pow(depth, 2.6) * day * 0.6, 1.0);
  }
`;

export const ringVertex = /* glsl */ `
  varying float vRadius;
  varying vec3 vWorld;
  void main() {
    vRadius = length(position.xy);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const ringFragment = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uLight;
  uniform vec3 uCentre;
  uniform float uRadius;
  uniform float uThin;
  varying float vRadius;
  varying vec3 vWorld;

  float band(float from, float to, float soft) {
    soft = max(soft, fwidth(vRadius) * 1.4); // keeps small rings smooth
    return smoothstep(from, from + soft, vRadius) * (1.0 - smoothstep(to - soft, to, vRadius));
  }

  void main() {
    float grooves = texture2D(uNoise, vec2(vRadius * 1.9, 0.37)).g;
    float fine = texture2D(uNoise, vec2(vRadius * 6.5, 0.71)).r;
    float alpha;
    vec3 col;
    if (uThin > 0.5) {
      float pixel = fwidth(vRadius);
      float half_ = max(0.03, pixel * 0.5); // never thinner than one pixel
      alpha = 0.65 * (1.0 - smoothstep(half_, half_ + pixel, abs(vRadius - 1.97)));
      col = vec3(0.82, 0.9, 0.93);
    } else {
      alpha = band(1.24, 1.54, 0.05) * 0.28 * (0.5 + grooves);
      alpha += band(1.52, 1.95, 0.02) * (0.72 + 0.3 * fine);
      alpha += band(2.02, 2.27, 0.015) * (0.55 + 0.25 * fine);
      alpha *= 1.0 - 0.7 * band(2.2, 2.215, 0.004);
      col = mix(vec3(0.5, 0.41, 0.29), vec3(0.93, 0.83, 0.64), 0.25 + 0.75 * grooves);
      col *= 0.7 + 0.45 * fine;
    }

    // the planet's shadow falling across the rings
    vec3 l = normalize(uLight - vWorld);
    vec3 v = vWorld - uCentre;
    float along = dot(v, l);
    float miss = length(v - l * along) / uRadius;
    float shadow = step(along, 0.0) * (1.0 - smoothstep(0.96, 1.03, miss));
    gl_FragColor = vec4(col * (1.0 - 0.92 * shadow), alpha);
  }
`;
