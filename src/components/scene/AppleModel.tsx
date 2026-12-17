import { useGLTF } from '@react-three/drei';
import { createPortal, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Camera, PerspectiveCamera, Sphere, Vector3 } from 'three';
import { moveTowards, partProgress } from '../../lib/explode';
import { cellOffset, gapDistance } from '../../lib/fragments';
import { snapYaw, tooCloseTo } from '../../lib/cutRules';
import { aimPlane, type SliceDirection } from '../../lib/slice';
import { MAX_CUTS, type Cut } from '../../state/appleState';
import { useAppleStore } from '../../state/useAppleStore';
import { CutGuide, type GuideSource } from './cutGuide';
import { setHighlight } from './highlight';
import { APPLE_URL, extractModel } from './model';
import { buildPieces, type Fragment, type Pieces } from './pieces';
import { PieceInfo } from './PieceInfo';

const EXPLODE_SECONDS = 1.1;
/** Extra space between cut pieces when exploded. */
const EXPLODED_GAP = 0.4;
/** The camera never frames tighter than its starting distance. */
const MIN_FRAME_DISTANCE = 6;

/** The parts of OrbitControls this component uses. */
interface ControlsLike {
  update: () => void;
  addEventListener: (type: 'start', listener: () => void) => void;
  removeEventListener: (type: 'start', listener: () => void) => void;
}

/**
 * The apple in the scene, and everything you can do to it.
 *
 * - model.ts reads the GLB once; pieces.ts slices it by the current cuts. Pieces are
 *   rebuilt only when the list of cuts changes.
 * - Effects apply view settings (shading, color, texture), highlights and camera framing.
 * - useFrame animates explode, gaps and the camera, and draws the knife line. It reads
 *   the store directly, so animation never re-renders React.
 * - Pointer handlers aim and cut (slice tool) or pick a piece (select tool).
 */
