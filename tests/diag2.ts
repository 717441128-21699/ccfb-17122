import { inputImpedance, FluteGeometry, Hole, BoreSample, C_AIR, EMBOUCHURE_CORRECTION, OPEN_END_CORRECTION } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];

// 只有吹孔，没有膜孔/指孔
const holes: Hole[] = [
  { id: 'blow', kind: 'embouchure', x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
];
const g: FluteGeometry = { tubeLength: L, bore, holes };
const Leff = EMBOUCHURE_CORRECTION * 0.005 + L + OPEN_END_CORRECTION * r0;
console.log('理论基频', (C_AIR / (2 * Leff)).toFixed(2), 'Hz');
for (let f = 100; f <= 900; f += 25) {
  const z = inputImpedance(g, f);
  console.log(String(f).padStart(4), z.re.toExponential(2), z.im.toExponential(2));
}
