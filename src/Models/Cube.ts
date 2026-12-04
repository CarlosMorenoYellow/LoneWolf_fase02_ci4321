export interface CubeGeometry {
    vertices: Float32Array;
    indices: Uint16Array;
    hasUV: boolean
}

export function createCube(width = 1, height = 1, depth = 1, withUV = false): CubeGeometry {
    if (!Number.isFinite(width) || width <= 0 ||
        !Number.isFinite(height) || height <= 0 ||
        !Number.isFinite(depth) || depth <= 0 
        ) {
            throw new RangeError('Las dimensiones del cubo deben ser numeros positivos finitos');
        }

    const x = width / 2;
    const y = height/ 2;
    const z = depth / 2;

    const vertices = new Float32Array([
        // Cara +Z
        -x, -y, z, 0, 0, 1,
        x, -y, z, 0, 0, 1,
        -x, y, z, 0, 0, 1,
        x, y, z, 0, 0, 1,

        // Cara -Z
        -x, -y, -z, 0, 0, -1,
        x, -y, -z, 0, 0, -1,
        -x, y, -z, 0, 0, -1,
        x, y, -z, 0, 0, -1,

        // Cara +X
        x, y, z, 1, 0, 0,
        x, -y, z, 1, 0, 0,
        x, y, -z, 1, 0, 0,
        x, -y, -z, 1, 0, 0,

        // Cara -X
        -x, y, z, -1, 0, 0,
        -x, -y, z, -1, 0, 0,
        -x, y, -z, -1, 0, 0,
        -x, -y, -z, -1, 0, 0,

        // Cara +Y
        x, y, z, 0, 1, 0,
        -x, y, z, 0, 1, 0,
        -x, y, -z, 0, 1, 0,
        x, y, -z, 0, 1, 0,

        // Cara -Y
        x, -y, z, 0, -1, 0,
        -x, -y, z, 0, -1, 0,
        -x, -y, -z, 0, -1, 0,
        x, -y, -z, 0, -1, 0,        
    ]);

    const indices = new Uint16Array([
        // Cara +Z
        0, 1, 3, 0, 3, 2,
        // Cara -Z
        4, 7, 5, 4, 6, 7,
        // Cara +X
        8, 9, 11, 8, 11, 10,
        // Cara -X
        12, 14, 15, 12, 15, 13,
        // Cara +Y
        16, 18, 17, 16, 19, 18,
        // Cara -Y
        20, 21, 22, 20, 22, 23,
    ]);

    if (!withUV) {
        return { vertices, indices, hasUV: false};
    }

    const faceUVs = [
        [0,0], [1,0], [0,1], [1,1],
    ];

    const texturedVertices =  new Float32Array((vertices.length / 6) * 8);

    for (let i = 0; i < vertices.length / 6; i++) {
        const source = i * 6;
        const target = i * 8;

        texturedVertices.set(vertices.subarray(source, source + 6), target);

        const [u, v] = faceUVs[i % 4];
        texturedVertices[target + 6] = u;
        texturedVertices[target + 7] = v;
    }

    return {vertices: texturedVertices, indices, hasUV: true};
}