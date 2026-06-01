# 🖥️프론트엔드 구현 가이드 — React + Three.js (R3F)

> **이 문서는 백엔드에서 보낸 데이터를 받아 3D로 시각화하는 프론트엔드 구현 가이드입니다.**
> **핵심:** 백엔드가 웹캠 방식이든 IMU 단독 방식이든 프론트엔드 코드는 동일합니다. 통신 규약(`00_DATA_PROTOCOL.md`)만 잘 따르면 됩니다.

---

## 0. 시작 전 체크리스트

- [ ] **Bun** 설치 (https://bun.sh) — Node.js 18+도 같이 있으면 좋음
- [ ] 통신 규약 문서(`00_DATA_PROTOCOL.md`) 숙지
- [ ] 백엔드 또는 목업 서버 준비 (개발 시 목업으로 시작 권장)

> **시나리오 가정**: 본 가이드는 캡스톤 캐치볼(30~60 km/h) 시나리오 기준입니다.
> - 백엔드 카메라가 30fps(DRGO WC720)인 경우, 속도는 "**비행 평균속도**"로 표시합니다 (순간 릴리즈속도 ❌).
> - WebSocket 송신 자체는 60Hz 규약 그대로 유지되므로 프론트 핵심 구조는 변경 없음.
> - 검증 방법(정적 격자·자유낙하·스피드건 등)은 `02_CAMERA_VALIDATION_GUIDE.md` §7~9 참조.

---

## 1. 프로젝트 초기 세팅

### 1-1. Vite로 React + TS 프로젝트 생성 (Bun)

```bash
bun create vite@latest trackball -- --template react-ts
cd trackball
bun install
```

### 1-2. 필수 패키지 설치

```bash
# 3D 렌더링 + 상태 관리
bun add three @react-three/fiber @react-three/drei zustand

# Three.js 타입
bun add -D @types/three

# Tailwind v4 — PostCSS / autoprefixer / init 명령 모두 불필요
bun add -D tailwindcss @tailwindcss/vite
```

> **R3F 노트:** `@types/three`는 `three`의 메이저 라인과 맞춰주세요. r3f v9 · drei v10은 React 19 호환 라인입니다.

### 1-3. 디렉토리 구조

```
trackball/
  ├── index.html
  ├── package.json
  ├── bun.lock                          # bun lockfile
  ├── vite.config.ts
  ├── tsconfig*.json
  ├── public/
  └── src/
      ├── main.tsx                      # React 엔트리포인트 (BrowserRouter + ReactQuery)
      ├── App.tsx                       # 최상위 — <AppRouter /> 호출
      ├── index.css                     # @import "tailwindcss";
      ├── router/
      │   └── AppRouter.tsx             # 라우트 정의 ( / , /history )
      ├── pages/
      │   ├── main/
      │   │   └── MainPage.tsx          # 메인 (3D 트래킹) 화면
      │   └── history/
      │       └── HistoryPage.tsx       # 데이터 기록 그래프 화면
      ├── components/
      │   ├── Scene.tsx                 # <Canvas> 씬 전체
      │   ├── Ball.tsx                  # 공 메시 + 회전/위치 적용
      │   ├── TrajectoryLine.tsx        # 예측 궤적 점선 (FLYING 진입 시 위치 미분으로 산출)
      │   ├── Field.tsx                 # 야구장 환경 (현재 미사용 — 배경 PNG 대체)
      │   ├── UIPanel.tsx               # 속도/RPM/상태 표시 (top-left, 선택 마운트)
      │   ├── DebugOverlay.tsx          # raw pos/quat 표시 (DEV, 'D' 키 토글)
      │   ├── CalibrationMarkers.tsx    # 1m 격자 25점 + XYZ 축 ('M' 키)
      │   └── HistoryTrails.tsx         # 이전 5회 trail ('H' 키)
      ├── hooks/
      │   ├── useBallSocket.ts          # WebSocket 연결 및 데이터 수신
      │   └── useValidationToggles.ts   # D/M/H/C 키 핸들러
      ├── stores/
      │   └── ballStore.ts              # zustand 전역 (telemetry + trail/history)
      ├── utils/
      │   └── coordTransform.ts         # 좌표계 변환 + VISUAL_SCALE
      └── types/
          └── ball.ts                   # 공통 타입 (BallState, Vec3, Quat)
```

### 1-4. `vite.config.ts` (Tailwind v4 플러그인 포함)

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // WebSocket은 백엔드에 직접 연결하므로 프록시 불필요
  },
});
```

### 1-5. Tailwind v4 — `src/index.css`

v4는 **CSS-only 설정이 기본**입니다. v3의 `@tailwind base; components; utilities;` 3줄은 한 줄로 끝나고, **`tailwind.config.ts` 같은 JS config는 사용하지 않습니다.** 테마 토큰도 CSS `@theme` 블록으로 표현합니다.

```css
@import "tailwindcss";

