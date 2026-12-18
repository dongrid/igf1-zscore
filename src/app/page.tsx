"use client";

import { useState, useMemo, useRef } from "react";
import AppShell from "@/components/AppShell";
import Igf1Chart from "@/components/Igf1Chart";
import type { ChartPoint } from "@/components/Igf1Chart";
import { getLMS, calcSDS, normalCDF, AGE_MAX, type Sex } from "@/lib/igf1";
import { SOGROYA_INTERVALS, SOGROYA_DOSE, type SogroyaDisease } from "@/lib/sogroya";

const EXTRA_COLORS = ["#f97316", "#a855f7", "#14b8a6", "#ec4899", "#84cc16", "#ef4444"];

interface ExtraMeasurement {
  id: string;
  ageInputMode: "manual" | "date";
  ageYear: number;
  measureDate: string;
  igf1: string;
}

function sdsColor(sds: number): string {
  if (sds <= -2.0) return "text-amber-800 dark:text-amber-300";
  if (sds <= -1.0) return "text-amber-500 dark:text-amber-400";
  if (sds <= 1.0) return "text-slate-900 dark:text-white";
  if (sds <= 2.0) return "text-amber-500 dark:text-amber-400";
  return "text-amber-800 dark:text-amber-300";
}

function sdsInterpret(sds: number): string {
  if (sds <= -2.0) return "低値（−2 SD 以下）";
  if (sds <= -1.0) return "やや低値（−2〜−1 SD）";
  if (sds <= 1.0) return "正常範囲（±1 SD 以内）";
  if (sds <= 2.0) return "やや高値（+1〜+2 SD）";
  return "高値（+2 SD 以上）";
}

const inputCls =
  "field";

const inputSmCls =
  "field h-8 px-2 text-xs";

function parsePositive(s: string): number | null {
  if (s === "") return null;
  const n = parseFloat(s);
  return !isNaN(n) && n > 0 ? n : null;
}

function fmtSds(x: number): string {
  return `${x >= 0 ? "+" : ""}${x.toFixed(2)}`;
}

let idCounter = 0;
function newId() {
  return String(++idCounter);
}

