export interface SurfaceGeometry {
    vertices: Float32Array;
    indices: Uint16Array;
    hasUV: boolean;
}

export function createSurface(width = 10, depth = 10, withUV = false): SurfaceGeometry {
    if (!Number.isFinite(width) || width <= 0) throw new RangeError('El ancho debe ser un numero finito positivo');
    if (!Number.isFinite(depth) || depth <= 0) throw new RangeError('La profundidad debe ser un numero finito positivo');

    const halfWidth = width / 2;
    const halfDepth = depth / 2;

    const vertices = new Float32Array([

        -halfWidth, 0, -halfDepth, 0, 1, 0,
        halfWidth, 0, -halfDepth, 0, 1, 0,
        halfWidth, 0, halfDepth, 0, 1, 0,
        -halfWidth, 0, halfDepth, 0, 1, 0,

    ]);

    const indices = new Uint16Array([

        0, 3, 2,
        0, 2, 1,

    ]);

    if (!withUV){ return {vertices, indices, hasUV: false}; }

    const cornerUVs: readonly (readonly [number, number])[] = [
        [0,0], [1,0], [1,1], [0,1]
    ];

    const vertexCount = vertices.length / 6;
    const texturedVertices = new Float32Array(vertexCount * 8);

    for (let i = 0; i< vertexCount; i++) {
        const sourceOffset = i * 6;
        const targetOffset = i * 8;

        texturedVertices.set( vertices.subarray(sourceOffset, sourceOffset + 6), targetOffset );

        texturedVertices[targetOffset + 6] = cornerUVs[i][0];
        texturedVertices[targetOffset + 7] = cornerUVs[i][1];
    }

    return {vertices: texturedVertices, indices, hasUV: true};
}

