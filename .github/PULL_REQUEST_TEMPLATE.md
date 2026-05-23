## 🛠️ 설명 (Description)

어떤 작업을 했는지 설명해주세요.

## 📄 설계 문서 (Design Document)

관련 설계 문서나 위키 페이지가 있다면 링크를 추가해주세요.
trackball/
├── index.html
├── package.json
├── bun.lock                          # bun lockfile
├── vite.config.ts
├── tailwind.config.ts                # v4에서는 선택적
├── tsconfig*.json
├── public/
└── src/
├── main.tsx                      # React 엔트리포인트
├── App.tsx                       # 최상위 컴포넌트
├── index.css                     # @import "tailwindcss";
├── components/
│   ├── Scene.tsx                 # <Canvas> 씬 전체
│   ├── Ball.tsx                  # 공 메시 + 회전/위치 적용
│   ├── TrajectoryLine.tsx        # 예측 궤적 점선
│   ├── Field.tsx                 # 야구장 환경
│   └── UIPanel.tsx               # 속도/RPM/상태 표시 (Tailwind)
├── hooks/
│   └── useBallSocket.ts          # WebSocket 연결 및 데이터 수신
├── stores/
│   └── ballStore.ts              # zustand 전역 데이터 저장소
├── utils/
│   └── coordTransform.ts         # 좌표계 변환 헬퍼
└── types/
└── ball.ts                   # 공통 타입 (BallState, Vec3, Quat)
## ✅ 테스트 계획 (Test Plan)

- 어떤 테스트를 수행했는지, 또는 수행할 예정인지 작성해주세요.
- 유닛 테스트, 통합 테스트, E2E 테스트 등
- 테스트 커버리지

## 📝 변경 사항 요약 (Summary)

- 주요 변경 사항 1
- 주요 변경 사항 2
- ...

## 🔗 관련 이슈 (Related Issues)

- Closes #이슈번호
- Related #이슈번호

## ☑️ 체크리스트 (Checklist)

- [ ] 코드가 프로젝트 코딩 컨벤션을 따릅니다.
- [ ] 테스트 코드가 작성되었고, 통과했습니다.
- [ ] 변경 사항에 대한 문서화가 완료되었습니다.
- [ ] 필요한 경우, 다른 팀원에게 리뷰를 요청했습니다.
- [ ] CI/CD 파이프라인이 성공했습니다.

## 👀 리뷰어를 위한 참고 사항 (Notes for Reviewers)

## ➕ 추가 정보 (Additional Information)