import * as THREE from "three";
import type { Vec3, Quat } from "../types/ball";

/** 백엔드 (Z-up) → Three.js (Y-up) 위치 변환 (검증용이므로 1:1, 단위 m) */
export function backendPosToThree(pos: Vec3): THREE.Vector3 {
  return new THREE.Vector3(pos.x, pos.z, -pos.y);
}

/** 백엔드 (Z-up) → Three.js (Y-up) Quaternion 변환 (스케일 무관) */
export function backendQuatToThree(quat: Quat): THREE.Quaternion {
  return new THREE.Quaternion(quat.x, quat.z, -quat.y, quat.w);
}

/** 백엔드 좌표 배열을 Three.js Vector3 배열로 변환 */
export function pathToThree(path: Vec3[] | null): THREE.Vector3[] {
  if (!path) return [];
  return path.map(backendPosToThree);
}
