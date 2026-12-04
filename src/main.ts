// Rotating cube, FixedFunction (FF) version.
import './style.css';
import { mat4, vec3 } from 'gl-matrix';
import { createFixedFunction } from './vendor/ff/ff';
import { createSphere } from './Models/Sphere';
import { createSurface } from './Models/Surface';
import { createBillboardMesh, type BillboardInstance } from './Models/Billboard';
import { createWallMesh, type WallInstance, type WallScene } from './Models/WallModel';
import { CANNON_BARREL_LENGTH, createTankModel, type TankPart, TURRET_PIVOT } from './Models/TankModel';
import { createHUD, drawHUD } from './Models/HUD';
import {
  createMesh,
  drawBillboards,
  getContext,
  render,
  setTankPartModelMatrix,
  setupScene,
  setupState,
  CameraMode,
  computeViewMatrix,
  loadTexture,
} from './FFRelatedFunctions/functions';
import {
  ACTIVE_COLOR,
  INACTIVE_COLOR,
  TankColor1,
  TankColor2,
  ground1,
  ground2,
  skybox,
  tank1,
  wallBrick,
  wallEmblem,
} from './constants';

type Projectile = {
  loaded: boolean;
  position: [number, number, number];
  velocity: [number, number, number];
  radio: number;
};

type Target = {
posicion: readonly [number, number, number];
radio: number;
activo: boolean;
};

type PointXZ = {
  x: number;
  z: number;
};

type ExclusionZone = PointXZ & {
  radius: number;
};

function generatePoissonDiskPoints(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  minDistance: number,
  maxPoints: number,
  exclusionZones: readonly ExclusionZone[],
): PointXZ[] {
  if (
    ![minX, maxX, minZ, maxZ, minDistance].every(Number.isFinite) ||
    maxX <= minX ||
    maxZ <= minZ ||
    minDistance <= 0 ||
    !Number.isInteger(maxPoints) ||
    maxPoints < 0
  ) {
    throw new RangeError('Parámetros inválidos para generar posiciones Poisson disk');
  }
  if (maxPoints === 0) return [];

  const cellSize = minDistance / Math.SQRT2;
  const gridColumns = Math.ceil((maxX - minX) / cellSize);
  const gridRows = Math.ceil((maxZ - minZ) / cellSize);
  const grid = new Int32Array(gridColumns * gridRows).fill(-1);
  const points: PointXZ[] = [];
  const activePoints: number[] = [];
  const minimumDistanceSquared = minDistance * minDistance;

  function isValid(candidate: PointXZ): boolean {
    if (
      candidate.x < minX ||
      candidate.x > maxX ||
      candidate.z < minZ ||
      candidate.z > maxZ
    ) {
      return false;
    }

    for (const zone of exclusionZones) {
      const dx = candidate.x - zone.x;
      const dz = candidate.z - zone.z;
      if (dx * dx + dz * dz < zone.radius * zone.radius) return false;
    }

    const column = Math.min(
      gridColumns - 1,
      Math.floor((candidate.x - minX) / cellSize),
    );
    const row = Math.min(
      gridRows - 1,
      Math.floor((candidate.z - minZ) / cellSize),
    );

    for (let z = Math.max(0, row - 2); z <= Math.min(gridRows - 1, row + 2); z++) {
      for (let x = Math.max(0, column - 2); x <= Math.min(gridColumns - 1, column + 2); x++) {
        const pointIndex = grid[z * gridColumns + x];
        if (pointIndex === undefined || pointIndex < 0) continue;

        const point = points[pointIndex];
        if (!point) continue;

        const dx = candidate.x - point.x;
        const dz = candidate.z - point.z;
        if (dx * dx + dz * dz < minimumDistanceSquared) return false;
      }
    }

    return true;
  }

  function addPoint(point: PointXZ): void {
    const pointIndex = points.push(point) - 1;
    const column = Math.min(
      gridColumns - 1,
      Math.floor((point.x - minX) / cellSize),
    );
    const row = Math.min(
      gridRows - 1,
      Math.floor((point.z - minZ) / cellSize),
    );

    grid[row * gridColumns + column] = pointIndex;
    activePoints.push(pointIndex);
  }

  let initialPoint: PointXZ | undefined;
  for (let attempt = 0; attempt < 1000; attempt++) {
    const candidate = {
      x: minX + Math.random() * (maxX - minX),
      z: minZ + Math.random() * (maxZ - minZ),
    };
    if (isValid(candidate)) {
      initialPoint = candidate;
      break;
    }
  }

  if (!initialPoint) {
    throw new Error('No se pudo encontrar una posición inicial para los billboards');
  }
  addPoint(initialPoint);

  while (activePoints.length > 0 && points.length < maxPoints) {
    const activeIndex = Math.floor(Math.random() * activePoints.length);
    const origin = points[activePoints[activeIndex]];
    if (!origin) throw new Error('Índice inválido al generar posiciones Poisson disk');

    let foundPoint = false;
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = minDistance * Math.sqrt(1 + 3 * Math.random());
      const candidate = {
        x: origin.x + Math.cos(angle) * distance,
        z: origin.z + Math.sin(angle) * distance,
      };

      if (!isValid(candidate)) continue;
      addPoint(candidate);
      foundPoint = true;
      break;
    }

    if (!foundPoint) activePoints.splice(activeIndex, 1);
  }

  return points;
}

