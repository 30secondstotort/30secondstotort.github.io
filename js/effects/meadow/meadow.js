import { createCanvas } from '../../lib/canvas.js';
import { hasFinePointer, prefersReducedMotion } from '../../lib/environment.js';
import { AMBIENT_INTERVAL, runWhileVisible } from '../../lib/frame-loop.js';
import { measurePhones } from '../../lib/occlusion.js';
import { onLayout } from '../../lib/resize.js';
import { createProgram, hasRealGpu, onContextRestored } from '../../lib/webgl.js';
import { plantMeadow } from './plants.js';
import { PressField } from './press-field.js';
import { BLADE_FRAGMENT_SHADER, BLADE_VERTEX_SHADER, FLOWER_FRAGMENT_SHADER, FLOWER_VERTEX_SHADER } from './shaders.js';

const VALUES_PER_PLANT = 8;
const CLOCK_PERIOD = 4000; // seconds; keeps the precision of shader floats
const TOUCH_INTERVAL = 30; // saves the battery of a phone

/** Triangle strips: x across the blade, y along it. */
const DETAILED_BLADE = [-1, 0, 1, 0, -1, 0.38, 1, 0.38, -1, 0.72, 1, 0.72, 0, 1];
const SIMPLE_BLADE = [-1, 0, 1, 0, -1, 0.5, 1, 0.5, 0, 1];
const SQUARE = [-1, -1, 1, -1, -1, 1, 1, 1];

/** Lowers the resolution step by step while the median frame is too long. */
const PACE = {
  sampleSize: 50,
  slowFrame: hasFinePointer ? 27 : 48,
  pause: 250, // a longer gap is a hidden tab, not a slow frame
  resolutions: [1.5, 1.1, 0.7],
};

/**
 * Domino Delights: a meadow with about 25 000 blades of grass. Every blade is an instance of one small mesh,
 * bent in the vertex shader by the wind and by the mouse. Without a real GPU it is a still picture.
 */
export function startMeadow(card) {
  const canvas = createCanvas('effect-layer meadow');
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) return;
  card.prepend(canvas);

  const field = new PressField();
  const isStill = prefersReducedMotion || !hasRealGpu();
  let renderer = createRenderer(gl, field);
  let resolutionStep = 0;
  let frameTimes = [];
  let previousFrameAt = 0;

  const draw = (now) => renderer.draw(prefersReducedMotion ? 0 : now);

  function applyResolution() {
    renderer.setResolution(Math.min(PACE.resolutions[resolutionStep], devicePixelRatio || 1));
  }

  function layOut() {
    const { clientWidth: width, clientHeight: height } = canvas;
    field.resize(width, height);
    renderer.setSize(width, height);
    applyResolution();
    renderer.setPlants(plantMeadow(width, height, measurePhones(card, canvas)));
    draw(performance.now());
  }

  onLayout(layOut);
  onContextRestored(canvas, () => {
    renderer = createRenderer(gl, field);
    layOut();
  });
  if (isStill) return;

  card.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = canvas.getBoundingClientRect();
    field.press(event.clientX - bounds.left, event.clientY - bounds.top);
  });
  card.addEventListener('pointerleave', () => field.release());

  function keepPace(now) {
    const frameTime = now - previousFrameAt;
    previousFrameAt = now;
    if (frameTime > PACE.pause) return;
    frameTimes.push(frameTime);
    if (frameTimes.length < PACE.sampleSize) return;

    const median = frameTimes.sort((a, b) => a - b)[PACE.sampleSize / 2];
    frameTimes = [];
    if (median <= PACE.slowFrame || resolutionStep === PACE.resolutions.length - 1) return;
    resolutionStep += 1;
    applyResolution();
  }

  runWhileVisible(
    canvas,
    (now, elapsed) => {
      keepPace(now);
      if (field.update(elapsed)) renderer.uploadPress();
      draw(now);
    },
    {
      rootMargin: '80px 0px', // nobody should see the grass standing still
      onEnter: () => (frameTimes = []),
      interval: () => {
        if (!hasFinePointer) return TOUCH_INTERVAL;
        return field.isPressed ? 0 : AMBIENT_INTERVAL;
      },
    },
  );
}

function createRenderer(gl, field) {
  const attributes = ['aVertex', 'aBlade', 'aLook'];
  const bladeProgram = withUniforms(gl, createProgram(gl, BLADE_VERTEX_SHADER, BLADE_FRAGMENT_SHADER, attributes));
  const flowerProgram = withUniforms(gl, createProgram(gl, FLOWER_VERTEX_SHADER, FLOWER_FRAGMENT_SHADER, attributes));
  const near = createInstancedMesh(gl, DETAILED_BLADE);
  const far = createInstancedMesh(gl, SIMPLE_BLADE);
  const fading = createInstancedMesh(gl, SIMPLE_BLADE);
  const flowers = createInstancedMesh(gl, SQUARE);
  let width = 0;
  let height = 0;

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function activate({ program, uniforms }, seconds) {
    gl.useProgram(program);
    gl.uniform2f(uniforms.size, width, height);
    gl.uniform1f(uniforms.time, seconds);
    gl.uniform1i(uniforms.press, 0);
  }

  return {
    setSize(newWidth, newHeight) {
      width = newWidth;
      height = newHeight;
      const { columns, rows, offsets } = field;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, columns, rows, 0, gl.RGBA, gl.FLOAT, offsets);
    },

    setResolution(pixelRatio) {
      gl.canvas.width = width * pixelRatio;
      gl.canvas.height = height * pixelRatio;
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    },

    setPlants(plants) {
      near.setInstances(plants.near);
      far.setInstances(plants.far);
      fading.setInstances(plants.fading);
      flowers.setInstances(plants.flowers);
    },

    uploadPress() {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, field.columns, field.rows, gl.RGBA, gl.FLOAT, field.offsets);
    },

    draw(now) {
      const seconds = (now / 1000) % CLOCK_PERIOD;
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      activate(bladeProgram, seconds);
      near.draw();
      far.draw();

      gl.enable(gl.BLEND);
      gl.depthMask(false);
      fading.draw();

      gl.disable(gl.DEPTH_TEST);
      activate(flowerProgram, seconds);
      flowers.draw();
    },
  };
}

function withUniforms(gl, program) {
  return {
    program,
    uniforms: {
      size: gl.getUniformLocation(program, 'uSize'),
      time: gl.getUniformLocation(program, 'uTime'),
      press: gl.getUniformLocation(program, 'uPress'),
    },
  };
}

/** One mesh drawn many times. An instance is two vec4 attributes at locations 1 and 2. */
function createInstancedMesh(gl, vertices) {
  const vertexArray = gl.createVertexArray();
  const instanceBuffer = gl.createBuffer();
  let instanceCount = 0;

  gl.bindVertexArray(vertexArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
  for (const [index, location] of [1, 2].entries()) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, VALUES_PER_PLANT * 4, index * 16);
    gl.vertexAttribDivisor(location, 1);
  }

  return {
    setInstances(values) {
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
      instanceCount = values.length / VALUES_PER_PLANT;
    },

    draw() {
      gl.bindVertexArray(vertexArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices.length / 2, instanceCount);
    },
  };
}
