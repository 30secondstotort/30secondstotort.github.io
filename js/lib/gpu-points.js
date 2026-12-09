import { measurePhones } from './occlusion.js';
import { createProgram, hasRealGpu, onContextRestored } from './webgl.js';

/**
 * Particles drawn as GPU points. Movement and twinkling are computed in the vertex shader,
 * so a frame costs one draw call and uploads nothing but the time.
 */

const MAX_PHONES = 4;
const MAX_RAYS = 24;
const VALUES_PER_POINT = 8;
const CLOCK_PERIOD = 4000; // seconds; keeps the precision of shader floats

const createVertexShader = (main) => `#version 300 es
precision highp float;

in vec4 a;
in vec4 b;

uniform vec2 uSize;
uniform float uTime;
uniform float uPixelRatio;
uniform vec4 uPhones[${MAX_PHONES}];      // center, half size
uniform vec2 uPhoneAngles[${MAX_PHONES}]; // cos, sin
uniform vec2 uRays[${MAX_RAYS}];          // angle, half width

out float vRadius;
out float vExtent;
out float vAlpha;
out float vSparkle;
out vec3 vColor;

bool isBehindPhone(vec2 point, float radius) {
  for (int i = 0; i < ${MAX_PHONES}; i++) {
    vec2 d = point - uPhones[i].xy;
    vec2 angle = uPhoneAngles[i];
    vec2 local = vec2(d.x * angle.x + d.y * angle.y, d.y * angle.x - d.x * angle.y);
    if (all(lessThan(abs(local), uPhones[i].zw - radius))) return true;
  }
  return false;
}

// 1 in the middle of a sun ray, 0 outside of all rays
float getRayLight(vec2 fromSun, float spread) {
  float angle = atan(fromSun.y, fromSun.x);
  float light = 0.0;
  for (int i = 0; i < ${MAX_RAYS}; i++) {
    if (uRays[i].y > 0.0) light = max(light, 1.0 - abs(angle - uRays[i].x) / (uRays[i].y * spread));
  }
  return light;
}

void emit(vec2 point, float radius, float extent, float alpha, vec3 color, float sparkle) {
  vRadius = radius * uPixelRatio;
  vExtent = extent * uPixelRatio;
  vAlpha = alpha;
  vSparkle = sparkle;
  vColor = color;
  gl_PointSize = 2.0 * vExtent;
  vec2 clip = point / uSize * 2.0 - 1.0;
  gl_Position = isBehindPhone(point, extent) ? vec4(2, 2, 2, 1) : vec4(clip.x, -clip.y, 0, 1);
}

void main() {
${main}
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in float vRadius;
in float vExtent;
in float vAlpha;
in float vSparkle;
in vec3 vColor;

uniform float uPixelRatio;
out vec4 color;

// One arm of the cross on a bright star
float getArm(float across, float along) {
  float halfWidth = 0.35 * uPixelRatio + 0.5;
  return clamp(halfWidth - across, 0.0, min(1.0, 0.7 * uPixelRatio)) * step(along, vRadius * 4.0);
}

void main() {
  vec2 offset = (gl_PointCoord * 2.0 - 1.0) * vExtent;
  float alpha = clamp(vRadius + 0.5 - length(offset), 0.0, 1.0) * vAlpha;
  if (vSparkle > 0.0) {
    vec2 distance = abs(offset);
    alpha = max(alpha, vSparkle * max(getArm(distance.y, distance.x), getArm(distance.x, distance.y)));
  }
  color = vec4(vColor * alpha, alpha);
}`;

/**
 * @param {Element} card
 * @param {HTMLCanvasElement} canvas
 * @param {object} options
 * @param {string} options.main body of the vertex shader; it reads `a` and `b` and calls `emit`
 * @param {number[][]} [options.rays] [angle, half width] of the sun rays
 * @returns {object | null} null without a real GPU: the caller then draws on a 2D canvas
 */
export function createPointRenderer(card, canvas, { main, rays = [] }) {
  if (!hasRealGpu()) return null;
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return null;

  let program;
  let timeUniform;
  let pointCount = 0;
  let lastPoints = null; // the arguments of setPoints
  let lastDrawAt = 0;

  const uniform = (name) => gl.getUniformLocation(program, name);

  function prepare() {
    program = createProgram(gl, createVertexShader(main), FRAGMENT_SHADER, ['a', 'b']);
    timeUniform = uniform('uTime');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const location of [0, 1]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 4, gl.FLOAT, false, VALUES_PER_POINT * 4, location * 16);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (rays.length > 0) gl.uniform2fv(uniform('uRays'), rays.flat());
  }

  function updatePhones() {
    const phones = measurePhones(card, canvas).slice(0, MAX_PHONES);
    if (phones.length === 0) return;
    gl.uniform4fv(
      uniform('uPhones'),
      phones.flatMap((phone) => [phone.x, phone.y, phone.halfWidth, phone.halfHeight]),
    );
    gl.uniform2fv(
      uniform('uPhoneAngles'),
      phones.flatMap((phone) => [phone.cos, phone.sin]),
    );
  }

  /** @param {number[]} points eight values per point: `a` and `b` of the shader */
  function setPoints(points, width, height, pixelRatio) {
    lastPoints = [points, width, height, pixelRatio];
    canvas.width = width * pixelRatio;
    canvas.height = height * pixelRatio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniform('uSize'), width, height);
    gl.uniform1f(uniform('uPixelRatio'), pixelRatio);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    pointCount = points.length / VALUES_PER_POINT;
    updatePhones();
  }

  function draw(now) {
    lastDrawAt = now;
    gl.uniform1f(timeUniform, (now / 1000) % CLOCK_PERIOD);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, pointCount);
  }

  prepare();
  onContextRestored(canvas, () => {
    prepare();
    if (!lastPoints) return;
    setPoints(...lastPoints);
    draw(lastDrawAt);
  });

  return { updatePhones, setPoints, draw };
}
