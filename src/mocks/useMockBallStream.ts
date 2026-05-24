import { useEffect } from "react";
import { useBallStore } from "../stores/ballStore";
import type { BallState } from "../types/ball";

const TICK_MS = 1000 / 60; // 60Hz
const UI_THROTTLE_MS = 100; // 10Hz

// 실제 캐치볼 측정값 — 백엔드 실 데이터와 동일 단위/스케일
// 시각상 강조(긴 궤적, 상단 시작)는 coordTransform의 VISUAL_SCALE에서 처리
const V0 = 5; // m/s (~18 km/h, 가벼운 캐치볼)
const ANGLE_RAD = (25 * Math.PI) / 180;
const SPIN_RATE = 80; // rad/s (~764 RPM)
const RELEASE_HEIGHT = 1.8; // m — 어깨 높이 (실제 캐치볼 release)
const GRAVITY = 9.81; // 실제 중력

const READY_S = 3.0;
const FLYING_S = 0.86; // 위 파라미터로 z=0 도달 시점 (굴러감 현상 방지)
const IMPACT_S = 0.5;
const CYCLE_S = READY_S + FLYING_S + IMPACT_S;

function generateCsv(elapsedSec: number): string {
  const t = elapsedSec % CYCLE_S;

  if (t < READY_S) {
    return `T,READY,0.0,0,0.000,0.000,0.000,1.000,0.00,0.00,${RELEASE_HEIGHT.toFixed(2)}`;
  }

  if (t < READY_S + FLYING_S) {
    const ft = t - READY_S;
    const x = V0 * Math.cos(ANGLE_RAD) * ft;
    const y = 0.05 * Math.sin(ft * 8);
    const z = Math.max(
      0,
      RELEASE_HEIGHT + V0 * Math.sin(ANGLE_RAD) * ft - 0.5 * GRAVITY * ft * ft,
    );
    const a = (SPIN_RATE * ft) / 2;
    const qy = Math.sin(a);
    const qw = Math.cos(a);
    const speed = V0 * 3.6;
    const rpm = (SPIN_RATE / (2 * Math.PI)) * 60;
    return `T,FLYING,${speed.toFixed(1)},${rpm.toFixed(0)},0.000,${qy.toFixed(3)},0.000,${qw.toFixed(3)},${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
  }

  return `T,IMPACT,0.0,0,0.000,0.000,0.000,1.000,0.00,0.00,0.00`;
}

export function useMockBallStream() {
  useEffect(() => {
    const start = performance.now();
    let lastUiUpdate = 0;
    let lastState: BallState | null = null;

    const id = setInterval(() => {
      const elapsedSec = (performance.now() - start) / 1000;
      const parts = generateCsv(elapsedSec).split(",");
      const state = parts[1] as BallState;

      // FLYING 이외: state 전환 시점에만 store에 알림 (speed/rpm/position은 이전 값 유지)
      if (state !== "FLYING") {
        if (state !== lastState) {
          const { speed, rpm } = useBallStore.getState();
          useBallStore.getState().setUiTelemetry({ state, speed, rpm });
          lastState = state;
        }
        return;
      }

      // FLYING: fast field 매 tick 갱신
      useBallStore.getState().setFastTelemetry({
        quaternion: {
          x: +parts[4],
          y: +parts[5],
          z: +parts[6],
          w: +parts[7],
        },
        position: { x: +parts[8], y: +parts[9], z: +parts[10] },
      });

      // UI field: 10Hz throttle + state 전환 시점엔 즉시
      const now = performance.now();
      if (now - lastUiUpdate >= UI_THROTTLE_MS || state !== lastState) {
        lastUiUpdate = now;
        useBallStore.getState().setUiTelemetry({
          state,
          speed: +parts[2],
          rpm: +parts[3],
        });
      }
      lastState = state;
    }, TICK_MS);

    return () => clearInterval(id);
  }, []);
}
