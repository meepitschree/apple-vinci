import { Group, Mesh, Vector3 } from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { cutPolylines } from '../../lib/cutLine';
import type { SlicePlane } from '../../lib/slice';

/** A surface to draw the guide on: a mesh and the triangles of it to use. */
export interface GuideSource {
  mesh: Mesh;
  index: ArrayLike<number>;
  /** How far the piece has moved from its place in the whole apple (gap, explode). */
  shift: Vector3;
}

/** The line sits a hair outside the skin so it doesn't flicker against it. */
const LIFT = 0.01;
const CENTRE = new Vector3(0, 0.05, 0);

/** The line's colour normally, and when the knife is somewhere it can't cut. */
const OK_COLOR = 0xffffff;
const BLOCKED_COLOR = 0xe5484d;

/** Widths in screen pixels, so the line looks the same at any zoom. */
const LINE_WIDTH = 2.5;
const OUTLINE_WIDTH = 5.5;

/**
 * The line showing where the knife will go: where the cut plane crosses the skin.
 *
 * It is a solid white line with a dark outline (readable on red skin and on the light
 * background), drawn with three's fat-line shader so its thickness is in pixels and
 * doesn't change with zoom. The part of the loop behind the apple shows faintly through
 * it, so the whole loop reads as a guide. Work is skipped when nothing has moved.
 */
export class CutGuide {
  readonly object = new Group();
  private geometry = new LineSegmentsGeometry();
  private readonly lines: LineSegments2[] = [];
  /** The white (inner) line materials, which turn red when the cut is blocked. */
  private readonly fills: LineMaterial[] = [];
  private lastKey = '';

  constructor() {
    const layers: [LineMaterial, number][] = [
      // Behind the apple: faint, ignores depth so it shows through.
      [this.material(0x1f1d1a, OUTLINE_WIDTH, { opacity: 0.25, depthTest: false }), 40],
      [this.material(OK_COLOR, LINE_WIDTH, { opacity: 0.35, depthTest: false }), 41],
      // In front: solid.
      [this.material(0x1f1d1a, OUTLINE_WIDTH), 42],
      [this.material(OK_COLOR, LINE_WIDTH), 43],
    ];
    for (const [material, renderOrder] of layers) {
      const line = new LineSegments2(this.geometry, material);
      line.renderOrder = renderOrder;
      line.frustumCulled = false;
      line.raycast = () => {};
      this.object.add(line);
      this.lines.push(line);
      if (material.color.getHex() === OK_COLOR) this.fills.push(material);
    }
    this.object.visible = false;
  }

  private material(
    color: number,
    linewidth: number,
    faint?: { opacity: number; depthTest: boolean },
  ) {
    return new LineMaterial({
      color,
      linewidth,
      worldUnits: false,
      transparent: faint !== undefined,
      opacity: faint?.opacity ?? 1,
      depthTest: faint?.depthTest ?? true,
      depthWrite: false,
    });
  }

  update(plane: SlicePlane, sources: GuideSource[], blocked = false) {
    this.object.visible = true;
    for (const fill of this.fills) fill.color.setHex(blocked ? BLOCKED_COLOR : OK_COLOR);
    const positions = sources.map(({ mesh }) => worldPositions(mesh));
    const key = `${plane.normal.join(',')}|${plane.constant}|${positions.map((p) => `${p[0]},${p[1]}`).join(';')}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    // Each polyline becomes pairs of segment end points, lifted off the skin.
    const segments: number[] = [];
    const p = new Vector3();
    const lift = (point: [number, number, number], centre: Vector3) =>
      p.fromArray(point).addScaledVector(p.clone().sub(centre).normalize(), LIFT).toArray();
    sources.forEach(({ index, shift }, i) => {
      // The cut is planned on the whole apple, so on a piece that has moved away, the
      // knife plane moves with it: the line shows where the cut will really land.
      const moved: SlicePlane = {
        normal: plane.normal,
        constant: plane.constant - new Vector3(...plane.normal).dot(shift),
      };
      const centre = CENTRE.clone().add(shift);
      for (const line of cutPolylines(positions[i], index, moved)) {
        for (let k = 1; k < line.length; k++) {
          segments.push(...lift(line[k - 1], centre), ...lift(line[k], centre));
        }
      }
    });
    // A fresh geometry each time, disposing the old one: setPositions on a live geometry
    // would swap in new GPU buffers without freeing the previous ones.
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(segments.length > 0 ? segments : [0, 0, 0, 0, 0, 0]);
    for (const line of this.lines) line.geometry = geometry;
    this.geometry.dispose();
    this.geometry = geometry;
    this.object.visible = segments.length > 0;
  }

  hide() {
    this.object.visible = false;
    this.lastKey = '';
  }

  /** Frees the GPU buffers and shaders. */
  dispose() {
    this.geometry.dispose();
    for (const line of this.lines) (line.material as LineMaterial).dispose();
  }
}

function worldPositions(mesh: Mesh): Float32Array {
  const source = mesh.geometry.getAttribute('position');
  const out = new Float32Array(source.count * 3);
  const v = new Vector3();
  for (let i = 0; i < source.count; i++) {
    v.fromBufferAttribute(source, i)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(out, i * 3);
  }
  return out;
}
