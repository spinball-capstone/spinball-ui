import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
} from "recharts";
import Scene from "../../components/Scene";
import DebugOverlay from "../../components/DebugOverlay";
import { useBallSocket } from "../../hooks/useBallSocket";
import { useValidationToggles } from "../../hooks/useValidationToggles";
import { useBallStore } from "../../stores/ballStore";

type ViewMode = "side" | "catcher";

const VELOCITY_DUMMY = Array.from({ length: 24 }, (_, i) => ({
  x: i,
  v: Math.round(130 + Math.sin(i / 3) * 12 + Math.random() * 4),
}));

const MOVEMENT_DUMMY = Array.from({ length: 24 }, (_, i) => ({
  x: i,
  m: Math.round((Math.sin(i / 4) * 18 + i * 0.3) * 10) / 10,
}));

const RPM_DUMMY = Array.from({ length: 28 }, (_, i) => ({
  x: i,
  r: Math.round(1400 + Math.random() * 900),
}));

export default function MainPage() {
  useBallSocket();
  const { showDebug, showMarkers, showHistory } = useValidationToggles();
  const [view, setView] = useState<ViewMode>("side");
  const speed = useBallStore((s) => s.speed);
  const rpm = useBallStore((s) => s.rpm);
  const [releasePoint, setReleasePoint] = useState(() => {
    const s = useBallStore.getState();
    return s.state === "FLYING" ? s.position.z : 0;
  });
  const [movementCm, setMovementCm] = useState(() => {
    const s = useBallStore.getState();
    return s.state === "FLYING" ? Math.abs(s.position.y) * 100 : 0;
  });

  useEffect(() => {
    let isFlying = false;
    let maxAbsY = 0;

    // 마운트 시점 closure 변수 동기화 (setState 초기값은 위 useState lazy init에서 처리)
    // router 이동·백엔드 전역 WebSocket 등으로 비행 중간에 mount된 경우를 대비
    const initial = useBallStore.getState();
    if (initial.state === "FLYING") {
      isFlying = true;
      maxAbsY = Math.abs(initial.position.y);
    }

    const unsubState = useBallStore.subscribe(
      (s) => s.state,
      (state) => {
        if (state === "FLYING") {
          setReleasePoint(useBallStore.getState().position.z);
          maxAbsY = 0;
          setMovementCm(0);
          isFlying = true;
        } else {
          isFlying = false;
        }
      },
    );

    const unsubPos = useBallStore.subscribe(
      (s) => s.position,
      (pos) => {
        if (!isFlying) return;
        const absY = Math.abs(pos.y);
        if (absY > maxAbsY) {
          maxAbsY = absY;
          setMovementCm(maxAbsY * 100);
        }
      },
    );

    return () => {
      unsubState();
      unsubPos();
    };
  }, []);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-cover bg-bottom"
      style={{ backgroundImage: `url('/images/stadium-${view}.png')` }}
    >
      <div className="absolute inset-0">
        <Scene
          view={view}
          showMarkers={showMarkers}
          showHistory={showHistory}
        />
      </div>

      <header className="absolute top-6 left-8 z-10 flex items-center gap-3">
        <img src="/images/logo.png" alt="logo" className="h-10 w-10" />
        <div>
          <h1 className="text-2xl font-bold tracking-wide text-white">
            PITCH ANALYTICS
          </h1>
          <p className="text-xs tracking-[0.3em] text-accent">
            REAL-TIME DATA TRACKING
          </p>
        </div>
      </header>

      <div className="absolute top-6 right-8 z-10 flex gap-2 rounded-full bg-dashboard/70 p-1 text-xs">
        <button
          type="button"
          onClick={() => setView("side")}
          className={`rounded-full px-4 py-2 transition ${
            view === "side"
              ? "bg-accent text-white"
              : "text-white/60 hover:text-white"
          }`}
        >
          측면
        </button>
        <button
          type="button"
          onClick={() => setView("catcher")}
          className={`rounded-full px-4 py-2 transition ${
            view === "catcher"
              ? "bg-accent text-white"
              : "text-white/60 hover:text-white"
          }`}
        >
          포수
        </button>
      </div>

      <aside className="absolute top-24 right-8 z-10 flex w-72 flex-col gap-4">
        <div className="rounded-lg bg-dashboard/70 p-4 text-white">
          <p className="mb-2 text-xs tracking-widest text-accent">
            ● RELEASE POINT
          </p>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-3xl font-bold tabular-nums">
                {releasePoint.toFixed(2)}{" "}
                <span className="text-base font-normal">m</span>
              </p>
              <p className="text-[10px] tracking-widest text-accent">HEIGHT</p>
            </div>
            <svg viewBox="0 0 100 100" className="h-16 w-16">
              <line
                x1="0"
                y1="33"
                x2="100"
                y2="33"
                stroke="white"
                strokeOpacity="0.15"
              />
              <line
                x1="0"
                y1="66"
                x2="100"
                y2="66"
                stroke="white"
                strokeOpacity="0.15"
              />
              <line
                x1="33"
                y1="0"
                x2="33"
                y2="100"
                stroke="white"
                strokeOpacity="0.15"
              />
              <line
                x1="66"
                y1="0"
                x2="66"
                y2="100"
                stroke="white"
                strokeOpacity="0.15"
              />
              <circle cx="60" cy="40" r="5" fill="#0a76f2" />
            </svg>
          </div>
        </div>

        <div className="rounded-lg bg-dashboard/70 p-4 text-white">
          <p className="mb-2 text-xs tracking-widest text-accent">● AVG SPEED</p>
          <p className="text-3xl font-bold tabular-nums">
            {speed.toFixed(1)} <span className="text-base font-normal">km/h</span>
          </p>
          <div className="mt-2 h-12">
            <ResponsiveContainer width="100%" height={48} minWidth={0}>
              <LineChart data={VELOCITY_DUMMY}>
                <Line
                  type="monotone"
                  dataKey="v"
                  stroke="#0a76f2"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg bg-dashboard/70 p-4 text-white">
          <p className="mb-2 text-xs tracking-widest text-accent">● MOVEMENT</p>
          <p className="text-3xl font-bold tabular-nums">
            {movementCm.toFixed(1)}{" "}
            <span className="text-base font-normal">cm</span>
          </p>
          <div className="mt-2 h-12">
            <ResponsiveContainer width="100%" height={48} minWidth={0}>
              <LineChart data={MOVEMENT_DUMMY}>
                <Line
                  type="monotone"
                  dataKey="m"
                  stroke="#0a76f2"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </aside>

      <section className="absolute bottom-6 left-8 z-10 w-96 rounded-lg bg-dashboard/70 p-6 text-white">
        <p className="text-sm text-white/80">회전수 (SPIN RPM)</p>
        <p className="mt-2 text-7xl font-bold leading-none tabular-nums">
          {Math.round(rpm)}
          <span className="ml-2 align-bottom text-2xl font-normal">RPM</span>
        </p>
        <div className="mt-3 h-12">
          <ResponsiveContainer width="100%" height={48} minWidth={0}>
            <BarChart data={RPM_DUMMY}>
              <Bar dataKey="r" fill="#0a76f2" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {import.meta.env.DEV && showDebug && <DebugOverlay />}
    </div>
  );
}
