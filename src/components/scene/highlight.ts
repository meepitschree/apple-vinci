import { BackSide, Mesh, MeshBasicMaterial, Vector3 } from 'three';

const HIGHLIGHTS = {
  hover: new MeshBasicMaterial({ color: 0xffffff, opacity: 0.22 }),
  selected: new MeshBasicMaterial({ color: 0xffc52e, opacity: 0.5 }),
};
for (const material of Object.values(HIGHLIGHTS)) {
  material.transparent = true;
  material.depthWrite = false;
  // Drawn exactly over the piece's own surface, so pull it forward to win the depth test.
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
}

/** A bold outline around the selected piece: its back faces, slightly enlarged. */
const OUTLINE = new MeshBasicMaterial({ color: 0xf5a300, side: BackSide });
const OUTLINE_SCALE = 1.06;

/** Stands in for material slots that must not be drawn (see `hideSlot`). */
const HIDDEN = new MeshBasicMaterial({ visible: false });

export interface HighlightOptions {
  /** Draw the outline when selected. Inner parts of a piece skip it (it would poke through the cut face). */
  outline?: boolean;
  /**
   * Point (in the mesh's own space) the outline grows from. For a piece made of several
   * fragments, all grow from the piece's centre, so their outlines join into one.
   * Defaults to the mesh's own centre.
   */
  outlineCentre?: Vector3;
  /**
   * A material slot to leave out of the tint and outline: a wedge's flat inner sides,
   * which are hidden while the wedges touch and would otherwise show as lines.
   */
  hideSlot?: number;
}

/** The highlight material per geometry group, with `hideSlot` left out. */
function perSlot(mesh: Mesh, material: MeshBasicMaterial, hideSlot?: number) {
  if (hideSlot === undefined) return material;
  const slots = Array.isArray(mesh.material) ? mesh.material.length : 1;
  return Array.from({ length: slots }, (_, i) => (i === hideSlot ? HIDDEN : material));
}

/**
 * Highlights a piece by drawing a translucent copy of it on top (plus an outline when
 * selected). Overlays, rather than changing the piece's materials, because materials are
 * shared by every piece (and the skin's carries the striation shader).
 */
export function setHighlight(
  mesh: Mesh,
  level: keyof typeof HIGHLIGHTS | null,
  { outline: withOutline = true, outlineCentre, hideSlot }: HighlightOptions = {},
) {
  let overlay = mesh.getObjectByName('highlight') as Mesh | undefined;
  let outline = mesh.getObjectByName('outline') as Mesh | undefined;
  if (!level) {
    if (overlay) overlay.visible = false;
    if (outline) outline.visible = false;
    return;
  }
  if (!overlay) {
    overlay = new Mesh(mesh.geometry, HIGHLIGHTS[level]);
    overlay.name = 'highlight';
    overlay.raycast = () => {};
    mesh.add(overlay);
  }
  overlay.material = perSlot(mesh, HIGHLIGHTS[level], hideSlot);
  overlay.visible = true;
  if (level === 'selected' && withOutline) {
    if (!outline) {
      outline = new Mesh(mesh.geometry, OUTLINE);
      outline.name = 'outline';
      outline.raycast = () => {};
      outline.scale.setScalar(OUTLINE_SCALE);
      mesh.add(outline);
    }
    outline.material = perSlot(mesh, OUTLINE, hideSlot);
    // Grow around the given centre, or the fragment's own, not the part's origin.
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const centre = outlineCentre ?? mesh.geometry.boundingSphere!.center;
    outline.position.copy(centre).multiplyScalar(1 - OUTLINE_SCALE);
    outline.visible = true;
  } else if (outline) {
    outline.visible = false;
  }
}
