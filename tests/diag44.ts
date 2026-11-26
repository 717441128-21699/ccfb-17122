import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const mk = (rh: number): FluteGeometry => ({
  tubeLength: L,
  bore: [{ x: 0, r: r0 }, { x: L, r: r0 }],
  holes: [
    { id: 'b', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'm', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034,
      radius: i === 3 ? rh : 0.0046,
      wall, state: (i === 3 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
});
for (const rh of [0.0034, 0.0058]) {
  const g = mk(rh);
  const z = (f: number) => inputImpedance(g, f);
  const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
  const mins: string[] = [];
  let m2 = mag(118), m1 = mag(120);
  for (let f = 122; f <= 2000; f++) { const mc = mag(f); if (m1 < m2 && m1 <= mc) mins.push(`${f - 1}(|Z|=${m1.toExponential(1)})`); m2 = m1; m1 = mc; }
  console.log(`rh=${(rh * 1000).toFixed(1)} 谷:`, mins.join(' | '));
}
