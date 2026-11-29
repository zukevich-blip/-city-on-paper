const vertexSource = `
  attribute vec3 position;
  attribute vec3 color;
  uniform vec2 projection;
  uniform float yaw;
  varying vec3 shade;

  void main() {
    float horizontal = position.x * cos(yaw) - position.z * sin(yaw);
    float depth = position.x * sin(yaw) + position.z * cos(yaw);
    gl_Position = vec4(horizontal * projection.x, (position.y - 1.55) * projection.y,
      depth * 0.95 - 0.8, depth);
    shade = color;
  }`;

const fragmentSource = `
  precision mediump float;
  varying vec3 shade;
  void main() { gl_FragColor = vec4(shade, 1.0); }`;

function mesh() {
  const vertices = [];
  function quad(points, color) {
    for (const index of [0, 1, 2, 0, 2, 3]) vertices.push(...points[index], ...color);
  }
  quad([[-4, 0, 12], [4, 0, 12], [4, 3.6, 12], [-4, 3.6, 12]], [0.87, 0.76, 0.63]);
  quad([[-4, 0, 2], [-4, 0, 12], [-4, 3.6, 12], [-4, 3.6, 2]], [0.74, 0.62, 0.49]);
  quad([[4, 0, 2], [4, 0, 12], [4, 3.6, 12], [4, 3.6, 2]], [0.8, 0.68, 0.55]);
  quad([[-4, 3.6, 2], [4, 3.6, 2], [4, 3.6, 12], [-4, 3.6, 12]], [0.93, 0.84, 0.71]);
  for (let z = 2; z < 12; z++) {
    for (let x = -4; x < 4; x++) {
      const color = (x + z) % 2 === 0 ? [0.57, 0.44, 0.36] : [0.64, 0.52, 0.43];
      quad([[x, 0, z], [x + 1, 0, z], [x + 1, 0, z + 1], [x, 0, z + 1]], color);
    }
  }
  return new Float32Array(vertices);
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    throw new Error("WebGL shader compilation failed");
  }
  return shader;
}

export function createHall(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) throw new Error("WebGL is unavailable");
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const releaseContext = gl.getExtension("WEBGL_lose_context");
  function dispose() {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    if (!gl.isContextLost()) releaseContext?.loseContext();
  }
  try {
    const shaders = [];
    try {
      shaders.push(compile(gl, gl.VERTEX_SHADER, vertexSource));
      shaders.push(compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
      for (const shader of shaders) gl.attachShader(program, shader);
      gl.linkProgram(program);
    } finally {
      for (const shader of shaders) gl.deleteShader(shader);
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("WebGL program linking failed");
    gl.useProgram(program);
    const geometry = mesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
    for (const [name, offset] of [["position", 0], ["color", 12]]) {
      const attribute = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 24, offset);
    }
    const projection = gl.getUniformLocation(program, "projection");
    const yaw = gl.getUniformLocation(program, "yaw");
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.89, 0.81, 0.71, 1);

    return {
      draw(degrees) {
        const scale = Math.min(2, window.devicePixelRatio || 1);
        const width = Math.min(1536, Math.max(1, Math.round(canvas.clientWidth * scale)));
        const height = Math.min(1024, Math.max(1, Math.round(canvas.clientHeight * scale)));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(projection, height / width * 3.4, 3.4);
        gl.uniform1f(yaw, degrees * Math.PI / 180);
        gl.drawArrays(gl.TRIANGLES, 0, geometry.length / 6);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