@theme {
  --color-dashboard: #001127;
  --color-accent: #0a76f2;
  --font-pretendard: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
}

html,
body,
#root {
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-pretendard);
}
```

> **메모:** `--color-*` 토큰은 자동으로 `bg-*`, `text-*` 등 모든 색상 유틸리티로 노출됩니다 — `bg-dashboard`, `text-accent` 형태. UIPanel·DebugOverlay·기존 dashboard 카드 모두 이 두 토큰만 사용 (state별 색상 차별화는 의도적으로 안 함 — 최소주의).

---

## 2. 핵심 데이터 관리 — zustand + 핫패스 분리

### 2-1. 왜 selector를 r3f에서 그대로 쓰면 안 되는가

zustand의 `useStore(s => s.position)`은 store가 set될 때마다 **React 리렌더를 트리거**합니다. WebSocket에서 초당 60개의 데이터가 들어오는데 selector를 그대로 쓰면 **초당 60번 리렌더**가 발생해 화면이 끊깁니다.

### 2-2. 정석 패턴 — "fast" 필드와 "ui" 필드 분리

| 필드                                      | 갱신 빈도        | 접근 방식                                  |
| ----------------------------------------- | ---------------- | ------------------------------------------ |
| `quaternion`, `position`, `predictedPath` | 60Hz (매 프레임) | `useBallStore.getState()` (리렌더 0)       |
| `state`, `speed`, `rpm`                   | 10Hz (throttled) | `useBallStore(s => s.speed)` (selector OK) |

핵심은 **WebSocket 핸들러 단에서 UI 필드는 10Hz로 throttle해서만 set한다**는 것입니다. r3f 씬은 어차피 `getState()`로 직접 읽으므로 리렌더와 무관합니다.

### 2-3. 타입 정의 — `src/types/ball.ts`

```ts
// 통신 규약 00_DATA_PROTOCOL.md §6 — 4개 상태
export type BallState = "READY" | "WIND_UP" | "FLYING" | "IMPACT";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}
```

### 2-4. 전역 데이터 저장소 — `src/stores/ballStore.ts`

```ts
import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { BallState, Vec3, Quat } from "../types/ball";

interface BallStore {
  // ── 매 프레임 갱신 필드 (useFrame에서 getState()로만 읽기) ──
  quaternion: Quat;
  position: Vec3;
  predictedPath: Vec3[] | null;

  // ── UI용 저빈도 필드 (selector 구독 OK, 10Hz throttle된 set) ──
  state: BallState;
  speed: number;
  rpm: number;

  // ── 재현성 검증용: 최근 5회 던지기의 궤적 (02 §8-⑥) ──
  currentTrail: Vec3[];        // 진행 중 던지기의 누적 위치
  history: Vec3[][];           // 완료된 과거 던지기 N개

  // ── actions ──
  setFastTelemetry: (data: { quaternion: Quat; position: Vec3 }) => void;
  setUiTelemetry: (data: {
    state: BallState;
    speed: number;
    rpm: number;
  }) => void;
  setPredictedPath: (path: Vec3[] | null) => void;
  appendTrailPoint: (p: Vec3) => void;
  flushTrailToHistory: () => void;
  clearHistory: () => void;
}

const MAX_HISTORY = 5;        // 흐리게 겹쳐 보일 최대 던지기 수

export const useBallStore = create<BallStore>()(
  subscribeWithSelector((set, get) => ({
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    position: { x: 0, y: 0, z: 0 },
    predictedPath: null,

    state: "READY",
    speed: 0,
    rpm: 0,

    currentTrail: [],
    history: [],

    setFastTelemetry: (data) => set(data),
    setUiTelemetry: (data) => set(data),
    setPredictedPath: (path) => set({ predictedPath: path }),

    appendTrailPoint: (p) => {
      const t = get().currentTrail;
      // 동일점·과도 누적 방지
      if (t.length > 0) {
        const last = t[t.length - 1];
        const d2 = (p.x - last.x) ** 2 + (p.y - last.y) ** 2 + (p.z - last.z) ** 2;
        if (d2 < 1e-4) return;       // 1cm 미만 이동 무시
      }
      if (t.length >= 200) return;    // 안전장치
      set({ currentTrail: [...t, p] });
    },

    flushTrailToHistory: () => {
      const t = get().currentTrail;
      if (t.length < 2) {
        set({ currentTrail: [] });
        return;
      }
      const h = get().history;
      set({
        history: [...h, t].slice(-MAX_HISTORY),
        currentTrail: [],
      });
    },

    clearHistory: () => set({ history: [], currentTrail: [] }),
  })),
);
```

> **R3F 함정 메모:**
>
> - `setFastTelemetry`를 60Hz로 호출해도 **UI 컴포넌트는 `state`/`speed`/`rpm` selector만 구독하므로 리렌더되지 않습니다.** zustand는 selector 결과의 referential equality로 변경 여부를 판단합니다.
> - `subscribeWithSelector` middleware는 transient 구독을 쓰기 위해 적용했습니다 (예: 카메라가 공 위치를 따라가야 할 때 `useBallStore.subscribe(s => s.position, fn)`, 또는 `TrajectoryLine`에서 path 변경 감지).
> - 더 핫한 경로(예: wasm/worker에서 데이터가 오는 케이스)라면 store에 mutable ref를 두고 `set({}, true)` replace를 피하는 변형도 있지만, 60Hz 정도는 위 패턴으로 충분합니다.

---

## 3. WebSocket 연결 훅

### 3-1. `src/hooks/useBallSocket.ts`

```ts
import { useEffect, useRef } from "react";
import { useBallStore } from "../stores/ballStore";
import type { BallState, Vec3 } from "../types/ball";