export function AppleModel() {
  const { scene } = useGLTF(APPLE_URL);
  const model = useMemo(() => extractModel(scene), [scene]);
  const cuts = useAppleStore((s) => s.state.cuts);
  const pieces = useMemo(() => buildPieces(model, cuts), [model, cuts]);
  const guide = useMemo(() => new CutGuide(), []);

  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as ControlsLike | null;
  const shading = useAppleStore((s) => s.state.shading);
  // While a color picker or slider is being dragged, show its live value.
  const preview = useAppleStore((s) => s.preview);
  const color = useAppleStore((s) => s.preview?.color ?? s.state.color);
  const savedStriations = useAppleStore((s) => s.state.striations);
  const striations = useMemo(
    () => ({ ...savedStriations, ...preview?.striations }),
    [savedStriations, preview],
  );
  const tool = useAppleStore((s) => s.tool);
  const hovered = useAppleStore((s) => s.hovered);
  const selected = useAppleStore((s) => s.selected);
  const cutRequest = useAppleStore((s) => s.cutRequest);
  // Slicing always shows the apple assembled; exploding pieces mid-cut looks odd.
  const exploded = useAppleStore((s) => s.state.exploded && s.tool !== 'slice');
  const gapSetting = useAppleStore((s) => s.state.gap);

  const explode = useRef(0);
  /** Camera distance to glide to so the whole layout fits; null when not framing. */
  const frameGoal = useRef<number | null>(null);
  const canAim = tool === 'slice' && cuts.length < MAX_CUTS;

  // Free GPU memory: each set of pieces when the cuts change (and on unmount), and the
  // knife line on unmount. The model's materials live as long as the cached GLB.
  useEffect(
    () => () => {
      for (const fragment of pieces.fragments) fragment.mesh.geometry.dispose();
    },
    [pieces],
  );
  useEffect(() => () => guide.dispose(), [guide]);

  useEffect(() => {
    for (const material of Object.values(model.materials)) {
      material.flatShading = shading === 'flat';
      material.needsUpdate = true;
    }
  }, [model, shading]);

  // Only the skin color changes; geometry, normals and shading stay as they are.
  useEffect(() => {
    model.materials.skin.color.set(color);
  }, [model, color]);

  useEffect(() => {
    model.striations.set(striations);
  }, [model, striations]);

  // When the layout changes (cut, undo, explode, assemble), glide the camera in or out so
  // everything fits. Grabbing the view cancels the glide.
  useEffect(() => {
    frameGoal.current = Math.max(
      MIN_FRAME_DISTANCE,
      fitDistance(layoutRadius(pieces, exploded, gapSetting), camera as PerspectiveCamera),
    );
  }, [pieces, exploded, gapSetting, camera]);

  useEffect(() => {
    if (!controls) return;
    const cancel = () => {
      frameGoal.current = null;
    };
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls]);

  // Grab hand for navigating; a pointer over pieces when selecting; a crosshair over the
  // apple while slicing.
  useEffect(() => {
    const over = hovered !== null;
    const canvas = gl.domElement;
    canvas.style.cursor =
      canAim && over ? 'crosshair' : tool === 'select' && over ? 'pointer' : 'grab';
    return () => {
      canvas.style.cursor = '';
    };
  }, [gl, canAim, tool, hovered]);

  // Highlight the hovered and selected piece while the select tool is active: the whole
  // cut piece when assembled, a single part when exploded. A selection that no longer
  // exists (pieces rebuilt by a cut, or the view exploded) is cleared.
  useEffect(() => {
    const keys = new Set(pieces.fragments.map((f) => selectionKey(f, exploded)));
    if (selected && !keys.has(selected)) useAppleStore.getState().setSelected(null);
    for (const f of pieces.fragments) {
      const key = selectionKey(f, exploded);
      const level =
        key === selected ? 'selected' : tool === 'select' && key === hovered ? 'hover' : null;
      // Assembled, a piece's fragments outline as one shape, grown from the piece's centre.
      const centre = exploded
        ? undefined
        : pieces.pieces.get(f.cell)!.centre.clone().sub(f.part.origin);
      setHighlight(f.mesh, level, {
        outline: exploded || !INNER_KINDS.has(f.kind),
        outlineCentre: centre,
        hideSlot: !exploded && f.part.isWedge ? WEDGE_SIDES_SLOT : undefined,
      });
    }
  }, [pieces, hovered, selected, tool, exploded]);

  // A click on the apple (or Enter) requests a cut; make it here, where the camera is
  // known. Stay in the slice tool for the next one, unless that was the last allowed.
  useEffect(() => {
    if (cutRequest === 0) return;
    const store = useAppleStore.getState();
    if (store.state.cuts.length >= MAX_CUTS || store.aimProblem) return;
    const { direction, offset } = store.aim;
    const yaw = knifeYaw(camera, direction, store.state.cuts);
    store.dispatch({
      type: 'addCut',
      cut: { direction, yaw, ...aimPlane(direction, offset, yaw) },
    });
    if (store.state.cuts.length + 1 >= MAX_CUTS) store.setTool('navigate');
  }, [cutRequest, camera]);

  useFrame((_, delta) => {
    const store = useAppleStore.getState();
    const { state } = store;
    const cutCount = pieces.cuts.length;
    const aiming = store.tool === 'slice' && cutCount < MAX_CUTS;

    const showExploded = state.exploded && store.tool !== 'slice';
    explode.current = moveTowards(explode.current, showExploded ? 1 : 0, delta / EXPLODE_SECONDS);
    // The gap isn't eased: pieces jump straight to it, so the knife line under the pointer
    // doesn't drift while you aim the next cut.
    const gap = cutCount === 0 ? 0 : gapDistance(store.preview?.gap ?? state.gap);
    const spacing = gap + (cutCount > 0 ? explode.current * EXPLODED_GAP : 0);

    for (const { mesh, part, cell, explodeOffset, explodeDelay } of pieces.fragments) {
      const p = partProgress(explode.current, explodeDelay);
      const [x, y, z] = cellOffset(cell, pieces.cuts, spacing);
      mesh.position.copy(part.origin).addScaledVector(explodeOffset, p);
      mesh.position.x += x;
      mesh.position.y += y;
      mesh.position.z += z;
    }
    // While the wedges touch, their flat inner faces would show as lines in a cut.
    model.materials.fleshSides.visible = explode.current > 0;

    if (frameGoal.current !== null) {
      const distance = camera.position.length();
      const next = distance + (frameGoal.current - distance) * (1 - Math.exp(-delta * 4));
      camera.position.setLength(next);
      controls?.update();
      if (Math.abs(frameGoal.current - next) < 0.01) frameGoal.current = null;
    }

    if (aiming && store.aimShown) {
      const { direction, offset } = store.aim;
      const plane = aimPlane(direction, offset, knifeYaw(camera, direction, state.cuts));
      const blocking = tooCloseTo(plane, state.cuts);
      store.setAimProblem(blocking === null ? null : `Too close to cut ${blocking + 1}`);
      pieces.group.updateMatrixWorld(true);
      const sources: GuideSource[] = pieces.fragments
        .filter((f) => f.skinIndex)
        .map((f) => ({
          mesh: f.mesh,
          index: f.skinIndex!,
          shift: f.mesh.position.clone().sub(f.part.origin),
        }));
      guide.update(plane, sources, blocking !== null);
    } else {
      store.setAimProblem(null);
      guide.hide();
    }
  });

  /** Moves the knife to where the pointer is over the apple. */
  const aimAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    // Pieces may have moved apart: take the point back to where it is on the whole apple,
    // which is where cuts are planned.
    const fragment = pieces.fragments.find((f) => f.mesh === e.object);
    const hit = e.point.clone();
    if (fragment) hit.sub(fragment.mesh.position).add(fragment.part.origin);
    const store = useAppleStore.getState();
    store.setAimOffset(store.aim.direction === 'across' ? hit.y : hit.dot(cameraRight(camera)));
    store.setAimShown(true);
  };

  /** The selection key for whatever the pointer is over. */
  const keyOfHit = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const fragment = pieces.fragments.find((f) => f.mesh === e.object);
    if (!fragment) return e.object.name;
    const { state, tool: current } = useAppleStore.getState();
    return selectionKey(fragment, state.exploded && current !== 'slice');
  };

  const canSlice = () => {
    const store = useAppleStore.getState();
    return store.tool === 'slice' && store.state.cuts.length < MAX_CUTS;
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    useAppleStore.getState().setHovered(keyOfHit(e));
    // Don't move the knife while dragging to orbit.
    if (canSlice() && e.buttons === 0) aimAt(e);
  };

  const onPointerLeave = () => {
    const store = useAppleStore.getState();
    store.setHovered(null);
    store.setAimShown(false);
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    // A drag to orbit also ends in a click; only a click that barely moved counts.
    if (e.delta > 4) return;
    const store = useAppleStore.getState();
    if (canSlice()) {
      e.stopPropagation();
      aimAt(e);
      store.requestCut();
    } else if (store.tool === 'select') {
      e.stopPropagation();
      store.setSelected(keyOfHit(e));
    }
  };

  // What the card shows: the whole piece when assembled, one part when exploded.
  const card = (() => {
    if (tool !== 'select' || !selected) return null;
    const fragment = pieces.fragments.find((f) => selectionKey(f, exploded) === selected);
    if (!fragment) return null;
    if (exploded) return { details: fragment.details, top: fragment.top, mesh: fragment.mesh };
    const piece = pieces.pieces.get(fragment.cell)!;
    return { details: piece.details, top: piece.top, mesh: piece.anchor.mesh };
  })();

  return (
    <>
      {card && createPortal(<PieceInfo details={card.details} position={card.top} />, card.mesh)}
      <primitive
        object={pieces.group}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onClick={onClick}
      />
      <primitive object={guide.object} />
    </>
  );
}

