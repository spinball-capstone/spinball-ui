# trackball-ui

IMU 센서와 스테레오 카메라로 공의 회전수와 궤적을 측정하는 시스템의 웹 화면입니다.
백엔드는 [trackball-back](https://github.com/trackball-capstone/trackball-back) 저장소에 있습니다.

## 시스템 구성

```
MPU6050 ─I2C─ ESP32-C3 ─UDP(100Hz)─┐
                                   ├─ 백엔드(FastAPI) ─WebSocket─ 웹 화면(React)
웹캠 2대 (OpenCV 삼각측량) ─────────┘
```

- 회전수: 자이로 각속도로 계산. MPU6050 측정 상한은 ±2000°/s(약 333 RPM)
- 위치: 두 카메라에서 HSV 색 범위로 공을 찾고 삼각측량으로 3차원 좌표 계산

## 화면

| 탭 | 내용 |
|---|---|
| 표 | 실시간 RPM, 영상 실측값과 비교 기록, 오차율, 추이 그래프 |
| 3D 뷰 | 쿼터니언 기반 공 회전 표시 (333 RPM 이상이면 빨간색) |
| 궤적 | 측면·정면 2D 궤적, 예상 포물선, 이전 궤적 비교 |

## 데이터 형식

WebSocket `/stream`으로 CSV 한 줄씩 받습니다.

```
T,state,speed,rpm,qx,qy,qz,qw,x,y,z
```

- `state`: `READY` / `WIND_UP` / `FLYING` / `IMPACT`
- `speed`: km/h, `x,y,z`: m
- 좌표계: 백엔드는 x 던지는 방향, y 왼쪽, z 위쪽. 화면(Three.js)에서는 `(x, z, -y)`로 바꿔 그립니다.

## 결과

- 회전수: 42~306 RPM 구간 8회 측정, 영상 실측 대비 평균 오차 1.31%, 최대 2.37%
- 카메라 캘리브레이션: 재투영 오차 1.0018px, 책상 기준 복원 오차 RMS 1.30mm

## 실행

```bash
bun install
bun run dev
```

백엔드 주소는 `.env.development.local`에 지정합니다. 없으면 `ws://localhost:8000/stream`을 사용합니다.

```
VITE_WS_URL=ws://localhost:8000/stream
```

## 기술 스택

React 19, TypeScript, Vite, Three.js (React Three Fiber), Zustand, Recharts, Tailwind CSS

## 폴더 구조

```
src/
├─ components/   3D 장면, 공, 궤적, 회전 뷰
├─ hooks/        WebSocket 수신, 단축키
├─ pages/main/   메인 화면
├─ stores/       공 상태 저장소
├─ types/        데이터 타입
└─ utils/        좌표 변환
```
