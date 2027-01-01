/* istanbul ignore file -- draws with WebGL; the shape of the paper is tested in utils/sheetTurn */

import * as THREE from 'three';
import { paperRow, rowProgress } from '../utils/sheetTurn';

const COLUMNS = 72;
const ROWS = 24;
const ACROSS = COLUMNS + 1;
const VERTICES = ACROSS * (ROWS + 1);

/**
 * How narrow the view is, in degrees: narrow keeps a lifted page from looming.
 */
const VIEW = 13;

/**
 * How dark the paper gets where it stands on edge.
 */
const SHADE = 0.32;

/**
 * The printed faces of one leaf.
 */
export type Faces = { front: HTMLCanvasElement; back: HTMLCanvasElement };

/**
 * The turning leaves of one turn.
 */
export type Scene = {
    draw: (progress: number[], whole: number) => void;
    /**
     * Prints the back of a leaf anew.
     */
    reprint: (leaf: number, back: HTMLCanvasElement) => void;
    close: () => void;
};

/**
 * What a scene is made from.
 */
export type SceneOptions = {
    layer: HTMLElement;
    half: number;
    height: number;
    forward: boolean;
    /**
     * Length of the paper with the tabs that stick out of it.
     */
    length: number;
    faces: Faces[];
};

let renderer: THREE.WebGLRenderer | null = null;

/**
 * The one renderer of the session: a browser allows few WebGL contexts.
 * @returns The renderer, or nothing where WebGL is not to be had.
 */
function sharedRenderer(): THREE.WebGLRenderer | null {
    if (renderer && !renderer.getContext().isContextLost()) return renderer;
    try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    } catch {
        return null;
    }
    renderer.domElement.className = 'leaf-canvas';
    return renderer;
}

/**
 * Makes the triangles of a grid of joints.
 * @returns Their corners.
 */
function gridIndex(): number[] {
    const index: number[] = [];
    for (let row = 0; row < ROWS; row++) {
        for (let column = 0; column < COLUMNS; column++) {
            const a = row * ACROSS + column;
            index.push(a, a + ACROSS, a + 1, a + ACROSS, a + ACROSS + 1, a + 1);
        }
    }
    return index;
}

/**
 * Where each joint lies on a printed face.
 * @param isRight - Whether the face is a right-hand page, whose spine is at its left.
 * @returns Texture places, two numbers a joint.
 */
function gridPlaces(isRight: boolean): Float32Array {
    const places = new Float32Array(VERTICES * 2);
    for (let row = 0; row <= ROWS; row++) {
        for (let column = 0; column <= COLUMNS; column++) {
            const along = column / COLUMNS;
            places.set([isRight ? along : 1 - along, 1 - row / ROWS], (row * ACROSS + column) * 2);
        }
    }
    return places;
}

/**
 * Makes a texture from a printed face.
 * @param face - The face.
 * @param anisotropy - How sharp it stays when seen at a slant.
 * @returns The texture.
 */
function faceTexture(face: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(face);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    return texture;
}

/**
 * Makes the shadow that a lifted page throws on the pages under it.
 * @returns The mesh and the numbers that shape it.
 */
function makeShadow() {
    const positions = new THREE.BufferAttribute(new Float32Array((ROWS + 1) * 9), 3);
    const colours = new THREE.BufferAttribute(new Float32Array((ROWS + 1) * 12), 4);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', positions);
    geometry.setAttribute('color', colours);
    const index: number[] = [];
    for (let row = 0; row < ROWS; row++) {
        for (const column of [0, 1]) {
            const a = row * 3 + column;
            index.push(a, a + 3, a + 1, a + 3, a + 4, a + 1);
        }
    }
    geometry.setIndex(index);
    const material = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    return { mesh, geometry, material, positions, colours };
}

/**
 * Makes one leaf: a sheet of joints with a face printed on each side.
 * @param faces - What is printed on it.
 * @param forward - Whether it goes on in the book.
 * @param anisotropy - How sharp it stays at a slant.
 * @returns The meshes and the numbers that bend them.
 */
