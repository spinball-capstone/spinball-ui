import { useEffect, useState } from "react";
import { Line } from "@react-three/drei";
import { useBallStore } from "../stores/ballStore";
import { pathToThree } from "../utils/coordTransform";
import type { Vec3 } from "../types/ball";

export default function HistoryTrails() {
  // 궤적 화면을 다시 열 때도 이전 궤적이 보이도록 현재 값으로 시작한다
  const [history, setHistory] = useState<Vec3[][]>(
    () => useBallStore.getState().history,
  );

  useEffect(() => {
    return useBallStore.subscribe(
      (s) => s.history,
      (h) => setHistory(h),
    );
  }, []);

  return (
    <>
      {history.map((path, i) => {
        const points = pathToThree(path);
        if (points.length < 2) return null;
        // 가장 최근 궤적만 또렷하게, 나머지는 재현성 비교용으로 흐리게
        const isLatest = i === history.length - 1;
        const opacity = isLatest ? 1 : 0.15 + (0.35 * (i + 1)) / history.length;
        return (
          <Line
            key={i}
            points={points}
            color="#ffaa00"
            lineWidth={isLatest ? 2 : 1}
            transparent
            opacity={opacity}
          />
        );
      })}
    </>
  );
}
