#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec4 place;   // x, y, radius, rotation
layout(location=2) in vec4 look;    // hue, shape, light, seed
uniform vec2 centre, viewport;
uniform float zoom, time;
out vec2 uv;
flat out vec4 style;
flat out float px;
void main() {
  float shape = look.y;
  // Extra margin for the halo; long parts need length more than width.
  float pad = shape == 1.0 ? 1.5 : shape == 8.0 ? 3.0 : shape == 9.0 ? 3.0 : shape == 10.0 ? 1.15 : 1.9;
  uv = corner * pad;
  float c = cos(place.w), s = sin(place.w);
  vec2 world = place.xy + mat2(c, s, -s, c) * (uv * place.z);
  vec2 screen = (world - centre) * zoom;
  gl_Position = vec4(screen / viewport * vec2(2.0, -2.0), 0.0, 1.0);
  style = look;
  px = 1.0 / max(1.0, place.z * zoom);
}
