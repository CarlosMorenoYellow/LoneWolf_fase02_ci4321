export interface Prism {
    vertices: Float32Array;
    indices: Uint16Array;
    hasUV: boolean;
}

export function createPrism(radio = 1, altura = 2, lados = 3, withUV = false): Prism {
    if (!Number.isFinite(radio) || radio <= 0) throw new RangeError('Radio debe ser positivo finito');
    if (!Number.isFinite(altura) || altura <= 0) throw new RangeError('Altura debe ser positivo finito');
    if (!Number.isFinite(lados) || lados < 3) throw new RangeError('la cantidad de lados debe ser igual o mayor a tres');

    const MediaAltura = altura / 2;
    const vertices: number[] = [];
    const indices: number[] = [];

    const vertexStride = withUV ? 8 : 6;

    function agregarVertice(
        x: number,
        y: number,
        z: number,
        nx: number,
        ny: number,
        nz: number,
        u = 0,
        v = 0,
    ): number {
        const index = vertices.length / vertexStride;
        vertices.push(x, y, z, nx, ny, nz);
        if (withUV) vertices.push(u, v);
        return index;
    }

    for (let i = 0; i < lados; i++){
        const angulo0 = (i * 2 * Math.PI) / lados;
        const angulo1 = ((i + 1) * 2 * Math.PI) / lados;
        const anguloMedio = (angulo0 + angulo1) / 2;

        const x0 = radio * Math.cos(angulo0);
        const z0 = radio * Math.sin(angulo0);
        const x1 = radio * Math.cos(angulo1);
        const z1 = radio * Math.sin(angulo1);
        const nx = Math.cos(anguloMedio);
        const nz = Math.sin(anguloMedio);

        const u0 = i / lados;
        const u1 = (i + 1) / lados;
        const fondo0 = agregarVertice(x0, -MediaAltura, z0, nx, 0, nz, u0, 0);
        const top0 = agregarVertice(x0, MediaAltura, z0, nx, 0, nz, u0, 1);
        const top1 = agregarVertice(x1, MediaAltura, z1, nx, 0, nz, u1, 1);
        const fondo1 = agregarVertice(x1, -MediaAltura, z1, nx, 0, nz, u1, 0);

        indices.push(fondo0, top0, top1, fondo0, top1, fondo1);
    }


    const topCentro = agregarVertice(0, MediaAltura, 0, 0, 1, 0, 0.5, 0.5);
    const topRing: number[] = [];
    for (let i = 0; i < lados; i++) {
        const angulo = (i * 2 * Math.PI) / lados;
        const x = radio * Math.cos(angulo);
        const z = radio * Math.sin(angulo);
        topRing.push(agregarVertice(x, MediaAltura, z, 0, 1, 0, x / (2 * radio) + 0.5, z / (2 * radio) + 0.5));
    }

    const fondoCentro = agregarVertice(0, -MediaAltura, 0, 0, -1, 0, 0.5, 0.5);
    const fondoRing: number[] = [];
    for (let i = 0; i < lados; i++) {
        const angulo = (i * 2 * Math.PI) / lados;
        const x = radio * Math.cos(angulo);
        const z = radio * Math.sin(angulo);
        fondoRing.push(agregarVertice(x, -MediaAltura, z, 0, -1, 0, x / (2 * radio) + 0.5, z / (2 * radio) + 0.5));
    }


    for (let i = 0; i < lados; i++) {
        const siguiente = (i + 1) % lados;
        
        indices.push(topCentro, topRing[siguiente], topRing[i]);
        indices.push(fondoCentro, fondoRing[i], fondoRing[siguiente]);
    }

    return {
        vertices: new Float32Array(vertices),
        indices: new Uint16Array(indices),
        hasUV: withUV,
    };
}