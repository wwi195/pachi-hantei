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