const WS_URL = "ws://localhost:8000/stream";
const UI_THROTTLE_MS = 100; // 10Hz

export function useBallSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const lastUiUpdate = useRef(0);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => console.log("[WS] Connected");
    ws.onerror = (err) => console.error("[WS] Error:", err);
    ws.onclose = () => console.log("[WS] Disconnected");

    ws.onmessage = (event) => {
      try {
        parseMessage(event.data as string, lastUiUpdate);
      } catch (e) {
        console.error("[WS] Parse error:", e, event.data);
      }
    };

    return () => {
      ws.close();
    };
  }, []);
}

function parseMessage(
  raw: string,
  lastUiUpdate: React.MutableRefObject<number>,
) {
  const parts = raw.split(",");
  const type = parts[0];

  if (type === "T") {
    const [, state, speed, rpm, qx, qy, qz, qw, x, y, z] = parts;
    const store = useBallStore.getState();
    const prevState = store.state;
    const stateNext = state as BallState;
    const pos = { x: +x, y: +y, z: +z };

    // 매 프레임 핫패스 — 항상 갱신 (selector 구독자 없음 → 리렌더 0)
    store.setFastTelemetry({
      quaternion: { x: +qx, y: +qy, z: +qz, w: +qw },
      position: pos,
    });

    // 재현성 검증용 trail 누적 (FLYING 동안만)
    if (stateNext === "FLYING") {
      store.appendTrailPoint(pos);
    }
    // IMPACT 진입 시 → 직전 trail을 history로 flush
    if (prevState === "FLYING" && stateNext === "IMPACT") {
      store.flushTrailToHistory();
    }

    // UI는 10Hz로 throttle (selector 구독자 있음)
    const now = performance.now();
    if (now - lastUiUpdate.current >= UI_THROTTLE_MS) {
      lastUiUpdate.current = now;
      store.setUiTelemetry({
        state: stateNext,
        speed: +speed,
        rpm: +rpm,
      });
    }
  } else if (type === "P") {
    const n = +parts[1];
    const points: Vec3[] = [];
    for (let i = 0; i < n; i++) {
      const idx = 2 + i * 3;
      points.push({ x: +parts[idx], y: +parts[idx + 1], z: +parts[idx + 2] });
    }
    useBallStore.getState().setPredictedPath(points);
  } else if (type === "E") {
    console.error("[Backend Error]", parts[1], parts[2]);
  }
  // S (Status changed), 기타 무시
}
```

---

## 4. 좌표계 변환 유틸

### 4-1. `src/utils/coordTransform.ts`

```ts
import * as THREE from "three";
import type { Vec3, Quat } from "../types/ball";

// 시각용 강조 스케일 — 백엔드 실측 데이터(m)를 화면에 크게 보이게 확대
// 카드의 RELEASE POINT/AVG SPEED 등 표시는 원시 데이터 그대로 사용 (정확)
const VISUAL_SCALE_H = 1.2; // 수평 (캐치볼 비행 11.6m → 13.9m 시각, 우측 패널 전)
const VISUAL_SCALE_V = 2.0; // 수직 (release 1.5m → 3.0m, peak 2.0m → 4.0m 시각)

/** 백엔드 (Z-up) → Three.js (Y-up) 위치 변환 + 시각용 스케일 */
export function backendPosToThree(pos: Vec3): THREE.Vector3 {
  return new THREE.Vector3(
    pos.x * VISUAL_SCALE_H,
    pos.z * VISUAL_SCALE_V,
    -pos.y * VISUAL_SCALE_H,
  );
}

/** 백엔드 (Z-up) → Three.js (Y-up) Quaternion 변환 (스케일 무관) */
export function backendQuatToThree(quat: Quat): THREE.Quaternion {
  return new THREE.Quaternion(quat.x, quat.z, -quat.y, quat.w);
}

