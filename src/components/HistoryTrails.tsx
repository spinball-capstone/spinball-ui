import { useEffect, useState } from "react";
import { Line } from "@react-three/drei";
import { useBallStore } from "../stores/ballStore";
import { pathToThree } from "../utils/coordTransform";
import type { Vec3 } from "../types/ball";

export default function HistoryTrails() {
  const [history, setHistory] = useState<Vec3[][]>([]);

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
        const opacity = 0.15 + (0.35 * (i + 1)) / history.length;
        return (
          <Line
            key={i}
            points={points}
            color="#ffaa00"
            lineWidth={1}
            transparent
            opacity={opacity}
          />
        );
      })}
    </>
  );
}
