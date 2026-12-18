// ソグルーヤ（ソマプシタン）補充中の IGF-I 平均値（IGF-Iavg）の推定
//
// 濃度の係数・GHD の SDS 補正値:
//   Kildemoes RJ, et al. J Endocr Soc. 2023;7(11):bvad115. Table 2
//   （REAL 3・REAL 4、思春期前の小児 GHD、0.16 mg/kg/週、定常状態）
// SGA・Noonan の SDS 補正値:
//   ノボ ノルディスク ファーマ「ソグルーヤ IGF-1 SDS 補正計算ツール」（JP26SOM00160、2026年10月）
//   （0.24 mg/kg/週）。濃度の係数はない。
// 97〜120時間は補正なし。

export type SogroyaDisease = "GHD" | "SGA" | "Noonan";

export interface SogroyaInterval {
  label: string;
  /** 濃度に掛ける係数（GHD のみ）。null = 補正なし */
  ratio: number | null;
  /** 濃度の係数の CV（%） */
  ratioCv: number | null;
  /** SDS に足す値と 90% 予測区間。null = 補正なし */
  sds: Record<SogroyaDisease, { add: number; pi: number } | null>;
}

export const SOGROYA_INTERVALS: SogroyaInterval[] = [
  {
    label: "25〜48時間",
    ratio: 0.8,
    ratioCv: 9.0,
    sds: { GHD: { add: -0.8, pi: 0.5 }, SGA: { add: -0.7, pi: 0.3 }, Noonan: { add: -0.5, pi: 0.3 } },
  },
  {
    label: "49〜72時間",
    ratio: 0.7,
    ratioCv: 8.3,
    sds: { GHD: { add: -1.0, pi: 0.6 }, SGA: { add: -1.0, pi: 0.3 }, Noonan: { add: -0.9, pi: 0.4 } },
  },
  {
    label: "73〜96時間",
    ratio: 0.9,
    ratioCv: 7.4,
    sds: { GHD: { add: -0.5, pi: 0.4 }, SGA: { add: -0.7, pi: 0.4 }, Noonan: { add: -0.7, pi: 0.4 } },
  },
  {
    label: "97〜120時間",
    ratio: null,
    ratioCv: null,
    sds: { GHD: null, SGA: null, Noonan: null },
  },
  {
    label: "121〜144時間",
    ratio: 1.3,
    ratioCv: 10,
    sds: { GHD: { add: 0.7, pi: 0.4 }, SGA: { add: 0.7, pi: 0.3 }, Noonan: { add: 0.6, pi: 0.3 } },
  },
  {
    label: "145〜168時間",
    ratio: 1.6,
    ratioCv: 15,
    sds: { GHD: { add: 1.1, pi: 0.6 }, SGA: { add: 1.2, pi: 0.4 }, Noonan: { add: 1.1, pi: 0.5 } },
  },
];

export const SOGROYA_DOSE: Record<SogroyaDisease, string> = {
  GHD: "0.16 mg/kg/週",
  SGA: "0.24 mg/kg/週",
  Noonan: "0.24 mg/kg/週",
};