/** 백엔드 좌표 배열을 Three.js Vector3 배열로 변환 + 시각용 스케일 */
export function pathToThree(path: Vec3[] | null): THREE.Vector3[] {
  if (!path) return [];
  return path.map(
    (p) =>
      new THREE.Vector3(
        p.x * VISUAL_SCALE_H,
        p.z * VISUAL_SCALE_V,
        -p.y * VISUAL_SCALE_H,
      ),
  );
}
```

> **VISUAL_SCALE 메모:** mock_server `catch_ball` 시나리오는 실제 거리 ~11.6m, ~1.5m release. 카메라 시야가 작은 캡스톤 데모에서 한눈에 안 들어와서 H=1.2, V=2.0으로 확대해 표시.
> 변경 시 CalibrationMarkers의 격자 간격도 같이 영향받음 (자동 적용).
>
> **변환 검증 팁:** 백엔드에 (1, 0, 0)을 보내면 Three.js 화면에서 공이 오른쪽으로, (0, 0, 1)을 보내면 위쪽으로 가야 합니다. 'M' 키로 CalibrationMarkers 토글해 좌표 정합 즉시 확인.

---

## 5. 공 컴포넌트 (가장 중요)

### 5-1. `src/components/Ball.tsx`

```tsx
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Trail } from "@react-three/drei";
import { useBallStore } from "../stores/ballStore";
import { backendPosToThree, backendQuatToThree } from "../utils/coordTransform";

export function Ball() {
  const meshRef = useRef<THREE.Mesh>(null);

  // 보간용 임시 객체 — 매 프레임 새로 만들면 GC 폭발
  const targetPos = useRef(new THREE.Vector3());
  const targetQuat = useRef(new THREE.Quaternion());

  useFrame((_, delta) => {
    if (!meshRef.current) return;

    // ★ selector 안 쓰고 getState()로 직접 읽기 — 리렌더 0
    const { position, quaternion } = useBallStore.getState();

    targetPos.current.copy(backendPosToThree(position));
    targetQuat.current.copy(backendQuatToThree(quaternion));

    // 위치 lerp (delta 기반으로 프레임레이트 독립)
    const posFactor = 1 - Math.exp(-delta * 15);
    meshRef.current.position.lerp(targetPos.current, posFactor);

    // 회전 slerp
    const quatFactor = 1 - Math.exp(-delta * 20);
    meshRef.current.quaternion.slerp(targetQuat.current, quatFactor);
  });

  return (
    <Trail width={0.3} length={6} color="#ffaa00" attenuation={(t) => t * t}>
      <mesh ref={meshRef} castShadow>
        <sphereGeometry args={[0.037, 32, 32]} />
        <meshStandardMaterial color="white" roughness={0.6} />
        {/* 회전이 보이도록 적도/극 마커 */}
        <mesh>
          <torusGeometry args={[0.037, 0.002, 8, 32]} />
          <meshStandardMaterial color="red" />
        </mesh>
      </mesh>
    </Trail>
  );
}
```

### 5-2. 보간 계수 튜닝

`delta * 15`, `delta * 20`은 부드러움 vs 반응성의 trade-off입니다.

- 값이 클수록 → 빠르게 따라감 (떨림 가능성)
- 값이 작을수록 → 부드럽지만 늦게 따라감 (지연 느낌)

저속 토스 기준 **15~25** 정도가 자연스럽습니다.

### 5-3. R3F 함정 메모

- `useFrame` 안에서 **절대 `useBallStore(s => s.position)`을 쓰지 마세요.** 매 프레임 hook 재호출 + 리렌더 폭탄.
- 야구공 표준 반경은 약 36.5–37mm이므로 `0.037` (m 단위)이 맞습니다. r3f의 기본 단위는 미터입니다.
- `Trail`의 `width`, `length`, `color` 변경은 내부 buffer를 재할당하니 React state로 동적 변경 금지.

---

## 6. 예측 궤적 컴포넌트 (비전/IMU 공용)

### 6-1. `src/components/TrajectoryLine.tsx`

실제 코드는 백엔드의 P(Path Preview) 메시지에 의존하지 않고, **FLYING 상태 진입 직후 위치 미분으로 프론트에서 직접 궤적을 예측**합니다. 비전 모드든 IMU 단독 모드든 동일하게 동작합니다.

> 본 가이드의 아래 예시는 P 메시지 기반의 단순 버전입니다. 실제 구현은 src/components/TrajectoryLine.tsx 참고 (등가속도 공식으로 release 시점 v₀ 추정 후 5초 또는 z<0까지 샘플링).

```tsx
import { useEffect, useMemo, useState } from "react";
import { Line } from "@react-three/drei";
import { useBallStore } from "../stores/ballStore";
import { pathToThree } from "../utils/coordTransform";
import type { Vec3 } from "../types/ball";

