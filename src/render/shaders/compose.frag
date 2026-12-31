#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D scene, bloom;
out vec4 colour;
void main() {
  vec3 c = texture(scene, uv).rgb + texture(bloom, uv).rgb * 0.55;
  float peak = max(max(c.r, c.g), max(c.b, 0.0001));
  c *= (1.0 - exp(-peak * 1.35)) / peak;          // roll off brightness, not hue
  c *= 1.0 - 0.35 * pow(length(uv - 0.5) * 1.25, 3.0);
  colour = vec4(pow(c, vec3(0.92)), 1.0);
}
