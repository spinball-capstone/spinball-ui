import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { BallState, Vec3, Quat } from "../types/ball";

interface BallStore {
  quaternion: Quat;
  position: Vec3;
  predictedPath: Vec3[] | null;

  state: BallState;
  speed: number;
  rpm: number;

  setFastTelemetry: (data: { quaternion: Quat; position: Vec3 }) => void;
  setUiTelemetry: (data: {
    state: BallState;
    speed: number;
    rpm: number;
  }) => void;
  setPredictedPath: (path: Vec3[] | null) => void;
}

export const useBallStore = create<BallStore>()(
  subscribeWithSelector((set) => ({
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    position: { x: 0, y: 0, z: 0 },
    predictedPath: null,

    state: "READY",
    speed: 0,
    rpm: 0,

    setFastTelemetry: (data) => set(data),
    setUiTelemetry: (data) => set(data),
    setPredictedPath: (path) => set({ predictedPath: path }),
  })),
);
