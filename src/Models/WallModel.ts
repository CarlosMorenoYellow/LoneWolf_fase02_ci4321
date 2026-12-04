import { createCube } from './Cube';
import { createMesh, type Mesh } from '../FFRelatedFunctions/functions';

export type WallInstance = {
  position: readonly [number, number, number];
  width: number;
  height: number;
  depth: number;
  rotationY: number;
  hasEmblem: boolean;
};

export type WallScene = {
  mesh: Mesh;
  emblemMesh: Mesh;
  brickTexture: WebGLTexture;
  emblemTexture: WebGLTexture;
  walls: readonly WallInstance[];
};

export function createWallMesh(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  depth: number,
  tileSize = 2.5,
): Mesh {
  if (
    !Number.isFinite(tileSize) ||
    tileSize <= 0
  ) {
    throw new RangeError('El tamaño de repetición de la textura debe ser positivo');
  }

  const geometry = createCube(width, height, depth, true);
  const faceWidths = [width, width, depth, depth, width, width];
  const faceHeights = [height, height, height, height, depth, depth];

  for (let face = 0; face < 6; face++) {
    const uScale = faceWidths[face]! / tileSize;
    const vScale = faceHeights[face]! / tileSize;

    for (let vertex = 0; vertex < 4; vertex++) {
      const uvOffset = (face * 4 + vertex) * 8 + 6;
      geometry.vertices[uvOffset] *= uScale;
      geometry.vertices[uvOffset + 1] *= vScale;
    }
  }

  return createMesh(gl, geometry);
}
