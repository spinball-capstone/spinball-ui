import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useBallStore } from "../stores/ballStore";
import {
  backendPosToThree,
  backendQuatToThree,
} from "../utils/coordTransform";

export default function Ball({ radius }: { radius: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const targetPos = useRef(new THREE.Vector3());
  const targetQuat = useRef(new THREE.Quaternion());

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const { position, quaternion } = useBallStore.getState();

    targetPos.current.copy(backendPosToThree(position));
    targetQuat.current.copy(backendQuatToThree(quaternion));

    meshRef.current.position.lerp(
      targetPos.current,
      1 - Math.exp(-delta * 15),
    );
    meshRef.current.quaternion.slerp(
      targetQuat.current,
      1 - Math.exp(-delta * 20),
    );
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[radius, 32, 32]} />
      <meshStandardMaterial color="white" roughness={0.6} />
    </mesh>
  );
}
