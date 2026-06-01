import { useBallStore } from "../stores/ballStore";

export default function UIPanel() {
  const state = useBallStore((s) => s.state);
  const speed = useBallStore((s) => s.speed);
  const rpm = useBallStore((s) => s.rpm);

  return (
    <div className="absolute top-5 left-5 z-10 w-44 rounded-lg bg-dashboard/70 p-4 text-white">
      <p className="mb-3 text-xs tracking-widest text-accent">● {state}</p>
      <p className="mb-1 text-[10px] tracking-widest text-accent">AVG SPEED</p>
      <p className="mb-3 text-xl font-bold tabular-nums">
        {speed.toFixed(1)} <span className="text-xs font-normal">km/h</span>
      </p>
      <p className="mb-1 text-[10px] tracking-widest text-accent">RPM</p>
      <p className="text-xl font-bold tabular-nums">{Math.round(rpm)}</p>
    </div>
  );
}
