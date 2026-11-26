import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const mk = (openCount: number): FluteGeometry => ({
  tubeLength: L,
  bore: [{ x: 0, r: r0 }, { x: L, r: r0 }],
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i <= openCount ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
});
for (const cnt of [1, 3]) {
  const g = mk(cnt);
  const z = (f: number) => inputImpedance(g, f);
  const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
  const mins: string[] = [];
  let m2 = mag(118), m1 = mag(120);
  for (let f = 122; f <= 2000; f++) {
    const mc = mag(f);
    if (m1 < m2 && m1 <= mc) mins.push(`${f - 1}(|Z|=${m1.toExponential(1)},Re=${z(f - 1).re.toExponential(1)})`);
    m2 = m1; m1 = mc;
  }
  console.log(`开${cnt}孔 谷:`, mins.join(' | '));
}
