import { useEffect, useState } from "react";
import { useBallStore } from "../stores/ballStore";

export default function DebugOverlay() {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((t) => t + 1), 100);
    return () => clearInterval(id);
  }, []);

  const s = useBallStore.getState();
  const p = s.position;
  const q = s.quaternion;

  return (
    <div className="absolute right-5 bottom-5 z-10 rounded-lg bg-dashboard/70 p-3 font-mono text-xs leading-relaxed text-white">
      <div>state: {s.state}</div>
      <div>
        pos: ({p.x.toFixed(3)}, {p.y.toFixed(3)}, {p.z.toFixed(3)}) m
      </div>
      <div>
        quat: ({q.x.toFixed(3)}, {q.y.toFixed(3)}, {q.z.toFixed(3)},{" "}
        {q.w.toFixed(3)})
      </div>
      <div>
        v: {s.speed.toFixed(1)} km/h · rpm: {Math.round(s.rpm)}
      </div>
      <div>
        history: {s.history.length} · trail: {s.currentTrail.length}
      </div>
    </div>
  );
}
