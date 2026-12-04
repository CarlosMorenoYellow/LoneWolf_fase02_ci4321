

export const CLEAR_COLOR: readonly [number, number, number, number] = [0x87 / 255, 0xce / 255, 0xeb / 255, 1];
export const GROUND_COLOR: readonly [number, number, number, number] = [1,1,1,1];
export const ACTIVE_COLOR: readonly [number, number, number, number] = [0xd6 / 255, 0xb4 / 255, 0x47 / 255, 1];
export const INACTIVE_COLOR: readonly [number, number, number, number] = [0x9e / 255, 0x82 / 255, 0x2b / 255, 1];
export const TankColor1: readonly [number, number, number, number] = [1, 1, 1, 1];
export const TankColor2: readonly [number, number, number, number] = [0x3C / 255, 0xA7 / 255, 0xF0 / 255, 1];


export const CANVAS_WIDTH = 1024;
export const CANVAS_HEIGHT = 768;

export const STRIDE_BYTES = 6 * 4; // 4 bytes per float (Float32)
export const NORMAL_OFFSET_BYTES = 3 * 4;

//Texturas

export const tank1 = new URL('./Textures/Tank/green_metal_rust_diff_4k.jpg', import.meta.url).href;

export const ground1 = new URL('./Textures/Floor/Ground103_1K-PNG_Color.png', import.meta.url).href;
export const ground2 = new URL('./Textures/Floor/Ground103_1K-PNG_AmbientOcclusion.png', import.meta.url).href;

export const skybox = new URL('./Textures/Skybox/ringed_gas_giant_planet.png', import.meta.url).href;

export const wallBrick = new URL('./Textures/Walls/Brick_05-128x128.png', import.meta.url).href;
export const wallEmblem = new URL('./Textures/Walls/AutomatonEmblem.png', import.meta.url).href;