#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 centre, viewport, dish;
uniform float zoom, time, radius, light, heat;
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
    col += vec3(0.012, 0.045, 0.040) * light * max(0.0, 1.0 - d * d) * (0.4 + n);
  }
  col += vec3(0.14, 0.30, 0.42) * exp(-abs(d - 1.0) * radius * zoom * 0.12);
  colour = vec4(col, 1.0);
}
