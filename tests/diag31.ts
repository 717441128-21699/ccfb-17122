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
const z = (f: number) => inputImpedance(g, f);
for (const fz of [491, 811]) {
  console.log(`\n过零 @${fz}Hz 邻域 Re:`);
  for (let d = -30; d <= 30; d += 10) {
    console.log(`  ${fz + d}: Re=${z(fz + d).re.toExponential(2)} Im=${z(fz + d).im.toExponential(2)}`);
  }
}
