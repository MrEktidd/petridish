import {STRIDE, type Summary} from '../protocol.ts';
import {HEIGHT, RADIUS, WIDTH} from '../sim/state.ts';
import spriteVert from './shaders/sprite.vert?raw';
import spriteFrag from './shaders/sprite.frag?raw';
import screenVert from './shaders/screen.vert?raw';
import waterFrag from './shaders/water.frag?raw';
import blurFrag from './shaders/blur.frag?raw';
import composeFrag from './shaders/compose.frag?raw';

const ZONES = ['shallows', 'vent', 'cold', 'bloom'];

export interface Camera { x: number; y: number; zoom: number }
interface Target { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }

export class Renderer {
  camera: Camera = {x: WIDTH / 2, y: HEIGHT / 2, zoom: 0.18};
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private programs: Record<'sprite' | 'water' | 'blur' | 'compose', WebGLProgram>;
  private vao: WebGLVertexArrayObject;
  private buffer: WebGLBuffer;
  private scene!: Target;
  private bloom!: [Target, Target];
  private hdr: boolean;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, preserveDrawingBuffer: false});
    if (!gl) throw new Error('This browser does not support WebGL2.');
    this.gl = gl;
    this.hdr = !!gl.getExtension('EXT_color_buffer_float');
    this.programs = {sprite: this.program(spriteVert, spriteFrag), water: this.program(screenVert, waterFrag),
      blur: this.program(screenVert, blurFrag), compose: this.program(screenVert, composeFrag)};
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (const [loc, offset] of [[1, 0], [2, 16]] as const) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STRIDE * 4, offset);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  private program(vs: string, fs: string) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader failed');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link failed');
    return p;
  }

  private target(w: number, h: number): Target {
    const gl = this.gl, tex = gl.createTexture()!, fbo = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, this.hdr ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return {fbo, tex, w, h};
  }

  private resize() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * ratio)), h = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    if (this.scene && this.scene.w === w && this.scene.h === h) return;
    const gl = this.gl;
    for (const t of this.scene ? [this.scene, ...this.bloom] : []) { gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); }
    this.canvas.width = w; this.canvas.height = h;
    this.scene = this.target(w, h);
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
    this.bloom = [this.target(bw, bh), this.target(bw, bh)];
  }

  /** Frames the whole dish in the part of the canvas no panel is covering. */
  fit(area: {left: number; width: number} = this.canvas.getBoundingClientRect()) {
    const r = this.canvas.getBoundingClientRect();
    const zoom = Math.max(0.05, Math.min(area.width, r.height) / (RADIUS * 2.15));
    const shift = area.left + area.width / 2 - (r.left + r.width / 2);
    this.camera = {x: WIDTH / 2 - shift / zoom, y: HEIGHT / 2, zoom};
  }
  toWorld(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect();
    return {x: this.camera.x + (clientX - r.left - r.width / 2) / this.camera.zoom,
      y: this.camera.y + (clientY - r.top - r.height / 2) / this.camera.zoom};
  }
  toScreen(x: number, y: number) {
    return {x: (x - this.camera.x) * this.camera.zoom + this.canvas.clientWidth / 2,
      y: (y - this.camera.y) * this.camera.zoom + this.canvas.clientHeight / 2};
  }

  private u(p: WebGLProgram, name: string) {
    let map = this.uniforms.get(p);
    if (!map) this.uniforms.set(p, map = new Map());
    if (!map.has(name)) map.set(name, this.gl.getUniformLocation(p, name));
    return map.get(name)!;
  }

  private pass(p: WebGLProgram, to: Target | null, source?: Target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, to?.w ?? this.canvas.width, to?.h ?? this.canvas.height);
    gl.useProgram(p);
    if (source) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, source.tex); }
  }

  draw(sprites: Float32Array, count: number, time: number, light: number, heat: number, regions: Summary['regions'] = []) {
    const gl = this.gl, {camera: cam, programs: p} = this;
    const ratio = this.canvas.width / Math.max(1, this.canvas.clientWidth);
    const set = (prog: WebGLProgram) => {
      gl.uniform2f(this.u(prog, 'centre'), cam.x, cam.y);
      gl.uniform2f(this.u(prog, 'viewport'), this.canvas.width, this.canvas.height);
      gl.uniform1f(this.u(prog, 'zoom'), cam.zoom * ratio);
      gl.uniform1f(this.u(prog, 'time'), time);
    };
    gl.disable(gl.BLEND);
    this.pass(p.water, this.scene);
    set(p.water);
    gl.uniform2f(this.u(p.water, 'dish'), WIDTH / 2, HEIGHT / 2);
    gl.uniform1f(this.u(p.water, 'radius'), RADIUS);
    gl.uniform1f(this.u(p.water, 'light'), light);
    gl.uniform1f(this.u(p.water, 'heat'), heat);
    const zones = new Float32Array(48);
    regions.slice(0, 12).forEach((g, i) => zones.set([g.x, g.y, g.r, ZONES.indexOf(g.zone) + 1], i * 4));
    gl.uniform4fv(this.u(p.water, 'regions[0]'), zones);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.pass(p.sprite, this.scene);
    set(p.sprite);
    gl.enable(gl.BLEND);
    // Cores cover what is behind them and faint halos add, so crowds keep their colour.
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, sprites, gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);

    const [a, b] = this.bloom;
    const blur = (from: Target, to: Target, x: number, y: number) => {
      this.pass(p.blur, to, from);
      gl.uniform2f(this.u(p.blur, 'offset'), x / to.w, y / to.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    blur(this.scene, a, 1.5, 0); blur(a, b, 0, 1.5); blur(b, a, 3, 0); blur(a, b, 0, 3);

    this.pass(p.compose, null, this.scene);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, b.tex);
    gl.uniform1i(this.u(p.compose, 'scene'), 0);
    gl.uniform1i(this.u(p.compose, 'bloom'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
