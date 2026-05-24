import { useEffect, useState } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { useBallStore } from "../stores/ballStore";
import { backendPosToThree } from "../utils/coordTransform";
import type { Vec3 } from "../types/ball";

const GRAVITY = 9.81;
const SAMPLES = 40;
const MAX_T = 5;

export default function TrajectoryLine() {
  const [points, setPoints] = useState<THREE.Vector3[]>([]);

  useEffect(() => {
    let release: { time: number; pos: Vec3 } | null = null;

    const unsubState = useBallStore.subscribe(
      (s) => s.state,
      (state) => {
        if (state === "FLYING") {
          release = {
            time: performance.now(),
            pos: { ...useBallStore.getState().position },
          };
          setPoints([]);
        } else {
          release = null;
        }
      },
    );

    const unsubPos = useBallStore.subscribe(
      (s) => s.position,
      (pos) => {
        if (!release) return;
        const dt = (performance.now() - release.time) / 1000;
        if (dt < 0.05) return; // 노이즈 방지
        if (dt > 0.5) {
          release = null;
          return;
        }

        // 등가속도 공식: dt 구간 평균 velocity → 초기 시점 velocity로 보정
        // (z방향만 g 적용. vz_avg = vz0 - 0.5·g·dt → vz0 = vz_avg + 0.5·g·dt)
        const vx = (pos.x - release.pos.x) / dt;
        const vy = (pos.y - release.pos.y) / dt;
        const vz = (pos.z - release.pos.z) / dt + 0.5 * GRAVITY * dt;

        // (x, y, z)(t) = (x0 + vx·t, y0 + vy·t, z0 + vz·t - ½g·t²)
        const trajectory: THREE.Vector3[] = [];
        for (let i = 0; i <= SAMPLES; i++) {
          const t = (i / SAMPLES) * MAX_T;
          const x = release.pos.x + vx * t;
          const y = release.pos.y + vy * t;
          const z = release.pos.z + vz * t - 0.5 * GRAVITY * t * t;
          if (z < 0) break;
          trajectory.push(backendPosToThree({ x, y, z }));
        }
        setPoints(trajectory);
        release = null;
      },
    );

    return () => {
      unsubState();
      unsubPos();
    };
  }, []);

  if (points.length < 2) return null;

  return (
    <Line
      points={points}
      color="white"
      lineWidth={2}
      dashed
      dashSize={0.15}
      gapSize={0.1}
    />
  );
}
