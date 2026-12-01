// Rotating cube, FixedFunction (FF) version.
import './style.css';
import { mat4, vec3 } from 'gl-matrix';
import { createFixedFunction } from './vendor/ff/ff';
import { createSphere } from './Models/Sphere';
import { createSurface } from './Models/Surface';
import { CANNON_BARREL_LENGTH, createTankModel, type TankPart, TURRET_PIVOT } from './Models/TankModel';
import { createHUD, drawHUD } from './Models/HUD';
import {
  createMesh,
  getContext,
  render,
  setTankPartModelMatrix,
  setupScene,
  setupState,
  CameraMode,
  computeViewMatrix,
} from './FFRelatedFunctions/functions';
import { ACTIVE_COLOR, INACTIVE_COLOR } from './constants';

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

  function update(dt:number): void {
    const velocidadTanque = 2.5;
    const velocidadGiro = 1.5;
    const velocidadCanon = 0.8;
    const elevacionMinima = 5 * Math.PI / 180;
    const elevacionMaxima = 90 * Math.PI / 180;
    const limiteEscenario = 47;
    const velocidadTorreta = 1.5;

    variablesControl.TankHeading += variablesControl.movimientoGiro * velocidadGiro * dt;
    variablesControl.TankHeading %= 2 * Math.PI;

    const [forwardX, forwardZ] = getTankMovementDirection();
    variablesControl.TankX +=
      forwardX * variablesControl.movimientoTanque * velocidadTanque * dt;
    variablesControl.TankZ +=
      forwardZ * variablesControl.movimientoTanque * velocidadTanque * dt;

    variablesControl.TankX = Math.max(
      -limiteEscenario,
      Math.min(variablesControl.TankX, limiteEscenario),
    );
    variablesControl.TankZ = Math.max(
      -limiteEscenario,
      Math.min(variablesControl.TankZ, limiteEscenario),
    );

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

      // Si no golpeó un blanco, se recarga al tocar el suelo.
      if (!projectile.loaded && projectile.position[1] <= projectile.radio) {
        projectile.loaded = true;
      }
    }
  }

function run(canvas: HTMLCanvasElement): void {
  const gl = getContext(canvas);
  const ff = createFixedFunction(gl, {debug: true});

  setupState(gl, canvas);
  const sceneCamera = setupScene(ff);

  const ground = createMesh(gl, createSurface(100, 100));
  const sphere = createMesh(gl, createSphere(projectile.radio));
  const tank = createTankModel(gl, color2, color3);
  const hud = createHUD(gl);

  let previousTime: number | undefined;

  function frame(timestamp: number): void {
    const dt = previousTime == undefined ? 0 : Math.min((timestamp - previousTime) / 1000, 0.05);

    previousTime = timestamp;

    processInput();
    tank.powerIndicatorHigh.color = power >= 3 ? ACTIVE_COLOR : INACTIVE_COLOR;
    tank.powerIndicatorMedium.color = power >= 2 ? ACTIVE_COLOR : INACTIVE_COLOR;
    const previousTankX = variablesControl.TankX;
    const previousTankZ = variablesControl.TankZ;
    update(dt);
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
      tank.parts,
      tank.rotatingWheels,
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
run(canvas);
