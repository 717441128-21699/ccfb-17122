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
// 精细看 360-420 和 640-700
for (const [lo, hi] of [[360, 420], [640, 700]] as const) {
  console.log(`\n${lo}-${hi}Hz:`);
  for (let f = lo; f <= hi; f += 5) {
    console.log(`  ${f}: |Z|=${mag(f).toExponential(2)} Re=${z(f).re.toExponential(2)} Im=${z(f).im.toExponential(2)}`);
  }
}
