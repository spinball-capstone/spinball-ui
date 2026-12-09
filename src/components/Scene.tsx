import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import Ball from "./Ball";
import TrajectoryLine from "./TrajectoryLine";
import CalibrationMarkers from "./CalibrationMarkers";
import HistoryTrails from "./HistoryTrails";
import LiveTrail from "./LiveTrail";

type CameraView = "side" | "catcher";

interface SceneProps {
  view: CameraView;
  /** 화면 가로폭에 들어오는 실제 거리 (m) */
  rangeM: number;
  showMarkers?: boolean;
  showHistory?: boolean;
}

const CAMERA_DISTANCE = 30;
const GRID_SIZE_M = 60;
const GRID_OFFSET_M = 5; // 공과 궤적 뒤쪽에 격자를 둔다
const BALL_RADIUS_M = 0.033; // 테니스공 실제 반지름
const MIN_BALL_RATIO = 0.008; // 넓은 범위에서도 공이 보이도록 하는 화면폭 대비 최소 반지름
// 시작 위치가 왼쪽 아래 10% 지점에 오도록 화면 중심을 잡는다
const CENTER_RATIO = 0.4;

const gridSteps = (rangeM: number) => {
  if (rangeM <= 2) return { minor: 0.1, major: 0.5 };
  if (rangeM <= 5) return { minor: 0.5, major: 1 };
  return { minor: 1, major: 2 };
};

const ticksBetween = (from: number, to: number, step: number) => {
  const ticks: number[] = [];
  for (let i = Math.ceil(from / step); i * step <= to; i++) {
    ticks.push(Math.round(i * step * 100) / 100);
  }
  return ticks;
};

function CameraSetup({ view, rangeM }: { view: CameraView; rangeM: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const centerY = CENTER_RATIO * rangeM * (size.height / size.width);
    /* eslint-disable react-hooks/immutability -- r3f camera mutation 정상 패턴 */
    if (view === "side") {
      const centerX = CENTER_RATIO * rangeM;
      camera.position.set(centerX, centerY, CAMERA_DISTANCE);
      camera.lookAt(centerX, centerY, 0);
    } else {
      camera.position.set(CAMERA_DISTANCE, centerY, 0);
      camera.lookAt(0, centerY, 0);
    }
    camera.zoom = size.width / rangeM;
    camera.updateProjectionMatrix();
    /* eslint-enable react-hooks/immutability */
  });
  return null;
}

function TickLabel({
  position,
  value,
}: {
  position: [number, number, number];
  value: number;
}) {
  return (
    <Html position={position} center zIndexRange={[1, 0]}>
      <span className="pointer-events-none text-[10px] whitespace-nowrap text-white/60 tabular-nums">
        {value}
      </span>
    </Html>
  );
}

function ScaleGrid({ view, rangeM }: { view: CameraView; rangeM: number }) {
  const { size } = useThree();
  const { minor, major } = gridSteps(rangeM);
  const isSide = view === "side";
  const visibleHeight = rangeM * (size.height / size.width);
  const heightFrom = -(0.5 - CENTER_RATIO) * visibleHeight;
  const horizontalFrom = isSide ? -(0.5 - CENTER_RATIO) * rangeM : -rangeM / 2;

  return (
    <>
      <group
        position={isSide ? [0, 0, -GRID_OFFSET_M] : [-GRID_OFFSET_M, 0, 0]}
        rotation={isSide ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]}
      >
        <gridHelper
          args={[
            GRID_SIZE_M,
            Math.round(GRID_SIZE_M / minor),
            "#2c4a73",
            "#10274a",
          ]}
        />
        <gridHelper
          args={[
            GRID_SIZE_M,
            Math.round(GRID_SIZE_M / major),
            "#5b7fb0",
            "#2c4a73",
          ]}
        />
      </group>
      {ticksBetween(horizontalFrom, horizontalFrom + rangeM, major).map((v) => (
        <TickLabel
          key={`h${v}`}
          value={v}
          position={isSide ? [v, 0, 0] : [0, 0, -v]}
        />
      ))}
      {ticksBetween(heightFrom, heightFrom + visibleHeight, major)
        .filter((v) => v !== 0)
        .map((v) => (
          <TickLabel key={`v${v}`} value={v} position={[0, v, 0]} />
        ))}
    </>
  );
}

export default function Scene({
  view,
  rangeM,
  showMarkers = false,
  showHistory = false,
}: SceneProps) {
  return (
    <Canvas
      key={view}
      orthographic
      camera={{ near: 0.1, far: 100 }}
      gl={{ alpha: true }}
    >
      <CameraSetup view={view} rangeM={rangeM} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 15, 5]} intensity={1} />
      <ScaleGrid view={view} rangeM={rangeM} />
      <Ball radius={Math.max(BALL_RADIUS_M, rangeM * MIN_BALL_RATIO)} />
      <LiveTrail />
      {view === "side" && <TrajectoryLine />}
      {showMarkers && <CalibrationMarkers />}
      {showHistory && <HistoryTrails />}
    </Canvas>
  );
}
