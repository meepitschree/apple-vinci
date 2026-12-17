import { Mesh, MeshBasicMaterial } from 'three';

/** Hover lightens a piece; selection tints it gold. */
const HIGHLIGHTS = {
  hover: new MeshBasicMaterial({ color: 0xffffff, opacity: 0.25 }),
  selected: new MeshBasicMaterial({ color: 0xffc52e, opacity: 0.6 }),
};
for (const material of Object.values(HIGHLIGHTS)) {
  material.transparent = true;
  material.depthWrite = false;
  // Drawn exactly over the piece's own surface, so pull it forward to win the depth test.
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
}

/** Stands in for a material slot that must not be tinted (see `hideSlot`). */
const HIDDEN = new MeshBasicMaterial({ visible: false });

/**
 * Highlights a piece by drawing a translucent coloured copy of it on top. An overlay,
 * rather than changing the piece's materials, because materials are shared by every piece
 * (and the skin's carries the striation shader).
 *
 * `hideSlot` leaves one material slot untinted: a wedge's flat inner sides, which are
 * hidden while the wedges touch and would otherwise show as lines across a piece.
 */
export function setHighlight(mesh: Mesh, level: keyof typeof HIGHLIGHTS | null, hideSlot?: number) {
  let overlay = mesh.getObjectByName('highlight') as Mesh | undefined;
  if (!level) {
    if (overlay) overlay.visible = false;
    return;
  }
  if (!overlay) {
    overlay = new Mesh(mesh.geometry);
    overlay.name = 'highlight';
    overlay.raycast = () => {};
    mesh.add(overlay);
  }
  const material = HIGHLIGHTS[level];
  const slots = Array.isArray(mesh.material) ? mesh.material.length : 1;
  overlay.material =
    hideSlot === undefined
      ? material
      : Array.from({ length: slots }, (_, i) => (i === hideSlot ? HIDDEN : material));
  overlay.visible = true;
}
