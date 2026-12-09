/** GLSL of the meadow. All coordinates are CSS pixels of the canvas, y points down. */

const COMMON = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uTime;
uniform highp sampler2D uPress; // how the mouse bends the grass: x, y, flatness

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
    mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x),
    f.y);
}

// Waves of wind that roll over the field. Far grass moves in smaller steps.
float getGust(vec2 root, float depth) {
  float zoom = 1.0 / (0.32 + depth);
  vec2 p = vec2((root.x - uSize.x * 0.5) * zoom * 0.0042, zoom * 2.6);
  float large = noise(p + vec2(-uTime * 0.42, uTime * 0.07));
  float small = noise(p * 2.3 + vec2(-uTime * 0.8, 3.0));
  return smoothstep(0.42, 0.86, large * 0.72 + small * 0.34);
}

vec3 getPress(vec2 root, float height) {
  return textureLod(uPress, (root - vec2(0, height * 0.4)) / uSize, 0.0).xyz;
}

vec4 toClip(vec2 point, float z) {
  return vec4(point.x / uSize.x * 2.0 - 1.0, 1.0 - point.y / uSize.y * 2.0, z, 1);
}
`;

/** Per blade: aBlade = x, y, height, width; aLook = lean, phase, tint, depth in thousandths + shade. */
export const BLADE_VERTEX_SHADER = `${COMMON}
in vec2 aVertex; // x: -1..1 across the blade, y: 0..1 along it
in vec4 aBlade;
in vec4 aLook;
out vec3 vColor;
out float vAlpha;

// The background of the card at this height, so that far grass melts into it
vec3 getBackground(float y) {
  float position = 0.32 + 0.68 * y / uSize.y;
  vec3 top = vec3(0.7490, 0.9412, 0.4784);
  vec3 middle = vec3(0.4824, 0.8118, 0.2902);
  vec3 bottom = vec3(0.3098, 0.6157, 0.1843);
  return mix(mix(top, middle, clamp(position / 0.55, 0.0, 1.0)), bottom, clamp((position - 0.55) / 0.45, 0.0, 1.0));
}

vec3 getColor(float along, float tint, float gust, float depth) {
  vec3 root = mix(vec3(0.13, 0.40, 0.10), vec3(0.17, 0.47, 0.11), tint);
  vec3 middle = mix(vec3(0.27, 0.62, 0.15), vec3(0.38, 0.70, 0.17), tint);
  vec3 tip = mix(vec3(0.55, 0.83, 0.25), vec3(0.74, 0.92, 0.33), tint);
  vec3 color = along < 0.5 ? mix(root, middle, along * 2.0) : mix(middle, tip, along * 2.0 - 1.0);
  color += vec3(0.26, 0.22, 0.10) * gust * smoothstep(0.25, 1.0, along);
  color *= 0.94 + 0.12 * fract(aLook.w);
  return mix(color, vec3(0.62, 0.87, 0.36), (1.0 - smoothstep(0.0, 0.5, depth)) * 0.45);
}

void main() {
  vec2 root = aBlade.xy;
  float along = aVertex.y;
  float depth = floor(aLook.w) / 1000.0;
  float gust = getGust(root, depth);
  vec3 press = getPress(root, aBlade.z);

  float sway = sin(uTime * 2.1 + aLook.y) * 0.05 + sin(uTime * 4.7 + aLook.y * 1.7) * 0.05 * gust;
  float bend = clamp(aLook.x + gust * 0.62 + sway + clamp(press.x, -1.3, 1.3), -1.5, 1.6);
  float height = aBlade.z * (1.0 - press.z * 0.34) * (1.0 - abs(bend) * 0.16);

  vec2 point = root;
  point.x += bend * height * along * along * 0.85;
  point.y -= height * (along - 0.22 * bend * bend * along * along);
  point.y += press.y * aBlade.z * 0.25 * along;
  point.x += aVertex.x * aBlade.w * (1.0 - pow(along, 1.7)) * 0.5;

  // Lower roots are closer to the viewer.
  gl_Position = toClip(point, 0.9 - 1.8 * root.y / (uSize.y + 80.0));
  vColor = mix(getBackground(point.y), getColor(along, aLook.z, gust, depth), smoothstep(0.0, 0.36, depth));
  vAlpha = smoothstep(-0.001, 0.05, depth);
}`;

export const BLADE_FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in vec3 vColor;
in float vAlpha;
out vec4 color;

void main() {
  color = vec4(vColor * vAlpha, vAlpha);
}`;

/** Per flower: aBlade = x, y, stem height, radius; aLook = red, green, blue, rotation. */
export const FLOWER_VERTEX_SHADER = `${COMMON}
in vec2 aVertex;
in vec4 aBlade;
in vec4 aLook;
out vec2 vPosition;
out vec3 vColor;

float getHorizon(float x) {
  float u = x / uSize.x;
  return uSize.y * (0.085 + 0.06 * sin(u * 3.3 + 2.5) + 0.014 * sin(u * 8.0 + 1.0));
}

void main() {
  vec2 root = aBlade.xy;
  float stem = aBlade.z;
  float horizon = getHorizon(root.x);
  float depth = clamp((root.y - horizon) / (uSize.y - horizon), 0.0, 1.0);
  vec3 press = getPress(root, stem);
  float bend = clamp(getGust(root, depth) * 0.5 + sin(uTime * 2.0 + aLook.w) * 0.05 + press.x, -1.2, 1.2);

  float angle = aLook.w + bend * 0.5;
  mat2 rotation = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  vec2 center = root + vec2(bend * stem * 0.7, -stem * (1.0 - press.z * 0.35 - 0.15 * bend * bend));
  gl_Position = toClip(center + rotation * aVertex * aBlade.w * vec2(1.0, 0.86), 0.0);
  vPosition = aVertex;
  vColor = aLook.xyz;
}`;

export const FLOWER_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vPosition;
in vec3 vColor;
out vec4 color;

void main() {
  float radius = length(vPosition);
  float angle = atan(vPosition.y, vPosition.x);
  float petalEdge = 0.52 + 0.42 * pow(abs(cos(angle * 2.5)), 0.65); // five petals
  float blur = fwidth(radius) * 1.2;
  float alpha = 1.0 - smoothstep(petalEdge - blur, petalEdge + blur, radius);

  vec3 petals = mix(vColor * 0.86, vColor, smoothstep(0.2, 0.8, radius));
  vec3 center = vec3(1.0, 0.80, 0.22);
  color = vec4(mix(center, petals, smoothstep(0.26 - blur, 0.26 + blur, radius)) * alpha, alpha);
}`;
