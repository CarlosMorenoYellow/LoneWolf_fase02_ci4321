import { mat3, mat4 } from 'gl-matrix';
import { ATTRIB, LIGHTING, TEXTURE_2D, TEXTURE_UNIT, createFixedFunction } from '../vendor/ff/ff';
import type { CameraMode } from '../FFRelatedFunctions/functions';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../constants';

type FF = ReturnType<typeof createFixedFunction>;

export type HUD = {
  vao: WebGLVertexArrayObject;
  vertexBuffer: WebGLBuffer;
  whiteTexture: WebGLTexture;
  fontTexture: WebGLTexture;
};

const GLYPH_SIZE = 8;
const GLYPH_COLUMNS = 8;
const GLYPHS: Record<string, readonly string[]> = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '#....', '####.', '....#', '....#', '####.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
};

function createTexture(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  pixels: Uint8Array,
): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error('Could not create HUD texture.');

  gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    pixels,
  );
  return texture;
}

function createFontTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const characters = Object.keys(GLYPHS);
  const rows = Math.ceil(characters.length / GLYPH_COLUMNS);
  const width = GLYPH_COLUMNS * GLYPH_SIZE;
  const height = rows * GLYPH_SIZE;
  const pixels = new Uint8Array(width * height * 4);

  characters.forEach((character, index) => {
    const column = index % GLYPH_COLUMNS;
    const row = Math.floor(index / GLYPH_COLUMNS);
    const bitmap = GLYPHS[character];

    bitmap.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        const pixelX = column * GLYPH_SIZE + x + 1;
        const pixelY = row * GLYPH_SIZE + y;
        const pixelIndex = (pixelY * width + pixelX) * 4;
        pixels[pixelIndex] = 255;
        pixels[pixelIndex + 1] = 255;
        pixels[pixelIndex + 2] = 255;
        pixels[pixelIndex + 3] = line[x] === '#' ? 255 : 0;
      }
    });
  });

  return createTexture(gl, width, height, pixels);
}

export function createHUD(gl: WebGL2RenderingContext): HUD {
  const vao = gl.createVertexArray();
  const vertexBuffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  if (!vao || !vertexBuffer || !indexBuffer) {
    throw new Error('Could not create HUD geometry buffers.');
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, 4 * 5 * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB.POSITION);
  gl.vertexAttribPointer(ATTRIB.POSITION, 3, gl.FLOAT, false, 5 * 4, 0);
  gl.enableVertexAttribArray(ATTRIB.UV);
  gl.vertexAttribPointer(ATTRIB.UV, 2, gl.FLOAT, false, 5 * 4, 3 * 4);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const whiteTexture = createTexture(gl, 1, 1, new Uint8Array([255, 255, 255, 255]));
  const fontTexture = createFontTexture(gl);
  return { vao, vertexBuffer, whiteTexture, fontTexture };
}

