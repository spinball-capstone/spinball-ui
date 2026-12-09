import { useState } from "react";
import { useBallStore } from "../stores/ballStore";
import { useValidationToggles } from "../hooks/useValidationToggles";
import DebugOverlay from "./DebugOverlay";
import Scene from "./Scene";

type CameraView = "side" | "catcher";

const CAMERA_LABELS: { value: CameraView; label: string }[] = [
  { value: "side", label: "측면" },
  { value: "catcher", label: "정면" },
];
const RANGE_OPTIONS_M = [2, 5, 12];

export default function TrajectoryView() {
  // 키 입력(D/M/H/C)이 표 화면의 입력칸에 영향을 주지 않도록 이 화면에서만 구독한다
  const { showDebug, showMarkers, showHistory } = useValidationToggles();
  const [camera, setCamera] = useState<CameraView>("side");
  const [rangeM, setRangeM] = useState(RANGE_OPTIONS_M[0]);
  const state = useBallStore((s) => s.state);
  const speed = useBallStore((s) => s.speed);
  const recording = useBallStore((s) => s.recording);
  const trailPoints = useBallStore((s) => s.currentTrail.length);
  const startRecording = useBallStore((s) => s.startRecording);
  const stopRecording = useBallStore((s) => s.stopRecording);

  return (
    <div className="relative h-[calc(100vh-73px)] w-full bg-dashboard">
      <Scene
        view={camera}
        rangeM={rangeM}
        showMarkers={showMarkers}
        showHistory={showHistory}
      />

      <div className="absolute top-4 left-4 flex flex-col gap-2 rounded-lg bg-white/10 p-4 text-white">
        <p className="text-xs font-medium tracking-widest text-accent">
          ● {state}
        </p>
        <p className="text-3xl font-bold tabular-nums">
          {speed.toFixed(1)} <span className="text-sm font-normal">km/h</span>
        </p>
        <button
          type="button"
          onClick={recording ? stopRecording : startRecording}
          className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
            recording
              ? "bg-red-600 hover:bg-red-700"
              : "bg-accent hover:bg-blue-700"
          }`}
        >
          {recording ? `기록 종료 (${trailPoints}개 점)` : "기록 시작"}
        </button>
      </div>

      <div className="absolute top-4 right-4 flex flex-col items-end gap-2 text-xs">
        <div className="flex gap-1 rounded-lg bg-white/10 p-1">
          {CAMERA_LABELS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setCamera(value)}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                camera === value
                  ? "bg-accent text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg bg-white/10 p-1">
          {RANGE_OPTIONS_M.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRangeM(value)}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                rangeM === value
                  ? "bg-accent text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {value}m
            </button>
          ))}
        </div>
        <p className="text-white/50">
          가로 {camera === "side" ? "x" : "y"} · 세로 z (단위 m, 실제 비율 1:1)
        </p>
      </div>

      <p className="absolute bottom-4 left-4 text-xs text-white/50">
        D 디버그 · M 격자 표식 · H 이전 궤적 · C 이전 궤적 지우기
      </p>

      {import.meta.env.DEV && showDebug && <DebugOverlay />}
    </div>
  );
}
