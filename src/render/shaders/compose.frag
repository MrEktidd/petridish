#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D scene, bloom;
out vec4 colour;
void main() {
  vec3 c = texture(scene, uv).rgb + texture(bloom, uv).rgb * 0.75;
  c = 1.0 - exp(-c * 1.25);                       // soft highlight rolloff keeps crowds colourful
  c *= 1.0 - 0.35 * pow(length(uv - 0.5) * 1.25, 3.0);
  colour = vec4(pow(c, vec3(0.92)), 1.0);
}
