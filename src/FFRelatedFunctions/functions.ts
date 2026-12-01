import { mat3, mat4, ReadonlyVec3, vec3 } from 'gl-matrix';
import { ATTRIB, LIGHTING, createFixedFunction } from '../vendor/ff/ff';
import type { TankPart } from '../Models/TankModel';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CLEAR_COLOR,
  GROUND_COLOR,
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
): WebGLVertexArrayObject {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.enableVertexAttribArray(ATTRIB.POSITION);
  gl.vertexAttribPointer(ATTRIB.POSITION, 3, gl.FLOAT, false, STRIDE_BYTES, 0);
  gl.enableVertexAttribArray(ATTRIB.NORMAL);
  gl.vertexAttribPointer(ATTRIB.NORMAL, 3, gl.FLOAT, false, STRIDE_BYTES, NORMAL_OFFSET_BYTES);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bindVertexArray(null);
  return vao;
}

export function createMesh(gl: WebGL2RenderingContext, geometry: Geometry): Mesh {
  const vertexBuffer = createVertexBuffer(gl, geometry.vertices);
  const indexBuffer = createIndexBuffer(gl, geometry.indices);

  return {
    vao: createVAO(gl, vertexBuffer, indexBuffer),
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

export function render(
  gl: WebGL2RenderingContext,
  ff: FF,
  ground: Mesh,
  tankParts: readonly TankPart[],
  tankWheels: readonly TankPart[],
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
  ff.setMaterial({ ambient: GROUND_COLOR, diffuse: GROUND_COLOR });

  const model = mat4.create();
  const normalMatrix = mat3.create();

  ff.setModelMatrix(model);
  ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
  gl.bindVertexArray(ground.vao);
  ff.drawElements(gl.TRIANGLES, ground.indexCount, gl.UNSIGNED_SHORT, 0);

  for (const part of tankParts) {
    ff.setMaterial({ ambient: part.color, diffuse: part.color });

    setTankPartModelMatrix(model, part, tankX, tankZ, tankHeading, turretHeading, turretPivot);
    ff.setModelMatrix(model);
    ff.setNormalMatrix(mat3.normalFromMat4(normalMatrix, model));
    gl.bindVertexArray(part.mesh.vao);
    ff.drawElements(gl.TRIANGLES, part.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }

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