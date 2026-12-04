import { mat3, mat4, ReadonlyVec3, vec3 } from 'gl-matrix';
import { ATTRIB, LIGHTING, createFixedFunction, TEXTURE_UNIT, TEXTURE_2D as FF_TEXTURE_2D, } from '../vendor/ff/ff';
import type { TankPart } from '../Models/TankModel';
import type { BillboardInstance } from '../Models/Billboard';
import type { WallScene } from '../Models/WallModel';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CLEAR_COLOR,
  NORMAL_OFFSET_BYTES,
  STRIDE_BYTES,
} from '../constants';

type FF = ReturnType<typeof createFixedFunction>;

export type Mesh = {
  vao: WebGLVertexArrayObject;
  indexCount: number;
};

export type CameraMode = 'follow' | 'elevated' | 'firstPerson';

export function setTankPartModelMatrix(
  out: mat4,
  part: TankPart,
  tankX: number,
  tankZ: number,
  tankHeading: number,
  turretHeading: number,
  turretPivot: ReadonlyVec3,
): void {
  mat4.fromTranslation(out, [tankX, 0, tankZ]);
  mat4.rotateY(out, out, tankHeading);
  if (part.turretMounted) {
    mat4.translate(out, out, turretPivot);
    mat4.rotateY(out, out, turretHeading);
    mat4.translate(out, out, [-turretPivot[0], -turretPivot[1], -turretPivot[2]]);
  }
  mat4.translate(out, out, part.position);
  if (part.rotationX !== undefined) mat4.rotateX(out, out, part.rotationX);
  if (part.rotationY !== undefined) mat4.rotateY(out, out, part.rotationY);
  if (part.rotationZ !== undefined) mat4.rotateZ(out, out, part.rotationZ);
  mat4.scale(out, out, part.scale);
}

export function computeViewMatrix(
    tankMovementDirection: readonly [number, number],
    cameraMode: CameraMode,
    tankX: number,
    tankZ: number,
    muzzlePos: [number, number, number],
    muzzleDir: [number, number, number],
    view: mat4,
    ): mat4 {
        if (cameraMode === 'follow') {
            const eye = vec3.fromValues(
                tankX - tankMovementDirection[0] * 6,
                3.2,
                tankZ - tankMovementDirection[1] *6,
            );
            const target = vec3.fromValues(
                tankX + tankMovementDirection[0] * 6,
                1.0,
                tankZ + tankMovementDirection[1] *6,
            );
            return mat4.lookAt(view, eye, target, [0, 1, 0])
        }

        if (cameraMode === 'elevated'){
            const eye = vec3.fromValues(
                tankX,
                14,
                tankZ + 10,
            );
            return mat4.lookAt(view, eye, [tankX, 0.6, tankZ], [0,1,0]);
        }

        const eye = vec3.fromValues(
            muzzlePos[0],
            muzzlePos[1],
            muzzlePos[2],
        );
        const target = vec3.fromValues(
            eye[0] + muzzleDir[0] * 10,
            eye[1] + muzzleDir[1] * 10,
            eye[2] + muzzleDir[2] * 10,
        );
        return mat4.lookAt(view,eye, target, [0,1,0]);
    }

type Geometry = {
  vertices: Float32Array;
  indices: Uint16Array;
  hasUV?: boolean;
};

export function getContext(canvas: HTMLCanvasElement): WebGL2RenderingContext {
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('WebGL2 is not available.');
  return gl;
}

function createVertexBuffer(gl: WebGL2RenderingContext, data: Float32Array): WebGLBuffer {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buffer;
}

function createIndexBuffer(gl: WebGL2RenderingContext, data: Uint16Array): WebGLBuffer {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buffer;
}

