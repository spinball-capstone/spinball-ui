import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { BallState, Vec3, Quat } from "../types/ball";

// 재현성 확인용으로 최근 N회 던지기 궤적을 보관
const MAX_HISTORY = 5;
const MIN_TRAIL_DIST_M = 0.01; // 1cm 미만 이동은 누적하지 않음 (노이즈 차단)
const MAX_TRAIL_POINTS = 1000; // 안전장치

interface BallStore {
  quaternion: Quat;
  position: Vec3;

  state: BallState;
  speed: number;
  rpm: number;

  // 재현성 검증용 trail/history
  currentTrail: Vec3[];
  history: Vec3[][];
  // 수동 기록 중에는 상태(FLYING 등)와 상관없이 위치를 모은다
  recording: boolean;

  setFastTelemetry: (data: { quaternion: Quat; position: Vec3 }) => void;
  setUiTelemetry: (data: {
    state: BallState;
    speed: number;
    rpm: number;
  }) => void;
  appendTrailPoint: (p: Vec3) => void;
  flushTrailToHistory: () => void;
  clearHistory: () => void;
  startRecording: () => void;
  stopRecording: () => void;
}

export const useBallStore = create<BallStore>()(
  subscribeWithSelector((set, get) => ({
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    position: { x: 0, y: 0, z: 0 },

    state: "READY",
    speed: 0,
    rpm: 0,

    currentTrail: [],
    history: [],
    recording: false,

    setFastTelemetry: (data) => set(data),
    setUiTelemetry: (data) => set(data),

    appendTrailPoint: (p) => {
      const t = get().currentTrail;
      if (t.length >= MAX_TRAIL_POINTS) return;
      if (t.length > 0) {
        const last = t[t.length - 1];
        const dx = p.x - last.x;
        const dy = p.y - last.y;
        const dz = p.z - last.z;
        if (dx * dx + dy * dy + dz * dz < MIN_TRAIL_DIST_M * MIN_TRAIL_DIST_M) {
          return;
        }
      }
      set({ currentTrail: [...t, p] });
    },

    flushTrailToHistory: () => {
      const t = get().currentTrail;
      if (t.length < 2) {
        set({ currentTrail: [] });
        return;
      }
      const h = get().history;
      set({
        history: [...h, t].slice(-MAX_HISTORY),
        currentTrail: [],
      });
    },

    clearHistory: () => set({ history: [], currentTrail: [] }),

    startRecording: () => set({ recording: true, currentTrail: [] }),

    stopRecording: () => {
      set({ recording: false });
      get().flushTrailToHistory();
    },
  })),
);
