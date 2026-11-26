import { inputImpedance, FluteGeometry, Hole, BoreSample, findResonances } from '../src/acoustics.ts';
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
console.log('findResonances:', JSON.stringify(findResonances(g, 3)));
for (let f = 360; f <= 460; f += 4) {
  const z = inputImpedance(g, f);
  console.log(String(f).padStart(4), 'Re', z.re.toExponential(2), 'Im', z.im.toExponential(2));
}
