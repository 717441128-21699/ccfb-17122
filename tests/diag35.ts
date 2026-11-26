import { inputImpedance, FluteGeometry, Hole, BoreSample, findResonances } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const mk = (bore: BoreSample[]): FluteGeometry => ({
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i <= 3 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
});
const uni = mk([{ x: 0, r: r0 }, { x: L, r: r0 }]);
const z = (f: number) => inputImpedance(uni, f);
const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
// 列出所有 |Z| 局部最小
const mins: number[] = [];
let m2 = mag(118), m1 = mag(120);
for (let f = 122; f <= 1600; f++) {
  const mc = mag(f);
  if (m1 < m2 && m1 <= mc) mins.push(f - 1);
  m2 = m1; m1 = mc;
}
console.log('匀径3开孔 |Z| 局部最小点:', mins.join(', '));
console.log('findResonances(4):', findResonances(uni, 4, 1600).map((r) => r.f.toFixed(1)).join(', '));