function getRotatedHalfExtents(
  width: number,
  depth: number,
  rotationY: number,
): PointXZ {
  const cos = Math.abs(Math.cos(rotationY));
  const sin = Math.abs(Math.sin(rotationY));
  return {
    x: cos * width / 2 + sin * depth / 2,
    z: sin * width / 2 + cos * depth / 2,
  };
}

function tankIntersectsWall(
  tankX: number,
  tankZ: number,
  tankHeading: number,
  wall: WallInstance,
): boolean {
  const tankHalfExtents = getRotatedHalfExtents(3, 2.4, tankHeading);
  const wallHalfExtents = getRotatedHalfExtents(wall.width, wall.depth, wall.rotationY);

  return (
    Math.abs(tankX - wall.position[0]) < tankHalfExtents.x + wallHalfExtents.x &&
    Math.abs(tankZ - wall.position[2]) < tankHalfExtents.z + wallHalfExtents.z
  );
}

function projectileIntersectsWall(
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  radius: number,
  wall: WallInstance,
): boolean {
  const wallHalfExtents = getRotatedHalfExtents(wall.width, wall.depth, wall.rotationY);
  const axes: readonly (readonly [number, number, number, number])[] = [
    [
      start[0],
      end[0] - start[0],
      wall.position[0] - wallHalfExtents.x - radius,
      wall.position[0] + wallHalfExtents.x + radius,
    ],
    [
      start[1],
      end[1] - start[1],
      wall.position[1] - wall.height / 2 - radius,
      wall.position[1] + wall.height / 2 + radius,
    ],
    [
      start[2],
      end[2] - start[2],
      wall.position[2] - wallHalfExtents.z - radius,
      wall.position[2] + wallHalfExtents.z + radius,
    ],
  ];

  let firstIntersection = 0;
  let lastIntersection = 1;
  for (const [origin, direction, min, max] of axes) {
    if (Math.abs(direction) < 1e-8) {
      if (origin < min || origin > max) return false;
      continue;
    }

    let entry = (min - origin) / direction;
    let exit = (max - origin) / direction;
    if (entry > exit) [entry, exit] = [exit, entry];

    firstIntersection = Math.max(firstIntersection, entry);
    lastIntersection = Math.min(lastIntersection, exit);
    if (firstIntersection > lastIntersection) return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Game loop. Every frame does three separate phases:
//   1. processInput: read what the user did.
//   2. update(dt): advance the simulation by the elapsed time dt.
//   3. render: draw the current state.
// Keep the phases apart: render never changes the state, and update never calls WebGL.
// ---------------------------------------------------------------------------

// Game state: everything the simulation needs, nothing about WebGL.
const INITIAL_TANK_HEADING = 0;
const INITIAL_CAMERA_MODE: CameraMode = 'follow';
let cameraMode: CameraMode = INITIAL_CAMERA_MODE;
const PROJECTILE_MUZZLE_INSET = 0.05;
let TankColorMultiplier: readonly [number, number, number, number] = TankColor1

  const variablesControl = {
    TankX: 0,
    TankZ: 4,
    TankHeading: INITIAL_TANK_HEADING,
    elevacionCanon: 0,
    movimientoTanque: 0,
    movimientoGiro: 0,
    movimientoCanon: 0,
    turretHeading: -Math.PI/2,
    movimientoTorreta: 0,
  };

  const keysPressed = new Set<string>();
  let rPressed: boolean = false;
  let spacePressed: boolean = false;
  let power: number = 1;

  const projectile: Projectile = {
  loaded: true,
  position: [0, 0, 0],
  velocity: [0, 0, 0],
  radio: 0.15,
  };
  const targets: Target[] = [
  { posicion: [1, 1.0, 0], radio: 0.35, activo: true },
  { posicion: [3, 5, -6], radio: 0.35, activo: true },
  { posicion: [-2, 7, -10], radio: 0.35, activo: true },
  ];
  let color2: readonly [number, number, number, number] = INACTIVE_COLOR
  let color3: readonly [number, number, number, number] = INACTIVE_COLOR

  function getTankMovementDirection(): readonly [number, number] {
    return [
      Math.cos(variablesControl.TankHeading),
      -Math.sin(variablesControl.TankHeading),
    ];
  }

  function getCannonMuzzle(cannon: TankPart): {
    position: [number, number, number];
    direction: [number, number, number];
  } {
    const cannonModel = mat4.create();
    setTankPartModelMatrix(
      cannonModel,
      cannon,
      variablesControl.TankX,
      variablesControl.TankZ,
      variablesControl.TankHeading,
      variablesControl.turretHeading,
      TURRET_PIVOT,
    );

    const muzzle = vec3.fromValues(0, CANNON_BARREL_LENGTH / 2, 0);
    vec3.transformMat4(muzzle, muzzle, cannonModel);

    const cannonCenter = vec3.fromValues(0, 0, 0);
    vec3.transformMat4(cannonCenter, cannonCenter, cannonModel);
    const barrelDirection = vec3.normalize(
      vec3.create(),
      vec3.subtract(vec3.create(), muzzle, cannonCenter),
    );
    const projectilePosition = vec3.scaleAndAdd(
      vec3.create(),
      muzzle,
      barrelDirection,
      projectile.radio - PROJECTILE_MUZZLE_INSET,
    );

    return {
      position: [projectilePosition[0], projectilePosition[1], projectilePosition[2]],
      direction: [barrelDirection[0], barrelDirection[1], barrelDirection[2]],
    };
  }

  function setupInput(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      keysPressed.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault()
        if(!e.repeat) spacePressed = true;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        const order: CameraMode[] = ['follow', 'elevated', 'firstPerson'];
        const nextIndex =  (order.indexOf(cameraMode) + 1) % order.length;
        cameraMode = order[nextIndex];
      }
      if (e.code === 'KeyV' && !e.repeat) {
        const order = [TankColor1, TankColor2]
        const nextIndex = (order.indexOf(TankColorMultiplier) + 1) % order.length;
        TankColorMultiplier = order[nextIndex]
      }
      if (e.code === 'KeyR' && !e.repeat) rPressed = true;
      if (e.repeat) return;

      switch (e.code) {
        case 'Digit1':
        case 'Numpad1':
          power = 1;
          break;
        case 'Digit2':
        case 'Numpad2':
          power = 2;
          break;
        case 'Digit3':
        case 'Numpad3':
          power = 3;
          break;
        case 'KeyF':
          power = power === 3 ? 1 : power + 1;
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      keysPressed.delete(e.code);
    })

    window.addEventListener('blur', () => { keysPressed.clear(); })
  }

  function resetGame(): void {
    variablesControl.TankX = 0;
    variablesControl.TankZ = 4;
    variablesControl.TankHeading = INITIAL_TANK_HEADING;
    variablesControl.elevacionCanon = 5 * Math.PI / 180;
    variablesControl.movimientoTanque = 0;
    variablesControl.movimientoGiro = 0;
    variablesControl.movimientoCanon = 0;
    variablesControl.turretHeading = -Math.PI / 2;
    variablesControl.movimientoTorreta = 0;
    cameraMode = INITIAL_CAMERA_MODE;

    keysPressed.clear();
    rPressed = false;
    spacePressed = false;
    power = 1;

    projectile.loaded = true;
    projectile.position = [0, 0, 0];
    projectile.velocity = [0, 0, 0];

    for (const target of targets) {
      target.activo = true;
    }

    color2 = INACTIVE_COLOR;
    color3 = INACTIVE_COLOR;
  }

  function processInput(): void {
    variablesControl.movimientoTanque =
      Number(keysPressed.has('KeyW')) - Number(keysPressed.has('KeyS'));
    variablesControl.movimientoGiro =
      Number(keysPressed.has('KeyA')) - Number(keysPressed.has('KeyD'));

    variablesControl.movimientoTorreta =
      Number(keysPressed.has('ArrowLeft')) - Number(keysPressed.has('ArrowRight'));
    variablesControl.movimientoCanon =
      Number(keysPressed.has('ArrowUp')) - Number(keysPressed.has('ArrowDown'));

    if (power === 1) {color2 = INACTIVE_COLOR; color3 = INACTIVE_COLOR};
    if (power === 2) {color2 = ACTIVE_COLOR; color3 = INACTIVE_COLOR};
    if (power === 3) {color2 = ACTIVE_COLOR; color3 = ACTIVE_COLOR};

    if (rPressed) {
      resetGame();
      return;
    }
  }

  function update(dt:number, walls: readonly WallInstance[]): void {
    const velocidadTanque = 2.5;
    const velocidadGiro = 1.5;
    const velocidadCanon = 0.8;
    const elevacionMinima = 5 * Math.PI / 180;
    const elevacionMaxima = 89 * Math.PI / 180;
    const limiteEscenario = 47;
    const velocidadTorreta = 1.5;

    const previousTankHeading = variablesControl.TankHeading;
    variablesControl.TankHeading += variablesControl.movimientoGiro * velocidadGiro * dt;
    variablesControl.TankHeading %= 2 * Math.PI;
    if (
      walls.some((wall) =>
        tankIntersectsWall(
          variablesControl.TankX,
          variablesControl.TankZ,
          variablesControl.TankHeading,
          wall,
        )
      )
    ) {
      variablesControl.TankHeading = previousTankHeading;
    }

    const [forwardX, forwardZ] = getTankMovementDirection();
    const previousTankX = variablesControl.TankX;
    const previousTankZ = variablesControl.TankZ;
    const nextTankX = Math.max(
      -limiteEscenario,
      Math.min(
        previousTankX + forwardX * variablesControl.movimientoTanque * velocidadTanque * dt,
        limiteEscenario,
      ),
    );
    const nextTankZ = Math.max(
      -limiteEscenario,
      Math.min(
        previousTankZ + forwardZ * variablesControl.movimientoTanque * velocidadTanque * dt,
        limiteEscenario,
      ),
    );

    variablesControl.TankX = walls.some((wall) =>
      tankIntersectsWall(nextTankX, previousTankZ, variablesControl.TankHeading, wall)
    )
      ? previousTankX
      : nextTankX;
    variablesControl.TankZ = walls.some((wall) =>
      tankIntersectsWall(variablesControl.TankX, nextTankZ, variablesControl.TankHeading, wall)
    )
      ? previousTankZ
      : nextTankZ;

    variablesControl.turretHeading +=
      variablesControl.movimientoTorreta * velocidadTorreta * dt;
    variablesControl.turretHeading %= 2 * Math.PI;

    variablesControl.elevacionCanon +=
      variablesControl.movimientoCanon * velocidadCanon * dt;

    variablesControl.elevacionCanon = Math.max(
      elevacionMinima,
      Math.min(variablesControl.elevacionCanon, elevacionMaxima),
    );

        if (!projectile.loaded) {
      // Guardamos la posición anterior para comprobar todo el recorrido de este frame.
      const anterior: [number, number, number] = [...projectile.position];

      projectile.velocity[1] -= 9.8 * dt;

      projectile.position[0] += projectile.velocity[0] * dt;
      projectile.position[1] += projectile.velocity[1] * dt;
      projectile.position[2] += projectile.velocity[2] * dt;

      for (const wall of walls) {
        if (
          projectileIntersectsWall(
            anterior,
            projectile.position,
            projectile.radio,
            wall,
          )
        ) {
          projectile.loaded = true;
          break;
        }
      }

      if (!projectile.loaded) {
        for (const target of targets) {
          if (!target.activo) continue;

          // Buscamos el punto del recorrido de la bala más cercano al centro del blanco.
          const recorrido = [
            projectile.position[0] - anterior[0],
            projectile.position[1] - anterior[1],
            projectile.position[2] - anterior[2],
          ];
          const haciaBlanco = [
            target.posicion[0] - anterior[0],
            target.posicion[1] - anterior[1],
            target.posicion[2] - anterior[2],
          ];

          const largoCuadrado =
            recorrido[0] * recorrido[0] +
            recorrido[1] * recorrido[1] +
            recorrido[2] * recorrido[2];

          const proporcion = largoCuadrado === 0
            ? 0
            : Math.max(
                0,
                Math.min(
                  1,
                  (haciaBlanco[0] * recorrido[0] +
                    haciaBlanco[1] * recorrido[1] +
                    haciaBlanco[2] * recorrido[2]) /
                    largoCuadrado,
                ),
              );

          const puntoCercano = [
            anterior[0] + recorrido[0] * proporcion,
            anterior[1] + recorrido[1] * proporcion,
            anterior[2] + recorrido[2] * proporcion,
          ];

          const dx = target.posicion[0] - puntoCercano[0];
          const dy = target.posicion[1] - puntoCercano[1];
          const dz = target.posicion[2] - puntoCercano[2];
          const radioColision = projectile.radio + target.radio;

          if (dx * dx + dy * dy + dz * dz <= radioColision * radioColision) {
            target.activo = false;
            projectile.loaded = true;
            break;
          }
        }
      }

      // Si no golpeó un blanco, se recarga al tocar el suelo.
      if (!projectile.loaded && projectile.position[1] <= projectile.radio) {
        projectile.loaded = true;
      }
    }
  }

