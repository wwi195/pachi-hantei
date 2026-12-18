'use strict';

// ふかぼり判定：実戦の結果が「何回に1回か」を計算する（DOMに依存しない）
// 各機種の数値は、それぞれのシミュレーター（logic.js）と同じ。

// RUSH 1回の当たりの振り分け（actual＝獲得出玉＝実質）
//   stProb：ST・電サポ中の1回転の当選確率、stCount：その回数（当たるとリセット）
//   hits：当たったときの振り分け（actual 0 は再始動など出玉なし）
//   entries：RUSHに入るときの初当たりの出玉（RUSHの一撃に含める）
const MACHINES = {
  ghoul: {
    name: 'e東京喰種',
    url: 'https://ghoul.pachi-fukabori.com/',
    hit: 1 / 399.9,
    charge: 1 / 399.9,
    hitLabel: '図柄揃い',
    rush: {
      stProb: 1 / 95.3,
      stCount: 130,
      hits: [{ w: 0.97, actual: 2800 }, { w: 0.03, actual: 5600 }],
      // 図柄揃い→50%でRUSH（1500＝実質1400）、チャージ→1%でRUSH（300＝実質280）
      entries: [{ w: (1 / 399.9) * 0.5, actual: 1400 }, { w: (1 / 399.9) * 0.01, actual: 280 }],
    },
  },
  chodeka: {
    name: 'e東京喰種 超デカ',
    url: 'https://ghouldeka.pachi-fukabori.com/',
    hit: 1 / 999.9,
    charge: 1 / 538.3,
    hitLabel: '図柄揃い',
    rush: {
      stProb: 1 / 7.7,
      stCount: 5,
      // 当たりはすべて3000（実質2800）→ 50%ループで上乗せ3000（実質2800）ずつ
      hits: Array.from({ length: 40 }, (_, i) => ({ w: Math.pow(0.5, i + 1), actual: 2800 * (i + 1) })),
      entries: [{ w: 1, actual: 7000 }], // 7500 PREMIUM（実質7000）
    },
  },
  eva15: {
    name: 'エヴァ15 未来への咆哮',
    url: null, // シミュレーターなし
    hit: 1 / 319.7,
    charge: 0,
    hitLabel: '大当たり',
    rush: {
      stProb: 1 / 99.4,
      stCount: 163,
      extra: { prob: 1 / 319.7, count: 4 }, // ST終了後の残保留4個での引き戻し
      hits: [{ w: 1, actual: 1400 }], // 右打ち中はオール1500（実質1400）
      // ヘソ：10R+ST 3%（実質1400）、3R+ST 56%（実質420）、
      // 3R通常 41%（実質420）→ 時短100回＋残保留4個で引き戻し（1/319.7）→ 1500（実質1400）でST
      entries: [
        { w: 0.03, actual: 1400 },
        { w: 0.56, actual: 420 },
        { w: 0.41 * (1 - Math.pow(1 - 1 / 319.7, 104)), actual: 420 + 1400 },
      ],
    },
  },
  kishin2: {
    name: 'リゼロ鬼がかり2',
    url: 'https://rezero-oni2.pachi-fukabori.com/',
    hit: 1 / 349.9,
    charge: 0,
    hitLabel: '大当たり',
    rush: {
      stProb: 1 / 99.9,
      stCount: 144,
      hits: [{ w: 0.25, actual: 5600 }, { w: 0.55, actual: 1400 }, { w: 0.06, actual: 280 }, { w: 0.14, actual: 0 }],
      // 3000直行（実質2800）10%、1500（実質1400）→RUSH突入50%
      entries: [{ w: 0.10, actual: 2800 }, { w: 0.90 * 0.5, actual: 1400 }],
    },
  },
};

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

// RUSH 1回（初当たりの出玉込み）で獲得出玉が balls 以上になる確率
function rushAtLeast(machineId, balls) {
  const r = MACHINES[machineId].rush;
  const miss = Math.pow(1 - r.stProb, r.stCount) * (r.extra ? Math.pow(1 - r.extra.prob, r.extra.count) : 1);
  const q = 1 - miss; // STで1回以上当たる＝継続
  const all = [...r.hits, ...r.entries].map((x) => x.actual).filter((x) => x > 0);
  const g = all.reduce(gcd);
  const w0 = r.hits.filter((h) => h.actual === 0).reduce((s, h) => s + h.w, 0);
  const pos = r.hits.filter((h) => h.actual > 0).map((h) => ({ w: h.w, u: h.actual / g }));
  const entrySum = r.entries.reduce((s, e) => s + e.w, 0);
  const need = (e) => Math.max(0, Math.ceil((balls - e.actual) / g));
  const maxN = Math.max(...r.entries.map(need));
  const A = new Float64Array(maxN + 1);
  const a = (n) => (n <= 0 ? 1 : A[n]);
  for (let n = 1; n <= maxN; n++) {
    let s = 0;
    for (const h of pos) s += h.w * a(n - h.u);
    A[n] = q * s / (1 - q * w0);
  }
  return r.entries.reduce((s, e) => s + (e.w / entrySum) * a(need(e)), 0);
}

// 初当たりまで n 回転以上ハマる確率（n回転目で当たった＝直前の n-1 回転が外れ）
function hamariAtLeast(machineId, spins, countCharge) {
  const m = MACHINES[machineId];
  const p = m.hit + (countCharge ? m.charge : 0);
  return Math.exp((spins - 1) * Math.log1p(-p));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MACHINES, rushAtLeast, hamariAtLeast };
}
