import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const g: FluteGeometry = {
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i === 1 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
};
// 打印 Im 过零点（共振的物理定义）
let prev = inputImpedance(g, 150).im;
const zeros: number[] = [];
for (let f = 152; f <= 1600; f += 1) {
  const cur = inputImpedance(g, f).im;
  if (prev * cur < 0) zeros.push(f);
  prev = cur;
}
console.log('主模型 Im 过零:', zeros.join(', '));
// Re 谷
const reVals: number[] = [];
let p2 = inputImpedance(g, 150).re, p1 = inputImpedance(g, 152).re;
for (let f = 154; f <= 1600; f += 2) {
  const c0 = inputImpedance(g, f).re;
  if (p1 < p2 && p1 < c0) reVals.push(f - 2);
  p2 = p1; p1 = c0;
}
console.log('主模型 Re 谷:', reVals.join(', '));
