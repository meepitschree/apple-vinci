/** Soft three-point lighting: sky/ground fill, warm key, cool rim. */
export function Lights() {
  return (
    <>
      <hemisphereLight args={['#fffaf0', '#d8cfc4', 1.3]} />
      <directionalLight position={[3, 4, 2]} intensity={1.6} color="#fff3e0" />
      <directionalLight position={[-3, 1.5, -2]} intensity={0.6} color="#dbe6ff" />
    </>
  );
}
