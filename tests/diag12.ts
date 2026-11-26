import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const holes: Hole[] = [
  { id: 'blow', kind: 'embouchure', x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
  { id: 'mem', kind: 'membrane', x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
  ...[1, 2, 3, 4, 5, 6].map((i) => ({
    id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
    wall, state: 'mark' as const, patches: 0, index: i,
  })),
];
const g: FluteGeometry = { tubeLength: L, bore, holes };
let prev2 = inputImpedance(g, 28).re;
let prev1 = inputImpedance(g, 30).re;
for (let f = 32; f <= 900; f += 2) {
  const cur = inputImpedance(g, f).re;
  if (prev1 > prev2 && prev1 > cur && prev1 > 0) {
    const bg = inputImpedance(g, Math.max(28, f - 32)).re;
    console.log(`候选峰 @~${f - 1}Hz  peak=${prev1.toExponential(2)} bg(-30)=${bg.toExponential(2)} ratio=${(prev1 / bg).toFixed(2)}`);
  }
  prev2 = prev1; prev1 = cur;
}
