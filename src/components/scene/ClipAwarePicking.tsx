import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type { Intersection, Material, Object3D } from 'three';

/**
 * three.js raycasting ignores visibility (and clipping planes), so without this the
 * pointer could land on hidden faces, such as the wedges' inner sides while the apple is
 * whole. Drop those hits before R3F dispatches pointer events.
 */
export function ClipAwarePicking() {
  const setEvents = useThree((s) => s.setEvents);
  useEffect(() => {
    setEvents({ filter: (hits) => hits.filter(isVisibleHit) });
    return () => setEvents({ filter: undefined });
  }, [setEvents]);
  return null;
}

function isVisibleHit(hit: Intersection): boolean {
  for (let o: Object3D | null = hit.object; o; o = o.parent) {
    if (!o.visible) return false;
  }
  const material = (hit.object as Object3D & { material?: Material | Material[] }).material;
  // Multi-material meshes: use the material of the face that was hit.
  const hitMaterial = Array.isArray(material) ? material[hit.face?.materialIndex ?? 0] : material;
  if (hitMaterial && !hitMaterial.visible) return false;
  return !hitMaterial?.clippingPlanes?.some((plane) => plane.distanceToPoint(hit.point) < 0);
}
