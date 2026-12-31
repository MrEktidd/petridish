#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 centre, viewport, dish;
uniform float zoom, time, radius, light, heat;
uniform vec4 regions[12];   // x, y, radius, kind (0 none, 1 shallows, 2 vent, 3 cold, 4 bloom)
out vec4 colour;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec2 world = centre + (uv - 0.5) * viewport * vec2(1.0, -1.0) / zoom;
  float d = length(world - dish) / radius;
  vec3 col = vec3(0.004, 0.006, 0.012);
  if (d < 1.0) {
    vec2 q = world * 0.0022;
    float n = fbm(q + vec2(fbm(q + time * 0.015), fbm(q - time * 0.012)) * 1.8);
    vec3 cold = vec3(0.008, 0.035, 0.070), warm = vec3(0.070, 0.018, 0.045);
    col = mix(cold, warm, clamp((heat - 0.35) * 1.4, 0.0, 1.0)) * (0.5 + n * 1.1);
    col += vec3(0.010, 0.030, 0.030) * light * (0.4 + n);
    for (int i = 0; i < 12; i++) {
      vec4 g = regions[i];
      if (g.w < 0.5) continue;
      vec2 off = world - g.xy;
      float q2 = dot(off, off) / (g.z * g.z);
      if (q2 >= 1.0) continue;
      float w = (1.0 - q2) * (0.55 + n * 0.9);
      vec3 tone = g.w < 1.5 ? vec3(0.030, 0.150, 0.125) * light
                : g.w < 2.5 ? vec3(0.170, 0.050, 0.012)
                : g.w < 3.5 ? vec3(0.020, 0.075, 0.190)
                : vec3(0.080, 0.105, 0.016);
      col += tone * w;
    }
  }
  col += vec3(0.14, 0.30, 0.42) * exp(-abs(d - 1.0) * radius * zoom * 0.12);
  colour = vec4(col, 1.0);
}
