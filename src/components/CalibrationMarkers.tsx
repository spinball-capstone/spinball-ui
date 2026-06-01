import { backendPosToThree } from "../utils/coordTransform";

const GRID = [-1, -0.5, 0, 0.5, 1];

export default function CalibrationMarkers() {
  return (
    <group>
      <axesHelper args={[1]} />
      {GRID.flatMap((x) =>
        GRID.map((y) => {
          const v = backendPosToThree({ x, y, z: 1 });
          return (
            <mesh key={`${x},${y}`} position={[v.x, v.y, v.z]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshBasicMaterial color="yellow" />
            </mesh>
          );
        }),
      )}
    </group>
  );
}
