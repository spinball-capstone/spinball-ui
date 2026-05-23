# 📡 백엔드 ↔ 프론트엔드 통신 규약

> **이 문서는 백엔드/프론트엔드 모두가 따라야 하는 통신 규약입니다.**
> 이 규약이 변경되면 디스코드 전체 공지 후 모든 담당자가 코드를 동기화해야 합니다.

---

## 1. 전체 아키텍처

```
[Smart Ball (ESP32 + MPU6050)]
        │  UDP (100Hz)
        ▼
[Backend (Python / FastAPI)]
   ├─ IMU 수신 모듈
   ├─ (선택) 비전 처리 모듈
   ├─ 융합 / 시뮬레이션 모듈
   └─ WebSocket 송신 모듈
        │  WebSocket (60Hz)
        ▼
[Frontend (React + Three.js)]
   ├─ WebSocket 수신
   ├─ useRef 데이터 저장
   └─ useFrame 3D 렌더링
```

---

## 2. WebSocket 연결 정보

| 항목 | 값 |
|---|---|
| 프로토콜 | `ws://` (개발), `wss://` (배포 시) |
| 호스트 | `localhost` (개발 시) |
| 포트 | `8000` |
| 경로 | `/stream` |
| 전체 URL 예시 | `ws://localhost:8000/stream` |

프론트엔드 측 연결 코드:
```javascript
const ws = new WebSocket('ws://localhost:8000/stream');
```

---

## 3. 메시지 포맷 — CSV (쉼표 구분 문자열)

JSON이 아닌 **CSV 문자열**을 사용합니다. 이유는 아두이노 시리얼 통신처럼 직관적이고, 파싱 속도가 빠르며, 데이터 크기가 작기 때문입니다.

### 3-1. 메시지 타입 헤더

모든 메시지는 **첫 글자(타입 식별자)**로 시작합니다.

| 헤더 | 의미 | 설명 |
|---|---|---|
| `T` | Telemetry | 정상 실시간 데이터 (60Hz로 들어옴) |
| `P` | Path Preview | 예측 궤적 (IMU 단독 모드 전용, RELEASE 시 1회) |
| `S` | Status Changed | 상태 변경 알림 (선택적) |
| `E` | Error | 에러 메시지 |

### 3-2. Telemetry 메시지 (T) — 핵심 데이터

**전송 주기:** 60Hz (16.6ms 간격)

**필드 순서 (절대 변경 금지):**

```
T,state,speed,rpm,qx,qy,qz,qw,x,y,z
```

| 인덱스 | 필드명 | 타입 | 단위 | 설명 |
|---|---|---|---|---|
| 0 | type | char | - | `T` 고정 |
| 1 | state | string | - | 상태: `READY` / `WIND_UP` / `FLYING` / `IMPACT` |
| 2 | speed | float | km/h | 공의 현재 속력 |
| 3 | rpm | float | RPM | 회전수 |
| 4 | qx | float | - | Quaternion x 성분 |
| 5 | qy | float | - | Quaternion y 성분 |
| 6 | qz | float | - | Quaternion z 성분 |
| 7 | qw | float | - | Quaternion w 성분 (스칼라) |
| 8 | x | float | m | 위치 x (월드 좌표계) |
| 9 | y | float | m | 위치 y (월드 좌표계) |
| 10 | z | float | m | 위치 z (월드 좌표계, 위쪽이 양수) |

**예시:**
```
T,FLYING,32.5,420,0.12,0.05,0.88,0.45,2.50,1.20,1.85
T,READY,0.0,0,0.000,0.000,0.000,1.000,0.00,0.00,1.50
T,IMPACT,0.0,0,0.000,0.000,0.000,1.000,7.20,0.30,0.00
```

### 3-3. Path Preview 메시지 (P) — IMU 단독 모드 전용

RELEASE 순간 백엔드가 시뮬레이션한 예측 궤적을 점선으로 미리 그리기 위한 메시지입니다.

