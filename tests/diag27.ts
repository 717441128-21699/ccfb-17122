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
      wall, state: 'mark' as const, patches: 0, index: i,
    })),
  ],
};
const z = (f: number) => inputImpedance(g, f);
let prev = z(150).im;
for (let f = 151; f <= 1400; f++) {
  const cur = z(f).im;
  if (prev * cur < 0) {
    const valley25 = z(f).re <= z(f - 25).re && z(f).re <= z(f + 25).re;
    console.log(`Im过零@${f} Re=${z(f).re.toExponential(2)} 谷25=${valley25}`);
  }
  prev = cur;
}
// 无膜对照
const g2: FluteGeometry = { ...g, holes: g.holes.filter((h) => h.kind !== 'membrane') };
const z2 = (f: number) => inputImpedance(g2, f);
let p = z2(150).im;
const zm: number[] = [];
for (let f = 151; f <= 1400; f++) { const c0 = z2(f).im; if (p * c0 < 0) zm.push(f); p = c0; }
console.log('无膜 Im 过零:', zm.join(','));
