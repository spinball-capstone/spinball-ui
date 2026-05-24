import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import Ball from "./Ball";

interface SceneProps {
  view: "side" | "catcher";
}

export default function Scene({ view }: SceneProps) {
  const position: [number, number, number] =
    view === "side" ? [3, 1.8, 5] : [0, 1.5, -3];

  return (
    <Canvas gl={{ alpha: true }}>
      <PerspectiveCamera makeDefault position={position} fov={45} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 15, 5]} intensity={1} />
      <Ball />
    </Canvas>
  );
}
