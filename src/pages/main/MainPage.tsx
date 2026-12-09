import { useEffect, useRef, useState } from "react";
import {
	CartesianGrid,
	Line,
	LineChart,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import DebugOverlay from "../../components/DebugOverlay";
import SpinScene from "../../components/SpinScene";
import TrajectoryView from "../../components/TrajectoryView";
import { useBallSocket } from "../../hooks/useBallSocket";
import { useBallStore } from "../../stores/ballStore";

const GYRO_LIMIT_RPM = 333; // MPU6050 ±2000dps 물리적 측정 상한
const MAX_BUFFER_SAFETY = 3000; // 측정 중 무한정 쌓이는 것 방지용 안전 상한 (수동 시작/종료라 길이가 가변적)
const PASS_THRESHOLD_PERCENT = 10;
const RECORDS_STORAGE_KEY = "trackball_rpm_records";

type ViewMode = "table" | "3d" | "trajectory";

interface RpmTestRecord {
	timestamp: number;
	targetRpm: string;
	tachoRpm: number;
	gyroAvgRpm: number;
	errorPercent: number;
	pass: boolean;
}

// 흑백 인쇄에서도 구분되도록 선마다 마커 모양을 다르게 둔다
interface ChartDotProps {
	cx?: number;
	cy?: number;
	index?: number;
}
const triangleDot = ({ cx, cy, index }: ChartDotProps) =>
	cx == null || cy == null ? (
		<g key={index} />
	) : (
		<path key={index} d={`M${cx} ${cy - 5}l5 9h-10z`} fill="#6B7280" />
	);
const squareDot = ({ cx, cy, index }: ChartDotProps) =>
	cx == null || cy == null ? (
		<g key={index} />
	) : (
		<rect
			key={index}
			x={cx - 3.5}
			y={cy - 3.5}
			width={7}
			height={7}
			fill="#F97316"
		/>
	);
const dateTimeFmt = new Intl.DateTimeFormat("ko-KR", {
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hour12: false,
});

export default function MainPage() {
	useBallSocket();
	const [debugOpen, setDebugOpen] = useState(false);
	const rpm = useBallStore((s) => s.rpm);
	const [view, setView] = useState<ViewMode>("table");

	const bufferRef = useRef<number[]>([]);
	const measuringRef = useRef(false);
	const [measuring, setMeasuring] = useState(false);
	const [bufferSize, setBufferSize] = useState(0);
	const [bufferAvg, setBufferAvg] = useState(0);
	const [targetRpmInput, setTargetRpmInput] = useState("");
	const [tachoInput, setTachoInput] = useState("");
	const [records, setRecords] = useState<RpmTestRecord[]>(() => {
		try {
			const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
			return raw ? JSON.parse(raw) : [];
		} catch {
			return [];
		}
	});
	const fileInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		return useBallStore.subscribe(
			(s) => s.rpm,
			(r) => {
				if (!measuringRef.current) return;
				const buf = bufferRef.current;
				if (buf.length >= MAX_BUFFER_SAFETY) return;
				buf.push(r);
				setBufferSize(buf.length);
				setBufferAvg(buf.reduce((a, b) => a + b, 0) / buf.length);
			}
		);
	}, []);

	useEffect(() => {
		try {
			localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
		} catch {
			// 저장 공간 부족 등은 무시 — 로컬 백업은 best-effort
		}
	}, [records]);

	const saturated = rpm >= GYRO_LIMIT_RPM;
	const lastRecord = records[records.length - 1];

	const handleStartMeasuring = () => {
		bufferRef.current = [];
		setBufferSize(0);
		setBufferAvg(0);
		measuringRef.current = true;
		setMeasuring(true);
	};

	const handleStopMeasuring = () => {
		measuringRef.current = false;
		setMeasuring(false);
	};

	const handleRecord = () => {
		const tacho = parseFloat(tachoInput);
		if (Number.isNaN(tacho) || tacho <= 0 || !targetRpmInput) return;

		measuringRef.current = false;
		setMeasuring(false);

		const buf = bufferRef.current;
		const gyroAvg =
			buf.length > 0 ? buf.reduce((a, b) => a + b, 0) / buf.length : rpm;
		const errorPercent = (Math.abs(gyroAvg - tacho) / tacho) * 100;

		setRecords((prev) => [
			...prev,
			{
				timestamp: Date.now(),
				targetRpm: targetRpmInput,
				tachoRpm: tacho,
				gyroAvgRpm: gyroAvg,
				errorPercent,
				pass: errorPercent <= PASS_THRESHOLD_PERCENT,
			},
		]);

		bufferRef.current = [];
		setBufferSize(0);
		setBufferAvg(0);
		setTargetRpmInput("");
		setTachoInput("");
	};

	const handleExport = () => {
		const blob = new Blob([JSON.stringify(records, null, 2)], {
			type: "application/json",
		});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `rpm-records-${Date.now()}.json`;
		a.click();
		URL.revokeObjectURL(url);
	};

	const handleImportFile = (e: { target: HTMLInputElement }) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const parsed = JSON.parse(reader.result as string);
				if (!Array.isArray(parsed)) throw new Error("invalid format");
				if (
					records.length > 0 &&
					!window.confirm(
						`현재 ${records.length}건이 있습니다. 불러온 ${parsed.length}건으로 덮어쓸까요?`
					)
				) {
					return;
				}
				setRecords(parsed);
			} catch {
				window.alert("파일을 읽을 수 없습니다. JSON 형식을 확인하세요.");
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};

	const handleClearRecords = () => {
		if (
			!window.confirm(
				`측정 기록 ${records.length}건을 모두 삭제할까요? 되돌릴 수 없습니다.`
			)
		) {
			return;
		}
		setRecords([]);
	};

	const handleDeleteRecord = (target: RpmTestRecord, no: number) => {
		if (!window.confirm(`${no}번 기록을 삭제할까요?`)) return;
		setRecords((prev) => prev.filter((r) => r.timestamp !== target.timestamp));
	};

	const chartData = records.map((r, i) => ({
		idx: i + 1,
		targetRpm: Number(r.targetRpm) || undefined,
		gyroAvgRpm: r.gyroAvgRpm,
		tachoRpm: r.tachoRpm,
	}));

	return (
		<div className="min-h-screen w-screen bg-[#F7F8FA] text-gray-900">
			<header className="flex items-center justify-between border-b border-gray-200 bg-white px-8 py-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight">
						Ball Gyroscope RPM Monitor
					</h1>
					<p className="text-xs text-gray-500">
						자이로스코프 기반 회전 속도 측정 및 영상 실측 비교
					</p>
				</div>
				<div className="flex items-center gap-4">
					<span className="flex items-center gap-1.5 text-xs font-medium text-green-600">
						<span className="h-2 w-2 rounded-full bg-green-600" />
						SYSTEM ONLINE
					</span>
					<div className="flex gap-1 rounded-lg border border-gray-200 p-1 text-xs">
						<button
							type="button"
							onClick={() => setView("table")}
							className={`rounded-md px-3 py-1.5 font-medium transition ${
								view === "table"
									? "bg-blue-600 text-white"
									: "text-gray-500 hover:text-gray-900"
							}`}>
							표
						</button>
						<button
							type="button"
							onClick={() => setView("3d")}
							className={`rounded-md px-3 py-1.5 font-medium transition ${
								view === "3d"
									? "bg-blue-600 text-white"
									: "text-gray-500 hover:text-gray-900"
							}`}>
							3D 뷰
						</button>
						<button
							type="button"
							onClick={() => setView("trajectory")}
							className={`rounded-md px-3 py-1.5 font-medium transition ${
								view === "trajectory"
									? "bg-blue-600 text-white"
									: "text-gray-500 hover:text-gray-900"
							}`}>
							궤적
						</button>
					</div>
				</div>
			</header>

			{view === "table" && (
				<div className="p-6">
					{/* 실시간 RPM + KPI */}
					<div className="mb-4 grid grid-cols-5 gap-4">
						<div className="col-span-2 flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
							<div>
								<p className="text-xs font-medium tracking-wide text-gray-500">
									자이로스코프 RPM · 실시간
								</p>
								<p className="mt-1 tabular-nums">
									<span className="text-5xl font-bold">{rpm.toFixed(0)}</span>{" "}
									<span className="text-base font-medium text-gray-500">
										RPM
									</span>
								</p>
								<p className="mt-2 text-xs text-gray-500">
									측정 가능 범위: 0 ~ {GYRO_LIMIT_RPM} RPM (±2000 dps)
								</p>
							</div>
							<span
								className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 text-xs font-bold ${
									saturated
										? "border-red-100 text-red-600"
										: "border-green-100 text-green-600"
								}`}>
								{saturated ? "SATURATED" : "STABLE"}
							</span>
						</div>

						<div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
							<p className="text-xs font-medium tracking-wide text-gray-500">
								구간 화면 평균 RPM
							</p>
							<p className="mt-2 text-3xl font-bold tabular-nums">
								{lastRecord?.targetRpm || "-"}
							</p>
						</div>

						<div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
							<p className="text-xs font-medium tracking-wide text-gray-500">
								자이로 평균
							</p>
							<p className="mt-2 text-3xl font-bold tabular-nums">
								{lastRecord ? lastRecord.gyroAvgRpm.toFixed(0) : "-"}
							</p>
						</div>

						<div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
							<p className="text-xs font-medium tracking-wide text-gray-500">
								영상 실측
							</p>
							<p className="mt-2 text-3xl font-bold tabular-nums">
								{lastRecord ? lastRecord.tachoRpm.toFixed(0) : "-"}
							</p>
						</div>
					</div>

					<div className="mb-4 grid grid-cols-5 gap-4">
						{/* RPM 추이 그래프 */}
						<div className="col-span-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
							<div className="mb-3 flex items-center justify-between">
								<h2 className="text-sm font-bold">RPM 추이 그래프</h2>
								<div className="flex gap-3 text-[11px] text-gray-500">
									<span className="flex items-center gap-1">
										<svg width="20" height="10">
											<line
												x1="0"
												y1="5"
												x2="20"
												y2="5"
												stroke="#6B7280"
												strokeWidth="2.5"
												strokeDasharray="4 3"
											/>
											<path d="M10 1l4.5 8h-9z" fill="#6B7280" />
										</svg>
										구간 화면값
									</span>
									<span className="flex items-center gap-1">
										<svg width="20" height="10">
											<line
												x1="0"
												y1="5"
												x2="20"
												y2="5"
												stroke="#2563EB"
												strokeWidth="2"
											/>
											<circle cx="10" cy="5" r="3.5" fill="#2563EB" />
										</svg>
										센서 평균
									</span>
									<span className="flex items-center gap-1">
										<svg width="20" height="10">
											<line
												x1="0"
												y1="5"
												x2="20"
												y2="5"
												stroke="#F97316"
												strokeWidth="2"
											/>
											<rect
												x="6.5"
												y="1.5"
												width="7"
												height="7"
												fill="#F97316"
											/>
										</svg>
										영상 실측
									</span>
								</div>
							</div>
							<div className="h-64">
								<ResponsiveContainer width="100%" height="100%">
									<LineChart
										data={chartData}
										margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
										<CartesianGrid stroke="#f0f0f0" />
										<XAxis
											dataKey="idx"
											height={40}
											tick={{ fontSize: 11, fill: "#6B7280" }}
											label={{
												value: "측정 번호",
												position: "insideBottom",
												fontSize: 11,
												fill: "#6B7280",
											}}
										/>
										<YAxis
											tick={{ fontSize: 11, fill: "#6B7280" }}
											label={{
												value: "회전수 (RPM)",
												angle: -90,
												position: "insideLeft",
												fontSize: 11,
												fill: "#6B7280",
												style: { textAnchor: "middle" },
											}}
										/>
										<Tooltip labelFormatter={(v) => `측정 ${v}번`} />
										<ReferenceLine
											y={GYRO_LIMIT_RPM}
											stroke="#DC2626"
											strokeDasharray="4 4"
											label={{
												value: "333 RPM 한계",
												fontSize: 11,
												fill: "#DC2626",
											}}
										/>
										<Line
											type="linear"
											dataKey="gyroAvgRpm"
											name="센서 평균"
											stroke="#2563EB"
											strokeWidth={2}
											dot={{ r: 3.5, fill: "#2563EB" }}
										/>
										<Line
											type="linear"
											dataKey="tachoRpm"
											name="영상 실측"
											stroke="#F97316"
											strokeWidth={2}
											dot={squareDot}
										/>
										{/* 다른 선과 겹쳐도 보이도록 마지막(맨 위)에 그림 */}
										<Line
											type="linear"
											dataKey="targetRpm"
											name="구간 화면값"
											stroke="#6B7280"
											strokeDasharray="4 3"
											strokeWidth={2.5}
											dot={triangleDot}
										/>
									</LineChart>
								</ResponsiveContainer>
							</div>
						</div>

						{/* 측정 기록하기 + 최근 측정 결과 */}
						<div className="col-span-2 flex flex-col gap-4">
							<div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
								<h2 className="text-sm font-bold">측정 기록하기</h2>
								<p className="mt-1 text-xs text-gray-500">
									드릴 속도를 잡고 "측정 시작" → 안정되면 "측정 종료" → 영상
									실측값 입력 후 기록하세요.
								</p>

								<div className="mt-3 flex items-center gap-2">
									{!measuring ? (
										<button
											type="button"
											onClick={handleStartMeasuring}
											className="flex-1 rounded-lg border border-blue-600 py-2 text-sm font-bold text-blue-600 transition hover:bg-blue-50">
											측정 시작
										</button>
									) : (
										<button
											type="button"
											onClick={handleStopMeasuring}
											className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-bold text-white transition hover:bg-red-700">
											측정 종료
										</button>
									)}
								</div>
								<p className="mt-2 text-[11px] text-gray-400">
									{measuring
										? `측정 중... ${bufferSize}개 샘플, 현재 평균 ${bufferAvg.toFixed(1)} RPM`
										: bufferSize > 0
											? `측정 완료: ${bufferSize}개 샘플, 평균 ${bufferAvg.toFixed(1)} RPM`
											: "측정 시작을 누르면 샘플 수집이 시작됩니다"}
								</p>

								<label
									htmlFor="target-rpm-input"
									className="mt-4 block text-xs font-medium text-gray-500">
									구간 화면 평균 RPM (필수 · 드릴 설정값)
								</label>
								<input
									id="target-rpm-input"
									type="number"
									value={targetRpmInput}
									onChange={(e) => setTargetRpmInput(e.target.value)}
									placeholder="예: 300"
									className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-lg outline-none focus:border-blue-600"
								/>

								<label
									htmlFor="tacho-input"
									className="mt-3 block text-xs font-medium text-gray-500">
									영상 실측 RPM (필수 · 오차 계산 기준)
								</label>
								<input
									id="tacho-input"
									type="number"
									value={tachoInput}
									onChange={(e) => setTachoInput(e.target.value)}
									placeholder="RPM 입력"
									className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-lg outline-none focus:border-blue-600"
								/>

								<button
									type="button"
									onClick={handleRecord}
									disabled={!tachoInput || !targetRpmInput || measuring}
									className="mt-4 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-40">
									기록하기
								</button>
								{measuring && (
									<p className="mt-1 text-[11px] text-red-500">
										측정을 종료한 후 기록할 수 있습니다
									</p>
								)}
							</div>

							<div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
								<h2 className="text-sm font-bold">최근 측정 결과</h2>
								{lastRecord ? (
									<div className="mt-3 space-y-2 text-sm">
										<div className="flex justify-between">
											<span className="text-gray-500">구간 화면 평균 RPM</span>
											<span className="font-medium tabular-nums">
												{lastRecord.targetRpm || "-"} RPM
											</span>
										</div>
										<div className="flex justify-between">
											<span className="text-gray-500">자이로 RPM</span>
											<span className="font-medium tabular-nums">
												{lastRecord.gyroAvgRpm.toFixed(0)} RPM
											</span>
										</div>
										<div className="flex justify-between">
											<span className="text-gray-500">영상 실측 RPM</span>
											<span className="font-medium tabular-nums">
												{lastRecord.tachoRpm.toFixed(0)} RPM
											</span>
										</div>
										<div className="flex justify-between">
											<span className="text-gray-500">오차율</span>
											<span className="font-medium tabular-nums">
												{lastRecord.errorPercent.toFixed(2)}%
											</span>
										</div>
										<div className="flex items-center justify-between">
											<span className="text-gray-500">결과</span>
											<span
												className={`rounded-full px-2 py-0.5 text-xs font-bold ${
													lastRecord.pass
														? "bg-green-50 text-green-600"
														: "bg-red-50 text-red-600"
												}`}>
												{lastRecord.pass ? "PASS" : "FAIL"}
											</span>
										</div>
										<p className="pt-1 text-[11px] text-gray-400">
											{dateTimeFmt.format(lastRecord.timestamp)}
										</p>
									</div>
								) : (
									<p className="mt-3 text-sm text-gray-300">
										아직 기록된 측정값이 없습니다
									</p>
								)}
							</div>
						</div>
					</div>

					{/* 측정 기록 테이블 */}
					<div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
						<div className="mb-3 flex items-center justify-between">
							<h2 className="text-sm font-bold">측정 기록</h2>
							<div className="flex gap-2 text-xs">
								<button
									type="button"
									onClick={handleExport}
									disabled={records.length === 0}
									className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-40">
									내보내기
								</button>
								<button
									type="button"
									onClick={() => fileInputRef.current?.click()}
									className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-600 transition hover:bg-gray-50">
									불러오기
								</button>
								<button
									type="button"
									onClick={handleClearRecords}
									disabled={records.length === 0}
									className="rounded-md border border-red-300 px-3 py-1.5 font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-40">
									초기화
								</button>
								<input
									ref={fileInputRef}
									type="file"
									accept=".json"
									className="hidden"
									onChange={handleImportFile}
								/>
							</div>
						</div>
						<div className="max-h-72 overflow-y-auto">
							<table className="w-full border-collapse text-sm">
								<thead className="sticky top-0 bg-white">
									<tr className="border-b border-gray-200 text-left text-xs text-gray-500">
										<th className="pb-2 font-medium">No.</th>
										<th className="pb-2 font-medium">날짜 / 시간</th>
										<th className="pb-2 font-medium">구간 화면 평균 RPM</th>
										<th className="pb-2 font-medium">영상 실측 RPM</th>
										<th className="pb-2 font-medium">자이로 평균 RPM</th>
										<th className="pb-2 font-medium">오차율</th>
										<th className="pb-2 font-medium">결과</th>
										<th className="pb-2" />
									</tr>
								</thead>
								<tbody>
									{[...records].reverse().map((r, i) => (
										<tr key={r.timestamp} className="border-b border-gray-100">
											<td className="py-2.5">{records.length - i}</td>
											<td>{dateTimeFmt.format(r.timestamp)}</td>
											<td>{r.targetRpm || "-"}</td>
											<td>{r.tachoRpm.toFixed(0)}</td>
											<td>{r.gyroAvgRpm.toFixed(0)}</td>
											<td>{r.errorPercent.toFixed(2)}%</td>
											<td>
												<span
													className={`rounded-full px-2 py-0.5 text-xs font-bold ${
														r.pass
															? "bg-green-50 text-green-600"
															: "bg-red-50 text-red-600"
													}`}>
													{r.pass ? "PASS" : "FAIL"}
												</span>
											</td>
											<td className="text-right">
												<button
													type="button"
													onClick={() =>
														handleDeleteRecord(r, records.length - i)
													}
													className="rounded-md px-2 py-1 text-xs text-gray-400 transition hover:bg-red-50 hover:text-red-600">
													삭제
												</button>
											</td>
										</tr>
									))}
									{records.length === 0 && (
										<tr>
											<td
												colSpan={8}
												className="py-6 text-center text-gray-300">
												아직 기록된 측정값이 없습니다
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
					</div>

					{/* DEBUG */}
					<div className="mt-4 rounded-2xl border border-gray-200 bg-white shadow-sm">
						<button
							type="button"
							onClick={() => setDebugOpen((v) => !v)}
							className="flex w-full items-center justify-between px-5 py-3 text-xs font-medium text-gray-400">
							DEBUG
							<span>{debugOpen ? "▴" : "▾"}</span>
						</button>
						{import.meta.env.DEV && debugOpen && (
							<div className="relative h-28 border-t border-gray-100">
								<DebugOverlay />
							</div>
						)}
					</div>
				</div>
			)}

			{view === "trajectory" && <TrajectoryView />}

			{view === "3d" && (
				<div className="relative h-[calc(100vh-73px)] w-full">
					<SpinScene />
					<div className="absolute top-4 left-4 rounded-2xl border border-gray-200 bg-white/90 p-5 shadow-sm">
						<p className="text-xs font-medium tracking-wide text-gray-500">
							자이로스코프 RPM · 실시간
						</p>
						<p className="mt-1 tabular-nums">
							<span className="text-4xl font-bold">{rpm.toFixed(0)}</span>{" "}
							<span className="text-sm font-medium text-gray-500">RPM</span>
						</p>
						<span
							className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${
								saturated
									? "bg-red-50 text-red-600"
									: "bg-green-50 text-green-600"
							}`}>
							{saturated ? "SATURATED" : "STABLE"}
						</span>
					</div>
				</div>
			)}
		</div>
	);
}
