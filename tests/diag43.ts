import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const g: FluteGeometry = {
  tubeLength: L,
  bore: [{ x: 0, r: r0 }, { x: L, r: r0 }],
  holes: [
    { id: 'b', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'm', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i <= 3 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
};
const z = (f: number) => inputImpedance(g, f);
const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
// 全频段 |Z| 谷，含低频
const mins: string[] = [];
let m2 = mag(118), m1 = mag(120);
for (let f = 122; f <= 2000; f++) {
  const mc = mag(f);
  if (m1 < m2 && m1 <= mc) mins.push(`${f - 1}(|Z|=${m1.toExponential(1)})`);
  m2 = m1; m1 = mc;
}
console.log('全谷:', mins.join(' | '));
// 单开孔对照（已知正确 ~490/810）
const g1: FluteGeometry = { ...g, holes: g.holes.map((h) => (h.id === 'h2' || h.id === 'h3' ? { ...h, state: 'closed' as const } : h)) };
const z1 = (f: number) => inputImpedance(g1, f);
const mag1 = (f: number) => Math.hypot(z1(f).re, z1(f).im);
const mins1: string[] = [];
let n2 = mag1(118), n1 = mag1(120);
for (let f = 122; f <= 2000; f++) {
  const mc = mag1(f);
  if (n1 < n2 && n1 <= mc) mins1.push(`${f - 1}(|Z|=${n1.toExponential(1)})`);
  n2 = n1; n1 = mc;
}
console.log('单开孔谷:', mins1.join(' | '));