export function TrajectoryLine() {
  const [path, setPath] = useState<Vec3[] | null>(null);

  useEffect(() => {
    // 참조가 바뀔 때만 listener 호출 → 60Hz로 와도 안전
    return useBallStore.subscribe(
      (s) => s.predictedPath,
      (current) => setPath(current),
    );
  }, []);

  const points = useMemo(() => pathToThree(path), [path]);
  if (points.length < 2) return null;

  return (
    <Line
      points={points}
      color="#888888"
      lineWidth={2}
      dashed
      dashScale={20}
      dashSize={0.1}
      gapSize={0.05}
    />
  );
}
```

> **R3F 노트:** 웹캠 모드에서는 `P` 메시지가 안 오므로 path가 `null`로 유지되어 자동으로 null을 리턴합니다.
>
> 만약 path가 더 자주(매 프레임 수준) 갱신되는 운영 시나리오가 생기면 `useMemo`로 매번 새 Vector3 배열을 만드는 비용이 부담스러워집니다. 그땐 `BufferGeometry`를 ref로 잡고 `setFromPoints` 또는 attribute mutation으로 옮기세요.

---

## 7. 야구장 환경

### 7-1. `src/components/Field.tsx`

```tsx
import { Grid } from "@react-three/drei";

export function Field() {
  return (
    <>
      {/* 지면 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#4a7c2f" />
      </mesh>

      {/* 격자 (참고용) */}
      <Grid
        args={[30, 30]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#6f6f6f"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#9d4b4b"
        fadeDistance={30}
        fadeStrength={1}
        followCamera={false}
        infiniteGrid={false}
      />

      {/* 던지는 사람 위치 마커 */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color="white" />
      </mesh>
    </>
  );
}
```

---

## 8. 3D 씬 조립

### 8-1. `src/components/Scene.tsx`

```tsx
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Ball } from "./Ball";
import { TrajectoryLine } from "./TrajectoryLine";
import { Field } from "./Field";
import { CalibrationMarkers } from "./CalibrationMarkers";
import { HistoryTrails } from "./HistoryTrails";

interface SceneProps {
  showMarkers?: boolean;
  showHistory?: boolean;
}

export function Scene({ showMarkers = false, showHistory = false }: SceneProps) {
  return (
    <Canvas shadows>
      {/* 카메라 (던지는 사람 옆에서 비행 방향을 비스듬히) */}
      <PerspectiveCamera makeDefault position={[-3, 3, 5]} fov={50} />
      <OrbitControls target={[5, 1, 0]} />

      {/* 조명 */}
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[10, 15, 5]}
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />

      {/* 환경 */}
      <Field />

      {/* 공 + 궤적 */}
      <Ball />
      <TrajectoryLine />

      {/* 검증 도구 (개발/검증 모드에서만) */}
      {showMarkers && <CalibrationMarkers />}
      {showHistory && <HistoryTrails />}

      {/* 배경 */}
      <color attach="background" args={["#87ceeb"]} />
    </Canvas>
  );
}
```

---

## 9. UI 패널 (Tailwind v4 + zustand selector)

UI 필드는 WebSocket 핸들러에서 10Hz로 throttle된 채 store에 들어오므로, **별도 useEffect interval 폴링이 필요 없습니다.** selector를 그대로 써도 안전합니다.

### 9-1. `src/components/UIPanel.tsx`

```tsx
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
```

> **마운트 상태 메모:** UIPanel은 컴포넌트 파일만 완성되어 있고 **MainPage에 마운트되지 않음**.
> - MainPage 우측 사이드바의 dashboard 카드(RELEASE POINT/AVG SPEED/MOVEMENT)가 동일 데이터를 이미 표시하므로 중복 방지
> - HistoryPage 또는 다른 페이지에서 import해 사용 가능
> - MainPage에 추가 마운트가 필요하면 위치 충돌 회피를 위해 `top-5 left-5` → `top-32 left-8` 등으로 조정 권장 (헤더 logo 영역 회피)

> **속도 라벨 메모 (30fps 백엔드 대응)**:
> - 30fps 카메라(DRGO WC720)에선 릴리즈 직후 50ms 내 프레임이 1~2장 → 순간 릴리즈속도 추정 불가
> - 따라서 `speed` 필드는 백엔드에서 **비행 중반 평활화 평균값**으로 계산됨 (`01 §4-1` 의 `POS_SMOOTH_WINDOW`)
> - UI 라벨도 "SPEED" → "AVG SPEED"로 명시해 발표 시 의미 혼선 방지

> **MainPage의 dashboard 카드:** MainPage는 라우팅 단위 페이지로 헤더·뷰토글·우측 사이드바(RELEASE POINT/AVG SPEED/MOVEMENT)·하단 SPIN RPM 카드를 직접 인라인 구성. UIPanel은 이를 대체하지 않고 별도 컴포넌트로 공존.

---

## 🔬 검증 도구 컴포넌트

`02_CAMERA_VALIDATION_GUIDE.md` §8의 UI 정확성 증명을 프론트엔드에 구현하기 위한 컴포넌트 3종.
**개발 빌드(`import.meta.env.DEV`)에서만 활성화**, 발표 시 토글 가능.

### V-1. 디버그 오버레이 — `src/components/DebugOverlay.tsx`

raw 좌표·쿼터니언을 화면 우측 하단에 출력해 스피드건·실측과 즉석 비교.
(`02 §8-③ Raw Value Overlay` 대응)

```tsx
import { useEffect, useState } from "react";
import { useBallStore } from "../stores/ballStore";

