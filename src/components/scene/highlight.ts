import { BackSide, Mesh, MeshBasicMaterial } from 'three';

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

/**
 * Highlights a piece by drawing a translucent copy of it on top (plus an outline when
 * selected). Overlays, rather than changing the piece's materials, because materials are
 * shared by every piece (and the skin's carries the striation shader).
 */
export function setHighlight(mesh: Mesh, level: keyof typeof HIGHLIGHTS | null) {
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
  overlay.material = HIGHLIGHTS[level];
  overlay.visible = true;
  if (level === 'selected') {
    if (!outline) {
      // Grow around the piece's own centre, not the part's origin it's modelled around.
      mesh.geometry.computeBoundingSphere();
      const centre = mesh.geometry.boundingSphere!.center;
      outline = new Mesh(mesh.geometry, OUTLINE);
      outline.name = 'outline';
      outline.raycast = () => {};
      outline.scale.setScalar(OUTLINE_SCALE);
      outline.position.copy(centre).multiplyScalar(1 - OUTLINE_SCALE);
      mesh.add(outline);
    }
    outline.visible = true;
  } else if (outline) {
    outline.visible = false;
  }
}
