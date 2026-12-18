'use strict';

// ---- 結果カード（X用の横長1枚）。鬼がかり2の card.js（12/18版）から描画部分をそのまま使う ----
// 画面のスクショではなく「自慢したくなる1枚」を描く：でかい数字＋何回に1回か＋上位◯%。
// 大連チャン・大ハマり・即当たりの直後に自動でカードを出し、1タップでXへ（共有画面は share.js を使う）。
// 各画面では ShareCard.button({...}) でボタンHTMLを作り、ShareCard.auto(key, {...}) で1回だけ自動表示する。
// opts: { kind: 'good'|'bad', big: '12連チャン', p: 発生率, unit: 'RUSH', sub: '獲得出玉 …', text: 投稿文 }

const CARD_AUTO_LIMIT = 0.1;   // 上位10%以内なら自動でカードを出す
const CARD_RANK_LIMIT = 0.5;   // 上位50%より下は「上位◯%」を書かない

// 上位◯% の数字部分（10%以上は整数、1%以上は小数1桁、それ未満は有効数字2桁）
function rankPctText(p) {
  const v = p * 100;
  if (v >= 10) return String(Math.round(v));
  if (v >= 1) return v.toFixed(1).replace(/\.0$/, '');
  // 2桁の有効数字。小さくても 1e-7 のような指数表記にしない
  const d = Math.min(20, Math.max(0, 1 - Math.floor(Math.log10(v))));
  return v.toFixed(d).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
}

// 1垓（京の1万倍）回に1回よりレア、または計算できない＝計測不能（それまでは万・億・兆・京で表示）
const MEASURE_LIMIT = 1e-20;
function unmeasurable(p) { return !(p >= MEASURE_LIMIT); }
// 1億未満はそのまま（36,587）、1億以上は億・兆・京（4.2京）
function bigNum(x, from = 1e8) {
  if (x < from) return Math.round(x).toLocaleString('ja-JP');
  const e = Math.floor(Math.log10(x) / 4) * 4;
  const v = x / Math.pow(10, e);
  return `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v).toLocaleString('ja-JP')}${['', '万', '億', '兆', '京'][e / 4]}`;
}

// 運のラベル（良い：神引き/豪運/強運、悪い：伝説級の不運/地獄ハマり/不運）
function luckLabel(p, kind) {
  const good = kind !== 'bad';
  if (p <= 0.001) return good ? '神引き' : '伝説級の不運';
  if (p <= 0.01) return good ? '豪運' : '地獄ハマり';
  if (p <= 0.1) return good ? '強運' : '不運';
  return '';
}

// 「上位2.1%の豪運」のような1行（上位50%より下は null）
function rankLine(p, kind) {
  if (unmeasurable(p)) return `計測不能の${luckLabel(0, kind)}`;
  if (p > CARD_RANK_LIMIT) return null;
  const label = luckLabel(p, kind);
  // 0.0001%より小さい％は読めないので「上位◯分の1」
  if (p < 1e-6) return `上位${bigNum(1 / p, 1e4)}分の1${label ? `の${label}` : ''}`;
  return `上位${rankPctText(p)}%${label ? `の${label}` : ''}`;
}

function onceInText(p, unit) {
  if (unmeasurable(p)) return '計測不能';
  return `${unit ? `${unit}` : ''}約${bigNum(1 / p)}回に1回`;
}