export function drawHUD(
  gl: WebGL2RenderingContext,
  ff: FF,
  hud: HUD,
  cameraMode: CameraMode,
  score: number,
  power: number,
  sceneView: mat4,
  sceneProjection: mat4,
): void {
  const hudProjection = mat4.ortho(
    mat4.create(),
    0,
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    0,
    -1,
    1,
  );
  const hudView = mat4.create();
  const model = mat4.create();
  const normal = mat3.create();

  ff.setProjectionMatrix(hudProjection);
  ff.setViewMatrix(hudView);
  ff.disable(LIGHTING);
  ff.enable(TEXTURE_2D);
  ff.setColor([1, 1, 1, 1]);

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(hud.vao);

  const cameraNumber = cameraMode === 'follow' ? 1 : cameraMode === 'elevated' ? 2 : 3;
  drawPanel(gl, ff, hud, model, normal, 16, 16, 150, 44);
  drawText(gl, ff, hud, model, normal, `CAM ${cameraNumber}`, 28, 29, 2);

  const scoreText = `SCORE ${Math.max(0, Math.floor(score))}`;
  const scoreWidth = scoreText.length * GLYPH_SIZE * 2;
  const scorePanelWidth = Math.max(150, scoreWidth + 24);
  const scorePanelX = (CANVAS_WIDTH - scorePanelWidth) / 2;
  drawPanel(gl, ff, hud, model, normal, scorePanelX, 16, scorePanelWidth, 44);
  drawText(
    gl,
    ff,
    hud,
    model,
    normal,
    scoreText,
    (CANVAS_WIDTH - scoreWidth) / 2,
    29,
    2,
  );

  drawPanel(gl, ff, hud, model, normal, CANVAS_WIDTH - 166, 16, 150, 44);
  drawText(gl, ff, hud, model, normal, `PWR ${power}`, CANVAS_WIDTH - 150, 29, 2);

  if (cameraMode === 'firstPerson') {
    const centerX = CANVAS_WIDTH / 2;
    const centerY = CANVAS_HEIGHT / 2;
    const crosshairColor = [1, 1, 1, 0.9] as const;
    drawQuad(gl, ff, hud, model, normal, hud.whiteTexture, centerX - 18, centerY - 1, 12, 2, crosshairColor);
    drawQuad(gl, ff, hud, model, normal, hud.whiteTexture, centerX + 6, centerY - 1, 12, 2, crosshairColor);
    drawQuad(gl, ff, hud, model, normal, hud.whiteTexture, centerX - 1, centerY - 18, 2, 12, crosshairColor);
    drawQuad(gl, ff, hud, model, normal, hud.whiteTexture, centerX - 1, centerY + 6, 2, 12, crosshairColor);
  }

  gl.bindVertexArray(null);
  gl.disable(gl.BLEND);
  gl.enable(gl.CULL_FACE);
  gl.enable(gl.DEPTH_TEST);
  ff.disable(TEXTURE_2D);
  ff.enable(LIGHTING);
  ff.setViewMatrix(sceneView);
  ff.setProjectionMatrix(sceneProjection);
}

function drawPanel(
  gl: WebGL2RenderingContext,
  ff: FF,
  hud: HUD,
  model: mat4,
  normal: mat3,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  drawQuad(
    gl,
    ff,
    hud,
    model,
    normal,
    hud.whiteTexture,
    x,
    y,
    width,
    height,
    [0.03, 0.05, 0.08, 0.78],
  );
}

function drawText(
  gl: WebGL2RenderingContext,
  ff: FF,
  hud: HUD,
  model: mat4,
  normal: mat3,
  text: string,
  x: number,
  y: number,
  scale: number,
): void {
  const atlasWidth = GLYPH_COLUMNS * GLYPH_SIZE;
  const atlasHeight = Math.ceil(Object.keys(GLYPHS).length / GLYPH_COLUMNS) * GLYPH_SIZE;
  const characters = Object.keys(GLYPHS);

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === ' ') continue;
    const glyphIndex = characters.indexOf(character);
    if (glyphIndex < 0) continue;

    const column = glyphIndex % GLYPH_COLUMNS;
    const row = Math.floor(glyphIndex / GLYPH_COLUMNS);
    const uv: readonly [number, number, number, number] = [
      (column * GLYPH_SIZE) / atlasWidth,
      (row * GLYPH_SIZE) / atlasHeight,
      ((column + 1) * GLYPH_SIZE) / atlasWidth,
      ((row + 1) * GLYPH_SIZE) / atlasHeight,
    ];

    drawQuad(
      gl,
      ff,
      hud,
      model,
      normal,
      hud.fontTexture,
      x + index * GLYPH_SIZE * scale,
      y,
      GLYPH_SIZE * scale,
      GLYPH_SIZE * scale,
      [1, 1, 1, 1],
      uv,
    );
  }
}

function drawQuad(
  gl: WebGL2RenderingContext,
  ff: FF,
  hud: HUD,
  model: mat4,
  normal: mat3,
  texture: WebGLTexture,
  x: number,
  y: number,
  width: number,
  height: number,
  color: readonly [number, number, number, number],
  uv: readonly [number, number, number, number] = [0, 0, 1, 1],
): void {
  const [u0, v0, u1, v1] = uv;
  const vertices = new Float32Array([
    0, 0, 0, u0, v0,
    1, 0, 0, u1, v0,
    1, 1, 0, u1, v1,
    0, 1, 0, u0, v1,
  ]);
  gl.bindBuffer(gl.ARRAY_BUFFER, hud.vertexBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);

  mat4.identity(model);
  mat4.translate(model, model, [x, y, 0]);
  mat4.scale(model, model, [width, height, 1]);
  ff.setModelMatrix(model);
  mat3.normalFromMat4(normal, model);
  ff.setNormalMatrix(normal);
  ff.setColor(color);
  gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  ff.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
}