async function run(canvas: HTMLCanvasElement): Promise<void> {
  const gl = getContext(canvas);
  const ff = createFixedFunction(gl, {debug: true});

  setupState(gl, canvas);
  const sceneCamera = setupScene(ff);
  const chassisTexture = await loadTexture(gl, tank1);
  const skyboxTexture = await loadTexture(gl, skybox);
  const groundTexture = [await loadTexture (gl, ground1), await loadTexture (gl,ground2)]
  const brickTexture = await loadTexture(gl, wallBrick);
  const emblemTexture = await loadTexture(gl, wallEmblem);
  const billboardTextures = await Promise.all([
    loadTexture(gl, new URL('./Textures/Billboards/roca1.png', import.meta.url).href),
    loadTexture(gl, new URL('./Textures/Billboards/roca2.png', import.meta.url).href),
    loadTexture(gl, new URL('./Textures/Billboards/casco1.png', import.meta.url).href),
    loadTexture(gl, new URL('./Textures/Billboards/casco2.png', import.meta.url).href),
  ]);

  const ground = createMesh(gl, createSurface(100, 100, true));
  const sphere = createMesh(gl, createSphere(projectile.radio));
  const tank = createTankModel(gl, color2, color3, chassisTexture);
  const hud = createHUD(gl);
  const Skybox = createMesh(gl, createSphere(80, 32, 64, true))
  const billboardMesh = createBillboardMesh(gl);
  const wallWidth = 14;
  const wallHeight = 4;
  const wallDepth = 1.2;
  const walls: WallInstance[] = [
    {
      position: [-17, wallHeight / 2, 0],
      width: wallWidth,
      height: wallHeight,
      depth: wallDepth,
      rotationY: 0,
      hasEmblem: false,
    },
    {
      position: [17, wallHeight / 2, -14],
      width: wallWidth,
      height: wallHeight,
      depth: wallDepth,
      rotationY: Math.PI / 2,
      hasEmblem: false,
    },
    {
      position: [0, wallHeight / 2, 24],
      width: wallWidth,
      height: wallHeight,
      depth: wallDepth,
      rotationY: 0,
      hasEmblem: true,
    },
  ];
  const wallScene: WallScene = {
    mesh: createWallMesh(gl, wallWidth, wallHeight, wallDepth),
    emblemMesh: billboardMesh,
    brickTexture,
    emblemTexture,
    walls,
  };
  const billboardExclusionZones: ExclusionZone[] = [
    { x: variablesControl.TankX, z: variablesControl.TankZ, radius: 8 },
    ...targets.map((target) => ({
      x: target.posicion[0],
      z: target.posicion[2],
      radius: 6,
    })),
    ...walls.map((wall) => ({
      x: wall.position[0],
      z: wall.position[2],
      radius: Math.hypot(wall.width / 2, wall.depth / 2) + 2,
    })),
  ];
  const billboardPositions = generatePoissonDiskPoints(
    -44,
    44,
    -44,
    44,
    12,
    30,
    billboardExclusionZones,
  );
  const helmetSize = 0.3;
  const billboards: BillboardInstance[] = billboardPositions.map((point) => {
    const textureIndex = Math.floor(Math.random() * billboardTextures.length);
    const texture = billboardTextures[textureIndex];
    if (!texture) throw new Error('No se encontró textura para un billboard');

    const isHelmet = textureIndex >= 2;

    return {
      position: [point.x, 0, point.z],
      width: isHelmet ? helmetSize : 2.5 + Math.random() * 1.5,
      height: isHelmet ? helmetSize : 3 + Math.random() * 2,
      texture,
    };
  });

  let previousTime: number | undefined;

  function frame(timestamp: number): void {
    const dt = previousTime == undefined ? 0 : Math.min((timestamp - previousTime) / 1000, 0.05);

    previousTime = timestamp;

    processInput();
    tank.powerIndicatorHigh.color = power >= 3 ? ACTIVE_COLOR : INACTIVE_COLOR;
    tank.powerIndicatorMedium.color = power >= 2 ? ACTIVE_COLOR : INACTIVE_COLOR;
    const previousTankX = variablesControl.TankX;
    const previousTankZ = variablesControl.TankZ;
    update(dt, walls);
    const distanceX = variablesControl.TankX - previousTankX;
    const distanceZ = variablesControl.TankZ - previousTankZ;
    const [forwardX, forwardZ] = getTankMovementDirection();
    const distanceForward = distanceX * forwardX + distanceZ * forwardZ;

    for (const wheel of tank.rotatingWheels) {
      wheel.rotationY =
        ((wheel.rotationY ?? 0) - distanceForward / wheel.rollingRadius) % (2 * Math.PI);
    }

    tank.cannon.rotationX = -Math.PI / 2 + variablesControl.elevacionCanon;
    tank.cannon.rotationY = Math.PI;
    const muzzle = getCannonMuzzle(tank.cannon);
    if (spacePressed) {
      if (projectile.loaded) {
        const velocidadInicial = 8 * power;
        projectile.position = muzzle.position;
        projectile.velocity = [
          muzzle.direction[0] * velocidadInicial,
          muzzle.direction[1] * velocidadInicial,
          muzzle.direction[2] * velocidadInicial,
        ];
        projectile.loaded = false;
      }
      spacePressed = false;
    }

    const tankMovementDirection = getTankMovementDirection();
    const viewMatrix = computeViewMatrix(
      tankMovementDirection,
      cameraMode,
      variablesControl.TankX,
      variablesControl.TankZ,
      muzzle.position,
      muzzle.direction,
      sceneCamera.view,
    );
    ff.setViewMatrix(viewMatrix);
    ff.setProjectionMatrix(sceneCamera.projection);

    render(
      gl,
      ff,
      ground,
      groundTexture,
      wallScene,
      Skybox,
      skyboxTexture,
      viewMatrix,
      tank.parts,
      tank.rotatingWheels,
      TankColorMultiplier,
      variablesControl.TankX,
      variablesControl.TankZ,
      variablesControl.TankHeading,
      variablesControl.turretHeading,
      TURRET_PIVOT,
      sphere,
      projectile.loaded ? muzzle.position : projectile.position,
      targets,
      projectile.radio,
    );
    drawBillboards(gl, ff, billboardMesh, billboards, viewMatrix);
    const score = targets.filter((target) => !target.activo).length * 100;
    drawHUD(
      gl,
      ff,
      hud,
      cameraMode,
      score,
      power,
      viewMatrix,
      sceneCamera.projection,
    );
    requestAnimationFrame(frame);
  }

  setupInput();
  requestAnimationFrame(frame);
}

const canvas = document.createElement('canvas');
document.getElementById('stage')!.append(canvas);
void run(canvas).catch((error: unknown) => {
  console.error('No se pudo iniciar el juego:', error);
});