useGLTF.preload(APPLE_URL);

/**
 * Radius around the origin that holds every fragment once the current animation has
 * finished (pieces apart, exploded or not).
 */
function layoutRadius(pieces: Pieces, exploded: boolean, gap: number): number {
  const cutCount = pieces.cuts.length;
  const spacing = cutCount === 0 ? 0 : gapDistance(gap) + (exploded ? EXPLODED_GAP : 0);
  const sphere = new Sphere();
  let radius = 0;
  for (const { mesh, part, cell, explodeOffset } of pieces.fragments) {
    if (!mesh.geometry.boundingSphere) continue;
    sphere.copy(mesh.geometry.boundingSphere);
    const [x, y, z] = cellOffset(cell, pieces.cuts, spacing);
    sphere.center
      .add(part.origin)
      .addScaledVector(explodeOffset, exploded ? 1 : 0)
      .add(new Vector3(x, y, z));
    radius = Math.max(radius, sphere.center.length() + sphere.radius);
  }
  return radius;
}

/** Camera distance at which a sphere of `radius` around the target fills the view. */
function fitDistance(radius: number, camera: PerspectiveCamera): number {
  const vertical = (camera.fov * Math.PI) / 180 / 2;
  const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
  return (radius / Math.sin(Math.min(vertical, horizontal))) * 1.05;
}

const INNER_KINDS = new Set<string>(['core', 'seed']);
/** A wedge's material slot for its flat inner sides (hidden while the wedges touch). */
const WEDGE_SIDES_SLOT = 1;

/**
 * What select picks: the whole cut piece (all fragments in a cell) while the apple is
 * assembled, a single part's fragment when exploded, since the parts fly apart then.
 */
function selectionKey(fragment: Fragment, exploded: boolean): string {
  return exploded ? fragment.mesh.name : `piece:${fragment.cell}`;
}

/** The camera's right vector, flattened onto the ground. */
function cameraRight(camera: Camera): Vector3 {
  return new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
}

/** The knife's angle: facing the camera, snapped parallel to a nearby lengthwise cut. */
function knifeYaw(camera: Camera, direction: SliceDirection, cuts: Cut[]): number {
  const yaw = cameraYaw(camera);
  return direction === 'lengthwise' ? snapYaw(yaw, cuts) : yaw;
}

/** Angle of the camera's right vector around the vertical axis. */
function cameraYaw(camera: Camera): number {
  const right = cameraRight(camera);
  return Math.atan2(right.z, right.x);
}
