#version 300 es
precision highp float;
in vec2 uv;
flat in vec4 style;
flat in float px;
uniform float time;
out vec4 colour;

vec3 hsv(float h, float s, float v) {
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
float fill(float d) { return 1.0 - smoothstep(-px * 1.5, px * 1.5, d); }
float glow(float d, float k) { return exp(-max(d, 0.0) * k); }

void main() {
  float shape = style.y, light = style.z, seed = style.w;
  vec3 tint = hsv(style.x, 0.82, 1.0);
  float r = length(uv), a = atan(uv.y, uv.x);
  vec3 col = vec3(0.0);
  if (shape < 0.5) {            // body: soft membrane, bright rim, breathing nucleus
    float wob = 0.045 * sin(a * 3.0 + time * 2.1 + seed) + 0.025 * sin(a * 5.0 - time * 3.0);
    float d = r - 1.0 - wob;
    float rim = exp(-abs(d) * 11.0);
    float inner = fill(d) * (0.10 + 0.22 * r * r);
    float nucleus = exp(-dot(uv - vec2(-0.2, 0.05 * sin(time + seed)), uv - vec2(-0.2, 0.0)) * 14.0);
    col = tint * (rim * 0.75 + inner + glow(d, 4.5) * 0.14) + mix(tint, vec3(1.0), 0.65) * nucleus * 0.55;
  } else if (shape < 1.5) {     // lash
    float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
    float y = uv.y - sin(t * 7.0 - time * 9.0 + seed) * 0.34 * t;
    float d = abs(y) - mix(0.13, 0.025, t);
    col = tint * (fill(d) * 0.65 + glow(d, 9.0) * 0.14) * step(abs(uv.x), 1.0);
  } else if (shape < 2.5) {     // maw: open crescent
    float d = abs(r - 0.75) - 0.2;
    float open = smoothstep(0.35, 0.75, abs(a));
    col = mix(tint, vec3(1.0, 0.45, 0.35), 0.5) * (fill(d) * 0.9 + glow(d, 6.0) * 0.2) * open;
  } else if (shape < 3.5) {     // lance
    float d = abs(uv.y) - 0.16 * (1.0 - uv.x) * 0.5;
    col = mix(tint, vec3(1.0), 0.55) * (fill(d) + glow(d, 10.0) * 0.18) * step(abs(uv.x), 1.0);
  } else if (shape < 4.5) {     // lumen
    col = tint * (fill(r - 0.65) * 0.55 + exp(-r * r * 2.5) * 0.45);
  } else if (shape < 5.5) {     // venom sac
    float pulse = 0.8 + 0.2 * sin(time * 4.0 + seed);
    col = tint * (exp(-abs(r - 0.7 * pulse) * 9.0) * 0.8 + exp(-r * r * 6.0) * 0.5);
  } else if (shape < 6.5) {     // shell plate
    float d = abs(r - 0.9) - 0.12;
    col = mix(tint, vec3(0.75, 0.85, 1.0), 0.6) * fill(d) * 0.75 * smoothstep(1.3, 0.7, abs(a));
  } else if (shape < 7.5) {     // eye
    col = vec3(0.9, 0.97, 1.0) * fill(r - 0.6) * 0.9 - tint * fill(r - 0.28) * 0.7;
  } else if (shape < 8.5) {     // mote
    col = tint * (exp(-r * r * 2.2) * 0.55);
  } else if (shape < 9.5) {     // virion: spiked star
    float d = r - (0.62 + 0.38 * pow(abs(cos(a * 3.0)), 8.0));
    col = tint * (fill(d) * 0.85) + tint * glow(d, 4.0) * 0.18;
  } else if (shape < 10.5) {    // wall
    col = vec3(0.20, 0.27, 0.40) * fill(r - 1.0) + vec3(0.35, 0.55, 0.85) * exp(-abs(r - 1.0) * 9.0) * 0.25;
  } else if (shape > 11.5) {    // scent trail: a faint haze
    col = tint * exp(-r * r * 2.4) * 0.2;
  } else {                      // current arrow
    float x = fract(uv.x * 0.8 - time * 0.7);
    float chevron = abs(x - 0.5 + abs(uv.y) * 0.45) - 0.07;
    col = tint * fill(chevron) * 0.16 * smoothstep(1.0, 0.3, r);
  }
  col *= light * smoothstep(1.9 + step(7.5, shape) * 1.1, 1.3, r);
  float cover = shape > 11.5 ? 0.0 : clamp((max(col.r, max(col.g, col.b)) - 0.08) * 0.9, 0.0, 0.85);
  colour = vec4(col, cover);
}
