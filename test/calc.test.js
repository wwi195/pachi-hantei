'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const c = require('../calc.js');
const near = (a, b, tol) => assert.ok(Math.abs(a - b) / b < tol, `${a} vs ${b}`);

test('グール：獲得71,300発以上はRUSH約1,198回に1回', () => near(1 / c.rushAtLeast('ghoul', 71300), 1197.8, 0.001));
test('超デカ：表示100,500発（実質93,800発）以上はRUSH約10,906回に1回', () => near(1 / c.rushAtLeast('chodeka', 93800), 10906, 0.001));
test('鬼がかり2：一撃コンプ（95,000発）はRUSH約36,587回に1回', () => near(1 / c.rushAtLeast('kishin2', 95000), 36587, 0.001));
test('初当たりの出玉以下なら確率1', () => assert.equal(c.rushAtLeast('kishin2', 1000), 1));
test('ハマり：チャージを数えるとレアになる', () => {
  near(c.hamariAtLeast('ghoul', 1000, false), Math.pow(1 - 1 / 399.9, 999), 1e-9);
  assert.ok(c.hamariAtLeast('ghoul', 1000, true) < c.hamariAtLeast('ghoul', 1000, false));
});
test('鬼がかり2はチャージなし（ON/OFFで同じ）', () => assert.equal(c.hamariAtLeast('kishin2', 800, true), c.hamariAtLeast('kishin2', 800, false)));
test('エヴァ15：RUSH突入約70%・継続約81%（スペック表記と一致）', () => {
  const r = c.MACHINES.eva15.rush;
  near(r.entries.reduce((s, e) => s + e.w, 0), 0.704, 0.002);
  near(1 - Math.pow(1 - r.stProb, r.stCount) * Math.pow(1 - r.extra.prob, r.extra.count), 0.81, 0.005);
});
test('エヴァ15：獲得30,000発以上はRUSH約98回に1回（モンテカルロ400万回と一致）', () => near(1 / c.rushAtLeast('eva15', 30000), 98.4, 0.01));
test('エヴァ15はシミュなし・チャージなし', () => { assert.equal(c.MACHINES.eva15.url, null); assert.equal(c.MACHINES.eva15.charge, 0); });
test('平均投資：グール一撃71,300発は約5,525万円分（RUSH約1,198回×RUSH1回あたり約784回転÷千円17回転）', () => near(c.avgYenUntil('ghoul', 'rush', 71300, false), 1197.8 * 399.9 / 0.51 / 17 * 1000, 0.002));
test('平均投資：ハマりは外れがn-1回続くまでの平均回転数（グール1000回転＝約4,478回転）', () => near(c.avgSpinsUntil('ghoul', 'hamari', 1000, false), 4478, 0.002));
test('金額の表示', () => { assert.equal(c.yenText(55250000), '約5,525万円'); assert.equal(c.yenText(350000000), '約3.5億円'); assert.equal(c.yenText(12345), '約1.2万円'); });
test('金額は万・億・兆・京で表示、1垓円以上は計測不能', () => { assert.equal(c.yenText(3.2e12), '約3.2兆円'); assert.equal(c.yenText(4.6e18), '約460京円'); assert.equal(c.yenText(1.4e9), '約14億円'); assert.equal(c.yenText(1e20), '計測不能'); assert.equal(c.yenText(Infinity), '計測不能'); });
