import { GizmoHelper, GizmoViewport, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { AppleModel } from './AppleModel';
import { ClipAwarePicking } from './ClipAwarePicking';
import { Lights } from './Lights';
import { LoadingIndicator } from './LoadingIndicator';
import { useAppleStore } from '../../state/useAppleStore';

const BACKGROUND = '#eceae6';

/**
 * Owns the canvas, camera and controls. (No ground shadow: once pieces spread out it
 * just became a smudge under them.) R3F resizes the canvas to its parent,
 * so the responsive layout lives entirely in CSS.
 */
export function Scene() {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.9, 6], fov: 40, near: 0.01, far: 50 }}
      gl={{ antialias: true }}
      onPointerMissed={() => {
        // Clicking empty space clears the selection.
        const store = useAppleStore.getState();
        if (store.tool === 'select') store.setSelected(null);
      }}
    >
      <ClipAwarePicking />
      <color attach="background" args={[BACKGROUND]} />
      <Lights />
      {/* The model loads asynchronously; a small progress label shows meanwhile. */}
      <Suspense fallback={<LoadingIndicator />}>
        <AppleModel />
      </Suspense>
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={1.2}
        maxDistance={18}
        // All the way round, top to bottom, so you can look at the underside too.
        minPolarAngle={0}
        maxPolarAngle={Math.PI}
      />
      {/* Axis gizmo: click an axis (or its dot, for the opposite side) to snap the view. */}
      <GizmoHelper alignment="bottom-left" margin={[64, 64]}>
        <GizmoViewport
          axisColors={['#e5484d', '#3fa34d', '#3b7ddd']}
          labelColor="#ffffff"
          axisHeadScale={0.9}
        />
      </GizmoHelper>
    </Canvas>
  );
}
