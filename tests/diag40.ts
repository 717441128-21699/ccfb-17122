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
const refine = (fv: number): number => {
  const zLo = z(fv - 6), zHi = z(fv + 6);
  if (zLo.im * zHi.im > 0) return fv;
  let lo = fv - 6, hi = fv + 6, yLo = zLo.im;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const ym = z(mid).im;
    if (yLo * ym <= 0) hi = mid; else { lo = mid; yLo = ym; }
  }
  return (lo + hi) / 2;
};
const valleys: number[] = [];
let m2 = mag(118), m1 = mag(120);
for (let f = 122; f <= 2000; f++) {
  const mc = mag(f);
  if (m1 < m2 && m1 <= mc) valleys.push(f - 1);
  m2 = m1; m1 = mc;
}
const refined = valleys.map(refine);
console.log('谷点 refine 后:', refined.map((f) => f.toFixed(1)).join(', '));
for (const a of refined) for (const b of refined) {
  if (b > a) {
    const err = Math.abs(b / a - 2);
    if (err < 0.4) console.log(`  ${a.toFixed(1)} → ${b.toFixed(1)} 比值=${(b / a).toFixed(3)} err=${err.toFixed(3)}`);
  }
}
