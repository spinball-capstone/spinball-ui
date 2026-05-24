import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import Ball from "./Ball";
import TrajectoryLine from "./TrajectoryLine";

interface SceneProps {
  view: "side" | "catcher";
}

const VIEW_CONFIG = {
  side: {
    position: [7.09, 0.5, 14] as [number, number, number],
    target: new THREE.Vector3(7.09, 0.5, 0),
    fov: 70,
  },
  catcher: {
    position: [0, 1.5, -5] as [number, number, number],
    target: new THREE.Vector3(0, 1.5, 5),
    fov: 60,
  },
};

export default function Scene({ view }: SceneProps) {
  const cfg = VIEW_CONFIG[view];
  return (
    <Canvas
      key={view}
      gl={{ alpha: true }}
      camera={{ position: cfg.position, fov: cfg.fov }}
      onCreated={({ camera }) => camera.lookAt(cfg.target)}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 15, 5]} intensity={1} />
      <Ball />
      <TrajectoryLine />
    </Canvas>
  );
}
