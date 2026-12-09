import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useBallStore } from "../stores/ballStore";
import { backendQuatToThree } from "../utils/coordTransform";

const SATURATION_RPM = 333;

export default function SpinBall() {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const targetQuat = useRef(new THREE.Quaternion());

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return;
    const { quaternion, rpm } = useBallStore.getState();

    targetQuat.current.copy(backendQuatToThree(quaternion));
    meshRef.current.quaternion.slerp(
      targetQuat.current,
      1 - Math.exp(-delta * 20),
    );

    materialRef.current.color.set(rpm >= SATURATION_RPM ? "#dc2626" : "white");
  });

  return (
    <group>
      {/* 드릴 고정 축 (세로, 월드 기준 고정 — 공만 회전) */}
      <mesh>
        <cylinderGeometry args={[0.03, 0.03, 1.2, 16]} />
        <meshStandardMaterial color="#9ca3af" />
      </mesh>

      {/* 적도 가이드 링 (고정) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.42, 0.005, 16, 64]} />
        <meshStandardMaterial color="#d1d5db" />
      </mesh>

      <mesh ref={meshRef}>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshStandardMaterial ref={materialRef} color="white" roughness={0.6} />
        {/* 회전을 눈으로 확인하기 위한 표면 마커 */}
        <mesh position={[0, 0, 0.3]}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshStandardMaterial color="#0a76f2" />
        </mesh>
      </mesh>
    </group>
  );
}