export function DebugOverlay() {
  // 10Hz로 자기 자신만 리렌더 (다른 컴포넌트에 영향 X)
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((t) => t + 1), 100);
    return () => clearInterval(id);
  }, []);

  const s = useBallStore.getState();

  return (
    <div className="absolute right-5 bottom-5 z-10 rounded-lg bg-black/70 p-3 font-mono text-xs leading-relaxed text-green-300">
      <div>state: {s.state}</div>
      <div>
        pos: ({s.position.x.toFixed(3)}, {s.position.y.toFixed(3)}, {s.position.z.toFixed(3)}) m
      </div>
      <div>
        quat: ({s.quaternion.x.toFixed(3)}, {s.quaternion.y.toFixed(3)},{" "}
        {s.quaternion.z.toFixed(3)}, {s.quaternion.w.toFixed(3)})
      </div>
      <div>
        speed: {s.speed.toFixed(2)} km/h · rpm: {Math.round(s.rpm)}
      </div>
      <div>history: {s.history.length} throws · trail: {s.currentTrail.length} pts</div>
    </div>
  );
}
```

### V-2. 좌표계 시각 마커 — `src/components/CalibrationMarkers.tsx`

3D 씬의 좌표가 실제 공간 좌표와 일치하는지 시각 검증.
(`02 §8-② Coordinate Sanity Check` 대응)

```tsx
export function CalibrationMarkers() {
  return (
    <group>
      {/* 원점 XYZ 축 (X=빨강, Y=초록, Z=파랑) */}
      <axesHelper args={[1]} />

      {/* 1m 간격 격자 마커 — 25점 (Z=0 평면) */}
      {[-1, -0.5, 0, 0.5, 1].flatMap((x) =>
        [-1, -0.5, 0, 0.5, 1].map((z) => (
          <mesh key={`${x},${z}`} position={[x, 0.01, z]}>
            <sphereGeometry args={[0.015, 8, 8]} />
            <meshBasicMaterial color="yellow" />
          </mesh>
        )),
      )}

      {/* 1m 높이 기준선 */}
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[0.1, 0.005, 0.1]} />
        <meshBasicMaterial color="cyan" />
      </mesh>
    </group>
  );
}
```

> **검증 절차**: 실측 격자 마커(테이프) 위에 공을 놓고 UI에 노란 점과 일치하는지 확인 → 좌표계 OK.

### V-3. 재현성 비교 trail — `src/components/HistoryTrails.tsx`

이전 5회 던지기 궤적을 흐리게 겹쳐 렌더. (`02 §8-⑥ Repeatability`)

```tsx
import { useEffect, useState } from "react";
import { Line } from "@react-three/drei";
import { useBallStore } from "../stores/ballStore";
import { pathToThree } from "../utils/coordTransform";
import type { Vec3 } from "../types/ball";

export function HistoryTrails() {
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
        // 오래된 것일수록 더 흐리게 (i=0이 가장 오래된 던지기)
        const opacity = 0.15 + (0.3 * (i + 1)) / history.length;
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
```

> **사용**: `IMPACT` 진입 시 자동으로 `flushTrailToHistory()` 호출됨 (3-1 useBallSocket).
> 같은 위치·폼으로 5회 던지면 다섯 궤적이 거의 같은 다발로 보여야 합니다.

### V-4. 키보드 토글 훅 (선택) — `src/hooks/useValidationToggles.ts`

```ts
import { useEffect, useState } from "react";
import { useBallStore } from "../stores/ballStore";

export function useValidationToggles() {
  const [showDebug, setShowDebug] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [showHistory, setShowHistory] = useState(true);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "d") setShowDebug((v) => !v);
      if (e.key === "m") setShowMarkers((v) => !v);
      if (e.key === "h") setShowHistory((v) => !v);
      if (e.key === "c") useBallStore.getState().clearHistory();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return { showDebug, showMarkers, showHistory };
}
```

키보드 단축키: `D`(오버레이) · `M`(마커) · `H`(히스토리) · `C`(히스토리 초기화)

---

## 10. 최상위 App + 페이지 통합

### 10-1. `src/App.tsx` — 얇은 Router 호출

```tsx
import AppRouter from "./router/AppRouter";

function App() {
  return <AppRouter />;
}

export default App;
```

### 10-2. `src/router/AppRouter.tsx` — 라우트 정의

```tsx
import { Route, Routes } from "react-router-dom";
import MainPage from "../pages/main/MainPage";
import HistoryPage from "../pages/history/HistoryPage";

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<MainPage />} />
      <Route path="/history" element={<HistoryPage />} />
    </Routes>
  );
}
```

### 10-3. `src/pages/main/MainPage.tsx` — 실제 통합 지점

WebSocket·검증 도구·Scene 모두 MainPage에서 호출 (App.tsx 아님).

```tsx
import Scene from "../../components/Scene";
import DebugOverlay from "../../components/DebugOverlay";
import { useBallSocket } from "../../hooks/useBallSocket";
import { useValidationToggles } from "../../hooks/useValidationToggles";