**필드 순서:**

```
P,n,x1,y1,z1,x2,y2,z2,...,xn,yn,zn
```

| 필드 | 설명 |
|---|---|
| n | 궤적 점의 개수 |
| x_i, y_i, z_i | i번째 점의 좌표 |

**예시 (3개 점):**
```
P,3,0.00,0.00,1.50,3.50,0.10,2.10,7.00,0.20,1.20
```

> **참고:** 웹캠 모드에서는 이 메시지를 보내지 않습니다. 프론트엔드는 `P` 메시지가 안 와도 정상 동작해야 합니다.

### 3-4. Error 메시지 (E)

```
E,error_code,human_readable_message
```

예시:
```
E,IMU_TIMEOUT,IMU sensor not responding for 2 seconds
E,VISION_CALIB_MISSING,Camera calibration file not found
```

---

## 4. 좌표계 정의 (매우 중요)

### 4-1. 백엔드 측 (월드 좌표계, Z-up)

```
       z (위쪽)
       │
       │
       └──── x (던지는 방향, 정면)
      /
     /
    y (왼쪽)
```

- **원점:** 던지는 사람의 발 위치
- **x축:** 던지는 방향 (양수 = 앞)
- **y축:** 왼쪽 (양수 = 왼쪽)
- **z축:** 위쪽 (양수 = 위)
- **단위:** 미터 (m)

### 4-2. 프론트엔드 측 (Three.js, Y-up)

Three.js는 Y축이 위쪽인 좌표계를 사용합니다. 프론트엔드는 수신 시 좌표 변환을 해야 합니다.

```
       y (위쪽, Three.js)
       │
       │
       └──── x (오른쪽)
      /
     /
    z (앞, 사용자 쪽)
```

**변환 규칙:**
```javascript
// 백엔드 (x, y, z) Z-up  →  Three.js (x', y', z') Y-up
threeJsPosition.x = backend.x;      // x는 그대로 (단, 부호 확인 필요)
threeJsPosition.y = backend.z;      // 백엔드 z(위) → Three.js y
threeJsPosition.z = -backend.y;     // 백엔드 y(왼쪽) → Three.js -z

// Quaternion도 동일 규칙으로 변환
threeJsQuat.x = backend.qx;
threeJsQuat.y = backend.qz;
threeJsQuat.z = -backend.qy;
threeJsQuat.w = backend.qw;
```

---

## 5. Quaternion 순서 정의

**(qx, qy, qz, qw)** — 즉 **vector part가 먼저, scalar part(w)가 마지막**입니다.

Three.js, Unity 등 대부분의 게임 엔진이 이 순서를 따릅니다. 일부 수학 라이브러리는 `(w, x, y, z)` 순서를 쓰므로 백엔드에서 변환 시 주의해야 합니다.

```python
# Python ahrs 라이브러리는 (w, x, y, z) 순서
q = madgwick.updateIMU(...)  # [w, x, y, z]
# CSV 전송 시 순서 재배치
qx, qy, qz, qw = q[1], q[2], q[3], q[0]
```

---

## 6. 상태 머신 정의

| 상태 | 진입 조건 | 의미 |
|---|---|---|
| `READY` | 시스템 시작 시 / IMPACT 후 0.5초 경과 | 던지기 대기 상태, 공 정지 |
| `WIND_UP` | (선택) 가속도 변화량 > 0.5g | 와인드업 동작 감지 |
| `FLYING` | 가속도 크기 > 3g + 비전 위치 이동 > 0.3m | 공이 비행 중 |
| `IMPACT` | FLYING 중 가속도 크기 > 5g 재발생 | 충돌/착지 감지 |

> **문자열 대소문자 주의:** 정확히 위 표 그대로 사용. 예: `"FLYING"` (X: `"flying"`, `"Flying"`)

---

## 7. 단위 통일

