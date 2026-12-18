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
    border: 17, // 回/千円（等価）
    rushPerSpin: (0.5 + 0.01) / 399.9, // 図柄揃い50%＋チャージ1%でRUSH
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
    border: 31,
    rushPerSpin: 1 / 999.9, // 図柄揃いはすべてRUSH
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
    border: 16.5,
    rushPerSpin: 0.704 / 319.7, // 引き戻し込み約70.4%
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
    border: 16.1,
    rushPerSpin: 0.55 / 349.9, // 3000直行10%＋1500→RUSH45%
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

// それを引くまでに回す平均の回転数（千円あたりの回転数＝ボーダーで金額にする）
//   RUSH：その一撃はRUSH 1/p 回に1回 → RUSHは rushPerSpin で来る
//   ハマり：n回転以上のハマり＝外れが n-1 回続く。それが初めて起きるまでの平均回転数
function avgSpinsUntil(machineId, kind, value, countCharge) {
  const m = MACHINES[machineId];
  if (kind === 'rush') return 1 / (rushAtLeast(machineId, value) * m.rushPerSpin);
  const h = m.hit + (countCharge ? m.charge : 0);
  const k = Math.max(0, value - 1);
  const qk = Math.exp(k * Math.log1p(-h));
  return (1 - qk) / (h * qk);
}
function avgYenUntil(machineId, kind, value, countCharge) {
  return avgSpinsUntil(machineId, kind, value, countCharge) / MACHINES[machineId].border * 1000;
}
// 大きい数を万・億・兆・京で表す（1京の1万倍＝1垓以上は calc 側で計測不能にする）
const JP_UNITS = ['', '万', '億', '兆', '京'];
const JP_LIMIT = 1e20;
function jpNum(x, minExp = 4) {
  if (!(x < JP_LIMIT)) return null;
  const e = Math.floor(Math.log10(Math.max(x, 1)) / 4) * 4;
  if (e < minExp) return Math.round(x).toLocaleString('ja-JP');
  const v = x / Math.pow(10, e);
  return `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v).toLocaleString('ja-JP')}${JP_UNITS[e / 4]}`;
}
// 金額の表示（約1.2万円／約5,525万円／約14億円／約3.2兆円）
function yenText(y) {
  if (y < 1e4) return `約${(Math.round(y / 100) * 100).toLocaleString('ja-JP')}円`;
  const t = jpNum(y);
  return t ? `約${t}円` : '計測不能';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MACHINES, rushAtLeast, hamariAtLeast, avgSpinsUntil, avgYenUntil, yenText, jpNum, JP_LIMIT };
}
