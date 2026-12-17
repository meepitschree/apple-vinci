import { Html } from '@react-three/drei';
import type { Vector3 } from 'three';

export interface PieceDetails {
  title: string;
  /** What the piece is made of, e.g. "2 wedges, core, 2 seeds". */
  contents?: string;
  /** e.g. "3 of 6" once the apple is cut, otherwise null. */
  piece: string | null;
  volumeCm3: number;
  sizeCm: [number, number, number];
  triangles: number;
}

interface PieceInfoProps {
  details: PieceDetails;
  /** Anchor in the piece's own space (it follows the piece as it moves). */
  position: Vector3;
}

const oneDecimal = (n: number) => n.toFixed(1);

/** Small metadata card for the selected piece. */
export function PieceInfo({ details, position }: PieceInfoProps) {
  const { title, contents, piece, volumeCm3, sizeCm, triangles } = details;
  return (
    <Html position={position} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <div className="piece-card" role="status" aria-live="polite">
        <strong>{title}</strong>
        {contents && <span className="piece-detail">{contents}</span>}
        <dl>
          {piece && (
            <div>
              <dt>Piece</dt>
              <dd>{piece}</dd>
            </div>
          )}
          <div>
            <dt>Volume</dt>
            <dd>{oneDecimal(volumeCm3)} cm³</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>{sizeCm.map(oneDecimal).join(' × ')} cm</dd>
          </div>
          <div>
            <dt>Triangles</dt>
            <dd>{triangles}</dd>
          </div>
        </dl>
      </div>
    </Html>
  );
}
