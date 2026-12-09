import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import SpinBall from "./SpinBall";

export default function SpinScene() {
  return (
    <Canvas camera={{ position: [1.5, 0.8, 1.5], fov: 50 }} gl={{ alpha: true }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 3, 2]} intensity={1} />
      <SpinBall />
      <OrbitControls enablePan={false} />
    </Canvas>
  );
}