const ShareCard = (() => {
  const jobs = new Map();
  const shown = new Set();
  let seq = 0;

  const JP = "'Hiragino Kaku Gothic ProN','Hiragino Sans','Noto Sans JP','Yu Gothic','Meiryo',sans-serif";
  const NUM = "'Arial Black','Hiragino Kaku Gothic StdN','Hiragino Sans','Noto Sans JP','Yu Gothic',sans-serif";

  // 文字が幅に収まる大きさにする
  function fit(ctx, text, weight, size, family, maxW) {
    let s = size;
    ctx.font = `${weight} ${s}px ${family}`;
    while (ctx.measureText(text).width > maxW && s > 20) {
      s -= 4;
      ctx.font = `${weight} ${s}px ${family}`;
    }
    return s;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 1200×675（Xの横長）のカードを描く
  function draw(o) {
    const W = 1200;
    const H = 675;
    const good = o.kind !== 'bad';
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    // 背景：良い＝赤と金、悪い＝紺と青
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (good) { bg.addColorStop(0, '#1a0207'); bg.addColorStop(0.55, '#4a0614'); bg.addColorStop(1, '#14020a'); }
    else { bg.addColorStop(0, '#050a18'); bg.addColorStop(0.55, '#16224a'); bg.addColorStop(1, '#060914'); }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // 中央から広がる光
    const glow = ctx.createRadialGradient(W / 2, H * 0.44, 20, W / 2, H * 0.44, W * 0.55);
    glow.addColorStop(0, good ? 'rgba(255,190,60,.38)' : 'rgba(90,150,255,.32)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    // 放射線
    ctx.save();
    ctx.translate(W / 2, H * 0.44);
    ctx.fillStyle = good ? 'rgba(255,220,120,.06)' : 'rgba(150,190,255,.05)';
    for (let i = 0; i < 24; i++) {
      ctx.rotate(Math.PI / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, -40);
      ctx.lineTo(W, 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // 枠
    ctx.strokeStyle = good ? 'rgba(255,200,80,.7)' : 'rgba(140,180,255,.6)';
    ctx.lineWidth = 6;
    roundRect(ctx, 18, 18, W - 36, H - 36, 28);
    ctx.stroke();

    // ふかぼりちゃん（右下）と吹き出し。キャラがいるときは文字を左寄せの中央にする
    const face = o.faceImg;
    const cx = face ? 470 : W / 2;
    const mw = face ? 820 : W - 140;
    if (face) {
      const fh = 400;
      const fw = face.width * fh / face.height;
      const fx = W - 40 - fw;
      const fy = H - 92 - fh;
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,.85)';
      ctx.shadowBlur = 18;
      ctx.drawImage(face, fx, fy, fw, fh);
      ctx.restore();
      if (o.say) {
        ctx.font = `900 28px ${JP}`;
        const tw = ctx.measureText(o.say).width + 44;
        const bx = Math.min(W - 30 - tw, fx + fw / 2 - tw / 2);
        const by = fy - 74;
        roundRect(ctx, bx, by, tw, 58, 29);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx + tw / 2 - 12, by + 56);
        ctx.lineTo(bx + tw / 2 + 12, by + 56);
        ctx.lineTo(bx + tw / 2 + 4, by + 76);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(o.say, bx + tw / 2, by + 30);
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 上：機種名
    ctx.fillStyle = '#fff';
    ctx.font = `900 40px ${JP}`;
    ctx.fillText(`${o.machine} シミュレーター`, cx, 80);

    // でかい数字
    const big = o.big;
    const bs = fit(ctx, big, 900, 190, NUM, mw);
    ctx.font = `900 ${bs}px ${NUM}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = good ? '#3a0008' : '#020614';
    ctx.strokeText(big, cx, 255);
    const gold = ctx.createLinearGradient(0, 255 - bs / 2, 0, 255 + bs / 2);
    if (good) { gold.addColorStop(0, '#fff8d6'); gold.addColorStop(0.45, '#ffd23a'); gold.addColorStop(1, '#e08a00'); }
    else { gold.addColorStop(0, '#ffffff'); gold.addColorStop(0.5, '#bcd4ff'); gold.addColorStop(1, '#6f8fd8'); }
    ctx.shadowColor = good ? 'rgba(255,170,0,.8)' : 'rgba(90,150,255,.8)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = gold;
    ctx.fillText(big, cx, 255);
    ctx.shadowBlur = 0;

    // 上位◯%（バッジ）
    const rank = rankLine(o.p, o.kind);
    let y = o.extra ? 405 : 430;
    if (rank) {
      const rs = fit(ctx, rank, 900, 64, JP, mw - 100);
      ctx.font = `900 ${rs}px ${JP}`;
      const rw = ctx.measureText(rank).width + 80;
      roundRect(ctx, cx - rw / 2, y - 50, rw, 100, 50);
      ctx.fillStyle = good ? '#ffd23a' : '#d8e4ff';
      ctx.fill();
      ctx.fillStyle = good ? '#4a0010' : '#0b1638';
      ctx.fillText(rank, cx, y + 3);
      y += 95;
    } else {
      y = 450;
    }
    // 何回に1回 ＋ 補足
    const lines = [];
    if (o.p <= CARD_RANK_LIMIT || unmeasurable(o.p)) lines.push(onceInText(o.p, o.unit));
    if (o.sub) lines.push(o.sub);
    ctx.fillStyle = '#fff';
    const ls = fit(ctx, lines.join('　'), 'bold', 38, JP, mw);
    ctx.font = `bold ${ls}px ${JP}`;
    ctx.fillText(lines.join('　'), cx, y);
    // 追加の1行（引くまでの平均投資など）
    if (o.extra) {
      ctx.fillStyle = good ? '#ffe28a' : '#bcd4ff';
      const es = fit(ctx, o.extra, 'bold', 34, JP, mw);
      ctx.font = `bold ${es}px ${JP}`;
      ctx.fillText(o.extra, cx, y + 50);
    }

    // 下：URLと挑戦の一言
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(24, H - 86, W - 48, 62);
    ctx.font = `bold 30px ${JP}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe28a';
    ctx.fillText(o.challenge || 'あなたも挑戦 →', 56, H - 55);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(o.urlText || '', W - 56, H - 55);
    return c;
  }

  // ふかぼりちゃんの表情：上位1%以内の大当たり＝ドヤ顔、大当たり＝わーい、ハマり＝驚き
  function faceFor(o) {
    if (o.kind === 'bad') return 'odoroki';
    return o.p > 0 && o.p <= 0.01 ? 'doya' : 'waai';
  }
  function sayFor(o) {
    const f = faceFor(o);
    if (f === 'odoroki') return 'ハマりすぎ…こわいです';
    if (f === 'doya') return 'ふかぼり、びっくりした';
    return 'すごいます！';
  }
  const faces = {};
  function loadFace(name) {
    if (!faces[name]) {
      faces[name] = new Promise((res) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => res(null); // 画像がなくてもカードは出す
        img.src = `chara/face-${name}.png`;
      });
    }
    return faces[name];
  }

  async function open(o) {
    if (typeof Share === 'undefined') return;
    const cfg = Share.config();
    const urlText = cfg.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const faceImg = await loadFace(faceFor(o));
    const canvas = draw({ ...o, machine: o.machine || cfg.machine, urlText, faceImg, say: faceImg ? sayFor(o) : '' });
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (blob) Share.openImages([blob], o.text);
  }

  // 押すとカードを出すボタンのHTML
  function button(o) {
    const id = ++seq;
    jobs.set(id, o);
    if (jobs.size > 30) jobs.delete(jobs.keys().next().value);
    return `<button class="share-btn card-btn" type="button" onclick="ShareCard.run(${id})">🏆 結果カードでXに投稿</button>`;
  }

  function run(id) {
    const o = jobs.get(id);
    if (o) open(o);
  }

  // 上位10%以内なら、同じ出来事につき1回だけ、少し待ってから自動で出す
  function auto(key, o) {
    if (!(o.p > 0) || o.p > CARD_AUTO_LIMIT || shown.has(key)) return;
    shown.add(key);
    setTimeout(() => open(o), 1200);
  }

  return { button, run, auto, open, draw };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { rankPctText, luckLabel, rankLine, onceInText, CARD_AUTO_LIMIT };
}
