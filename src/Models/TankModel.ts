import { createCube } from './Cube';
import { createPrism } from './Prism';
import { createTriangularPrism } from './TriangularPrism';
import { createMesh, type Mesh } from '../FFRelatedFunctions/functions';
import { ACTIVE_COLOR, INACTIVE_COLOR } from '../constants';

export type Color = readonly [number, number, number, number];

export const CANNON_BARREL_LENGTH = 2.2;
export const TURRET_PIVOT = [0.2, 0.9, 0.05] as const;

export type TankPart = {
  mesh: Mesh;
  position: readonly [number, number, number];
  scale: readonly [number, number, number];
  color: Color;
  rotationX?: number;
  rotationY?: number;
  rotationZ?: number;
  turretMounted?: boolean;
  texture?: WebGLTexture;
};

export type RotatingWheel = TankPart & {
  rollingRadius: number;
};

export type TankModel = {
  parts: TankPart[];
  cannon: TankPart;
  powerIndicatorHigh: TankPart;
  powerIndicatorMedium: TankPart;
  rotatingWheels: RotatingWheel[];
};

export function createTankModel(
  gl: WebGL2RenderingContext,
  mediumPowerColor: Color = INACTIVE_COLOR,
  highPowerColor: Color = INACTIVE_COLOR,
  chassisTexture?: WebGLTexture,
): TankModel {
  const cube = createMesh(gl, createCube(1, 0.7, 1.05, true));
  const wheels = createMesh(gl, createPrism(0.28, 2.2, 4));
  const rotWheels1 = createMesh(gl, createPrism(0.3,1,5));
  const rotWheels2 = createMesh(gl, createPrism(0.2,1,5));
  const cannonMesh = createMesh(gl, createPrism(0.28, CANNON_BARREL_LENGTH, 8, true));
  const triangularPiece = createMesh(gl, createTriangularPrism(0.65, 0.65, 1.9, false, true));
  const wheelBorder = createMesh(gl, createTriangularPrism(0.65, 0.65, 1.8, true));

  const cannon: TankPart = {
    mesh: cannonMesh,
    position: [0.2, 0.9, -0.32],
    scale: [0.5, 0.8, 0.5],
    color: [1,1,1,1],
    rotationX: Math.PI /2,
    rotationY: Math.PI,
    turretMounted: true,
    texture: chassisTexture
};
  const powerIndicatorHigh: TankPart = {
    mesh: cube,
    position: [0.58, 0.55, 0.8],
    scale: [0.4, 0.5, 0.5],
    color: highPowerColor,
  };
  const powerIndicatorMedium: TankPart = {
    mesh: cube,
    position: [0.02, 0.55, 0.8],
    scale: [0.4, 0.5, 0.5],
    color: mediumPowerColor,
  };
  const rotatingWheels: TankPart[] = [
    {
    mesh: rotWheels2,
    position: [0.95, 0.3, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },    
    {
    mesh: rotWheels1,
    position: [0.75, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [0.5, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [0.25, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [0, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [-0.25, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [-0.5, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [-0.75, 0.2, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels2,
    position: [-0.95, 0.3, 0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels2,
    position: [0.95, 0.3, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },    
    {
    mesh: rotWheels1,
    position: [0.75, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [0.5, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [0.25, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [0, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [-0.25, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [-0.5, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels1,
    position: [-0.75, 0.2, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    },
    {
    mesh: rotWheels2,
    position: [-0.95, 0.3, -0.74],
    scale: [0.4, 0.5, 0.4],
    color: [0x4A / 255, 0x4B / 255, 0x4F / 255, 1],
    rotationX: -Math.PI / 2,
    }, 
  ]
  const wheelsWithRadii: RotatingWheel[] = rotatingWheels.map((wheel) => ({
    ...wheel,
    rollingRadius: wheel.mesh === rotWheels1 ? 0.12 : 0.08,
  }));

  const parts: TankPart[] = [
    {
      mesh: cube,
      position: [0, 0.55, 0],
      scale: [1.7, 0.65, 2],
      color: [1, 1, 1, 1],
      texture: chassisTexture,
    },
    {
      mesh: triangularPiece,
      position: [0.85, 0.32, 0.0001],
      scale: [0.7, 0.7, 1.1],
      color: [1, 1, 1, 1],
      texture: chassisTexture,
    },
    {
      mesh: triangularPiece,
      position: [-0.85, 0.32, 0.0001],
      scale: [0.7, 0.7, 1.1],
      color: [1, 1, 1, 1],
      rotationY: Math.PI,
      texture: chassisTexture,
    },
    {
      mesh: wheelBorder,
      position: [0.88, 0.09, 0.8],
      scale: [0.5, 0.41, 0.21],
      color: [0.1, 0.12, 0.13, 1],
    },
    {
      mesh: wheelBorder,
      position: [0.88, 0.09, -0.8],
      scale: [0.5, 0.41, 0.21],
      color: [0.1, 0.12, 0.13, 1],
    },
    {
      mesh: wheelBorder,
      position: [-0.88, 0.09, 0.8],
      scale: [0.5, 0.41, 0.21],
      color: [0.1, 0.12, 0.13, 1],
      rotationY: Math.PI,
    },
    {
      mesh: wheelBorder,
      position: [-0.88, 0.09, -0.8],
      scale: [0.5, 0.41, 0.21],
      color: [0.1, 0.12, 0.13, 1],
      rotationY: Math.PI,
    },
    {
      mesh: wheels,
      position: [0, 0.28, -0.79],
      scale: [1, 0.8, 1],
      color: [0.1, 0.12, 0.13, 1],
      rotationX: Math.PI / 4,
      rotationZ: -Math.PI / 2,
    },
    {
      mesh: wheels,
      position: [0, 0.28, 0.79],
      scale: [1, 0.8, 1],
      color: [0.1, 0.12, 0.13, 1],
      rotationX: Math.PI / 4,
      rotationZ: -Math.PI / 2,
    },
    {
      mesh: cube,
      position: TURRET_PIVOT,
      scale: [1, 0.5, 1],
      color: [0x54 / 255, 0x61 / 255, 0x14 / 255, 1],
      turretMounted: true,
      texture: chassisTexture,
    },
    cannon,
    powerIndicatorHigh,
    powerIndicatorMedium,
    {
      mesh: cube,
      position: [-0.56, 0.55, 0.8],
      scale: [0.4, 0.5, 0.5],
      color: ACTIVE_COLOR,
    },
  ];

  return { 
    parts, 
    cannon, 
    powerIndicatorHigh, 
    powerIndicatorMedium, 
    rotatingWheels: wheelsWithRadii,
  };
}