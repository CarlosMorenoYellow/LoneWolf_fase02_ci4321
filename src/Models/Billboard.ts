import { createMesh, type Mesh } from '../FFRelatedFunctions/functions';

export type BillboardInstance = {
  position: readonly [number, number, number];
  width: number;
  height: number;
  texture: WebGLTexture;
};

export function createBillboardMesh(gl: WebGL2RenderingContext): Mesh {
  // Each vertex stores position XYZ, normal XYZ, and UV.
  const vertices = new Float32Array([
    -0.5, 0, 0, 0, 0, 1, 0, 0,
    0.5, 0, 0, 0, 0, 1, 1, 0,
    0.5, 1, 0, 0, 0, 1, 1, 1,
    -0.5, 1, 0, 0, 0, 1, 0, 1,
  ]);

  const indices = new Uint16Array([
    0, 1, 2,
    0, 2, 3,
  ]);

  return createMesh(gl, { vertices, indices, hasUV: true });
}