export default function Home() {
  const [sex, setSex] = useState<Sex>("M");
  const [ageMode, setAgeMode] = useState<"simple" | "exact">("simple");
  const [ageYear, setAgeYear] = useState<number>(5);
  const [birthDate, setBirthDate] = useState<string>("");
  const [measureDate, setMeasureDate] = useState<string>(
    () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" })
  );
  const [igf1Input, setIgf1Input] = useState<string>("");
  const [extraMeasurements, setExtraMeasurements] = useState<ExtraMeasurement[]>([]);
  const [selectedPointLabel, setSelectedPointLabel] = useState<string>("1");
  const [sogroyaOn, setSogroyaOn] = useState(false);
  const [sogroyaDisease, setSogroyaDisease] = useState<SogroyaDisease>("GHD");

  const ageDecimal = useMemo((): number | null => {
    if (ageMode === "exact") {
      if (!birthDate) return null;
      const ms = new Date(measureDate).getTime() - new Date(birthDate).getTime();
      const days = ms / (1000 * 60 * 60 * 24);
      return Math.max(0, days / 365.25);
    }
    return ageYear;
  }, [ageMode, ageYear, birthDate, measureDate]);

  const ageOutOfRange = ageDecimal !== null && (ageDecimal < 0 || ageDecimal > AGE_MAX);

  const mainResult = useMemo(() => {
    const igf1 = parsePositive(igf1Input);
    if (igf1 === null || ageDecimal === null || ageOutOfRange)
      return { igf1, age: ageDecimal, sds: null, percentile: null, M: null, S: null, L: null };
    const { L, M, S } = getLMS(sex, ageDecimal);
    const sds = calcSDS(igf1, L, M, S);
    const percentile = normalCDF(sds) * 100;
    return { igf1, age: ageDecimal, sds, percentile, M, S, L };
  }, [igf1Input, ageDecimal, ageOutOfRange, sex]);

  function extraAge(em: ExtraMeasurement, bd: string): number {
    if (em.ageInputMode === "date" && bd && em.measureDate) {
      const ms = new Date(em.measureDate).getTime() - new Date(bd).getTime();
      return Math.max(0, ms / (1000 * 60 * 60 * 24 * 365.25));
    }
    return em.ageYear;
  }

  const extraPoints = useMemo((): ChartPoint[] => {
    return extraMeasurements.map((em, idx) => {
      const age = extraAge(em, birthDate);
      const igf1 = parsePositive(em.igf1);
      const inRange = age >= 0 && age <= AGE_MAX;
      const { L, M, S } = getLMS(sex, inRange ? age : 0);
      const sds = igf1 !== null && inRange ? calcSDS(igf1, L, M, S) : null;
      return {
        age,
        value: igf1,
        sds,
        label: String(idx + 2),
        color: EXTRA_COLORS[idx % EXTRA_COLORS.length],
      };
    });
  }, [extraMeasurements, birthDate, sex]);

  const selectedPointData = useMemo(() => {
    if (selectedPointLabel === "1") return null;
    const idx = parseInt(selectedPointLabel) - 2;
    const em = extraMeasurements[idx];
    if (!em) return null;
    const age = extraAge(em, birthDate);
    if (age < 0 || age > AGE_MAX) return null;
    const igf1 = parsePositive(em.igf1);
    const { L, M, S } = getLMS(sex, age);
    const sds = igf1 !== null ? calcSDS(igf1, L, M, S) : null;
    const percentile = sds !== null ? normalCDF(sds) * 100 : null;
    return { igf1, age, sds, percentile, M, S, L };
  }, [selectedPointLabel, extraMeasurements, birthDate, sex]);

  const displayResult = selectedPointData ?? mainResult;

  const focusNewId = useRef<string | null>(null);

  function addExtra() {
    const id = newId();
    focusNewId.current = id;
    setExtraMeasurements((prev) => {
      const last = prev[prev.length - 1];
      return [
        ...prev,
        {
          id,
          ageInputMode: birthDate ? "date" : "manual",
          ageYear: last?.ageYear ?? 5,
          measureDate: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }),
          igf1: last?.igf1 ?? "",
        },
      ];
    });
  }

  function removeExtra(id: string) {
    setExtraMeasurements((prev) => prev.filter((em) => em.id !== id));
  }

  function updateExtra(id: string, field: keyof Omit<ExtraMeasurement, "id">, value: string | number) {
    setExtraMeasurements((prev) => prev.map((em) => (em.id === id ? { ...em, [field]: value } : em)));
  }

  return (
    <AppShell title="IGF-I SDS計算" footer={<p>0〜77 歳 · 日本人 · 血中IGF-I濃度 · LMS法</p>} maxWidth="6xl">
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
        {/* Left: inputs */}
        <div className="flex flex-col gap-4">
          <div className="card">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">性別 / 年齢 / 測定値</p>

            {/* Sex toggle */}
            <div className="seg mb-3">
              {(["M", "F"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSex(s)}
                  aria-pressed={sex === s}
                >
                  {s === "M" ? "男児 / 男性" : "女児 / 女性"}
                </button>
              ))}
            </div>

            {/* Age mode toggle */}
            <div className="seg mb-3">
              {(["simple", "exact"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setAgeMode(mode)}
                  aria-pressed={ageMode === mode}
                >
                  {mode === "simple" ? "年齢で入力" : "生年月日から計算"}
                </button>
              ))}
            </div>

            {ageMode === "simple" ? (
              <div className="flex flex-col gap-1 min-w-0">
                <select value={ageYear} onChange={(e) => setAgeYear(Number(e.target.value))} className={inputCls}>
                  {Array.from({ length: AGE_MAX + 1 }, (_, y) => y).map((y) => (
                    <option key={y} value={y}>
                      {y} 歳
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div>
                  <label className="label">生年月日</label>
                  <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="label">採血日</label>
                  <input type="date" value={measureDate} onChange={(e) => setMeasureDate(e.target.value)} className={inputCls} />
                </div>
              </div>
            )}

            {ageDecimal === null && ageMode === "exact" && (
              <p className="mt-2 text-xs text-amber-500">生年月日を入力してください</p>
            )}
            {ageOutOfRange && <p className="mt-2 text-xs text-amber-700 font-medium">対象年齢範囲外です（0〜77 歳のみ）</p>}
            {ageDecimal !== null && !ageOutOfRange && ageMode === "exact" && (
              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500 text-right">
                満 {Math.floor(ageDecimal)} 歳（{ageDecimal.toFixed(2)} 歳）で参照
              </p>
            )}

            {/* IGF-1 input 1 */}
            <div className="mt-4">
              {extraMeasurements.length > 0 && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-block w-3 h-3 rounded-full flex-shrink-0 bg-blue-500" />
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">測定値 1</span>
                </div>
              )}
              <label className="label">血中 IGF-I (ng/mL)</label>
              <input
                type="number"
                value={igf1Input}
                onChange={(e) => setIgf1Input(e.target.value)}
                placeholder="150"
                step={1}
                min={0}
                className={inputCls}
              />
            </div>

            {/* Extra measurements */}
            {extraMeasurements.map((em, idx) => {
              return (
                <div key={em.id} className="flex flex-col gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: EXTRA_COLORS[idx % EXTRA_COLORS.length] }}
                      />
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">測定値 {idx + 2}</span>
                    </div>
                    <button
                      onClick={() => removeExtra(em.id)}
                      className="text-xs text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                    >
                      削除
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {(["manual", "date"] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => updateExtra(em.id, "ageInputMode", mode)}
                        className={`text-xs px-2 py-0.5 rounded transition-colors ${
                          em.ageInputMode === mode
                            ? "bg-accent-soft text-accent font-medium"
                            : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        }`}
                      >
                        {mode === "manual" ? "年齢" : "採血日"}
                      </button>
                    ))}
                  </div>
                  {em.ageInputMode === "manual" ? (
                    <select
                      value={em.ageYear}
                      onChange={(e) => updateExtra(em.id, "ageYear", Number(e.target.value))}
                      className={inputSmCls}
                    >
                      {Array.from({ length: AGE_MAX + 1 }, (_, y) => y).map((y) => (
                        <option key={y} value={y}>
                          {y} 歳
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div>
                      <label className="label">採血日</label>
                      <input
                        type="date"
                        value={em.measureDate}
                        onChange={(e) => updateExtra(em.id, "measureDate", e.target.value)}
                        className={inputSmCls}
                        ref={(el) => {
                          if (el && focusNewId.current === em.id) {
                            el.focus();
                            focusNewId.current = null;
                          }
                        }}
                      />
                      {!birthDate && <p className="text-xs text-amber-500 mt-1">上部で生年月日を入力してください</p>}
                      {birthDate && em.measureDate && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 text-right">
                          満 {Math.floor(extraAge(em, birthDate))} 歳
                        </p>
                      )}
                    </div>
                  )}
                  <div>
                    <label className="label">IGF-I (ng/mL)</label>
                    <input
                      type="number"
                      value={em.igf1}
                      onChange={(e) => updateExtra(em.id, "igf1", e.target.value)}
                      placeholder="150"
                      step={1}
                      min={0}
                      className={inputSmCls}
                    />
                  </div>
                </div>
              );
            })}

            <button
              onClick={addExtra}
              disabled={extraMeasurements.length >= 6}
              className="mt-4 w-full py-2 rounded-lg text-xs font-medium text-accent border border-accent hover:bg-accent-soft disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              + 測定値を追加（経時変化）
            </button>
          </div>

          <div className="card">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={sogroyaOn}
                onChange={(e) => setSogroyaOn(e.target.checked)}
                className="h-4 w-4 accent-accent-fill"
              />
              ソグルーヤ補充中
            </label>
            {sogroyaOn && (
              <div className="seg mt-3">
                {(["GHD", "SGA", "Noonan"] as const).map((d) => (
                  <button key={d} onClick={() => setSogroyaDisease(d)} aria-pressed={sogroyaDisease === d}>
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: chart + result */}
        <div className="flex flex-col gap-4">
          <div className="card">
            <p className="card-title mb-3">血中IGF-I 標準曲線</p>

            {/* SDS display */}
            {displayResult.sds !== null && (
              <div
                className={`mb-3 rounded-xl px-4 py-3 flex items-center justify-between ${
                  Math.abs(displayResult.sds) >= 2.0
                    ? "bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30"
                    : "bg-slate-50 dark:bg-slate-950"
                }`}
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    SDS（標準偏差スコア）
                    {extraMeasurements.length > 0 ? `（測定値 ${selectedPointLabel}）` : ""}
                  </p>
                  <p className={`text-2xl font-bold tabular-nums ${sdsColor(displayResult.sds)}`}>
                    {displayResult.sds >= 0 ? "+" : ""}
                    {displayResult.sds.toFixed(2)}
                  </p>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{sdsInterpret(displayResult.sds)}</p>
                  {displayResult.percentile !== null && (
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                      パーセンタイル: {displayResult.percentile.toFixed(1)} %ile
                    </p>
                  )}
                </div>
                <div className="text-right text-xs text-slate-400 dark:text-slate-500 font-mono">
                  {displayResult.M !== null && <p>Median = {displayResult.M.toFixed(0)} ng/mL</p>}
                  {displayResult.L !== null && displayResult.S !== null && (
                    <>
                      <p>L = {displayResult.L.toFixed(3)}</p>
                      <p>S = {displayResult.S.toFixed(3)}</p>
                    </>
                  )}
                </div>
              </div>
            )}

            <Igf1Chart
              sex={sex}
              ageYears={ageDecimal ?? null}
              measuredValue={mainResult.igf1 ?? null}
              sds={mainResult.sds}
              additionalPoints={extraPoints}
              onPointClick={setSelectedPointLabel}
              selectedLabel={selectedPointLabel}
            />

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                年齢は満年齢（整数、切り捨て）でL,M,S値を参照します。年齢・性別により基準値が大きく異なるため、思春期前後の判定には注意してください。
              </p>
            </div>
          </div>

          {sogroyaOn && (
            <div className="card">
              <p className="card-title mb-1">IGF-I平均値の推定（ソグルーヤ・{sogroyaDisease}）</p>
              {displayResult.sds === null || displayResult.igf1 === null ? (
                <p className="text-xs text-slate-400 dark:text-slate-500">IGF-I を入力すると投与後の時間ごとの換算値を表示します</p>
              ) : (
                <>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    {extraMeasurements.length > 0 ? `測定値 ${selectedPointLabel}：` : "実測 "}
                    {displayResult.igf1} ng/mL、SDS {fmtSds(displayResult.sds)}
                  </p>
                  {displayResult.age !== null && displayResult.age > 18 && (
                    <p className="note-warn mb-2">表は小児のデータです（18歳以下）</p>
                  )}
                  <div className="overflow-x-auto">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th className="text-left">投与後</th>
                          {sogroyaDisease === "GHD" && <th className="text-right">濃度で換算 → SDS</th>}
                          <th className="text-right">SDSで換算（90%予測区間）</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SOGROYA_INTERVALS.map((iv) => {
                          const adj = iv.sds[sogroyaDisease];
                          if (adj === null || iv.ratio === null) {
                            return (
                              <tr key={iv.label} className="bg-slate-50 dark:bg-slate-800/40">
                                <td className="whitespace-nowrap">{iv.label}</td>
                                <td colSpan={sogroyaDisease === "GHD" ? 2 : 1} className="text-right text-slate-500 dark:text-slate-400">
                                  補正なし（実測のまま）
                                </td>
                              </tr>
                            );
                          }
                          const conv = displayResult.igf1! * iv.ratio;
                          const convSds =
                            displayResult.L !== null && displayResult.M !== null && displayResult.S !== null
                              ? calcSDS(conv, displayResult.L, displayResult.M, displayResult.S)
                              : null;
                          const addSds = displayResult.sds! + adj.add;
                          return (
                            <tr key={iv.label}>
                              <td className="whitespace-nowrap">{iv.label}</td>
                              {sogroyaDisease === "GHD" && (
                                <td className="text-right whitespace-nowrap">
                                  <span className="text-slate-500 dark:text-slate-400 text-xs mr-2">
                                    ×{iv.ratio} = {conv.toFixed(0)} ng/mL
                                  </span>
                                  {convSds !== null && <span className={`font-semibold ${sdsColor(convSds)}`}>{fmtSds(convSds)}</span>}
                                </td>
                              )}
                              <td className="text-right whitespace-nowrap">
                                <span className={`font-semibold ${sdsColor(addSds)}`}>{fmtSds(addSds)}</span>
                                <span className="text-slate-500 dark:text-slate-400 text-xs ml-1">（±{adj.pi.toFixed(1)}）</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                {sogroyaDisease === "GHD"
                  ? "Kildemoes 2023 Table 2（REAL 3・REAL 4、思春期前の小児GHD、0.16 mg/kg/週）。"
                  : `ノボ ノルディスク「ソグルーヤ IGF-1 SDS 補正計算ツール」（${SOGROYA_DOSE[sogroyaDisease]}）。濃度の係数はありません。`}
                定常状態（2回目の投与以降）の値です。49〜72時間・145〜168時間は誤差が大きく、境目の判断は投与4日後（97〜120時間）の再検で。規制当局に承認された臨床ツールではありません。
              </p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
