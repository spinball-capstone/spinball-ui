import { useEffect, useRef } from "react";
import { useBallStore } from "../stores/ballStore";
import type { BallState } from "../types/ball";

const UI_THROTTLE_MS = 100;

export function useBallSocket() {
  const uiTick = useRef(0);
  const lastState = useRef<BallState | null>(null);

  useEffect(() => {
    const url =
      import.meta.env.VITE_WS_URL ?? "ws://localhost:8000/stream";
    const ws = new WebSocket(url);

    ws.onmessage = (e) => {
      const parts = (e.data as string).split(",");
      if (parts[0] !== "T") return;

      const state = parts[1] as BallState;
      const pos = { x: +parts[8], y: +parts[9], z: +parts[10] };
      const store = useBallStore.getState();
      const prev = lastState.current;

      store.setFastTelemetry({
        quaternion: { x: +parts[4], y: +parts[5], z: +parts[6], w: +parts[7] },
        position: pos,
      });

      if (state === "FLYING" || store.recording) store.appendTrailPoint(pos);
      if (prev === "FLYING" && state !== "FLYING" && !store.recording) {
        store.flushTrailToHistory();
      }

      const now = performance.now();
      if (now - uiTick.current >= UI_THROTTLE_MS || state !== prev) {
        uiTick.current = now;
        store.setUiTelemetry({
          state,
          speed: +parts[2],
          rpm: +parts[3],
        });
      }
      lastState.current = state;
    };

    return () => ws.close();
  }, []);
}
