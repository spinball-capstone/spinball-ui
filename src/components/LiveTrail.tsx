import { Line } from "@react-three/drei";
import { useBallStore } from "../stores/ballStore";
import { pathToThree } from "../utils/coordTransform";

export default function LiveTrail() {
  const trail = useBallStore((s) => s.currentTrail);
  if (trail.length < 2) return null;
  return <Line points={pathToThree(trail)} color="#ffaa00" lineWidth={2} />;
}
