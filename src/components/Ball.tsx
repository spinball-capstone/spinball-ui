export default function Ball() {
  return (
    <mesh position={[-0.8, 3.8, -2]}>
      <sphereGeometry args={[0.08, 32, 32]} />
      <meshStandardMaterial color="white" roughness={0.6} />
    </mesh>
  );
}
