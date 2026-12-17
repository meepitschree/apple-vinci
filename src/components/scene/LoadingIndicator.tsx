import { Html, useProgress } from '@react-three/drei';

/** Suspense fallback while the apple model downloads: a small label with progress. */
export function LoadingIndicator() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="loading" role="status">
        Loading apple… {Math.round(progress)}%
      </div>
    </Html>
  );
}