| 항목 | 단위 |
|---|---|
| 위치 | 미터 (m) |
| 속도 | 시간당 킬로미터 (km/h) |
| 회전수 | RPM (분당 회전수) |
| 각속도 (내부 계산용) | 라디안/초 (rad/s) |
| 시간 | 초 (s) |
| Quaternion | 정규화된 단위 (norm = 1) |

---

## 8. 전송 주기

| 메시지 종류 | 주기 |
|---|---|
| Telemetry (T) | 60Hz (16.6ms) |
| Path Preview (P) | RELEASE 시 1회 |
| Status Changed (S) | 상태 변경 시 1회 |
| Error (E) | 에러 발생 시 1회 |

---

## 9. 목업 서버 (프론트엔드 선행 개발용)

프론트엔드는 백엔드 완성 전에 이 목업 서버로 개발을 시작할 수 있습니다.

```python
# mock_server.py
import asyncio
import math
import time
from fastapi import FastAPI, WebSocket

app = FastAPI()

@app.websocket("/stream")
async def stream(websocket: WebSocket):
    await websocket.accept()
    
    state = "READY"
    t_throw_start = None
    cycle_start = time.time()
    
    try:
        while True:
            now = time.time()
            elapsed_in_cycle = now - cycle_start
            
            # 8초 주기로 반복: 3초 대기 → 1.5초 비행 → 3.5초 대기
            if state == "READY":
                csv = "T,READY,0.0,0,0.000,0.000,0.000,1.000,0.00,0.00,1.50"
                if elapsed_in_cycle >= 3.0:
                    state = "FLYING"
                    t_throw_start = now
            
            elif state == "FLYING":
                t = now - t_throw_start
                
                # 포물선 궤적 (초기 속도 10m/s, 발사각 30도)
                v0 = 10.0
                angle = math.radians(30)
                x = v0 * math.cos(angle) * t
                y = 0.05 * math.sin(t * 8)  # 좌우 흔들림
                z = 1.5 + v0 * math.sin(angle) * t - 0.5 * 9.81 * t * t
                
                # Quaternion (Y축 기준 회전)
                spin_rate = 20.0  # rad/s
                a = spin_rate * t / 2
                qx, qy, qz, qw = 0.0, math.sin(a), 0.0, math.cos(a)
                
                speed = v0 * 3.6  # m/s → km/h
                rpm = spin_rate / (2 * math.pi) * 60
                
                csv = (
                    f"T,FLYING,{speed:.1f},{rpm:.0f},"
                    f"{qx:.3f},{qy:.3f},{qz:.3f},{qw:.3f},"
                    f"{x:.2f},{y:.2f},{z:.2f}"
                )
                
                if z <= 0 or t > 2.0:
                    state = "IMPACT"
            
            elif state == "IMPACT":
                csv = f"T,IMPACT,0.0,0,0.000,0.000,0.000,1.000,{x:.2f},{y:.2f},0.00"
                await websocket.send_text(csv)
                await asyncio.sleep(0.5)
                state = "READY"
                cycle_start = time.time()
                continue
            
            await websocket.send_text(csv)
            await asyncio.sleep(1/60)  # 60Hz
    
    except Exception as e:
        print(f"Client disconnected: {e}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

**실행 방법:**
```bash
pip install fastapi uvicorn
python mock_server.py
```

---

## 10. 변경 관리 룰

1. **이 문서의 어떤 필드든 변경하려면 디스코드 전체 공지 후 모든 담당자 승인 필요**
2. **변경 시 이 문서의 맨 위에 변경 이력 추가**
3. **필드 순서는 절대 변경 금지 — 추가는 맨 뒤에만**
4. **새 메시지 타입 추가는 새로운 헤더 글자로 (T, P, S, E 외)**

---

## 변경 이력

| 날짜 | 변경 내용 | 작성자 |
|---|---|---|
| 2025-XX-XX | 최초 작성 | - |
