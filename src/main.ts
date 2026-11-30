// Rotating cube, FixedFunction (FF) version.
import './style.css';
import { createFixedFunction } from './vendor/ff/ff';
import { createSphere } from './Models/Sphere';
import { createSurface } from './Models/Surface';
import { createTankModel } from './Models/TankModel';
import { createMesh, getContext, render, setupScene, setupState } from './FFRelatedFunctions/functions';
import { ACTIVE_COLOR, INACTIVE_COLOR } from './constants';

type ArrowKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown';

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
  const variablesControl = {
    TankX: 0,
    elevacionCanon: 0,
    movimientoTanque: 0,
    movimientoCanon: 0,
  };

  let arrowPressed: ArrowKey | null = null;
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

  function setupInput(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
        arrowPressed =  e.code as ArrowKey;
      }
      if (e.code === 'Space') {
        e.preventDefault()
        if(!e.repeat) spacePressed = true;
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
      if (e.code === arrowPressed) arrowPressed = null;
    })

    window.addEventListener('blur', () => {arrowPressed = null})
  }

  function resetGame(): void {
    variablesControl.TankX = 0;
    variablesControl.elevacionCanon = 5 * Math.PI / 180;
    variablesControl.movimientoTanque = 0;
    variablesControl.movimientoCanon = 0;

    arrowPressed = null;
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
      arrowPressed === 'ArrowRight' ? 1 :
      arrowPressed === 'ArrowLeft' ? -1 : 0;
    
    variablesControl.movimientoCanon =
      arrowPressed === 'ArrowUp' ? 1 :
      arrowPressed === 'ArrowDown' ? -1 : 0;

    if (power === 1) {color2 = INACTIVE_COLOR; color3 = INACTIVE_COLOR};
    if (power === 2) {color2 = ACTIVE_COLOR; color3 = INACTIVE_COLOR};
    if (power === 3) {color2 = ACTIVE_COLOR; color3 = ACTIVE_COLOR};

    if (spacePressed) {
      if (projectile.loaded) {
        const angulo = variablesControl.elevacionCanon;
        const distanciaBoca = 0.77 + projectile.radio;
        const velocidadInicial = 8 * power;

        projectile.position = [
          variablesControl.TankX + 0.2,
          0.9 + Math.sin(angulo) * distanciaBoca,
          4 - Math.cos(angulo) * distanciaBoca,
        ];

        projectile.velocity = [
          0,
          Math.sin(angulo) * velocidadInicial,
          -Math.cos(angulo) * velocidadInicial,
        ];

        projectile.loaded = false;
      }
      spacePressed = false;
    }
    
    if (rPressed) {
      resetGame();
      return;
    }
  }

  function update(dt:number): void {
    const velocidadTanque = 2.5;
    const velocidadCanon = 0.8;
    const elevacionMinima = 5 * Math.PI / 180;
    const elevacionMaxima = 90 * Math.PI / 180;
    const limiteIzquierdo = -3.5;
    const limiteDerecho = 3.5;

    variablesControl.TankX +=
      variablesControl.movimientoTanque * velocidadTanque * dt;
    
    variablesControl.TankX = Math.max(
      limiteIzquierdo,
      Math.min(variablesControl.TankX, limiteDerecho),
    );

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
  setupScene(ff);

  const ground = createMesh(gl, createSurface(100, 100));
  const sphere = createMesh(gl, createSphere(projectile.radio));
  const tank = createTankModel(gl, color2, color3);

  let previousTime: number | undefined;

  function frame(timestamp: number): void {
    const dt = previousTime == undefined ? 0 : Math.min((timestamp - previousTime) / 1000, 0.05);

    previousTime = timestamp;

    processInput();
    tank.powerIndicatorHigh.color = power >= 3 ? ACTIVE_COLOR : INACTIVE_COLOR;
    tank.powerIndicatorMedium.color = power >= 2 ? ACTIVE_COLOR : INACTIVE_COLOR;
    const previousTankX = variablesControl.TankX;
    update(dt);
    const distanceX = variablesControl.TankX - previousTankX;

    for (const wheel of tank.rotatingWheels) {
      wheel.rotationY =
        ((wheel.rotationY ?? 0) - distanceX / wheel.rollingRadius) % (2 * Math.PI);
    }

    tank.cannon.rotationX = -Math.PI / 2 + variablesControl.elevacionCanon;
    const angulo = variablesControl.elevacionCanon;
    const distanciaBoca = 0.77 + projectile.radio;
    const PosicionSphere: [number, number, number] = [
      variablesControl.TankX +0.2,
      0.9 + Math.sin(angulo) * distanciaBoca,
      4 - Math.cos(angulo) * distanciaBoca,
    ];

    render(
      gl,
      ff,
      ground,
      tank.parts,
      tank.rotatingWheels,
      variablesControl.TankX,
      sphere,
      projectile.loaded ? PosicionSphere : projectile.position,
      targets,
      projectile.radio,
    );
    requestAnimationFrame(frame);
  }

  setupInput();
  requestAnimationFrame(frame);
}

const canvas = document.createElement('canvas');
document.getElementById('stage')!.append(canvas);
run(canvas);