function makeLeaf(faces: Faces, forward: boolean, anisotropy: number) {
    const positions = new THREE.BufferAttribute(new Float32Array(VERTICES * 3), 3);
    const colours = new THREE.BufferAttribute(new Float32Array(VERTICES * 3), 3);
    const parts = [faces.front, faces.back].map((face, side) => {
        const isFront = side === 0;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', positions);
        geometry.setAttribute('color', colours);
        geometry.setAttribute('uv', new THREE.BufferAttribute(gridPlaces(isFront === forward), 2));
        geometry.setIndex(gridIndex());
        const texture = faceTexture(face, anisotropy);
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            vertexColors: true,
            transparent: true,
            alphaTest: 0.04,
            // Mirroring a turn back turns the triangles over, and with them which side is which.
            side: isFront === forward ? THREE.FrontSide : THREE.BackSide,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        return { geometry, material, texture, mesh };
    });
    return { parts, positions, colours };
}

/**
 * Lays leaves over the open book, ready to be turned to any point.
 * @param opts - The leaves and where they go.
 * @returns The scene, or nothing where WebGL is not to be had.
 */
export function openLeafScene(opts: SceneOptions): Scene | null {
    const { layer, half, height, forward, length, faces } = opts;
    const gl = sharedRenderer();
    if (!gl) return null;
    const bleed = Math.ceil(height * 0.2);
    const width = half * 2 + bleed * 2;
    const tall = height + bleed * 2;
    gl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    gl.setSize(width, tall);
    const canvas = gl.domElement;
    canvas.style.left = `${-bleed}px`;
    canvas.style.top = `${-bleed}px`;
    layer.appendChild(canvas);

    // At this distance a sheet that lies flat is drawn pixel for pixel where its page is.
    const distance = tall / 2 / Math.tan((VIEW * Math.PI) / 360);
    const camera = new THREE.PerspectiveCamera(VIEW, width / tall, 1, distance * 3);
    camera.position.set(0, 0, distance);
    const scene = new THREE.Scene();
    const shadow = makeShadow();
    scene.add(shadow.mesh);
    const anisotropy = gl.capabilities.getMaxAnisotropy();
    const leaves = faces.map((face) => makeLeaf(face, forward, anisotropy));
    leaves.forEach((leaf) => leaf.parts.forEach((part) => scene.add(part.mesh)));
    const way = forward ? 1 : -1;

    /**
     * Bends the leaves to where they are and draws them.
     * @param progress - Progress of each leaf, the top one first.
     * @param whole - Progress of the turn.
     */
    const draw = (progress: number[], whole: number) => {
        leaves.forEach((leaf, index) => {
            // The top leaf lies highest before the turn and lowest after it.
            const raise = ((1 - whole) * (leaves.length - index) + whole * (index + 1)) * 0.8;
            for (let row = 0; row <= ROWS; row++) {
                const turned = rowProgress(progress[index], row / ROWS);
                const y = height / 2 - (row / ROWS) * height;
                paperRow(turned, length, COLUMNS).forEach(([across, up, angle], column) => {
                    const at = row * ACROSS + column;
                    leaf.positions.setXYZ(at, way * across, y, up + raise);
                    const light = 1 - SHADE * Math.sin(angle);
                    leaf.colours.setXYZ(at, light, light, light);
                });
            }
            leaf.positions.needsUpdate = true;
            leaf.colours.needsUpdate = true;
        });
        const lift = Math.sin(Math.PI * whole);
        for (let row = 0; row <= ROWS; row++) {
            const turned = rowProgress(progress[0], row / ROWS);
            const [across] = paperRow(turned, half, 12)[12];
            const edge = way * across;
            const y = height / 2 - (row / ROWS) * height;
            const soft = Math.sign(edge || way) * (30 + 130 * lift);
            [0, edge, edge + soft].forEach((x, column) => {
                shadow.positions.setXYZ(row * 3 + column, x, y, 0);
                shadow.colours.setXYZW(row * 3 + column, 0.06, 0.04, 0.02, [0.03, 0.2, 0][column] * lift);
            });
        }
        shadow.positions.needsUpdate = true;
        shadow.colours.needsUpdate = true;
        gl.render(scene, camera);
    };

    /**
     * Takes the leaves off the book and frees what they used.
     */
    const close = () => {
        canvas.remove();
        for (const leaf of leaves) {
            for (const part of leaf.parts) {
                part.geometry.dispose();
                part.material.dispose();
                part.texture.dispose();
            }
        }
        shadow.geometry.dispose();
        shadow.material.dispose();
    };

    /**
     * Prints the back of a leaf anew.
     * @param leaf - Which leaf.
     * @param back - The print, as large as the one before.
     */
    const reprint = (leaf: number, back: HTMLCanvasElement) => {
        const { texture } = leaves[leaf].parts[1];
        texture.image = back;
        texture.needsUpdate = true;
    };

    return { draw, reprint, close };
}
