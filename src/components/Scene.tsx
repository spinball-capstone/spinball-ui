import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import Ball from "./Ball";
import TrajectoryLine from "./TrajectoryLine";
import CalibrationMarkers from "./CalibrationMarkers";
import HistoryTrails from "./HistoryTrails";

interface SceneProps {
  view: "side" | "catcher";
  showMarkers?: boolean;
  showHistory?: boolean;
}

const VIEW_CONFIG = {
  side: {
    position: [7.09, 0.5, 14] as [number, number, number],
    target: new THREE.Vector3(7.09, 0.5, 0),
    fov: 70,
  },
  catcher: {
    position: [18.25, 4.5, 0] as [number, number, number],
    // Canvas 풀스크린 → 배경/Canvas 정중앙 일치 → lookAt z=0
    target: new THREE.Vector3(0, 5.4, 0),
    fov: 70,
  },
};

function CameraSetup({
  position,
  target,
  fov,
}: {
  position: [number, number, number];
  target: THREE.Vector3;
  fov: number;
}) {
  const { camera } = useThree();
  useEffect(() => {
    /* eslint-disable react-hooks/immutability -- r3f camera mutation 정상 패턴 */
    camera.position.set(...position);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(target);
    /* eslint-enable react-hooks/immutability */
  });
  return null;
}

export default function Scene({
  view,
  showMarkers = false,
  showHistory = false,
}: SceneProps) {
  const cfg = VIEW_CONFIG[view];
  return (
    <Canvas key={view} gl={{ alpha: true }}>
      <CameraSetup position={cfg.position} target={cfg.target} fov={cfg.fov} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 15, 5]} intensity={1} />
      <Ball />
      {view === "side" && <TrajectoryLine />}
      {showMarkers && <CalibrationMarkers />}
      {showHistory && <HistoryTrails />}
    </Canvas>
  );
}