function createVAO(
  gl: WebGL2RenderingContext,
  vertices: WebGLBuffer,
  indices: WebGLBuffer,
  hasUV: boolean,
): WebGLVertexArrayObject {
  const vao = gl.createVertexArray()!;
  const stride = hasUV ? 8 * Float32Array.BYTES_PER_ELEMENT : STRIDE_BYTES;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.enableVertexAttribArray(ATTRIB.POSITION);
  gl.vertexAttribPointer(ATTRIB.POSITION, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(ATTRIB.NORMAL);
  gl.vertexAttribPointer(ATTRIB.NORMAL, 3, gl.FLOAT, false, stride, NORMAL_OFFSET_BYTES);
  if (hasUV) {
    gl.enableVertexAttribArray(ATTRIB.UV);
    gl.vertexAttribPointer(
      ATTRIB.UV,
      2,
      gl.FLOAT,
      false,
      stride,
      6 * Float32Array.BYTES_PER_ELEMENT,
    );
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bindVertexArray(null);
  return vao;
}

export function createMesh(gl: WebGL2RenderingContext, geometry: Geometry): Mesh {
  const vertexBuffer = createVertexBuffer(gl, geometry.vertices);
  const indexBuffer = createIndexBuffer(gl, geometry.indices);

  return {
    vao: createVAO(gl, vertexBuffer, indexBuffer, geometry.hasUV ?? false),
    indexCount: geometry.indices.length,
  };
}

export function setupState(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): void {
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(...CLEAR_COLOR);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
}

export function setupScene(ff: FF): { view: mat4; projection: mat4 } {
  ff.enable(LIGHTING);
  ff.setGlobalAmbient([0.2, 0.2, 0.2, 1]);
  ff.setLight(0, { position: [0.2, 1, 0.8, 0], diffuse: [1, 1, 1, 1] });
  ff.enableLight(0);

  const view = mat4.lookAt(mat4.create(), [0, 7, 13], [0, 2, 0], [0, 1, 0]);
  ff.setViewMatrix(view);
  const projection = mat4.perspective(
    mat4.create(),
    Math.PI / 4,
    CANVAS_WIDTH / CANVAS_HEIGHT,
    0.1,
    100,
  );
  ff.setProjectionMatrix(projection);
  return { view, projection };
}

export function loadTexture(
  gl: WebGL2RenderingContext,
  url: string,
): Promise<WebGLTexture> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const texture = gl.createTexture();
      if (!texture) {
        reject(new Error('No se pudo crear textura WebGL'));
        return;
      }

      gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );

      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

      resolve(texture);
    };

    image.onerror = () => {
      reject(new Error(`No se pudo cargar la imagen: ${url}`));
    }

    image.src = url
  })
}

export function drawBillboards(
  gl: WebGL2RenderingContext,
  ff: FF,
  mesh: Mesh,
  billboards: readonly BillboardInstance[],
  viewMatrix: mat4,
): void {
  if (billboards.length === 0) return;

  const cameraWorld = mat4.create();
  if (!mat4.invert(cameraWorld, viewMatrix)) {
    throw new Error('No se pudo invertir la matriz de vista para los billboards');
  }

  const cameraX = cameraWorld[12];
  const cameraZ = cameraWorld[14];
  const backToFront = [...billboards].sort((a, b) => {
    const distanceSquared = (billboard: BillboardInstance): number => {
      const dx = cameraX - billboard.position[0];
      const dy = cameraWorld[13] - billboard.position[1];
      const dz = cameraZ - billboard.position[2];
      return dx * dx + dy * dy + dz * dz;
    };

    return distanceSquared(b) - distanceSquared(a);
  });

  const model = mat4.create();
  const normalMatrix = mat3.create();

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  ff.disable(LIGHTING);
  ff.setColor([1, 1, 1, 1]);
  ff.enable(FF_TEXTURE_2D);
  gl.bindVertexArray(mesh.vao);

  for (const billboard of backToFront) {
    const yaw = Math.atan2(
      cameraX - billboard.position[0],
      cameraZ - billboard.position[2],
    );

    mat4.fromTranslation(model, billboard.position);
    mat4.rotateY(model, model, yaw);
    mat4.scale(model, model, [billboard.width, billboard.height, 1]);

    gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, billboard.texture);
    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    ff.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  gl.bindVertexArray(null);
  ff.disable(FF_TEXTURE_2D);
  ff.enable(LIGHTING);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
}