export default function MainPage() {
  useBallSocket(); // WebSocket 연결 시작
  const { showDebug, showMarkers, showHistory } = useValidationToggles();
  // ... view toggle state, dashboard subscribers ...

  return (
    <div className="...">
      <div className="absolute inset-0">
        <Scene
          view={view}
          showMarkers={showMarkers}
          showHistory={showHistory}
        />
      </div>

      {/* 헤더, view 토글, 우측 사이드바, 하단 RPM 카드 등 */}

      {import.meta.env.DEV && showDebug && <DebugOverlay />}
    </div>
  );
}
```

> **검증 모드 사용법**:
> - `D` 키: 우측 하단 raw 값 오버레이 (스피드건·실측 즉석 비교) — 기본 켜짐
> - `M` 키: 3D 씬의 좌표계 마커 + 1m 격자점 — 기본 꺼짐
> - `H` 키: 최근 5회 던지기 trail 흐리게 겹침 (재현성 확인) — 기본 켜짐
> - `C` 키: 히스토리 즉시 초기화 (토글 아님)

### 10-2. `src/main.tsx`

```tsx
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </BrowserRouter>,
);
```

> **메모:** 별도 `App.css`는 더 이상 필요 없습니다. reset/레이아웃은 Tailwind preflight + `index.css`의 `html, body, #root` 규칙이 처리합니다.

---

## 11. 실행 및 개발 순서

### 11-1. 1주차: 목업으로 풀스택 동작 확인

```powershell
# 1. mock_server 실행 (별도 디렉토리)
cd ../trackball-mock
python -m venv trackball_venv
.\trackball_venv\Scripts\Activate.ps1
pip install -r requirements.txt
python mock_server.py

# 2. 프론트엔드 실행 (별도 터미널)
cd ../trackball
bun dev
# http://localhost:5173 접속
```

이 단계에서:

- 좌표계 변환이 맞는지 확인
- Quaternion 회전이 정확한지 확인
- Trail이 자연스러운지 확인
- UI 패널이 잘 갱신되는지 확인

### 11-2. 2~3주차: 시각 효과 완성

- 다양한 카메라 각도 (1인칭, 3인칭, 측면)
- 상태별 시각 효과 (FLYING 시 색상 변화, IMPACT 시 파편 효과 등)
- 슬로모션 리플레이 (선택)

### 11-2.5. 측정·UI 데이터 검증 (2~3주차 병행)

`02_CAMERA_VALIDATION_GUIDE.md` §7~9의 ground truth 시험과 검증 도구를 함께 굴려 정확성 증명:

| 검증 항목 | 사용 도구 (이 문서 §검증 도구) | 02 가이드 참조 |
|---|---|---|
| 좌표계 일치 (실측 격자 ↔ UI) | `M` 키 → CalibrationMarkers | §8-② |
| 합성 데이터 주입 (수식 ↔ 렌더 일치) | 목업 서버 시나리오 + `D` 키 DebugOverlay | §8-① |
| 데이터 무결성 (백엔드 송신 ↔ 프론트 표시) | `D` 키 DebugOverlay | §8-③ + §8-⑦ |
| 재현성 (같은 폼 5회 → 같은 다발) | `H` 키 HistoryTrails | §8-⑥ |
| 외부 카메라 사이드바이사이드 | OBS 화면 캡처 + 휴대폰 슬로모 | §8-④ |

### 11-3. 4주차 이후: 실제 백엔드와 통합

WebSocket URL만 바꿔 연결합니다. 통신 규약을 잘 지켰다면 통합 자체는 빠릅니다.

### 11-4. 빌드 / 미리보기

```bash
bun run build      # tsc -b && vite build
bun run preview    # 빌드 결과 미리보기
```

---

## 12. 디버깅 팁

### 12-1. WebSocket 메시지 모니터링

브라우저 DevTools → Network → WS 탭에서 들어오는 메시지를 직접 확인할 수 있습니다.

### 12-2. 받은 좌표를 그대로 출력

```tsx
useFrame(() => {
  const { position, quaternion } = useBallStore.getState();
  console.log("Pos:", position, "Quat:", quaternion);
});
```

> **주의:** 60Hz `console.log`는 성능 저하를 일으키므로 디버깅 후 반드시 제거하세요.

### 12-3. 좌표축 시각화

씬에 `<axesHelper args={[2]} />`를 추가하면 X(빨강)/Y(초록)/Z(파랑) 축이 보입니다. 좌표 변환 검증에 매우 유용합니다.

```tsx
<Canvas shadows>
  {/* ... */}
  <axesHelper args={[2]} /> {/* 임시 */}
</Canvas>
```

### 12-4. zustand store를 콘솔에서 직접 보기

