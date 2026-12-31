#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform vec2 offset;
out vec4 colour;
void main() {
  vec3 c = texture(source, uv).rgb * 0.227;
  for (int i = 1; i < 5; i++) {
    float w = i == 1 ? 0.195 : i == 2 ? 0.122 : i == 3 ? 0.054 : 0.016;
    c += (texture(source, uv + offset * float(i)).rgb + texture(source, uv - offset * float(i)).rgb) * w;
  }
  colour = vec4(c, 1.0);
}
