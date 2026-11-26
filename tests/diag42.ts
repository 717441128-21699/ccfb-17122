import { inputImpedance, FluteGeometry, Hole, BoreSample, findResonances } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
// 干净光管：仅吹孔
const clean: FluteGeometry = {
  tubeLength: L,
  bore: [{ x: 0, r: r0 }, { x: L, r: r0 }],
  holes: [
    { id: 'b', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
  ],
};
console.log('干净光管:', findResonances(clean, 3).map((r) => `${r.f.toFixed(1)}(阶${r.order})`).join(', '));
const z = (f: number) => inputImpedance(clean, f);
const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
const mins: number[] = [];
let m2 = mag(118), m1 = mag(120);
for (let f = 122; f <= 1600; f++) { const mc = mag(f); if (m1 < m2 && m1 <= mc) mins.push(f - 1); m2 = m1; m1 = mc; }
console.log('干净管 |Z| 谷:', mins.join(', '));
