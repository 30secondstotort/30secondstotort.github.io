const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software|basic render/i;

export function isSoftwareRenderer(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return Boolean(info) && SOFTWARE_RENDERER.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

let realGpu;

/** Shaders emulated on the CPU are slower than a plain 2D canvas, so effects check for a GPU first. */
export function hasRealGpu() {
  if (realGpu === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    realGpu = Boolean(gl) && !isSoftwareRenderer(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return realGpu;
}

/**
 * A phone can take the GPU away from a page, usually while another app is open. Everything that was uploaded
 * is lost then, so `restore` has to create it again when the browser gives the GPU back.
 */
export function onContextRestored(canvas, restore) {
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault()); // asks to give it back
  canvas.addEventListener('webglcontextrestored', restore);
}

/** @param {string[]} attributes names in the order of their locations */
export function createProgram(gl, vertexSource, fragmentSource, attributes) {
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  attributes.forEach((name, location) => gl.bindAttribLocation(program, location, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}
