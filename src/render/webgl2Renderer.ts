import { Chunk } from "../sim/world/world";
import { pixels, regions } from "./surface";
import { WorldRenderer } from "./canvas2dRenderer";
export class GLRenderer implements WorldRenderer {
  pool = new Map<Chunk, { tex: WebGLTexture; layer: number }>();
  program: WebGLProgram;
  private rect: WebGLUniformLocation | null;
  private size: WebGLUniformLocation | null;
  constructor(public gl: WebGL2RenderingContext) {
    const p = (this.program = gl.createProgram()!);
    for (const [type, src] of [
      [
        gl.VERTEX_SHADER,
        `#version 300 es
uniform vec4 rect;uniform vec2 size;out vec2 uv;
void main(){vec2 a=vec2(gl_VertexID & 1,gl_VertexID >> 1);uv=a*size;gl_Position=vec4((rect.xy+a*rect.zw)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`,
      ],
      [
        gl.FRAGMENT_SHADER,
        `#version 300 es
precision highp float;uniform sampler2D tile;in vec2 uv;out vec4 color;
void main(){vec3 c=texture(tile,uv).rgb;color=vec4(c,1.);}`,
      ],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(sh) ?? "shader");
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error("WebGL");
    gl.useProgram(p);
    this.rect = gl.getUniformLocation(p, "rect");
    this.size = gl.getUniformLocation(p, "size");
  }
  start() {
    const g = this.gl;
    g.viewport(0, 0, g.canvas.width, g.canvas.height);
    g.clearColor(0.045, 0.145, 0.23, 1);
    g.clear(g.COLOR_BUFFER_BIT);
  }
  tile(a: Chunk, x: number, y: number, w: number, h: number, layer: number) {
    const g = this.gl;
    let entry = this.pool.get(a);
    if (!entry) {
      let tex;
      if (this.pool.size >= 80) {
        const first = this.pool.keys().next().value!;
        tex = this.pool.get(first)!.tex;
        this.pool.delete(first);
      }
      entry = { tex: tex ?? g.createTexture()!, layer: -1 };
    }
    this.pool.delete(a);
    this.pool.set(a, entry);
    g.bindTexture(g.TEXTURE_2D, entry.tex);
    if (entry.layer !== layer || a.dirtyRender) {
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
      for (const rect of regions(a, entry.layer !== layer))
      if (entry.layer < 0)
        g.texImage2D(
          g.TEXTURE_2D,
          0,
          g.RGBA,
          256,
          256,
          0,
          g.RGBA,
          g.UNSIGNED_BYTE,
          pixels(a, layer, rect),
        );
      else
        g.texSubImage2D(
          g.TEXTURE_2D,
          0,
          rect.x,
          rect.y,
          rect.width,
          rect.height,
          g.RGBA,
          g.UNSIGNED_BYTE,
          pixels(a, layer, rect),
        );
      entry.layer = layer;
      a.rendered();
    }
    g.uniform4f(
      this.rect,
      x / g.canvas.width,
      y / g.canvas.height,
      w / g.canvas.width,
      h / g.canvas.height,
    );
    g.uniform2f(
      this.size,
      a.width / 256,
      a.height / 256,
    );
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
}
