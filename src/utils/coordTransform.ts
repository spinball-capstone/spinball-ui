import * as THREE from "three";
import type { Vec3, Quat } from "../types/ball";

// 시각용 강조 스케일 — 백엔드 실측 데이터(m)를 화면에 크게 보이게 확대
// mock/실 백엔드 모두 원시 데이터를 store에 넣고, 시각화 시점에 여기서 스케일 적용
// 카드의 RELEASE POINT/VELOCITY 등 표시는 원시 데이터 그대로 사용 (정확)
const VISUAL_SCALE_H = 3.65; // 수평 (캐치볼 비행 3.89m → 14.2m 시각)
const VISUAL_SCALE_V = 3.0; // 수직 (release 1.8m → 5.4m 시각, 화면 상단)

/** 백엔드 (Z-up) → Three.js (Y-up) 위치 변환 + 시각용 스케일 */
export function backendPosToThree(pos: Vec3): THREE.Vector3 {
  return new THREE.Vector3(
    pos.x * VISUAL_SCALE_H,
    pos.z * VISUAL_SCALE_V,
    -pos.y * VISUAL_SCALE_H,
  );
}

/** 백엔드 (Z-up) → Three.js (Y-up) Quaternion 변환 (스케일 무관) */
export function backendQuatToThree(quat: Quat): THREE.Quaternion {
  return new THREE.Quaternion(quat.x, quat.z, -quat.y, quat.w);
}

/** 백엔드 좌표 배열을 Three.js Vector3 배열로 변환 + 시각용 스케일 */
export function pathToThree(path: Vec3[] | null): THREE.Vector3[] {
  if (!path) return [];
  return path.map(
    (p) =>
      new THREE.Vector3(
        p.x * VISUAL_SCALE_H,
        p.z * VISUAL_SCALE_V,
        -p.y * VISUAL_SCALE_H,
      ),
  );
}