```ts
// 디버그 모드에서만 활성화
if (import.meta.env.DEV) {
  (window as unknown as { __ball: typeof useBallStore }).__ball = useBallStore;
}
```

브라우저 콘솔에서 `__ball.getState()`로 현재 store 스냅샷을 볼 수 있습니다.

---

## 13. 흔한 함정과 해결법

| 증상                                      | 원인 / 해결                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 공이 회전하지 않거나 이상한 방향으로 회전 | Quaternion 순서 확인 (`(x,y,z,w)`), 좌표계 변환 시 Y/Z swap 누락                                       |
| 공이 화면에서 안 보임                     | 카메라 위치 확인, 좌표 변환 부호 오류로 공이 화면 뒤로 가있을 수 있음                                  |
| 위치가 점프하듯 움직임                    | `lerp` 보간 누락, 또는 보간 계수가 너무 큼                                                             |
| 화면이 60Hz로 끊김                        | `useFrame` 안에서 selector(`useBallStore(s=>...)`)를 쓰고 있음 → `getState()`로 변경                   |
| UI 패널이 60Hz 깜빡임                     | WebSocket 핸들러에서 `setUiTelemetry`를 throttle 안 하고 있음                                          |
| Trail이 안 보임                           | `<Trail>` 컴포넌트로 mesh를 감쌌는지 확인                                                              |
| WebSocket 자꾸 끊김                       | 백엔드 측 timeout 설정 확인, 재연결 로직 추가                                                          |
| Tailwind 클래스가 안 먹힘                 | `index.css`에 `@import "tailwindcss";` 있는지, `vite.config.ts`에 `tailwindcss()` 플러그인 있는지 확인 |
| `@theme` 변수가 자동 클래스로 변환 안 됨  | v4 정식 문법(`--color-foo`)인지 확인, v3의 `theme.extend.colors` 방식은 무시됨                         |
| **공이 끊겨 보임 (점프하듯)**             | 백엔드 위치 데이터가 30Hz라 lerp가 따라가지 못함. `Ball.tsx`의 `delta * 15`를 `delta * 10`으로 낮춰 더 부드럽게 |
| 표시 속도가 스피드건 실측보다 낮음        | "AVG SPEED"는 비행 중반 평균값. 순간 릴리즈속도가 아님을 발표에서 명시                                  |
| DebugOverlay가 안 보임                    | `import.meta.env.DEV` 조건. 프로덕션 빌드에서는 의도적으로 숨김. `D` 키 토글 확인                       |
| HistoryTrails가 안 생김                   | IMPACT 상태 진입이 안 됐을 가능성. 백엔드 `ACC_IMPACT_THRESHOLD` 또는 mock 서버 시나리오 확인           |
| 마커 좌표가 실측과 안 맞음                | 좌표계 변환 부호 확인 (`coordTransform.ts`). 백엔드 z-up ↔ Three.js y-up 매핑 검증                     |

---

## 14. 추가 발전 아이디어

1. **슬로모션 리플레이** — IMPACT 직후 자동으로 슬로 재생 (`currentTrail` 재생 활용)
2. **회전축 화살표 시각화** — 공 옆에 회전축을 `<arrowHelper>`로 표시
3. **점수 시스템** — 목표 지점을 두고 명중 시 시각 효과
4. **다중 카메라 뷰** — drei `<View>` 컴포넌트로 측면 뷰 Picture-in-Picture
5. **데이터 기록 및 그래프** — 던지기 후 속도/RPM 그래프 표시 (react-query로 백엔드 history fetch)

> "여러 던지기 비교"는 이제 §검증 도구의 `HistoryTrails`로 기본 구현되어 있습니다.

---

## 15. 백엔드 방식이 바뀌어도 영향 없는 이유 (재확인)

| 변경 사항                                | 프론트엔드 영향                                   |
| ---------------------------------------- | ------------------------------------------------- |
| 백엔드를 웹캠 방식에서 IMU 단독으로 전환 | **0줄 변경** (Path Preview만 추가 표시됨)         |
| 백엔드 카메라 FPS 변경 (30 ↔ 60)         | **0줄 변경** (WebSocket 60Hz 규약 유지)           |
| 위치 평활화 윈도우 변경 (백엔드)         | 영향 없음                                         |
| mock_server → 실 백엔드 전환             | `.env.development.local`의 VITE_WS_URL만 변경     |
| HSV 임계값 조정                          | 영향 없음                                         |
| 카메라 캘리브레이션 변경                 | 영향 없음                                         |
| coordTransform의 VISUAL_SCALE 튜닝       | 영향 0 (시각만 변경, 데이터 무손실)               |
| 통신 규약(CSV 필드 순서) 변경            | **반드시 동기 변경 필요** (그래서 절대 변경 금지) |

**프론트엔드는 백엔드 내부 구현을 몰라도 됩니다.** 그저 `00_DATA_PROTOCOL.md`에 약속된 형식의 데이터가 들어오면 그대로 시각화할 뿐입니다.