export function render(
  gl: WebGL2RenderingContext,
  ff: FF,
  ground: Mesh,
  groundTexture: WebGLTexture[],
  wallScene: WallScene,
  Skybox: Mesh,
  skyboxTexture: WebGLTexture,
  viewMatrix: mat4,
  tankParts: readonly TankPart[],
  tankWheels: readonly TankPart[],
  TankColorMultiplier: readonly [number, number, number, number],
  tankX: number,
  tankZ: number,
  tankHeading: number,
  turretHeading: number,
  turretPivot: ReadonlyVec3,
  sphere: Mesh,
  spherePosition: readonly [number, number, number],
  targets: readonly {
    posicion: readonly [number, number, number];
    radio: number;
    activo: boolean;
  }[],
  projectileRadius: number,
): void {
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const model = mat4.create();
  const normalMatrix = mat3.create();

  const cameraWorld = mat4.create();
  if (!mat4.invert(cameraWorld,viewMatrix)) {
    throw new Error('No se pudo invertir la matriz de la vista')
  }

  mat4.fromTranslation(model, [cameraWorld[12], cameraWorld[13], cameraWorld[14],]);
  gl.disable(gl.CULL_FACE);
  ff.disable(LIGHTING);
  gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, skyboxTexture);
  ff.enable(FF_TEXTURE_2D);
  ff.setMaterial({ambient: [1,1,1,1], diffuse: [1,1,1,1]});

  ff.setModelMatrix(model);
  ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
  gl.bindVertexArray(Skybox.vao);
  ff.drawElements(gl.TRIANGLES, Skybox.indexCount, gl.UNSIGNED_SHORT,0);

  ff.enable(LIGHTING);
  gl.enable(gl.CULL_FACE);

  mat4.identity(model);

  ff.setModelMatrix(model);
  ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
  gl.bindVertexArray(ground.vao);

  for (const [index, texture] of groundTexture.entries()) {
    gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    ff.enable(FF_TEXTURE_2D);

    if (index === 0) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      ff.enable(LIGHTING);
      ff.setMaterial({ ambient: [1, 1, 1, 1], diffuse: [1, 1, 1, 1] });
    } else {
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.DST_COLOR, gl.ZERO);
      ff.disable(LIGHTING);
    }

    ff.drawElements(gl.TRIANGLES, ground.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  ff.disable(FF_TEXTURE_2D);
  ff.enable(LIGHTING);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  gl.depthFunc(gl.LESS);

  for (const wall of wallScene.walls) {
    gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, wallScene.brickTexture);
    ff.enable(FF_TEXTURE_2D);
    ff.enable(LIGHTING);
    ff.setMaterial({ ambient: [1, 1, 1, 1], diffuse: [1, 1, 1, 1] });

    mat4.fromTranslation(model, wall.position);
    mat4.rotateY(model, model, wall.rotationY);
    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    gl.bindVertexArray(wallScene.mesh.vao);
    ff.drawElements(gl.TRIANGLES, wallScene.mesh.indexCount, gl.UNSIGNED_SHORT, 0);

    if (!wall.hasEmblem) continue;

    const emblemSize = Math.min(1.5, wall.width * 0.6, wall.height * 0.6);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    ff.disable(LIGHTING);
    ff.setColor([1, 1, 1, 1]);
    gl.bindTexture(gl.TEXTURE_2D, wallScene.emblemTexture);

    mat4.fromTranslation(model, wall.position);
    mat4.rotateY(model, model, wall.rotationY);
    mat4.translate(model, model, [0, -emblemSize / 2, wall.depth / 2 + 0.02]);
    mat4.scale(model, model, [emblemSize, emblemSize, 1]);
    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    gl.bindVertexArray(wallScene.emblemMesh.vao);
    ff.drawElements(gl.TRIANGLES, wallScene.emblemMesh.indexCount, gl.UNSIGNED_SHORT, 0);

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    ff.enable(LIGHTING);
  }
  ff.disable(FF_TEXTURE_2D);

  for (const part of tankParts) {
    const materialColor = part.texture ? TankColorMultiplier : part.color;

    if (part.texture) {
      gl.activeTexture(gl.TEXTURE0 + TEXTURE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, part.texture);
      ff.enable(FF_TEXTURE_2D);
    } else {
      ff.disable(FF_TEXTURE_2D);
    }

    ff.setMaterial({ ambient: materialColor, diffuse: materialColor });

    setTankPartModelMatrix(model, part, tankX, tankZ, tankHeading, turretHeading, turretPivot);
    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    gl.bindVertexArray(part.mesh.vao);
    ff.drawElements(gl.TRIANGLES, part.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }
  ff.disable(FF_TEXTURE_2D);

  for (const wheel of tankWheels){
    ff.setMaterial({ ambient: wheel.color, diffuse: wheel.color });

    setTankPartModelMatrix(model, wheel, tankX, tankZ, tankHeading, turretHeading, turretPivot);
    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    gl.bindVertexArray(wheel.mesh.vao);
    ff.drawElements(gl.TRIANGLES, wheel.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  const sphereColor = [0x1d / 255, 0x41 / 255, 0x70 / 255, 1] as const;
  ff.setMaterial({ ambient: sphereColor, diffuse: sphereColor });
  mat4.fromTranslation(model, spherePosition);
  ff.setModelMatrix(model);
  ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
  gl.bindVertexArray(sphere.vao);
  ff.drawElements(gl.TRIANGLES, sphere.indexCount, gl.UNSIGNED_SHORT, 0);

  ff.setMaterial({ ambient: [1, 1, 1, 1], diffuse: [1, 1, 1, 1] });
  for (const target of targets) {
    if (!target.activo) continue;

    const scale = target.radio / projectileRadius;
    mat4.fromTranslation(model, target.posicion);
    mat4.scale(model, model, [scale, scale, scale]);

    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    gl.bindVertexArray(sphere.vao);
    ff.drawElements(gl.TRIANGLES, sphere.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  gl.bindVertexArray(null);
}