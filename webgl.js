(function () {
  const stage = document.getElementById("stage");
  if (!stage || !window.LOCKY_FRAGMENT) return;
  const canvas = document.createElement("canvas");
  canvas.className = "locky-render";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Locky, cachorro golden en 3D");
  const gl = canvas.getContext("webgl", {alpha:true, antialias:false, premultipliedAlpha:false});
  if (!gl) return;
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn("Locky: no se pudo compilar el dibujo 3D.", gl.getShaderInfoLog(s));
      gl.deleteShader(s); return null;
    }
    return s;
  }
  const vertex = shader(gl.VERTEX_SHADER, "attribute vec2 pos; void main(){gl_Position=vec4(pos,0.,1.);}");
  const fragment = shader(gl.FRAGMENT_SHADER, window.LOCKY_FRAGMENT);
  if (!vertex || !fragment) return;
  const program = gl.createProgram();
  gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, "pos");
  gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const size = gl.getUniformLocation(program, "resolution");
  const time = gl.getUniformLocation(program, "clockTime");
  const mood = gl.getUniformLocation(program, "mood");
  stage.appendChild(canvas);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let last = 0, moodValue = 0, frame = 0, stopped = false;
  function render(now) {
    if (stopped) return;
    frame = requestAnimationFrame(render);
    if (document.hidden || now-last < 60) return;
    last = now;
    const rect = stage.getBoundingClientRect();
    const side = Math.max(180, Math.min(480, Math.round(rect.width * Math.min(devicePixelRatio || 1, 1.15))));
    if (canvas.width !== side || canvas.height !== side) {
      canvas.width = side; canvas.height = side;
    }
    gl.viewport(0,0,side,side);
    const target = stage.classList.contains("speaking") ? 1 : stage.classList.contains("listening") ? .35 : 0;
    moodValue += (target-moodValue)*.12;
    gl.uniform2f(size,side,side);
    gl.uniform1f(time,reduced.matches ? 0 : now*.001);
    gl.uniform1f(mood,moodValue);
    gl.drawArrays(gl.TRIANGLES,0,6);
    if (!canvas.classList.contains("ready")) canvas.classList.add("ready");
  }
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault(); stopped = true; cancelAnimationFrame(frame); canvas.remove();
  });
  frame = requestAnimationFrame(render);
})();
