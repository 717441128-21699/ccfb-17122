import { inputImpedance, FluteGeometry, Hole, BoreSample, findResonances } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const g: FluteGeometry = {
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: 'mark' as const, patches: 0, index: i,
    })),
  ],
};
console.log('findResonances:', JSON.stringify(findResonances(g, 2)));
const z = (f: number) => inputImpedance(g, f);
// Im 过零
let prev = z(150).im;
for (let f = 151; f <= 1000; f++) {
  const cur = z(f).im;
  if (prev * cur < 0) {
    console.log(`Im过零@${f}: Re(${f})=${z(f).re.toExponential(2)} Re(${f - 6})=${z(f - 6).re.toExponential(2)} Re(${f + 6})=${z(f + 6).re.toExponential(2)} 是谷?`, z(f).re < z(f - 6).re && z(f).re < z(f + 6).re);
  }
  prev = cur;
}
