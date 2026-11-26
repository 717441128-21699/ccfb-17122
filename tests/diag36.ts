import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const g: FluteGeometry = {
  tubeLength: L,
  bore: [{ x: 0, r: r0 }, { x: L, r: r0 }],
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i <= 3 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
};
const z = (f: number) => inputImpedance(g, f);
const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
for (let f = 380; f <= 720; f += 20) {
  const zz = z(f);
  console.log(`${f}: |Z|=${mag(f).toExponential(2)} Re=${zz.re.toExponential(2)} Im=${zz.im.toExponential(2)}`);
}
